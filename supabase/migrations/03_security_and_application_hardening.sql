-- PropNexa Migration 03: Security & Application Hardening
-- 1. Anti-Privilege Escalation on User Profiles
-- 2. Anti-Self-Application Prevention for Property Owners
-- 3. Owner Listing Status Lifecycle (Pause / Resume for Approved Listings)
-- 4. Storage Bucket Row Level Security Policies
-- 5. Safe Administrator Bootstrapping Procedure

-- ========================================================
-- 1. PREVENT PUBLIC SELF-REGISTRATION AS ADMIN
-- ========================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    requested_role TEXT;
    assigned_role TEXT;
BEGIN
    -- Sanitize and restrict user-supplied role from signup metadata
    requested_role := LOWER(TRIM(COALESCE(NEW.raw_user_meta_data->>'role', 'customer')));

    -- Security rule: Public registration may ONLY assign 'customer' or 'owner'.
    -- Any attempt to specify 'admin' (or any unknown value) is clamped to 'customer'.
    IF requested_role = 'owner' THEN
        assigned_role := 'owner';
    ELSE
        assigned_role := 'customer';
    END IF;

    -- Preserve existing role on conflict; never escalate or overwrite existing privileges
    INSERT INTO public.profiles (id, email, full_name, phone, role)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), SPLIT_PART(NEW.email, '@', 1)),
        NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), ''),
        assigned_role
    )
    ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.profiles.full_name),
        phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
        updated_at = NOW();

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ========================================================
-- 2. PREVENT PRIVILEGE ESCALATION VIA PROFILE UPDATE
-- ========================================================
CREATE OR REPLACE FUNCTION public.protect_profile_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    acting_user_role TEXT;
BEGIN
    -- If user attempts to modify their role column
    IF NEW.role IS DISTINCT FROM OLD.role THEN
        -- Allow backend/service-role updates where auth.uid() is null
        IF auth.uid() IS NOT NULL THEN
            SELECT role INTO acting_user_role FROM public.profiles WHERE id = auth.uid();
            IF acting_user_role IS DISTINCT FROM 'admin' THEN
                RAISE EXCEPTION 'Security Violation: Users cannot alter their account privileges or role.';
            END IF;
        END IF;
    END IF;

    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_role_escalation ON public.profiles;
CREATE TRIGGER trg_protect_profile_role_escalation
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.protect_profile_role_escalation();

-- ========================================================
-- 3. PREVENT OWNERS APPLYING TO THEIR OWN PROPERTIES
-- ========================================================
CREATE OR REPLACE FUNCTION public.check_application_submission()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    property_owner_id UUID;
BEGIN
    SELECT owner_id INTO property_owner_id
    FROM public.properties
    WHERE id = NEW.property_id;

    IF property_owner_id IS NOT NULL AND property_owner_id = NEW.applicant_id THEN
        RAISE EXCEPTION 'Security Violation: Property owners cannot submit rental, lease, or purchase applications to their own listings.';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_application_submission ON public.applications;
CREATE TRIGGER trg_check_application_submission
    BEFORE INSERT ON public.applications
    FOR EACH ROW EXECUTE FUNCTION public.check_application_submission();

-- ========================================================
-- 4. REFINED PROPERTY STATUS LIFECYCLE (OWNER PAUSE / RESUME)
-- ========================================================
CREATE OR REPLACE FUNCTION public.check_property_status_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    current_user_role TEXT;
BEGIN
    -- Resolve current user role
    SELECT role INTO current_user_role FROM public.profiles WHERE id = auth.uid();

    -- Rule A: Only admin (or backend/service role) can approve verification stage
    IF (NEW.verification_stage = 'approved' AND (OLD.verification_stage IS DISTINCT FROM 'approved')) THEN
        IF current_user_role IS DISTINCT FROM 'admin' AND auth.uid() IS NOT NULL THEN
            RAISE EXCEPTION 'Security Violation: Only system administrators can approve property verification.';
        END IF;
    END IF;

    -- Rule B: Unapproved listing cannot be published by non-admins
    IF (NEW.status = 'published' AND (OLD.verification_stage IS DISTINCT FROM 'approved' OR NEW.verification_stage IS DISTINCT FROM 'approved')) THEN
        IF current_user_role IS DISTINCT FROM 'admin' AND auth.uid() IS NOT NULL THEN
            RAISE EXCEPTION 'Security Violation: Listings must be approved by an administrator before publication.';
        END IF;
    END IF;

    -- Update audit timestamp
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_property_status_transition ON public.properties;
CREATE TRIGGER trg_check_property_status_transition
    BEFORE UPDATE ON public.properties
    FOR EACH ROW EXECUTE FUNCTION public.check_property_status_transition();

-- ========================================================
-- 5. STORAGE BUCKET ROW LEVEL SECURITY POLICIES
-- Preserves any existing valid user-folder policies already in production
-- without creating duplicate policies or broadening bucket permissions.
-- Ensures administrators can inspect private ownership documents for review.
-- ========================================================
DO $$
DECLARE
    v_rls_enabled BOOLEAN;
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'storage') THEN
        -- Enable RLS on storage.objects only if not already enabled
        SELECT c.relrowsecurity INTO v_rls_enabled
        FROM pg_catalog.pg_class c
        JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'storage' AND c.relname = 'objects';

        IF COALESCE(v_rls_enabled, FALSE) = FALSE THEN
            EXECUTE 'ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY';
        END IF;

        -- 5.1 property-images SELECT (public bucket)
        IF NOT EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'storage' AND tablename = 'objects'
              AND cmd IN ('SELECT', 'ALL')
              AND (COALESCE(qual, '') ~* 'property-images' OR COALESCE(with_check, '') ~* 'property-images')
        ) THEN
            CREATE POLICY "Public property images viewable by all"
                ON storage.objects FOR SELECT
                USING (bucket_id = 'property-images');
        END IF;

        -- 5.2 property-images INSERT (user-folder restricted)
        IF NOT EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'storage' AND tablename = 'objects'
              AND cmd IN ('INSERT', 'ALL')
              AND (COALESCE(qual, '') ~* 'property-images' OR COALESCE(with_check, '') ~* 'property-images')
        ) THEN
            CREATE POLICY "Owners upload property images"
                ON storage.objects FOR INSERT
                WITH CHECK (
                    bucket_id = 'property-images' AND
                    auth.uid() IS NOT NULL AND
                    (storage.foldername(name))[1] = auth.uid()::text
                );
        END IF;

        -- 5.3 ownership-documents SELECT (user-folder restricted for owners)
        IF NOT EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'storage' AND tablename = 'objects'
              AND cmd IN ('SELECT', 'ALL')
              AND (COALESCE(qual, '') ~* 'ownership-documents' OR COALESCE(with_check, '') ~* 'ownership-documents')
        ) THEN
            CREATE POLICY "Private ownership docs viewable by owner or admin"
                ON storage.objects FOR SELECT
                USING (
                    bucket_id = 'ownership-documents' AND (
                        (storage.foldername(name))[1] = auth.uid()::text OR
                        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
                    )
                );
        ELSIF NOT EXISTS (
            -- Existing user-folder policies remain intact; add strictly admin-only SELECT if admin read is missing
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'storage' AND tablename = 'objects'
              AND cmd IN ('SELECT', 'ALL')
              AND COALESCE(qual, '') ~* 'ownership-documents'
              AND COALESCE(qual, '') ~* 'admin'
        ) THEN
            CREATE POLICY "Admins view ownership docs"
                ON storage.objects FOR SELECT
                TO authenticated
                USING (
                    bucket_id = 'ownership-documents' AND
                    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
                );
        END IF;

        -- 5.4 ownership-documents INSERT (user-folder restricted)
        IF NOT EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'storage' AND tablename = 'objects'
              AND cmd IN ('INSERT', 'ALL')
              AND (COALESCE(qual, '') ~* 'ownership-documents' OR COALESCE(with_check, '') ~* 'ownership-documents')
        ) THEN
            CREATE POLICY "Owners upload ownership docs"
                ON storage.objects FOR INSERT
                WITH CHECK (
                    bucket_id = 'ownership-documents' AND
                    auth.uid() IS NOT NULL AND
                    (storage.foldername(name))[1] = auth.uid()::text
                );
        END IF;

        -- 5.5 tenant-documents SELECT (user-folder restricted for applicant or admin)
        IF NOT EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'storage' AND tablename = 'objects'
              AND cmd IN ('SELECT', 'ALL')
              AND (COALESCE(qual, '') ~* 'tenant-documents' OR COALESCE(with_check, '') ~* 'tenant-documents')
        ) THEN
            CREATE POLICY "Tenant documents access rule"
                ON storage.objects FOR SELECT
                USING (
                    bucket_id = 'tenant-documents' AND (
                        (storage.foldername(name))[1] = auth.uid()::text OR
                        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
                    )
                );
        END IF;

        -- 5.6 tenant-documents INSERT (user-folder restricted)
        IF NOT EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'storage' AND tablename = 'objects'
              AND cmd IN ('INSERT', 'ALL')
              AND (COALESCE(qual, '') ~* 'tenant-documents' OR COALESCE(with_check, '') ~* 'tenant-documents')
        ) THEN
            CREATE POLICY "Applicants upload tenant docs"
                ON storage.objects FOR INSERT
                WITH CHECK (
                    bucket_id = 'tenant-documents' AND
                    auth.uid() IS NOT NULL AND
                    (storage.foldername(name))[1] = auth.uid()::text
                );
        END IF;
    END IF;
END $$;

-- ========================================================
-- 6. RESTRICTED LEGACY ADMINISTRATOR PROMOTION HELPER
-- ========================================================
CREATE OR REPLACE FUNCTION public.promote_user_to_admin(target_email TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    target_user_id UUID;
    existing_admin_count INT;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtext('propnexa_admin_bootstrap_lock'));

    SELECT COUNT(*) INTO existing_admin_count
    FROM public.profiles
    WHERE role = 'admin';

    IF existing_admin_count > 0 THEN
        RETURN 'Error: Administrator account is already established. Only one administrator is permitted.';
    END IF;

    SELECT id INTO target_user_id FROM public.profiles WHERE LOWER(email) = LOWER(TRIM(target_email));

    IF target_user_id IS NULL THEN
        RETURN 'Error: No profile found for email ' || target_email;
    END IF;

    UPDATE public.profiles
    SET role = 'admin', updated_at = NOW()
    WHERE id = target_user_id;

    RETURN 'Success: User ' || target_email || ' (' || target_user_id::text || ') promoted to administrator.';
END;
$$;

REVOKE ALL ON FUNCTION public.promote_user_to_admin(TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.promote_user_to_admin(TEXT) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.promote_user_to_admin(TEXT) TO service_role, postgres;
