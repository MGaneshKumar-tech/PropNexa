-- ============================================================================
-- PropNexa Migration 06: Offer Transparency, Owner Editing & Admin Bootstrap
-- Dependencies: Migrations 01, 02, 03, 04 (public.offers, properties.expires_at)
-- Safe, additive, idempotent migration (preserves all existing data).
-- ============================================================================

-- 1. OWNER TRANSPARENCY & DEMO LISTING COLUMNS ON PUBLIC.PROPERTIES
ALTER TABLE public.properties
    ADD COLUMN IF NOT EXISTS show_offers_and_interests BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.properties
    ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

-- Ensure existing owner update policy includes WITH CHECK while triggers enforce verification rules
DROP POLICY IF EXISTS "Owners update own properties" ON public.properties;
CREATE POLICY "Owners update own properties" ON public.properties
    FOR UPDATE
    USING (auth.uid() = owner_id)
    WITH CHECK (auth.uid() = owner_id);

-- 2. CUSTOMER ANONYMOUS TRANSPARENCY CONSENT ON PUBLIC.OFFERS
ALTER TABLE public.offers
    ADD COLUMN IF NOT EXISTS is_anonymous_consented BOOLEAN NOT NULL DEFAULT FALSE;

-- Partial index to speed up public transparency queries on eligible consented offers
CREATE INDEX IF NOT EXISTS idx_offers_property_public_transparency
    ON public.offers (property_id, offer_amount DESC, created_at ASC)
    WHERE status IN ('pending', 'countered') AND is_anonymous_consented = TRUE;

-- Upgrade offer update trigger from Migration 04 to also protect customer-only consent field
CREATE OR REPLACE FUNCTION public.enforce_offer_update_permissions()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    acting_role TEXT;
BEGIN
    IF auth.uid() IS NOT NULL THEN
        SELECT role INTO acting_role FROM public.profiles WHERE id = auth.uid();

        IF acting_role IS DISTINCT FROM 'admin' THEN
            IF NEW.property_id IS DISTINCT FROM OLD.property_id
               OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
               OR NEW.owner_id IS DISTINCT FROM OLD.owner_id
               OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
                RAISE EXCEPTION 'Security Violation: Offer property and participant identifiers are immutable.';
            END IF;

            IF auth.uid() = OLD.customer_id AND auth.uid() <> OLD.owner_id THEN
                IF NEW.offer_amount IS DISTINCT FROM OLD.offer_amount THEN
                    RAISE EXCEPTION 'Security Violation: Submitted offer_amount cannot be altered directly. Withdraw and submit a new offer instead.';
                END IF;

                IF NEW.counter_amount IS DISTINCT FROM OLD.counter_amount
                   OR NEW.expires_at IS DISTINCT FROM OLD.expires_at THEN
                    RAISE EXCEPTION 'Security Violation: Customers cannot modify owner-controlled counter_amount or expires_at fields.';
                END IF;

                IF NEW.status IS DISTINCT FROM OLD.status THEN
                    IF NEW.status = 'withdrawn' AND OLD.status IN ('pending', 'countered') THEN
                        NULL; -- Permitted customer withdrawal
                    ELSIF NEW.status IN ('accepted', 'rejected') AND OLD.status = 'countered' THEN
                        NULL; -- Permitted customer response to counteroffer
                    ELSE
                        RAISE EXCEPTION 'Security Violation: Customers cannot transition offer status from % to %.', OLD.status, NEW.status;
                    END IF;
                END IF;
            ELSIF auth.uid() = OLD.owner_id AND auth.uid() <> OLD.customer_id THEN
                IF NEW.offer_amount IS DISTINCT FROM OLD.offer_amount THEN
                    RAISE EXCEPTION 'Security Violation: Property owners cannot modify the customer offer_amount.';
                END IF;

                IF NEW.is_anonymous_consented IS DISTINCT FROM OLD.is_anonymous_consented THEN
                    RAISE EXCEPTION 'Security Violation: Only the submitting customer can modify offer public transparency consent.';
                END IF;

                IF NEW.status IS DISTINCT FROM OLD.status THEN
                    IF NEW.status = 'countered' AND OLD.status IN ('pending', 'countered') THEN
                        IF NEW.counter_amount IS NULL OR NEW.counter_amount <= 0 THEN
                            RAISE EXCEPTION 'Validation Error: Counteroffer requires a positive counter_amount.';
                        END IF;
                    ELSIF NEW.status IN ('accepted', 'rejected') AND OLD.status IN ('pending', 'countered') THEN
                        NULL; -- Permitted owner resolution
                    ELSE
                        RAISE EXCEPTION 'Security Violation: Owners cannot transition offer status from % to %.', OLD.status, NEW.status;
                    END IF;
                END IF;
            END IF;
        END IF;
    END IF;

    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- 3. PUBLIC ANONYMOUS OFFER TRANSPARENCY RPC
-- Uses public.offers.offer_amount (from Migration 04), NOT offers.amount.
-- Privacy guarantees:
--   - Respects owner opt-in toggle (show_offers_and_interests), published status, and expiry.
--   - Counts interest_count strictly from distinct consenting customers with active eligible offers.
--   - Never exposes private conversations, visit_bookings, saved_properties, or non-consented offers.
--   - Aggregates to one highest eligible consented offer per distinct customer_id.
--   - Never exposes customer_id, names, emails, phones, or private offer notes.
CREATE OR REPLACE FUNCTION public.get_public_property_transparency(p_property_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_prop RECORD;
    v_interest_count INTEGER := 0;
    v_offers_json JSONB := '[]'::jsonb;
    v_highest_offer NUMERIC := NULL;
BEGIN
    IF p_property_id IS NULL THEN
        RETURN jsonb_build_object(
            'enabled', FALSE,
            'message', 'Property listing not found.'
        );
    END IF;

    -- 1. Validate property existence, published status, expiry, and owner transparency toggle
    SELECT id, status, expires_at, show_offers_and_interests
    INTO v_prop
    FROM public.properties
    WHERE id = p_property_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'enabled', FALSE,
            'message', 'Property listing not found.'
        );
    END IF;

    IF v_prop.status IS DISTINCT FROM 'published'
       OR (v_prop.expires_at IS NOT NULL AND v_prop.expires_at <= NOW()) THEN
        RETURN jsonb_build_object(
            'enabled', FALSE,
            'message', 'Offer transparency is not active for this listing.'
        );
    END IF;

    IF COALESCE(v_prop.show_offers_and_interests, FALSE) IS NOT TRUE THEN
        RETURN jsonb_build_object(
            'enabled', FALSE,
            'message', 'Owner has disabled public offer transparency for this listing.'
        );
    END IF;

    -- 2. Count distinct consenting customers with active eligible offers ONLY
    SELECT COUNT(DISTINCT customer_id) INTO v_interest_count
    FROM public.offers
    WHERE property_id = p_property_id
      AND customer_id IS NOT NULL
      AND status IN ('pending', 'countered')
      AND is_anonymous_consented = TRUE;

    -- 3. Aggregate to one highest eligible consented offer per distinct customer
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'rank', row_num,
                'label', CASE
                    WHEN row_num <= 26 THEN 'Customer ' || CHR((64 + row_num)::INTEGER)
                    WHEN row_num <= 702 THEN 'Customer ' || CHR((64 + ((row_num - 1) / 26))::INTEGER) || CHR((65 + ((row_num - 1) % 26))::INTEGER)
                    ELSE 'Customer ' || row_num::TEXT
                END,
                'amount', offer_amount,
                'created_at', created_at
            ) ORDER BY row_num ASC
        ),
        '[]'::jsonb
    ) INTO v_offers_json
    FROM (
        SELECT
            offer_amount,
            created_at,
            ROW_NUMBER() OVER (ORDER BY offer_amount DESC, created_at ASC, customer_id ASC) AS row_num
        FROM (
            SELECT DISTINCT ON (o.customer_id)
                o.customer_id,
                o.offer_amount,
                o.created_at
            FROM public.offers o
            WHERE o.property_id = p_property_id
              AND o.customer_id IS NOT NULL
              AND o.status IN ('pending', 'countered')
              AND o.is_anonymous_consented = TRUE
            ORDER BY o.customer_id, o.offer_amount DESC, o.created_at ASC
        ) per_customer
    ) sub;

    -- 4. Determine highest active consented offer
    IF jsonb_array_length(v_offers_json) > 0 THEN
        v_highest_offer := (v_offers_json->0->>'amount')::NUMERIC;
    ELSE
        v_highest_offer := NULL;
    END IF;

    -- 5. Return complete JSON payload expected by /api/properties/[id]/transparency and UI
    RETURN jsonb_build_object(
        'enabled', TRUE,
        'interest_count', COALESCE(v_interest_count, 0),
        'active_offers_count', COALESCE(jsonb_array_length(v_offers_json), 0),
        'highest_offer', v_highest_offer,
        'highest_active_offer', v_highest_offer,
        'offers', v_offers_json,
        'anonymous_offers', v_offers_json
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_property_transparency(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_property_transparency(UUID) TO anon, authenticated, service_role;

-- 4. SINGLE-ADMIN CONSTRAINT & HARDENED BOOTSTRAP RPC
-- Enforces at most one platform administrator across public.profiles
CREATE UNIQUE INDEX IF NOT EXISTS idx_single_admin
    ON public.profiles ((role = 'admin'))
    WHERE role = 'admin';

CREATE OR REPLACE FUNCTION public.bootstrap_admin(admin_email TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    existing_admin_count INT;
    target_user_id UUID;
    sanitized_email TEXT;
BEGIN
    -- Prevent concurrent race conditions during first-admin setup
    PERFORM pg_advisory_xact_lock(hashtext('propnexa_admin_bootstrap_lock'));

    sanitized_email := LOWER(TRIM(COALESCE(admin_email, '')));

    IF sanitized_email = '' OR POSITION('@' IN sanitized_email) = 0 THEN
        RAISE EXCEPTION 'A valid registered email address is required for admin bootstrap.';
    END IF;

    SELECT COUNT(*) INTO existing_admin_count
    FROM public.profiles
    WHERE role = 'admin';

    IF existing_admin_count > 0 THEN
        RAISE EXCEPTION 'Administrator account already established. System enforces exactly one platform administrator.';
    END IF;

    SELECT id INTO target_user_id
    FROM public.profiles
    WHERE LOWER(email) = sanitized_email;

    IF target_user_id IS NULL THEN
        RAISE EXCEPTION 'User with email % was not found in profiles. Register at /register first.', admin_email;
    END IF;

    UPDATE public.profiles
    SET role = 'admin', updated_at = NOW()
    WHERE id = target_user_id;

    RETURN 'SUCCESS: ' || sanitized_email || ' is now the single platform administrator.';
END;
$$;

-- Strictly prohibit anon and authenticated users from executing bootstrap_admin
REVOKE ALL ON FUNCTION public.bootstrap_admin(TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.bootstrap_admin(TEXT) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_admin(TEXT) TO service_role, postgres;

-- 5. LOCK DOWN LEGACY promote_user_to_admin(TEXT) FROM MIGRATION 03 IF PRESENT
DO $$
BEGIN
    IF to_regprocedure('public.promote_user_to_admin(text)') IS NOT NULL THEN
        REVOKE ALL ON FUNCTION public.promote_user_to_admin(TEXT) FROM PUBLIC;
        REVOKE EXECUTE ON FUNCTION public.promote_user_to_admin(TEXT) FROM anon, authenticated;
        GRANT EXECUTE ON FUNCTION public.promote_user_to_admin(TEXT) TO service_role, postgres;
    END IF;
END $$;
