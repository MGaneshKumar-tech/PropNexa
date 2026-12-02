-- ============================================================================
-- PropNexa Migration 08: Optional Property Specs, Video Media & Owner Publishing
-- Safe, additive, non-destructive, idempotent migration.
-- Preserves all existing records, tables, constraints, and RLS policies.
-- ============================================================================

-- 1. MAKE OPTIONAL PROPERTY SPECIFICATIONS TRULY NULLABLE
-- Prevents forcing fabricated fallback integers (e.g. 1000 sqft or 0 bedrooms)
-- when an owner omits optional dimensions or room counts.
ALTER TABLE public.properties
    ALTER COLUMN area_sqft DROP NOT NULL;

ALTER TABLE public.properties
    ALTER COLUMN bedrooms DROP DEFAULT;

ALTER TABLE public.properties
    ALTER COLUMN bathrooms DROP DEFAULT;

-- 2. ADD OPTIONAL OWNER-SUPPLIED SPECIFICATION COLUMNS
ALTER TABLE public.properties
    ADD COLUMN IF NOT EXISTS carpet_area INTEGER,
    ADD COLUMN IF NOT EXISTS floor_number INTEGER,
    ADD COLUMN IF NOT EXISTS total_floors INTEGER,
    ADD COLUMN IF NOT EXISTS furnishing TEXT CHECK (furnishing IN ('unfurnished', 'semi-furnished', 'fully-furnished')),
    ADD COLUMN IF NOT EXISTS balconies INTEGER,
    ADD COLUMN IF NOT EXISTS parking TEXT,
    ADD COLUMN IF NOT EXISTS building_age TEXT,
    ADD COLUMN IF NOT EXISTS landmark TEXT,
    ADD COLUMN IF NOT EXISTS monthly_maintenance DECIMAL(15, 2),
    ADD COLUMN IF NOT EXISTS is_negotiable BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS lease_duration TEXT;

-- 3. ADD MEDIA TYPE SUPPORT FOR PROPERTY GALLERY PHOTOS & VIDEOS
ALTER TABLE public.property_images
    ADD COLUMN IF NOT EXISTS media_type TEXT NOT NULL DEFAULT 'image'
    CHECK (media_type IN ('image', 'video'));

CREATE INDEX IF NOT EXISTS idx_property_images_property_order
    ON public.property_images (property_id, media_type, is_primary DESC, display_order ASC);

-- 4. ENABLE VIDEO UPLOADS & OWNER MEDIA CLEANUP IN SUPABASE STORAGE
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'storage') THEN
        UPDATE storage.buckets
        SET
            public = TRUE,
            file_size_limit = 26214400, -- 25 MB ceiling for photos and walkthrough videos
            allowed_mime_types = ARRAY[
                'image/jpeg',
                'image/png',
                'image/webp',
                'video/mp4',
                'video/webm',
                'video/quicktime'
            ]
        WHERE id = 'property-images';

        IF NOT EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'storage'
              AND tablename = 'objects'
              AND policyname = 'Owners delete own property media'
        ) THEN
            CREATE POLICY "Owners delete own property media"
                ON storage.objects FOR DELETE
                TO authenticated
                USING (
                    bucket_id = 'property-images'
                    AND (storage.foldername(name))[1] = auth.uid()::text
                );
        END IF;
    END IF;
END $$;

-- 5. REFINE PROPERTY STATUS TRANSITION TRIGGER
-- Keeps verification_stage = 'approved' strictly restricted to administrators,
-- while allowing verified owners to save drafts, publish, edit, pause, or close
-- their own non-rejected listings cleanly.
CREATE OR REPLACE FUNCTION public.check_property_status_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    current_user_role TEXT;
BEGIN
    IF auth.uid() IS NOT NULL THEN
        SELECT role INTO current_user_role FROM public.profiles WHERE id = auth.uid();

        IF current_user_role IS DISTINCT FROM 'admin' THEN
            -- Rule A: Strictly prohibit non-admins from self-approving verification stage
            IF NEW.verification_stage = 'approved' AND OLD.verification_stage IS DISTINCT FROM 'approved' THEN
                RAISE EXCEPTION 'Security Violation: Only system administrators can approve property verification.';
            END IF;

            -- Rule B: Prevent owners from overwriting rejected or admin-archived listings to published
            IF NEW.status = 'published' AND OLD.status IN ('rejected', 'archived') THEN
                RAISE EXCEPTION 'Security Violation: Rejected or archived listings require administrator review before republishing.';
            END IF;

            -- Prevent ownership transfer tampering
            IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
                RAISE EXCEPTION 'Security Violation: Property owner_id cannot be reassigned.';
            END IF;
        END IF;
    END IF;

    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_property_status_transition ON public.properties;
CREATE TRIGGER trg_check_property_status_transition
    BEFORE UPDATE ON public.properties
    FOR EACH ROW EXECUTE FUNCTION public.check_property_status_transition();
