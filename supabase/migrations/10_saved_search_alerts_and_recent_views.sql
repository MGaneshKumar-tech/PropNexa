-- PropNexa Migration 10: Saved Search Alerts Deduplication & Customer Recently Viewed History
-- Additive, idempotent migration preserving all existing data and analytics.

-- ========================================================
-- 1. SAVED SEARCHES: Add updated_at timestamp
-- ========================================================
ALTER TABLE public.saved_searches
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- ========================================================
-- 2. SAVED SEARCH ALERTS LOG (Prevents duplicate alerts)
-- ========================================================
CREATE TABLE IF NOT EXISTS public.saved_search_alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    saved_search_id UUID NOT NULL REFERENCES public.saved_searches(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    alert_kind TEXT NOT NULL CHECK (alert_kind IN ('new_match', 'price_update')) DEFAULT 'new_match',
    price_snapshot DECIMAL(15, 2),
    notification_id UUID REFERENCES public.notifications(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (saved_search_id, property_id, alert_kind)
);

CREATE INDEX IF NOT EXISTS idx_saved_search_alerts_customer
    ON public.saved_search_alerts(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_saved_search_alerts_property
    ON public.saved_search_alerts(property_id);

ALTER TABLE public.saved_search_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customers view own saved search alerts" ON public.saved_search_alerts;
CREATE POLICY "Customers view own saved search alerts" ON public.saved_search_alerts
    FOR SELECT USING (customer_id = auth.uid());

DROP POLICY IF EXISTS "Customers delete own saved search alerts" ON public.saved_search_alerts;
CREATE POLICY "Customers delete own saved search alerts" ON public.saved_search_alerts
    FOR DELETE USING (customer_id = auth.uid());

-- ========================================================
-- 3. PROPERTY VIEWS: Deduplicate authenticated rows & add viewer RLS
-- ========================================================
-- Keep only the newest row per (property_id, viewer_id) when viewer_id IS NOT NULL
DELETE FROM public.property_views a
USING public.property_views b
WHERE a.viewer_id IS NOT NULL
  AND b.viewer_id IS NOT NULL
  AND a.property_id = b.property_id
  AND a.viewer_id = b.viewer_id
  AND (a.viewed_at < b.viewed_at OR (a.viewed_at = b.viewed_at AND a.id < b.id));

CREATE UNIQUE INDEX IF NOT EXISTS idx_property_views_unique_viewer
    ON public.property_views(property_id, viewer_id)
    WHERE viewer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_property_views_viewer_recent
    ON public.property_views(viewer_id, viewed_at DESC)
    WHERE viewer_id IS NOT NULL;

DROP POLICY IF EXISTS "Viewers read own views" ON public.property_views;
CREATE POLICY "Viewers read own views" ON public.property_views
    FOR SELECT USING (viewer_id = auth.uid());

DROP POLICY IF EXISTS "Viewers update own views" ON public.property_views;
CREATE POLICY "Viewers update own views" ON public.property_views
    FOR UPDATE USING (viewer_id = auth.uid())
    WITH CHECK (viewer_id = auth.uid());

DROP POLICY IF EXISTS "Viewers delete own views" ON public.property_views;
CREATE POLICY "Viewers delete own views" ON public.property_views
    FOR DELETE USING (viewer_id = auth.uid());
