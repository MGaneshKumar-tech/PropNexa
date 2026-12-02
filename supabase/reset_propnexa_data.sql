-- ============================================================================
-- PROPNEXA: FINAL SAFE DATABASE RESET & FRESH START SCRIPT
-- ============================================================================
-- Target Supabase Project Reference: imqfxmxtietgxjurrxbc
-- Target Supabase Project URL:       https://imqfxmxtietgxjurrxbc.supabase.co
--
-- DESIGN PRINCIPLES & SAFETY GUARANTEES:
--   1. NO DROP TABLE, NO DROP SCHEMA, NO TRUNCATE ... CASCADE.
--   2. Uses exact topological leaf-to-root DELETE order across all 24 public
--      application tables, followed by DELETE FROM auth.users.
--   3. Preserves ALL tables, columns, primary keys, foreign keys, functions,
--      triggers, indexes, RLS policies, migrations, and storage buckets.
--   4. Does NOT directly delete from storage.objects via SQL; verifies that
--      the 3 PropNexa storage buckets exist and are already empty.
--   5. Verifies core tables, functions, buckets, and project identity before
--      executing any DELETE statement inside an atomic transaction.
--   6. Creates single-admin constraint (idx_single_admin) and hardened
--      public.bootstrap_admin(TEXT) RPC compatible with /api/admin/bootstrap.
--
-- HOW TO RUN IN SUPABASE DASHBOARD -> SQL EDITOR:
--   1. Confirm URL shows project ref: imqfxmxtietgxjurrxbc
--   2. Run SECTION 1 first (highlight lines & click Run) to inspect current rows.
--   3. Review output, then run SECTION 2 (BEGIN ... COMMIT).
--   4. Run SECTION 3 to verify clean post-reset state.
-- ============================================================================


-- ============================================================================
-- SECTION 1: READ-ONLY PRE-RESET CHECKS
-- ============================================================================
SELECT
    current_database() AS connected_database,
    (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public') AS public_table_count,
    (SELECT COUNT(*) FROM auth.users) AS existing_auth_users,
    (SELECT COUNT(*) FROM public.profiles WHERE role = 'admin') AS existing_admins,
    (SELECT COUNT(*) FROM public.properties) AS existing_properties,
    (SELECT COUNT(*) FROM storage.objects WHERE bucket_id IN ('property-images', 'ownership-documents', 'tenant-documents')) AS existing_storage_objects;

SELECT 'auth.users' AS entity, COUNT(*) AS row_count FROM auth.users
UNION ALL SELECT 'public.profiles', COUNT(*) FROM public.profiles
UNION ALL SELECT 'public.properties', COUNT(*) FROM public.properties
UNION ALL SELECT 'public.property_images', COUNT(*) FROM public.property_images
UNION ALL SELECT 'public.property_documents', COUNT(*) FROM public.property_documents
UNION ALL SELECT 'public.verification_reviews', COUNT(*) FROM public.verification_reviews
UNION ALL SELECT 'public.property_requirements', COUNT(*) FROM public.property_requirements
UNION ALL SELECT 'public.saved_searches', COUNT(*) FROM public.saved_searches
UNION ALL SELECT 'public.saved_properties', COUNT(*) FROM public.saved_properties
UNION ALL SELECT 'public.property_comparisons', COUNT(*) FROM public.property_comparisons
UNION ALL SELECT 'public.property_reports', COUNT(*) FROM public.property_reports
UNION ALL SELECT 'public.property_views', COUNT(*) FROM public.property_views
UNION ALL SELECT 'public.price_history', COUNT(*) FROM public.price_history
UNION ALL SELECT 'public.conversations', COUNT(*) FROM public.conversations
UNION ALL SELECT 'public.messages', COUNT(*) FROM public.messages
UNION ALL SELECT 'public.offers', COUNT(*) FROM public.offers
UNION ALL SELECT 'public.visit_slots', COUNT(*) FROM public.visit_slots
UNION ALL SELECT 'public.visit_bookings', COUNT(*) FROM public.visit_bookings
UNION ALL SELECT 'public.inquiries', COUNT(*) FROM public.inquiries
UNION ALL SELECT 'public.notifications', COUNT(*) FROM public.notifications
UNION ALL SELECT 'public.maintenance_requests', COUNT(*) FROM public.maintenance_requests
UNION ALL SELECT 'public.applications', COUNT(*) FROM public.applications
UNION ALL SELECT 'public.application_documents', COUNT(*) FROM public.application_documents
UNION ALL SELECT 'public.recommendation_feedback', COUNT(*) FROM public.recommendation_feedback
UNION ALL SELECT 'public.audit_logs', COUNT(*) FROM public.audit_logs;

SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id IN ('property-images', 'ownership-documents', 'tenant-documents')
ORDER BY id;

SELECT p.proname AS function_name
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN (
      'handle_new_user',
      'protect_profile_role_escalation',
      'check_visit_booking_overlap',
      'track_property_price_change',
      'get_public_property_transparency',
      'bootstrap_admin',
      'promote_user_to_admin'
  )
ORDER BY p.proname;


-- ============================================================================
-- SECTION 2: TRANSACTIONAL RESET (LEAF-TO-ROOT DELETE + HARDENED BOOTSTRAP RPC)
-- ============================================================================
BEGIN;

-- ----------------------------------------------------------------------------
-- 2.1 Pre-Flight Identity, Schema & Storage Guard
-- LIMITATION NOTE:
--   Hosted Supabase PostgreSQL SQL Editor sessions do not expose the external
--   project ref ('imqfxmxtietgxjurrxbc') as a built-in default GUC unless
--   configured via custom settings, and `current_database() = 'postgres'` is
--   only a basic database-name sanity check (it does NOT independently prove
--   which Supabase project you are connected to). Always visually verify the
--   Supabase Dashboard project selector shows `imqfxmxtietgxjurrxbc` before
--   executing. This guard:
--     1. Checks app.settings.project_ref / supabase.project_ref if present.
--     2. Verifies current_database() = 'postgres' (basic sanity check only).
--     3. Verifies all 24 PropNexa public tables exist.
--     4. Verifies core PropNexa trigger functions exist.
--     5. Verifies all 3 PropNexa storage buckets exist and contain 0 objects.
--     6. Verifies no unexpected external FK references any of the 24 reset tables.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    v_expected_tables TEXT[] := ARRAY[
        'profiles', 'properties', 'property_images', 'property_documents',
        'verification_reviews', 'applications', 'application_documents',
        'inquiries', 'notifications', 'saved_properties', 'property_comparisons',
        'maintenance_requests', 'audit_logs', 'property_requirements',
        'saved_searches', 'conversations', 'messages', 'offers',
        'visit_slots', 'visit_bookings', 'property_reports', 'property_views',
        'price_history', 'recommendation_feedback'
    ];
    v_missing_tables TEXT[];
    v_missing_functions TEXT[];
    v_external_fks TEXT[];
    v_storage_count BIGINT;
    v_bucket_count INTEGER;
    v_setting_ref TEXT;
BEGIN
    IF current_database() IS DISTINCT FROM 'postgres' THEN
        RAISE EXCEPTION 'SAFETY GUARD ABORTED: Expected database "postgres", found "%".', current_database();
    END IF;

    v_setting_ref := NULLIF(COALESCE(
        current_setting('app.settings.project_ref', true),
        current_setting('supabase.project_ref', true),
        ''
    ), '');
    IF v_setting_ref IS NOT NULL AND v_setting_ref IS DISTINCT FROM 'imqfxmxtietgxjurrxbc' THEN
        RAISE EXCEPTION 'SAFETY GUARD ABORTED: Connected project ref "%" does not match "imqfxmxtietgxjurrxbc".', v_setting_ref;
    END IF;

    -- Verify all 24 expected PropNexa public tables exist
    SELECT ARRAY_AGG(t) INTO v_missing_tables
    FROM UNNEST(v_expected_tables) AS t
    WHERE NOT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = t
    );

    IF v_missing_tables IS NOT NULL AND array_length(v_missing_tables, 1) > 0 THEN
        RAISE EXCEPTION 'SAFETY GUARD ABORTED: Missing expected PropNexa tables: %', array_to_string(v_missing_tables, ', ');
    END IF;

    -- Verify core PropNexa trigger functions from Migrations 01-05 exist
    SELECT ARRAY_AGG(fn) INTO v_missing_functions
    FROM UNNEST(ARRAY[
        'handle_new_user',
        'protect_profile_role_escalation',
        'check_visit_booking_overlap',
        'track_property_price_change'
    ]) AS fn
    WHERE NOT EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proname = fn
    );

    IF v_missing_functions IS NOT NULL AND array_length(v_missing_functions, 1) > 0 THEN
        RAISE EXCEPTION 'SAFETY GUARD ABORTED: Missing expected PropNexa functions: %', array_to_string(v_missing_functions, ', ');
    END IF;

    -- Verify no unexpected external tables reference the exact 24 public tables being reset
    SELECT ARRAY_AGG(DISTINCT child_ns.nspname || '.' || child_cls.relname) INTO v_external_fks
    FROM pg_catalog.pg_constraint con
    JOIN pg_catalog.pg_class child_cls ON child_cls.oid = con.conrelid
    JOIN pg_catalog.pg_namespace child_ns ON child_ns.oid = child_cls.relnamespace
    JOIN pg_catalog.pg_class parent_cls ON parent_cls.oid = con.confrelid
    JOIN pg_catalog.pg_namespace parent_ns ON parent_ns.oid = parent_cls.relnamespace
    WHERE con.contype = 'f'
      AND parent_ns.nspname = 'public'
      AND parent_cls.relname = ANY(v_expected_tables)
      AND NOT (child_ns.nspname = 'public' AND child_cls.relname = ANY(v_expected_tables));

    IF v_external_fks IS NOT NULL AND array_length(v_external_fks, 1) > 0 THEN
        RAISE EXCEPTION 'SAFETY GUARD ABORTED: Unexpected tables reference public PropNexa tables: %', array_to_string(v_external_fks, ', ');
    END IF;

    -- Verify all 3 storage buckets exist and are already empty (no SQL DELETE on storage.objects)
    SELECT COUNT(*) INTO v_bucket_count
    FROM storage.buckets
    WHERE id IN ('property-images', 'ownership-documents', 'tenant-documents');

    IF v_bucket_count < 3 THEN
        RAISE EXCEPTION 'SAFETY GUARD ABORTED: Expected 3 PropNexa storage buckets, found %.', v_bucket_count;
    END IF;

    SELECT COUNT(*) INTO v_storage_count
    FROM storage.objects
    WHERE bucket_id IN ('property-images', 'ownership-documents', 'tenant-documents');

    IF v_storage_count > 0 THEN
        RAISE EXCEPTION 'SAFETY GUARD ABORTED: % object(s) remain in storage buckets. Empty buckets in Supabase Storage UI first.', v_storage_count;
    END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2.2 Precise Topological Leaf-to-Root Deletion Across All 24 Public Tables
-- (NO DROP TABLE, NO DROP SCHEMA, NO TRUNCATE ... CASCADE)
-- ----------------------------------------------------------------------------

-- Tier 1: Leaf tables referencing conversations, applications, or visit_slots
DELETE FROM public.messages;
DELETE FROM public.application_documents;
DELETE FROM public.visit_bookings;

-- Tier 2: Child tables referencing properties and/or profiles
DELETE FROM public.conversations;
DELETE FROM public.visit_slots;
DELETE FROM public.applications;
DELETE FROM public.offers;
DELETE FROM public.recommendation_feedback;
DELETE FROM public.saved_searches;
DELETE FROM public.saved_properties;
DELETE FROM public.property_comparisons;
DELETE FROM public.property_reports;
DELETE FROM public.property_views;
DELETE FROM public.price_history;
DELETE FROM public.inquiries;
DELETE FROM public.maintenance_requests;
DELETE FROM public.notifications;
DELETE FROM public.audit_logs;
DELETE FROM public.verification_reviews;
DELETE FROM public.property_documents;
DELETE FROM public.property_images;
DELETE FROM public.property_requirements;

-- Tier 3: Parent property records (referencing profiles)
DELETE FROM public.properties;

-- Tier 4: User profiles (referencing auth.users)
DELETE FROM public.profiles;

-- ----------------------------------------------------------------------------
-- 2.3 Safe Purge of Old Application Auth Users
-- Cascades cleanly via Supabase Auth foreign keys:
--   identities, mfa_factors, mfa_recovery_code_sets, oauth_authorizations,
--   oauth_consents, one_time_tokens, sessions, webauthn_challenges,
--   webauthn_credentials (and sets scim_users NULL).
-- ----------------------------------------------------------------------------
DELETE FROM auth.users;

-- ----------------------------------------------------------------------------
-- 2.4 Single Administrator Constraint & Hardened bootstrap_admin(TEXT) RPC
-- ----------------------------------------------------------------------------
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
    -- Transaction-level advisory lock prevents concurrent race conditions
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
        RAISE EXCEPTION 'User with email % was not found in profiles. Please register the user account first via /register.', admin_email;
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

-- Restrict legacy promote_user_to_admin(TEXT) if present with exact signature
DO $$
BEGIN
    IF to_regprocedure('public.promote_user_to_admin(text)') IS NOT NULL THEN
        REVOKE ALL ON FUNCTION public.promote_user_to_admin(TEXT) FROM PUBLIC;
        REVOKE EXECUTE ON FUNCTION public.promote_user_to_admin(TEXT) FROM anon, authenticated;
        GRANT EXECUTE ON FUNCTION public.promote_user_to_admin(TEXT) TO service_role, postgres;
    END IF;
END $$;

COMMIT;


-- ============================================================================
-- SECTION 3: POST-RESET VERIFICATION (READ-ONLY)
-- ============================================================================
SELECT 'auth.users' AS target, COUNT(*) AS remaining_count FROM auth.users
UNION ALL SELECT 'public.profiles', COUNT(*) FROM public.profiles
UNION ALL SELECT 'public.properties', COUNT(*) FROM public.properties
UNION ALL SELECT 'public.property_images', COUNT(*) FROM public.property_images
UNION ALL SELECT 'public.property_documents', COUNT(*) FROM public.property_documents
UNION ALL SELECT 'public.verification_reviews', COUNT(*) FROM public.verification_reviews
UNION ALL SELECT 'public.property_requirements', COUNT(*) FROM public.property_requirements
UNION ALL SELECT 'public.saved_searches', COUNT(*) FROM public.saved_searches
UNION ALL SELECT 'public.saved_properties', COUNT(*) FROM public.saved_properties
UNION ALL SELECT 'public.property_comparisons', COUNT(*) FROM public.property_comparisons
UNION ALL SELECT 'public.property_reports', COUNT(*) FROM public.property_reports
UNION ALL SELECT 'public.property_views', COUNT(*) FROM public.property_views
UNION ALL SELECT 'public.price_history', COUNT(*) FROM public.price_history
UNION ALL SELECT 'public.conversations', COUNT(*) FROM public.conversations
UNION ALL SELECT 'public.messages', COUNT(*) FROM public.messages
UNION ALL SELECT 'public.offers', COUNT(*) FROM public.offers
UNION ALL SELECT 'public.visit_slots', COUNT(*) FROM public.visit_slots
UNION ALL SELECT 'public.visit_bookings', COUNT(*) FROM public.visit_bookings
UNION ALL SELECT 'public.inquiries', COUNT(*) FROM public.inquiries
UNION ALL SELECT 'public.notifications', COUNT(*) FROM public.notifications
UNION ALL SELECT 'public.maintenance_requests', COUNT(*) FROM public.maintenance_requests
UNION ALL SELECT 'public.applications', COUNT(*) FROM public.applications
UNION ALL SELECT 'public.application_documents', COUNT(*) FROM public.application_documents
UNION ALL SELECT 'public.recommendation_feedback', COUNT(*) FROM public.recommendation_feedback
UNION ALL SELECT 'public.audit_logs', COUNT(*) FROM public.audit_logs
UNION ALL SELECT 'storage.objects (propnexa buckets)', COUNT(*) FROM storage.objects
    WHERE bucket_id IN ('property-images', 'ownership-documents', 'tenant-documents');

-- Verify schema objects, single-admin index, bootstrap RPC privileges & buckets preserved
SELECT
    (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public') AS public_tables_preserved,
    (SELECT COUNT(*) FROM pg_policies WHERE schemaname = 'public') AS rls_policies_preserved,
    (SELECT COUNT(*) FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'idx_single_admin') AS single_admin_index_active,
    (SELECT COUNT(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'bootstrap_admin') AS bootstrap_rpc_ready,
    (SELECT COUNT(*) FROM storage.buckets WHERE id IN ('property-images', 'ownership-documents', 'tenant-documents')) AS storage_buckets_preserved;
