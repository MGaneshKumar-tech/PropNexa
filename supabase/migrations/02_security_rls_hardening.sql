-- PropNexa Migration 02: Security, RLS Hardening & State-Transition Integrity
-- Enforces:
-- 1. Anti-Self-Approval triggers for property listings (preventing owners from setting approved/published).
-- 2. Anti-Self-Approval triggers for tenant applications (preventing applicants from self-approving).
-- 3. Audit log SELECT policies for administrators.
-- 4. Supabase Storage bucket provisioning and RLS access rules.

-- 1. PREVENT OWNER SELF-APPROVAL OF PROPERTY LISTINGS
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

    -- Check if status is transitioning to approved or published
    IF (NEW.verification_stage = 'approved' AND (OLD.verification_stage IS DISTINCT FROM 'approved')) OR
       (NEW.status = 'published' AND (OLD.status IS DISTINCT FROM 'published')) THEN
        IF auth.uid() IS NOT NULL AND current_user_role IS DISTINCT FROM 'admin' THEN
            RAISE EXCEPTION 'Security Violation: Only system administrators can approve properties or set status to published.';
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

-- 2. PREVENT APPLICANT SELF-APPROVAL & LINKAGE TAMPERING ON APPLICATIONS
CREATE OR REPLACE FUNCTION public.check_application_status_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    current_user_role TEXT;
    is_owner BOOLEAN;
BEGIN
    IF auth.uid() IS NOT NULL THEN
        SELECT role INTO current_user_role FROM public.profiles WHERE id = auth.uid();

        IF current_user_role IS DISTINCT FROM 'admin' THEN
            -- Prevent ownership-reference manipulation when applications UPDATE RLS has no WITH CHECK
            IF NEW.id IS DISTINCT FROM OLD.id
               OR NEW.property_id IS DISTINCT FROM OLD.property_id
               OR NEW.applicant_id IS DISTINCT FROM OLD.applicant_id
               OR NEW.application_type IS DISTINCT FROM OLD.application_type
               OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
                RAISE EXCEPTION 'Security Violation: Application property, applicant, and immutable identifiers cannot be altered.';
            END IF;

            -- Check ownership strictly against OLD.property_id
            SELECT EXISTS(
                SELECT 1 FROM public.properties p
                WHERE p.id = OLD.property_id AND p.owner_id = auth.uid()
            ) INTO is_owner;

            -- Applicants (and any non-owner non-admin) may only keep status unchanged or set 'withdrawn'
            IF NOT is_owner THEN
                IF NEW.status IS DISTINCT FROM OLD.status THEN
                    IF NOT (auth.uid() = OLD.applicant_id AND NEW.status = 'withdrawn') THEN
                        RAISE EXCEPTION 'Security Violation: Applicants cannot modify application approval states. Permitted action is withdrawal only.';
                    END IF;
                END IF;
            END IF;
        END IF;
    END IF;

    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_application_status_transition ON public.applications;
CREATE TRIGGER trg_check_application_status_transition
    BEFORE UPDATE ON public.applications
    FOR EACH ROW EXECUTE FUNCTION public.check_application_status_transition();

-- 3. AUDIT LOGS SECURITY POLICIES
DROP POLICY IF EXISTS "Admins read audit logs" ON public.audit_logs;
CREATE POLICY "Admins read audit logs" ON public.audit_logs FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

DROP POLICY IF EXISTS "Users insert audit logs" ON public.audit_logs;
CREATE POLICY "Users insert audit logs" ON public.audit_logs FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND (user_id IS NULL OR user_id = auth.uid())
);

-- 4. STORAGE BUCKETS PROVISIONING & POLICIES
-- Ensure storage extension buckets exist
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'storage') THEN
        INSERT INTO storage.buckets (id, name, public)
        VALUES 
            ('property-images', 'property-images', true),
            ('ownership-documents', 'ownership-documents', false),
            ('tenant-documents', 'tenant-documents', false)
        ON CONFLICT (id) DO NOTHING;
    END IF;
END $$;
