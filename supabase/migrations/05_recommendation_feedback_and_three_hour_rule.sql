-- ========================================================
-- PROPNEXA MIGRATION 05: RECOMMENDATION FEEDBACK & 3-HOUR OWNER SCHEDULING RULE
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

-- RLS: Customer can insert and view their own feedback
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
CREATE OR REPLACE FUNCTION public.check_visit_booking_overlap()
RETURNS TRIGGER 
LANGUAGE plpgsql 
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    conflict_count INTEGER;
BEGIN
    -- Applied only to active booking states ('pending', 'confirmed')
    IF NEW.status IN ('pending', 'confirmed') THEN
        -- Concurrency guard: Serialize concurrent booking validations per owner
        IF NEW.owner_id IS NOT NULL THEN
            PERFORM pg_advisory_xact_lock(hashtext('visit_owner_' || NEW.owner_id::text));
        END IF;

        -- Check 1: Same property interval overlap (StartA < EndB AND StartB < EndA)
        SELECT COUNT(*) INTO conflict_count
        FROM public.visit_bookings
        WHERE property_id = NEW.property_id
          AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
          AND status IN ('pending', 'confirmed')
          AND start_time < NEW.end_time
          AND end_time > NEW.start_time;

        IF conflict_count > 0 THEN
            RAISE EXCEPTION 'Booking conflict detected: The requested visit interval (% to %) overlaps with an existing scheduled visit for this property.', NEW.start_time, NEW.end_time;
        END IF;

        -- Check 2: Owner-Wide 3-Hour Scheduling Buffer Rule
        -- For the same owner, two visit appointments on the same date must have at least 3 hours (10,800 seconds) between scheduled start times.
        SELECT COUNT(*) INTO conflict_count
        FROM public.visit_bookings
        WHERE owner_id = NEW.owner_id
          AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
          AND status IN ('pending', 'confirmed')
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

-- Re-attach trigger
DROP TRIGGER IF EXISTS trg_check_visit_booking_overlap ON public.visit_bookings;
CREATE TRIGGER trg_check_visit_booking_overlap
    BEFORE INSERT OR UPDATE ON public.visit_bookings
    FOR EACH ROW EXECUTE FUNCTION public.check_visit_booking_overlap();
