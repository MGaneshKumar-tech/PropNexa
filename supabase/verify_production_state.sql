
-- ============================================================================
-- PROPNEXA: COMPLETE READ-ONLY PRODUCTION DATABASE AUDIT
-- Target Supabase Project: imqfxmxtietgxjurrxbc
-- READ ONLY: SELECT statements only
-- ============================================================================

-- 1. CONNECTION INFORMATION
SELECT
    '01_CONNECTION' AS audit_section,
    current_database() AS database_name,
    current_user AS connected_role,
    NOW() AS inspected_at;

-- 2. VERIFY ALL 24 EXPECTED TABLES
WITH expected_tables(table_name) AS (
    VALUES
    ('profiles'), ('properties'), ('property_images'),
    ('property_documents'), ('verification_reviews'),
    ('applications'), ('application_documents'), ('inquiries'),
    ('notifications'), ('saved_properties'),
    ('property_comparisons'), ('maintenance_requests'),
    ('audit_logs'), ('property_requirements'), ('saved_searches'),
    ('conversations'), ('messages'), ('offers'), ('visit_slots'),
    ('visit_bookings'), ('property_reports'), ('property_views'),
    ('price_history'), ('recommendation_feedback')
)
SELECT
    '02_TABLES' AS audit_section,
    e.table_name,
    CASE WHEN t.table_name IS NOT NULL THEN 'PASS' ELSE 'MISSING' END AS result,
    COALESCE(c.relrowsecurity, FALSE) AS rls_enabled,
    COALESCE((
        SELECT COUNT(*)
        FROM pg_policies p
        WHERE p.schemaname = 'public'
          AND p.tablename = e.table_name
    ), 0) AS policy_count
FROM expected_tables e
LEFT JOIN information_schema.tables t
    ON t.table_schema = 'public'
   AND t.table_name = e.table_name
LEFT JOIN pg_class c
    ON c.relname = e.table_name
   AND c.relnamespace = 'public'::regnamespace
ORDER BY e.table_name;

-- 3. VERIFY IMPORTANT COLUMNS
WITH expected_columns(table_name, column_name) AS (
    VALUES
    ('profiles', 'phone'),
    ('properties', 'locality'),
    ('properties', 'expires_at'),
    ('properties', 'show_offers_and_interests'),
    ('properties', 'is_demo'),
    ('offers', 'offer_amount'),
    ('offers', 'counter_amount'),
    ('offers', 'is_anonymous_consented')
)
SELECT
    '03_COLUMNS' AS audit_section,
    e.table_name,
    e.column_name,
    CASE WHEN c.column_name IS NOT NULL THEN 'PASS' ELSE 'MISSING' END AS result,
    c.data_type,
    c.is_nullable,
    c.column_default
FROM expected_columns e
LEFT JOIN information_schema.columns c
    ON c.table_schema = 'public'
   AND c.table_name = e.table_name
   AND c.column_name = e.column_name
ORDER BY e.table_name, e.column_name;

-- 4. VERIFY IMPORTANT FUNCTIONS
WITH expected_functions(function_name, signature) AS (
    VALUES
    ('handle_new_user', 'public.handle_new_user()'),
    ('check_property_status_transition', 'public.check_property_status_transition()'),
    ('check_application_status_transition', 'public.check_application_status_transition()'),
    ('protect_profile_role_escalation', 'public.protect_profile_role_escalation()'),
    ('check_application_submission', 'public.check_application_submission()'),
    ('promote_user_to_admin', 'public.promote_user_to_admin(text)'),
    ('check_visit_booking_overlap', 'public.check_visit_booking_overlap()'),
    ('track_property_price_change', 'public.track_property_price_change()'),
    ('get_public_property_transparency', 'public.get_public_property_transparency(uuid)'),
    ('bootstrap_admin', 'public.bootstrap_admin(text)')
)
SELECT
    '04_FUNCTIONS' AS audit_section,
    e.function_name,
    CASE WHEN p.oid IS NOT NULL THEN 'PASS' ELSE 'MISSING' END AS result,
    COALESCE(p.prosecdef, FALSE) AS security_definer,
    p.proconfig AS function_settings,
    CASE WHEN p.oid IS NOT NULL
        THEN has_function_privilege('anon', p.oid, 'EXECUTE')
        ELSE NULL END AS anon_can_execute,
    CASE WHEN p.oid IS NOT NULL
        THEN has_function_privilege('authenticated', p.oid, 'EXECUTE')
        ELSE NULL END AS authenticated_can_execute,
    CASE WHEN p.oid IS NOT NULL
        THEN has_function_privilege('service_role', p.oid, 'EXECUTE')
        ELSE NULL END AS service_role_can_execute
FROM expected_functions e
LEFT JOIN pg_proc p ON p.oid = to_regprocedure(e.signature)
ORDER BY e.function_name;

-- 5. VERIFY SECURITY OF REGISTRATION FUNCTION
SELECT
    '05_REGISTRATION_SECURITY' AS audit_section,
    p.proconfig AS function_settings,
    (pg_get_functiondef(p.oid) ~* 'ON CONFLICT \(id\) DO UPDATE')
        AS has_profile_upsert,
    (pg_get_functiondef(p.oid) ~* 'assigned_role')
        AS has_role_validation,
    (pg_get_functiondef(p.oid) ~* 'raw_user_meta_data')
        AS reads_registration_metadata
FROM pg_proc p
WHERE p.oid = to_regprocedure('public.handle_new_user()');

-- 6. VERIFY REQUIRED TRIGGERS
WITH expected_triggers(schema_name, table_name, trigger_name) AS (
    VALUES
    ('auth', 'users', 'on_auth_user_created'),
    ('public', 'profiles', 'trg_protect_profile_role_escalation'),
    ('public', 'properties', 'trg_check_property_status_transition'),
    ('public', 'properties', 'trg_track_property_price_change'),
    ('public', 'applications', 'trg_check_application_submission'),
    ('public', 'applications', 'trg_check_application_status_transition'),
    ('public', 'visit_bookings', 'trg_check_visit_booking_overlap')
)
SELECT
    '06_TRIGGERS' AS audit_section,
    e.schema_name || '.' || e.table_name AS target_table,
    e.trigger_name,
    CASE WHEN t.tgname IS NOT NULL THEN 'PASS' ELSE 'MISSING' END AS result,
    t.tgenabled AS trigger_mode,
    p.proname AS trigger_function
FROM expected_triggers e
LEFT JOIN pg_namespace n ON n.nspname = e.schema_name
LEFT JOIN pg_class c
    ON c.relnamespace = n.oid AND c.relname = e.table_name
LEFT JOIN pg_trigger t
    ON t.tgrelid = c.oid
   AND t.tgname = e.trigger_name
   AND NOT t.tgisinternal
LEFT JOIN pg_proc p ON p.oid = t.tgfoid
ORDER BY e.schema_name, e.table_name;

-- 7. VERIFY IMPORTANT INDEXES
WITH expected_indexes(index_name) AS (
    VALUES
    ('idx_single_admin'),
    ('idx_offers_property_public_transparency'),
    ('idx_rec_feedback_customer'),
    ('idx_visit_bookings_owner')
)
SELECT
    '07_INDEXES' AS audit_section,
    e.index_name,
    CASE WHEN i.indexname IS NOT NULL THEN 'PASS' ELSE 'MISSING' END AS result,
    i.tablename,
    i.indexdef
FROM expected_indexes e
LEFT JOIN pg_indexes i
    ON i.schemaname = 'public'
   AND i.indexname = e.index_name
ORDER BY e.index_name;

-- 8. VERIFY PROPERTY STATUS CONSTRAINTS
SELECT
    '08_PROPERTY_CONSTRAINTS' AS audit_section,
    conname AS constraint_name,
    pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid = 'public.properties'::regclass
  AND contype = 'c'
ORDER BY conname;

-- 9. VERIFY PUBLIC RLS POLICIES
SELECT
    '09_PUBLIC_POLICIES' AS audit_section,
    tablename,
    policyname,
    cmd,
    roles,
    qual,
    with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 10. VERIFY STORAGE BUCKETS
SELECT
    '10_STORAGE_BUCKETS' AS audit_section,
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
FROM storage.buckets
WHERE id IN (
    'property-images',
    'ownership-documents',
    'tenant-documents'
)
ORDER BY id;

-- 11. VERIFY STORAGE RLS POLICIES
SELECT
    '11_STORAGE_POLICIES' AS audit_section,
    policyname,
    cmd,
    roles,
    qual,
    with_check
FROM pg_policies
WHERE schemaname = 'storage'
  AND tablename = 'objects'
ORDER BY policyname, cmd;

-- 12. VERIFY ADMIN OWNERSHIP DOCUMENT ACCESS POLICY
SELECT
    '12_ADMIN_STORAGE_ACCESS' AS audit_section,
    EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'storage'
          AND tablename = 'objects'
          AND policyname = 'Admins view ownership docs'
          AND cmd = 'SELECT'
          AND roles @> ARRAY['authenticated']::name[]
          AND COALESCE(qual, '') ILIKE '%ownership-documents%'
          AND COALESCE(qual, '') ILIKE '%admin%'
    ) AS admin_policy_exists;

-- 13. VERIFY VISIT SCHEDULING FUNCTION DEFINITION
SELECT
    '13_VISIT_RULE' AS audit_section,
    pg_get_functiondef(
        to_regprocedure('public.check_visit_booking_overlap()')
    ) AS function_definition
WHERE to_regprocedure('public.check_visit_booking_overlap()') IS NOT NULL;

-- ============================================================================
-- END OF READ-ONLY AUDIT
-- ============================================================================
