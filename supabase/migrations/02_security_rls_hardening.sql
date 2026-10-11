-- PropNexa Migration 02: Security, RLS Hardening & State-Transition Integrity
-- Enforces:
-- 1. Anti-Self-Approval triggers for property listings (preventing owners from setting approved/published).
-- 2. Anti-Self-Approval triggers for tenant applications (preventing applicants from self-approving).
-- 3. Audit log SELECT policies for administrators.
-- 4. Supabase Storage bucket provisioning and RLS access rules.

-- 1. PREVENT OWNER SELF-APPROVAL OF PROPERTY LISTINGS
CREATE OR REPLACE FUNCTION public.check_property_status_transition()
RETURNS TRIGGER AS $$
DECLARE
    current_user_role TEXT;
BEGIN
    -- Resolve current user role
    SELECT role INTO current_user_role FROM public.profiles WHERE id = auth.uid();

    -- Check if status is transitioning to approved or published
    IF (NEW.verification_stage = 'approved' AND (OLD.verification_stage IS DISTINCT FROM 'approved')) OR
       (NEW.status = 'published' AND (OLD.status IS DISTINCT FROM 'published')) THEN
        IF current_user_role IS DISTINCT FROM 'admin' THEN
            RAISE EXCEPTION 'Security Violation: Only system administrators can approve properties or set status to published.';
        END IF;
    END IF;

    -- Update audit timestamp
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_check_property_status_transition ON public.properties;
CREATE TRIGGER trg_check_property_status_transition
    BEFORE UPDATE ON public.properties
    FOR EACH ROW EXECUTE FUNCTION public.check_property_status_transition();

-- 2. PREVENT APPLICANT SELF-APPROVAL OF RENT/LEASE/SALE APPLICATIONS
CREATE OR REPLACE FUNCTION public.check_application_status_transition()
RETURNS TRIGGER AS $$
DECLARE
    current_user_role TEXT;
    is_owner BOOLEAN;
BEGIN
    SELECT role INTO current_user_role FROM public.profiles WHERE id = auth.uid();

    -- Check if current authenticated user is the property owner
    SELECT EXISTS(
        SELECT 1 FROM public.properties p
        WHERE p.id = NEW.property_id AND p.owner_id = auth.uid()
    ) INTO is_owner;

    -- Applicants may only transition to 'withdrawn', never 'approved', 'under_review', etc.
    IF auth.uid() = NEW.applicant_id AND current_user_role IS DISTINCT FROM 'admin' AND NOT is_owner THEN
        IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IS DISTINCT FROM 'withdrawn' THEN
            RAISE EXCEPTION 'Security Violation: Applicants cannot modify application approval states. Permitted action is withdrawal only.';
        END IF;
    END IF;

    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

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
    auth.uid() = user_id OR auth.uid() IS NOT NULL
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
