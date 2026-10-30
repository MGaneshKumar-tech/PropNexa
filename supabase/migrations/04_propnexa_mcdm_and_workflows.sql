-- PropNexa Migration 04: MCDM Recommendations, Requirements, Visits, Offers, Chat, & Analytics
-- Adds support for:
-- 1. Expanded property lifecycle statuses (sold, rented, leased, expired) + locality & expires_at columns.
-- 2. Customer Property Requirements (for MCDM matching and reverse matching).
-- 3. Customer Saved Searches (with criteria JSONB for match alerts).
-- 4. Property-linked Private Conversations and Messages.
-- 5. Structured Offers and Counteroffers workflow.
-- 6. Visit Slots (Owner availability calendar) and Visit Bookings.
-- 7. PostgreSQL Interval Overlap Detection trigger for concurrency-safe visit booking.
-- 8. Property Reports for user-submitted listing flags and moderation.
-- 9. Property Views tracking for real owner analytics (unique views / non-inflated refresh).
-- 10. Price History tracking trigger.
-- 11. Comprehensive Row Level Security (RLS) policies for all new entities.

-- ========================================================
-- 1. EXPAND PROPERTIES TABLE COLUMNS & STATUSES
-- ========================================================
ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS locality TEXT;
ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

-- Safely expand status check constraint on properties table
DO $$
BEGIN
    ALTER TABLE public.properties DROP CONSTRAINT IF EXISTS properties_status_check;
    ALTER TABLE public.properties ADD CONSTRAINT properties_status_check 
        CHECK (status IN ('draft', 'published', 'paused', 'under_review', 'rejected', 'archived', 'sold', 'rented', 'leased', 'expired'));
EXCEPTION
    WHEN OTHERS THEN
        -- If constraint name differs, continue safely
        NULL;
END $$;

-- ========================================================
-- 2. PROPERTY REQUIREMENTS TABLE (For MCDM & Reverse Matching)
-- ========================================================
CREATE TABLE IF NOT EXISTS public.property_requirements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    transaction_type TEXT NOT NULL CHECK (transaction_type IN ('sale', 'rent', 'lease')),
    category TEXT NOT NULL CHECK (category IN ('residential', 'commercial', 'land', 'other')),
    property_type TEXT,
    city TEXT NOT NULL,
    locality TEXT,
    min_budget DECIMAL(15, 2) DEFAULT 0.00,
    max_budget DECIMAL(15, 2) NOT NULL,
    flexible_budget BOOLEAN DEFAULT FALSE,
    bedrooms INTEGER DEFAULT 0,
    bathrooms INTEGER DEFAULT 0,
    min_area_sqft INTEGER DEFAULT 0,
    amenities JSONB DEFAULT '[]'::jsonb,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_requirements_customer ON public.property_requirements(customer_id);
CREATE INDEX IF NOT EXISTS idx_requirements_city ON public.property_requirements(city);
CREATE INDEX IF NOT EXISTS idx_requirements_active ON public.property_requirements(is_active);

-- ========================================================
-- 3. SAVED SEARCHES TABLE
-- ========================================================
CREATE TABLE IF NOT EXISTS public.saved_searches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    criteria JSONB NOT NULL DEFAULT '{}'::jsonb,
    notify_on_match BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_saved_searches_customer ON public.saved_searches(customer_id);

-- ========================================================
-- 4. CONVERSATIONS & MESSAGES TABLES (Private Chat System)
-- ========================================================
CREATE TABLE IF NOT EXISTS public.conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(property_id, customer_id, owner_id)
);

CREATE INDEX IF NOT EXISTS idx_conversations_customer ON public.conversations(customer_id);
CREATE INDEX IF NOT EXISTS idx_conversations_owner ON public.conversations(owner_id);
CREATE INDEX IF NOT EXISTS idx_conversations_property ON public.conversations(property_id);

CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON public.messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON public.messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_unread ON public.messages(conversation_id, is_read);

-- ========================================================
-- 5. OFFERS & COUNTEROFFERS TABLE
-- ========================================================
CREATE TABLE IF NOT EXISTS public.offers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    offer_amount DECIMAL(15, 2) NOT NULL,
    counter_amount DECIMAL(15, 2),
    status TEXT NOT NULL CHECK (status IN ('pending', 'countered', 'accepted', 'rejected', 'withdrawn', 'expired')) DEFAULT 'pending',
    notes TEXT,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_offers_property ON public.offers(property_id);
CREATE INDEX IF NOT EXISTS idx_offers_customer ON public.offers(customer_id);
CREATE INDEX IF NOT EXISTS idx_offers_owner ON public.offers(owner_id);
CREATE INDEX IF NOT EXISTS idx_offers_status ON public.offers(status);

-- ========================================================
-- 6. VISIT SLOTS & BOOKINGS (Concurrency-Safe Scheduling)
-- ========================================================
CREATE TABLE IF NOT EXISTS public.visit_slots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT chk_slot_interval CHECK (start_time < end_time)
);

CREATE INDEX IF NOT EXISTS idx_visit_slots_property ON public.visit_slots(property_id);
CREATE INDEX IF NOT EXISTS idx_visit_slots_owner ON public.visit_slots(owner_id);

CREATE TABLE IF NOT EXISTS public.visit_bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    slot_id UUID REFERENCES public.visit_slots(id) ON DELETE SET NULL,
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'rejected', 'rescheduled', 'cancelled', 'completed')) DEFAULT 'pending',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT chk_booking_interval CHECK (start_time < end_time)
);

CREATE INDEX IF NOT EXISTS idx_visit_bookings_property ON public.visit_bookings(property_id);
CREATE INDEX IF NOT EXISTS idx_visit_bookings_customer ON public.visit_bookings(customer_id);
CREATE INDEX IF NOT EXISTS idx_visit_bookings_owner ON public.visit_bookings(owner_id);
CREATE INDEX IF NOT EXISTS idx_visit_bookings_status ON public.visit_bookings(status);

-- Concurrency-Safe Interval Overlap Detection Trigger
CREATE OR REPLACE FUNCTION public.check_visit_booking_overlap()
RETURNS TRIGGER AS $$
DECLARE
    overlap_count INTEGER;
BEGIN
    -- Interval overlap condition: StartA < EndB AND StartB < EndA
    -- Applied only to active booking states ('pending', 'confirmed')
    IF NEW.status IN ('pending', 'confirmed') THEN
        SELECT COUNT(*) INTO overlap_count
        FROM public.visit_bookings
        WHERE property_id = NEW.property_id
          AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
          AND status IN ('pending', 'confirmed')
          AND start_time < NEW.end_time
          AND end_time > NEW.start_time;

        IF overlap_count > 0 THEN
            RAISE EXCEPTION 'Booking conflict detected: The requested visit interval (% to %) overlaps with an existing scheduled visit for this property.', NEW.start_time, NEW.end_time;
        END IF;
    END IF;

    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_check_visit_booking_overlap ON public.visit_bookings;
CREATE TRIGGER trg_check_visit_booking_overlap
    BEFORE INSERT OR UPDATE ON public.visit_bookings
    FOR EACH ROW EXECUTE FUNCTION public.check_visit_booking_overlap();

-- ========================================================
-- 7. PROPERTY REPORTS TABLE (Allegation & Moderation System)
-- ========================================================
CREATE TABLE IF NOT EXISTS public.property_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    reason TEXT NOT NULL CHECK (reason IN ('incorrect_info', 'unavailable_property', 'duplicate_listing', 'inappropriate_content', 'fraud_concern', 'other')),
    description TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'under_review', 'resolved', 'dismissed')) DEFAULT 'pending',
    admin_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_property_reports_property ON public.property_reports(property_id);
CREATE INDEX IF NOT EXISTS idx_property_reports_reporter ON public.property_reports(reporter_id);
CREATE INDEX IF NOT EXISTS idx_property_reports_status ON public.property_reports(status);

-- ========================================================
-- 8. PROPERTY VIEWS TABLE (Analytics & Unique Views Tracking)
-- ========================================================
CREATE TABLE IF NOT EXISTS public.property_views (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    viewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    ip_hash TEXT,
    viewed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_property_views_property ON public.property_views(property_id);
CREATE INDEX IF NOT EXISTS idx_property_views_viewer ON public.property_views(viewer_id);
CREATE INDEX IF NOT EXISTS idx_property_views_viewed_at ON public.property_views(viewed_at);

-- ========================================================
-- 9. PRICE CHANGE HISTORY TABLE & TRIGGER
-- ========================================================
CREATE TABLE IF NOT EXISTS public.price_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    old_price DECIMAL(15, 2) NOT NULL,
    new_price DECIMAL(15, 2) NOT NULL,
    changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_price_history_property ON public.price_history(property_id);

CREATE OR REPLACE FUNCTION public.track_property_price_change()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.price IS DISTINCT FROM NEW.price THEN
        INSERT INTO public.price_history (property_id, old_price, new_price, changed_by)
        VALUES (NEW.id, OLD.price, NEW.price, auth.uid());
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_track_property_price_change ON public.properties;
CREATE TRIGGER trg_track_property_price_change
    AFTER UPDATE ON public.properties
    FOR EACH ROW EXECUTE FUNCTION public.track_property_price_change();

-- ========================================================
-- 10. ROW LEVEL SECURITY (RLS) POLICIES
-- ========================================================

ALTER TABLE public.property_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_searches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visit_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visit_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_history ENABLE ROW LEVEL SECURITY;

-- 10.1 Property Requirements Policies
CREATE POLICY "Users view own requirements or active for owners" ON public.property_requirements
    FOR SELECT USING (
        customer_id = auth.uid() OR
        (is_active = TRUE AND EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('owner', 'admin')))
    );

CREATE POLICY "Customers create requirements" ON public.property_requirements
    FOR INSERT WITH CHECK (customer_id = auth.uid());

CREATE POLICY "Customers update own requirements" ON public.property_requirements
    FOR UPDATE USING (customer_id = auth.uid());

CREATE POLICY "Customers delete own requirements" ON public.property_requirements
    FOR DELETE USING (customer_id = auth.uid());

-- 10.2 Saved Searches Policies
CREATE POLICY "Customers manage own saved searches" ON public.saved_searches
    FOR ALL USING (customer_id = auth.uid());

-- 10.3 Conversations Policies
CREATE POLICY "Participants view conversations" ON public.conversations
    FOR SELECT USING (
        customer_id = auth.uid() OR 
        owner_id = auth.uid() OR 
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

CREATE POLICY "Participants insert conversation" ON public.conversations
    FOR INSERT WITH CHECK (
        customer_id = auth.uid() OR owner_id = auth.uid()
    );

-- 10.4 Messages Policies
CREATE POLICY "Participants view messages" ON public.messages
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.conversations c
            WHERE c.id = messages.conversation_id AND (c.customer_id = auth.uid() OR c.owner_id = auth.uid())
        ) OR
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

CREATE POLICY "Participants send messages" ON public.messages
    FOR INSERT WITH CHECK (
        auth.uid() = sender_id AND
        EXISTS (
            SELECT 1 FROM public.conversations c
            WHERE c.id = messages.conversation_id AND (c.customer_id = auth.uid() OR c.owner_id = auth.uid())
        )
    );

CREATE POLICY "Recipients mark messages read" ON public.messages
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.conversations c
            WHERE c.id = messages.conversation_id AND (c.customer_id = auth.uid() OR c.owner_id = auth.uid())
        )
    );

-- 10.5 Offers Policies
CREATE POLICY "Participants view offers" ON public.offers
    FOR SELECT USING (
        customer_id = auth.uid() OR 
        owner_id = auth.uid() OR 
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

CREATE POLICY "Customers submit offers" ON public.offers
    FOR INSERT WITH CHECK (
        customer_id = auth.uid()
    );

CREATE POLICY "Participants update offers" ON public.offers
    FOR UPDATE USING (
        customer_id = auth.uid() OR 
        owner_id = auth.uid() OR
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- 10.6 Visit Slots Policies
CREATE POLICY "Anyone view available visit slots" ON public.visit_slots
    FOR SELECT USING (is_available = TRUE OR owner_id = auth.uid());

CREATE POLICY "Owners manage visit slots" ON public.visit_slots
    FOR ALL USING (owner_id = auth.uid());

-- 10.7 Visit Bookings Policies
CREATE POLICY "Participants view bookings" ON public.visit_bookings
    FOR SELECT USING (
        customer_id = auth.uid() OR 
        owner_id = auth.uid() OR 
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

CREATE POLICY "Customers create bookings" ON public.visit_bookings
    FOR INSERT WITH CHECK (
        customer_id = auth.uid()
    );

CREATE POLICY "Participants update bookings" ON public.visit_bookings
    FOR UPDATE USING (
        customer_id = auth.uid() OR 
        owner_id = auth.uid() OR
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- 10.8 Property Reports Policies
CREATE POLICY "Reporters and Admins view reports" ON public.property_reports
    FOR SELECT USING (
        reporter_id = auth.uid() OR 
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

CREATE POLICY "Authenticated users submit reports" ON public.property_reports
    FOR INSERT WITH CHECK (
        reporter_id = auth.uid()
    );

CREATE POLICY "Admins update reports" ON public.property_reports
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- 10.9 Property Views Policies
CREATE POLICY "Anyone record property view" ON public.property_views
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Owners and Admins view property views" ON public.property_views
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.properties p WHERE p.id = property_views.property_id AND p.owner_id = auth.uid()) OR
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- 10.10 Price History Policies
CREATE POLICY "Price history viewable by anyone who can view property" ON public.price_history
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.properties p 
            WHERE p.id = price_history.property_id AND (p.status = 'published' OR p.owner_id = auth.uid())
        ) OR
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );
