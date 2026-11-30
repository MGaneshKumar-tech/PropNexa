-- ============================================================================
-- PROPNEXA: COMPLETE TRANSACTIONAL DATABASE RESET & DATA PURGE SCRIPT
-- ============================================================================
-- TARGET SUPABASE PROJECT:
-- Project Ref: imqfxmxtietgxjurrxbc
-- Project URL: https://imqfxmxtietgxjurrxbc.supabase.co
--
-- PURPOSE:
-- Safely purges all application test data, customer/owner accounts, inquiries,
-- offers, visits, messages, and uploaded storage objects, while strictly PRESERVING:
--   1. All database schemas and table structures
--   2. All foreign key constraints and cascade rules
--   3. All Row-Level Security (RLS) policies
--   4. All PostgreSQL triggers, functions, and RPCs
--   5. All performance indexes
--
-- HOW TO EXECUTE:
-- 1. Open your Supabase Dashboard: https://supabase.com/dashboard/project/imqfxmxtietgxjurrxbc
-- 2. Navigate to "SQL Editor" on the left navigation bar.
-- 3. Click "+ New query".
-- 4. Paste this entire script and click "Run".
-- ============================================================================

BEGIN;

-- 1. Environment & Project Safety Guard
-- Confirms that this database is indeed the PropNexa project before executing any purges.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'property_requirements'
    ) OR NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'properties'
    ) THEN
        RAISE EXCEPTION 'SAFETY GUARD TRIGGERED: This database does not match the PropNexa schema. Purge aborted.';
    END IF;
END $$;

-- 2. Truncate all public application tables in reverse dependency order
TRUNCATE TABLE 
    public.messages,
    public.conversations,
    public.offers,
    public.visit_bookings,
    public.visit_slots,
    public.recommendation_feedback,
    public.saved_searches,
    public.saved_properties,
    public.property_comparisons,
    public.property_reports,
    public.property_views,
    public.price_history,
    public.inquiries,
    public.maintenance_requests,
    public.notifications,
    public.audit_logs,
    public.application_documents,
    public.applications,
    public.verification_reviews,
    public.property_documents,
    public.property_images,
    public.property_requirements,
    public.properties,
    public.profiles
    CASCADE;

-- 3. Clean all authentication users and sessions from auth schema
-- (Cascades automatically to auth.identities, auth.sessions, auth.refresh_tokens)
DELETE FROM auth.users;

-- 4. Purge storage objects from PropNexa storage buckets
-- Removes uploaded title deeds, applicant documents, and property photos
DELETE FROM storage.objects 
WHERE bucket_id IN ('property-images', 'ownership-documents', 'tenant-documents');

-- 5. Enforce the Single Administrator Constraint at Database Level
-- A partial unique index guarantees that at most ONE record in public.profiles can have role = 'admin'
CREATE UNIQUE INDEX IF NOT EXISTS idx_single_admin 
    ON public.profiles ((role = 'admin')) 
    WHERE role = 'admin';

-- 6. Provide a Secure Administrator Bootstrap Stored Procedure
-- This function can only be executed when NO admin exists yet in the database.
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

    -- Check if an administrator already exists
    SELECT COUNT(*) INTO existing_admin_count 
    FROM public.profiles 
    WHERE role = 'admin';

    IF existing_admin_count > 0 THEN
        RAISE EXCEPTION 'Administrator account already established. System enforces exactly one platform administrator.';
    END IF;

    -- Look up target user by email
    SELECT id INTO target_user_id 
    FROM public.profiles 
    WHERE LOWER(email) = sanitized_email;

    IF target_user_id IS NULL THEN
        RAISE EXCEPTION 'User with email % was not found in profiles. Please register the user account first via /register.', admin_email;
    END IF;

    -- Promote the target user to admin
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

COMMIT;

-- ============================================================================
-- VERIFICATION QUERY: Run this to confirm all tables and storage are cleanly emptied
-- ============================================================================
SELECT 'profiles' AS target, COUNT(*) AS remaining_count FROM public.profiles
UNION ALL
SELECT 'properties', COUNT(*) FROM public.properties
UNION ALL
SELECT 'offers', COUNT(*) FROM public.offers
UNION ALL
SELECT 'conversations', COUNT(*) FROM public.conversations
UNION ALL
SELECT 'messages', COUNT(*) FROM public.messages
UNION ALL
SELECT 'visit_bookings', COUNT(*) FROM public.visit_bookings
UNION ALL
SELECT 'property_requirements', COUNT(*) FROM public.property_requirements
UNION ALL
SELECT 'auth.users', COUNT(*) FROM auth.users
UNION ALL
SELECT 'storage.objects', COUNT(*) FROM storage.objects WHERE bucket_id IN ('property-images', 'ownership-documents', 'tenant-documents');
