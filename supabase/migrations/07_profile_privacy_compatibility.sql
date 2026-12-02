-- ============================================================================
-- PropNexa Migration 07: Profile Privacy Compatibility & Column-Safe RLS
-- Purpose:
--   When direct client column privileges on public.profiles (email, phone, role)
--   are restricted from anon/authenticated roles:
--     1. RLS policies across tables/storage must NOT subquery profiles.role as
--        the invoking user (which fails with column permission denied).
--     2. Authenticated users still need secure read/update of their OWN full
--        profile (get_my_profile / update_my_profile), and admins need gated
--        access (get_admin_profiles), while anon/public can read only safe
--        non-PII columns (id, full_name, avatar_url).
-- Safe, additive, idempotent migration (does not delete or modify user data).
-- ============================================================================

-- 1. SECURITY DEFINER ROLE & BOOTSTRAP STATUS HELPERS
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_any_role(p_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = ANY(p_roles)
    );
$$;

REVOKE ALL ON FUNCTION public.has_any_role(TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_any_role(TEXT[]) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_admin_initialized()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE role = 'admin'
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin_initialized() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin_initialized() TO anon, authenticated, service_role;

-- 2. AUTHENTICATED SELF-PROFILE READ & UPDATE RPCS (PRIVATE DATA SCOPED TO auth.uid())
CREATE OR REPLACE FUNCTION public.get_my_profile()
RETURNS TABLE (
    id UUID,
    email TEXT,
    full_name TEXT,
    phone TEXT,
    role TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT
        p.id,
        p.email,
        p.full_name,
        p.phone,
        p.role,
        p.avatar_url,
        p.created_at,
        p.updated_at
    FROM public.profiles p
    WHERE p.id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.get_my_profile() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_my_profile() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_profile() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.update_my_profile(
    p_full_name TEXT,
    p_phone TEXT DEFAULT NULL,
    p_avatar_url TEXT DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    email TEXT,
    full_name TEXT,
    phone TEXT,
    role TEXT,
    avatar_url TEXT,
    updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_clean_name TEXT;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required to update your profile.';
    END IF;

    v_clean_name := NULLIF(TRIM(COALESCE(p_full_name, '')), '');
    IF v_clean_name IS NULL OR LENGTH(v_clean_name) < 2 THEN
        RAISE EXCEPTION 'Validation Error: Full name must be at least 2 characters.';
    END IF;

    -- Explicitly updates ONLY non-privileged profile attributes; role and email cannot be altered here.
    RETURN QUERY
    UPDATE public.profiles p
    SET full_name = v_clean_name,
        phone = NULLIF(TRIM(COALESCE(p_phone, '')), ''),
        avatar_url = COALESCE(NULLIF(TRIM(COALESCE(p_avatar_url, '')), ''), p.avatar_url),
        updated_at = NOW()
    WHERE p.id = v_uid
    RETURNING
        p.id,
        p.email,
        p.full_name,
        p.phone,
        p.role,
        p.avatar_url,
        p.updated_at;
END;
$$;

REVOKE ALL ON FUNCTION public.update_my_profile(TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.update_my_profile(TEXT, TEXT, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_my_profile(TEXT, TEXT, TEXT) TO authenticated, service_role;

-- 3. ADMIN-ONLY PROFILE DIRECTORY RPC (ENFORCES public.is_admin())
CREATE OR REPLACE FUNCTION public.get_admin_profiles()
RETURNS TABLE (
    id UUID,
    email TEXT,
    full_name TEXT,
    phone TEXT,
    role TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
        RAISE EXCEPTION 'Forbidden: Administrator privileges required.';
    END IF;

    RETURN QUERY
    SELECT
        p.id,
        p.email,
        p.full_name,
        p.phone,
        p.role,
        p.avatar_url,
        p.created_at,
        p.updated_at
    FROM public.profiles p
    ORDER BY p.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_profiles() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_admin_profiles() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_admin_profiles() TO authenticated, service_role;

-- 4. ENFORCE COLUMN-LEVEL PRIVACY ON PUBLIC.PROFILES
-- Public/authenticated PostgREST joins can only select non-PII public fields (id, full_name, avatar_url).
-- Private fields (email, phone, role) are never readable directly via anon/authenticated table queries.
REVOKE ALL ON public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, full_name, avatar_url) ON public.profiles TO anon, authenticated;
GRANT UPDATE (full_name, phone, avatar_url, updated_at) ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO service_role;

DROP POLICY IF EXISTS "Public profiles read" ON public.profiles;
CREATE POLICY "Public profiles read" ON public.profiles
    FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Users edit own profile" ON public.profiles;
CREATE POLICY "Users edit own profile" ON public.profiles
    FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- 5. UPGRADE RLS POLICIES TO USE SECURITY DEFINER ROLE CHECKS
-- Eliminates direct client-privilege dependencies on public.profiles.role across all tables.

-- Migration 01 / 02 core tables
DROP POLICY IF EXISTS "Owner and Admin view docs" ON public.property_documents;
CREATE POLICY "Owner and Admin view docs" ON public.property_documents
    FOR SELECT USING (owner_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Applicants and Owners view applications" ON public.applications;
CREATE POLICY "Applicants and Owners view applications" ON public.applications
    FOR SELECT USING (
        applicant_id = auth.uid()
        OR EXISTS (SELECT 1 FROM public.properties p WHERE p.id = applications.property_id AND p.owner_id = auth.uid())
        OR public.is_admin()
    );

DROP POLICY IF EXISTS "Owners update application status" ON public.applications;
CREATE POLICY "Owners update application status" ON public.applications
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.properties p WHERE p.id = applications.property_id AND p.owner_id = auth.uid())
        OR applicant_id = auth.uid()
        OR public.is_admin()
    );

DROP POLICY IF EXISTS "Applicant, Owner, Admin view app docs" ON public.application_documents;
CREATE POLICY "Applicant, Owner, Admin view app docs" ON public.application_documents
    FOR SELECT USING (
        applicant_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.applications a
            JOIN public.properties p ON p.id = a.property_id
            WHERE a.id = application_documents.application_id AND p.owner_id = auth.uid()
        )
        OR public.is_admin()
    );

DROP POLICY IF EXISTS "Admins full properties control" ON public.properties;
CREATE POLICY "Admins full properties control" ON public.properties
    FOR ALL USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins full verification reviews" ON public.verification_reviews;
CREATE POLICY "Admins full verification reviews" ON public.verification_reviews
    FOR ALL USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins read audit logs" ON public.audit_logs;
CREATE POLICY "Admins read audit logs" ON public.audit_logs
    FOR SELECT USING (public.is_admin());

-- Migration 04 / 05 tables (guarded safely if applied individually)
DO $$
BEGIN
    IF to_regclass('public.property_requirements') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Users view own requirements or active for owners" ON public.property_requirements;
        CREATE POLICY "Users view own requirements or active for owners" ON public.property_requirements
            FOR SELECT USING (
                customer_id = auth.uid()
                OR (is_active = TRUE AND public.has_any_role(ARRAY['owner', 'admin']))
            );
    END IF;

    IF to_regclass('public.conversations') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Participants view conversations" ON public.conversations;
        CREATE POLICY "Participants view conversations" ON public.conversations
            FOR SELECT USING (
                customer_id = auth.uid() OR owner_id = auth.uid() OR public.is_admin()
            );
    END IF;

    IF to_regclass('public.messages') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Participants view messages" ON public.messages;
        CREATE POLICY "Participants view messages" ON public.messages
            FOR SELECT USING (
                EXISTS (
                    SELECT 1 FROM public.conversations c
                    WHERE c.id = messages.conversation_id
                      AND (c.customer_id = auth.uid() OR c.owner_id = auth.uid())
                )
                OR public.is_admin()
            );
    END IF;

    IF to_regclass('public.offers') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Participants view offers" ON public.offers;
        CREATE POLICY "Participants view offers" ON public.offers
            FOR SELECT USING (
                customer_id = auth.uid() OR owner_id = auth.uid() OR public.is_admin()
            );

        DROP POLICY IF EXISTS "Participants update offers" ON public.offers;
        CREATE POLICY "Participants update offers" ON public.offers
            FOR UPDATE USING (
                customer_id = auth.uid() OR owner_id = auth.uid() OR public.is_admin()
            )
            WITH CHECK (
                customer_id = auth.uid() OR owner_id = auth.uid() OR public.is_admin()
            );
    END IF;

    IF to_regclass('public.visit_bookings') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Participants view bookings" ON public.visit_bookings;
        CREATE POLICY "Participants view bookings" ON public.visit_bookings
            FOR SELECT USING (
                customer_id = auth.uid() OR owner_id = auth.uid() OR public.is_admin()
            );

        DROP POLICY IF EXISTS "Participants update bookings" ON public.visit_bookings;
        CREATE POLICY "Participants update bookings" ON public.visit_bookings
            FOR UPDATE USING (
                customer_id = auth.uid() OR owner_id = auth.uid() OR public.is_admin()
            )
            WITH CHECK (
                customer_id = auth.uid() OR owner_id = auth.uid() OR public.is_admin()
            );
    END IF;

    IF to_regclass('public.property_reports') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Reporters and Admins view reports" ON public.property_reports;
        CREATE POLICY "Reporters and Admins view reports" ON public.property_reports
            FOR SELECT USING (reporter_id = auth.uid() OR public.is_admin());

        DROP POLICY IF EXISTS "Admins update reports" ON public.property_reports;
        CREATE POLICY "Admins update reports" ON public.property_reports
            FOR UPDATE USING (public.is_admin())
            WITH CHECK (public.is_admin());
    END IF;

    IF to_regclass('public.property_views') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Owners and Admins view property views" ON public.property_views;
        CREATE POLICY "Owners and Admins view property views" ON public.property_views
            FOR SELECT USING (
                EXISTS (SELECT 1 FROM public.properties p WHERE p.id = property_views.property_id AND p.owner_id = auth.uid())
                OR public.is_admin()
            );
    END IF;

    IF to_regclass('public.price_history') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Price history viewable by anyone who can view property" ON public.price_history;
        CREATE POLICY "Price history viewable by anyone who can view property" ON public.price_history
            FOR SELECT USING (
                EXISTS (
                    SELECT 1 FROM public.properties p
                    WHERE p.id = price_history.property_id AND (p.status = 'published' OR p.owner_id = auth.uid())
                )
                OR public.is_admin()
            );
    END IF;

    IF to_regclass('public.recommendation_feedback') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admins can read all recommendation feedback" ON public.recommendation_feedback;
        CREATE POLICY "Admins can read all recommendation feedback"
            ON public.recommendation_feedback FOR SELECT
            TO authenticated
            USING (public.is_admin());
    END IF;
END $$;

-- 6. UPGRADE ADMIN STORAGE POLICIES TO USE public.is_admin() (PRESERVING USER-FOLDER POLICIES)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'storage') THEN
        IF EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'storage' AND tablename = 'objects'
              AND policyname = 'Private ownership docs viewable by owner or admin'
        ) THEN
            DROP POLICY "Private ownership docs viewable by owner or admin" ON storage.objects;
            CREATE POLICY "Private ownership docs viewable by owner or admin"
                ON storage.objects FOR SELECT
                USING (
                    bucket_id = 'ownership-documents' AND (
                        (storage.foldername(name))[1] = auth.uid()::text OR
                        public.is_admin()
                    )
                );
        END IF;

        IF EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'storage' AND tablename = 'objects'
              AND policyname = 'Admins view ownership docs'
        ) THEN
            DROP POLICY "Admins view ownership docs" ON storage.objects;
            CREATE POLICY "Admins view ownership docs"
                ON storage.objects FOR SELECT
                TO authenticated
                USING (
                    bucket_id = 'ownership-documents' AND
                    public.is_admin()
                );
        ELSIF NOT EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'storage' AND tablename = 'objects'
              AND cmd IN ('SELECT', 'ALL')
              AND COALESCE(qual, '') ~* 'ownership-documents'
              AND COALESCE(qual, '') ~* '(admin|is_admin)'
        ) THEN
            CREATE POLICY "Admins view ownership docs"
                ON storage.objects FOR SELECT
                TO authenticated
                USING (
                    bucket_id = 'ownership-documents' AND
                    public.is_admin()
                );
        END IF;

        IF EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'storage' AND tablename = 'objects'
              AND policyname = 'Tenant documents access rule'
        ) THEN
            DROP POLICY "Tenant documents access rule" ON storage.objects;
            CREATE POLICY "Tenant documents access rule"
                ON storage.objects FOR SELECT
                USING (
                    bucket_id = 'tenant-documents' AND (
                        (storage.foldername(name))[1] = auth.uid()::text OR
                        public.is_admin()
                    )
                );
        END IF;
    END IF;
END $$;
