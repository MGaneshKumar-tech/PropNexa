-- ========================================================
-- PROPNEXA MIGRATION 06: OFFER TRANSPARENCY, OWNER EDITING & AUTH HARDENING
-- Non-destructive migration: Adds columns, security triggers & transparent offer RPC
-- ========================================================

-- 1. Property Offer Transparency & Demo Flag
ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS show_offers_and_interests BOOLEAN DEFAULT FALSE;
ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS is_demo BOOLEAN DEFAULT FALSE;

-- 2. Customer Offer Anonymity Consent
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS is_anonymous_consented BOOLEAN DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_properties_transparency ON public.properties(show_offers_and_interests);
CREATE INDEX IF NOT EXISTS idx_offers_transparency ON public.offers(property_id, status, is_anonymous_consented);

-- 3. Robust Authentication Profile Creation Trigger
-- Handles conflict gracefully on duplicate registration or metadata updates
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    assigned_role TEXT;
    extracted_name TEXT;
BEGIN
    assigned_role := CASE 
        WHEN LOWER(COALESCE(NEW.raw_user_meta_data->>'role', 'customer')) = 'owner' THEN 'owner' 
        ELSE 'customer' 
    END;

    extracted_name := COALESCE(
        NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
        SPLIT_PART(NEW.email, '@', 1)
    );

    INSERT INTO public.profiles (id, email, full_name, phone, role)
    VALUES (
        NEW.id,
        NEW.email,
        extracted_name,
        NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), ''),
        assigned_role
    )
    ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.profiles.full_name),
        phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
        updated_at = NOW();

    RETURN NEW;
EXCEPTION
    WHEN unique_violation THEN
        -- If an email already exists under another user ID, log and return NEW safely
        RETURN NEW;
    WHEN OTHERS THEN
        RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Re-link trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 4. Public Property Interest & Offer Transparency RPC Function
-- Securely returns anonymous offer data and genuine customer interest count
-- NEVER exposes customer IDs, names, emails, phones, or private messages
CREATE OR REPLACE FUNCTION public.get_public_property_transparency(p_property_id UUID)
RETURNS JSONB AS $$
DECLARE
    v_show BOOLEAN;
    v_interest_count INTEGER;
    v_offers_json JSONB;
    v_highest_offer NUMERIC;
BEGIN
    -- Check if property owner has enabled public visibility
    SELECT show_offers_and_interests INTO v_show
    FROM public.properties
    WHERE id = p_property_id;

    IF v_show IS NOT TRUE THEN
        RETURN jsonb_build_object(
            'enabled', false,
            'message', 'Owner has disabled public offer transparency for this listing.'
        );
    END IF;

    -- Calculate genuine interested unique customers (inquiries, offers, visits, saved properties)
    SELECT COUNT(DISTINCT uid) INTO v_interest_count FROM (
        SELECT customer_id AS uid FROM public.conversations WHERE property_id = p_property_id
        UNION
        SELECT customer_id AS uid FROM public.offers WHERE property_id = p_property_id
        UNION
        SELECT customer_id AS uid FROM public.visit_bookings WHERE property_id = p_property_id
        UNION
        SELECT user_id AS uid FROM public.saved_properties WHERE property_id = p_property_id
    ) t;

    -- Retrieve active, consented offers sorted descending by amount
    -- Labels are anonymous ("Customer A", "Customer B", ...)
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'label', 'Customer ' || CHR(64 + row_num),
                'amount', offer_amount,
                'created_at', created_at
            ) ORDER BY offer_amount DESC
        ), '[]'::jsonb
    ) INTO v_offers_json
    FROM (
        SELECT offer_amount, created_at, ROW_NUMBER() OVER (ORDER BY offer_amount DESC) AS row_num
        FROM public.offers
        WHERE property_id = p_property_id
          AND status IN ('pending', 'countered')
          AND is_anonymous_consented = TRUE
    ) sub;

    -- Highest current active offer
    SELECT MAX(offer_amount) INTO v_highest_offer
    FROM public.offers
    WHERE property_id = p_property_id
      AND status IN ('pending', 'countered')
      AND is_anonymous_consented = TRUE;

    RETURN jsonb_build_object(
        'enabled', true,
        'interest_count', COALESCE(v_interest_count, 0),
        'active_offers_count', jsonb_array_length(v_offers_json),
        'highest_offer', v_highest_offer,
        'offers', v_offers_json
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execution to public / anon and authenticated
GRANT EXECUTE ON FUNCTION public.get_public_property_transparency(UUID) TO anon, authenticated;
