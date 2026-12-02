-- ========================================================
-- PROPNEXA MIGRATION 05: RECOMMENDATION FEEDBACK & 3-HOUR OWNER SCHEDULING RULE
-- Dependencies: Migration 01 (profiles, properties), Migration 04 (visit_bookings)
-- ========================================================

-- 1. RECOMMENDATION FEEDBACK TABLE
CREATE TABLE IF NOT EXISTS public.recommendation_feedback (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    recommendation_score NUMERIC(5,2),
    is_relevant BOOLEAN NOT NULL,
    unmatched_reason TEXT CHECK (unmatched_reason IN ('location_unsuitable', 'price_too_high', 'property_type_unsuitable', 'facilities_missing', 'other')),
    feedback_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rec_feedback_customer ON public.recommendation_feedback(customer_id);
CREATE INDEX IF NOT EXISTS idx_rec_feedback_property ON public.recommendation_feedback(property_id);
CREATE INDEX IF NOT EXISTS idx_rec_feedback_relevant ON public.recommendation_feedback(is_relevant);
CREATE INDEX IF NOT EXISTS idx_rec_feedback_reason ON public.recommendation_feedback(unmatched_reason);

ALTER TABLE public.recommendation_feedback ENABLE ROW LEVEL SECURITY;

-- RLS: Customer can insert and view their own feedback only
DROP POLICY IF EXISTS "Customers can insert own recommendation feedback" ON public.recommendation_feedback;
CREATE POLICY "Customers can insert own recommendation feedback"
    ON public.recommendation_feedback FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = customer_id);

DROP POLICY IF EXISTS "Customers can read own recommendation feedback" ON public.recommendation_feedback;
CREATE POLICY "Customers can read own recommendation feedback"
    ON public.recommendation_feedback FOR SELECT
    TO authenticated
    USING (auth.uid() = customer_id);

-- RLS: Admins can read all recommendation feedback for analytics
DROP POLICY IF EXISTS "Admins can read all recommendation feedback" ON public.recommendation_feedback;
CREATE POLICY "Admins can read all recommendation feedback"
    ON public.recommendation_feedback FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

-- 2. ENHANCED CONCURRENCY-SAFE VISIT BOOKING TRIGGER (WITH 3-HOUR OWNER BUFFER)
-- Validates owner_id against properties.owner_id, serializes per-owner bookings
-- via transaction advisory lock, checks same-property interval overlap, and enforces
-- the 3-hour (180-minute) owner-wide start-time buffer per Asia/Kolkata calendar date.
CREATE OR REPLACE FUNCTION public.check_visit_booking_overlap()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_property_owner_id UUID;
    v_acting_role TEXT;
    conflict_count INTEGER;
BEGIN
    IF TG_OP = 'UPDATE' AND auth.uid() IS NOT NULL THEN
        SELECT role INTO v_acting_role FROM public.profiles WHERE id = auth.uid();
        IF v_acting_role IS DISTINCT FROM 'admin' THEN
            IF NEW.property_id IS DISTINCT FROM OLD.property_id
               OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
               OR NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
                RAISE EXCEPTION 'Security Violation: Visit booking property, customer, and owner cannot be changed after creation.';
            END IF;
        END IF;
    END IF;

    -- Verify owner_id strictly matches the property's actual owner
    SELECT owner_id INTO v_property_owner_id
    FROM public.properties
    WHERE id = NEW.property_id;

    IF v_property_owner_id IS NULL THEN
        RAISE EXCEPTION 'Booking validation failed: Property not found.';
    END IF;

    IF NEW.owner_id IS DISTINCT FROM v_property_owner_id THEN
        RAISE EXCEPTION 'Booking validation failed: owner_id must match the actual property owner.';
    END IF;

    IF NEW.customer_id = v_property_owner_id THEN
        RAISE EXCEPTION 'Booking validation failed: Property owners cannot book customer visits for their own property.';
    END IF;

    -- Applied only to active/scheduled booking states ('pending', 'confirmed', 'rescheduled')
    -- Cancelled, rejected, and completed bookings skip conflict checks and release the slot.
    IF NEW.status IN ('pending', 'confirmed', 'rescheduled') THEN
        -- Concurrency guard: Serialize concurrent booking validations per owner
        PERFORM pg_advisory_xact_lock(hashtext('visit_owner_' || v_property_owner_id::text));

        -- Check 1: Same property interval overlap (StartA < EndB AND StartB < EndA)
        SELECT COUNT(*) INTO conflict_count
        FROM public.visit_bookings
        WHERE property_id = NEW.property_id
          AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
          AND status IN ('pending', 'confirmed', 'rescheduled')
          AND start_time < NEW.end_time
          AND end_time > NEW.start_time;

        IF conflict_count > 0 THEN
            RAISE EXCEPTION 'Booking conflict detected: The requested visit interval (% to %) overlaps with an existing scheduled visit for this property.', NEW.start_time, NEW.end_time;
        END IF;

        -- Check 2: Owner-Wide 3-Hour Scheduling Buffer Rule (across all owner properties)
        -- Two active appointments on the same Asia/Kolkata date require >= 180 minutes (10,800 seconds) between start times.
        SELECT COUNT(*) INTO conflict_count
        FROM public.visit_bookings
        WHERE owner_id = v_property_owner_id
          AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
          AND status IN ('pending', 'confirmed', 'rescheduled')
          AND (start_time AT TIME ZONE 'Asia/Kolkata')::DATE = (NEW.start_time AT TIME ZONE 'Asia/Kolkata')::DATE
          AND ABS(EXTRACT(EPOCH FROM (NEW.start_time - start_time))) < 10800;

        IF conflict_count > 0 THEN
            RAISE EXCEPTION 'Three-hour buffer conflict: This owner already has an appointment within 3 hours on this date. Appointments for the same owner require at least a 3-hour buffer between start times.';
        END IF;
    END IF;

    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- Re-attach trigger idempotently
DROP TRIGGER IF EXISTS trg_check_visit_booking_overlap ON public.visit_bookings;
CREATE TRIGGER trg_check_visit_booking_overlap
    BEFORE INSERT OR UPDATE ON public.visit_bookings
    FOR EACH ROW EXECUTE FUNCTION public.check_visit_booking_overlap();
