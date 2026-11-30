-- ========================================================
-- PROPNEXA MIGRATION 06: OFFER TRANSPARENCY, OWNER EDITING & AUTH HARDENING
-- Non-destructive, idempotent migration:
-- 1. Adds transparency & demo columns with performant indexes
-- 2. Hardened SECURITY DEFINER auth trigger (prevents admin escalation, protects role integrity)
-- 3. Hardened SECURITY DEFINER offer transparency RPC with strict status checks and zero PII leakage
-- ========================================================

-- 1. Property Offer Transparency & Demo Flag
ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS show_offers_and_interests BOOLEAN DEFAULT FALSE;
ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS is_demo BOOLEAN DEFAULT FALSE;

-- 2. Customer Offer Anonymity Consent
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS is_anonymous_consented BOOLEAN DEFAULT FALSE;

-- 3. Performance Indexes for Query Optimization
CREATE INDEX IF NOT EXISTS idx_properties_transparency ON public.properties(show_offers_and_interests);
CREATE INDEX IF NOT EXISTS idx_offers_transparency ON public.offers(property_id, status, is_anonymous_consented);

-- 4. Hardened Authentication Profile Creation Trigger
-- - Clamps client metadata: Only allows 'customer' or 'owner'; prevents 'admin' escalation.
-- - Idempotent ON CONFLICT (id) DO UPDATE without altering existing role.
-- - Avoids generic exception swallowing to prevent creating orphaned auth users without profiles.
-- - Hardened with fixed search_path = public, pg_temp.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    requested_role TEXT;
    assigned_role TEXT;
    extracted_name TEXT;
    extracted_phone TEXT;
BEGIN
    -- Extract and sanitize requested role from signup metadata
    requested_role := LOWER(COALESCE(NEW.raw_user_meta_data->>'role', 'customer'));
    
    -- Security Rule: Public registration may ONLY assign 'owner' if explicitly requested.
    -- Any attempt to request 'admin', 'moderator', or invalid strings is clamped to 'customer'.
    IF requested_role = 'owner' THEN
        assigned_role := 'owner';
    ELSE
        assigned_role := 'customer';
    END IF;

    -- Extract full name or fallback gracefully to email prefix
    extracted_name := COALESCE(
        NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
        SPLIT_PART(NEW.email, '@', 1),
        'User'
    );

    extracted_phone := NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), '');

    INSERT INTO public.profiles (id, email, full_name, phone, role)
    VALUES (
        NEW.id,
        NEW.email,
        extracted_name,
        extracted_phone,
        assigned_role
    )
    ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.profiles.full_name),
        phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
        updated_at = NOW();

    -- Role is intentionally NOT updated on conflict, preserving existing administrative or owner privileges.
    RETURN NEW;
END;
$$;

-- Re-attach trigger safely
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. Secure Public Property Interest & Offer Transparency RPC Function
-- Requirements & Security Guarantees:
-- - Hardened with fixed search_path = public, pg_temp.
-- - Validates that the property exists, is actively 'published', and is not expired.
-- - Respects owner visibility: Returns enabled=false if show_offers_and_interests is false.
-- - Filters offer data strictly to active offers ('pending', 'countered') where is_anonymous_consented = TRUE.
-- - Excludes cancelled/rejected visits and withdrawn/rejected offers from interest calculations.
-- - Formats anonymous labels safely for any number of offers ('Customer A'..'Z', 'Customer AA'..'ZZ', etc.).
-- - NEVER exposes customer UUIDs, names, emails, phones, notes, or private conversations.
-- - Returns both snake_case and alternate naming conventions for seamless client interoperability.
CREATE OR REPLACE FUNCTION public.get_public_property_transparency(p_property_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_show BOOLEAN;
    v_status TEXT;
    v_expires_at TIMESTAMPTZ;
    v_interest_count INTEGER;
    v_offers_json JSONB;
    v_highest_offer NUMERIC;
BEGIN
    -- 1. Check property existence, published status, and owner transparency flag
    SELECT show_offers_and_interests, status, expires_at
    INTO v_show, v_status, v_expires_at
    FROM public.properties
    WHERE id = p_property_id;

    -- If property does not exist in the database
    IF v_show IS NULL THEN
        RETURN jsonb_build_object(
            'enabled', false,
            'message', 'Property listing not found.'
        );
    END IF;

    -- Inactive, archived, draft, or expired listings cannot expose public offer data
    IF v_status IS DISTINCT FROM 'published' OR (v_expires_at IS NOT NULL AND v_expires_at < NOW()) THEN
        RETURN jsonb_build_object(
            'enabled', false,
            'message', 'Offer transparency is not active for this listing.'
        );
    END IF;

    -- If the property owner has disabled public visibility
    IF v_show IS NOT TRUE THEN
        RETURN jsonb_build_object(
            'enabled', false,
            'message', 'Owner has disabled public offer transparency for this listing.'
        );
    END IF;

    -- 2. Calculate genuine interested unique customers
    -- Counts distinct active customer interactions:
    -- - Customers with private conversations for this property
    -- - Customers who submitted an active or accepted offer (pending, countered, accepted)
    -- - Customers who booked an active or completed visit (pending, confirmed, rescheduled, completed; ignores cancelled/rejected)
    -- - Customers who saved/favorited this property
    SELECT COUNT(DISTINCT uid) INTO v_interest_count FROM (
        SELECT customer_id AS uid FROM public.conversations WHERE property_id = p_property_id
        UNION
        SELECT customer_id AS uid FROM public.offers 
        WHERE property_id = p_property_id 
          AND status IN ('pending', 'countered', 'accepted')
        UNION
        SELECT customer_id AS uid FROM public.visit_bookings 
        WHERE property_id = p_property_id 
          AND status IN ('pending', 'confirmed', 'rescheduled', 'completed')
        UNION
        SELECT user_id AS uid FROM public.saved_properties WHERE property_id = p_property_id
    ) t;

    -- 3. Retrieve active, consented offers sorted descending by amount with deterministic tie-breaker
    -- Anonymous labels scale cleanly:
    -- 1..26 -> Customer A .. Customer Z
    -- 27..702 -> Customer AA .. Customer ZZ
    -- 703+ -> Customer 703
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'rank', row_num,
                'label', CASE 
                    WHEN row_num <= 26 THEN 'Customer ' || CHR(64 + row_num)
                    WHEN row_num <= 702 THEN 'Customer ' || CHR(64 + ((row_num - 1) / 26)) || CHR(65 + ((row_num - 1) % 26))
                    ELSE 'Customer ' || row_num::text
                END,
                'amount', offer_amount,
                'created_at', created_at
            ) ORDER BY offer_amount DESC, created_at ASC
        ), '[]'::jsonb
    ) INTO v_offers_json
    FROM (
        SELECT offer_amount, created_at, ROW_NUMBER() OVER (ORDER BY offer_amount DESC, created_at ASC) AS row_num
        FROM public.offers
        WHERE property_id = p_property_id
          AND status IN ('pending', 'countered')
          AND is_anonymous_consented = TRUE
    ) sub;

    -- 4. Determine highest active consented offer
    IF jsonb_array_length(v_offers_json) > 0 THEN
        v_highest_offer := (v_offers_json->0->>'amount')::NUMERIC;
    ELSE
        v_highest_offer := NULL;
    END IF;

    -- 5. Return sanitized public transparency response
    RETURN jsonb_build_object(
        'enabled', true,
        'interest_count', COALESCE(v_interest_count, 0),
        'active_offers_count', COALESCE(jsonb_array_length(v_offers_json), 0),
        'highest_offer', v_highest_offer,
        'highest_active_offer', v_highest_offer,
        'offers', v_offers_json,
        'anonymous_offers', v_offers_json
    );
END;
$$;

-- Revoke default public execution privileges and explicitly grant to authorized roles
REVOKE ALL ON FUNCTION public.get_public_property_transparency(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_property_transparency(UUID) TO anon, authenticated, service_role;

-- 6. Enforce Single Administrator Constraint & Bootstrap Support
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
    -- Concurrency guard: serializes concurrent bootstrap attempts
    PERFORM pg_advisory_xact_lock(hashtext('propnexa_admin_bootstrap_lock'));

    sanitized_email := LOWER(TRIM(admin_email));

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
        RAISE EXCEPTION 'User with email % was not found in profiles. Please register the user account first via /register.', admin_email;
    END IF;

    UPDATE public.profiles 
    SET role = 'admin', updated_at = NOW() 
    WHERE id = target_user_id;

    RETURN 'SUCCESS: ' || sanitized_email || ' is now the single platform administrator.';
END;
$$;

-- Restrict execution: Public and regular authenticated users cannot execute bootstrap_admin directly
REVOKE ALL ON FUNCTION public.bootstrap_admin(TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.bootstrap_admin(TEXT) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_admin(TEXT) TO service_role, postgres;


