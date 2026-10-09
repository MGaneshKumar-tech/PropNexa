-- PropNexa Master Database Schema Migration
-- Enables extensions and creates tables, functions, triggers, and Row Level Security (RLS) policies.

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    phone TEXT,
    role TEXT NOT NULL CHECK (role IN ('customer', 'owner', 'admin')) DEFAULT 'customer',
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. PROPERTIES TABLE
CREATE TABLE IF NOT EXISTS public.properties (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('residential', 'commercial', 'land', 'other')),
    sub_category TEXT NOT NULL, -- House, Apartment, Villa, Shop, Office, Plot, Warehouse, etc.
    listing_type TEXT NOT NULL CHECK (listing_type IN ('sale', 'rent', 'lease')),
    price DECIMAL(15, 2) NOT NULL,
    security_deposit DECIMAL(15, 2) DEFAULT 0.00,
    area_sqft INTEGER NOT NULL,
    bedrooms INTEGER DEFAULT 0,
    bathrooms INTEGER DEFAULT 0,
    address TEXT NOT NULL,
    city TEXT NOT NULL,
    state TEXT NOT NULL,
    pincode TEXT NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    amenities JSONB DEFAULT '[]'::jsonb,
    verification_stage TEXT NOT NULL CHECK (verification_stage IN (
        'identity_checked',
        'evidence_submitted',
        'evidence_reviewed',
        'listing_reviewed',
        'approved',
        'rejected'
    )) DEFAULT 'identity_checked',
    status TEXT NOT NULL CHECK (status IN ('draft', 'published', 'paused', 'under_review', 'rejected', 'archived')) DEFAULT 'draft',
    is_featured BOOLEAN DEFAULT FALSE,
    estimated_rent_min DECIMAL(15, 2),
    estimated_rent_max DECIMAL(15, 2),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. PROPERTY IMAGES TABLE
CREATE TABLE IF NOT EXISTS public.property_images (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,
    is_primary BOOLEAN DEFAULT FALSE,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. PROPERTY DOCUMENTS TABLE (Sensitive ownership proofs)
CREATE TABLE IF NOT EXISTS public.property_documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    document_type TEXT NOT NULL CHECK (document_type IN ('sale_deed', 'patta', 'tax_receipt', 'ec', 'other')),
    document_url TEXT NOT NULL,
    verification_status TEXT NOT NULL CHECK (verification_status IN ('pending', 'verified', 'rejected', 'reupload_requested')) DEFAULT 'pending',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. VERIFICATION REVIEWS TABLE (Admin moderation & verification logs)
CREATE TABLE IF NOT EXISTS public.verification_reviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    status TEXT NOT NULL CHECK (status IN (
        'identity_checked',
        'evidence_submitted',
        'evidence_reviewed',
        'listing_reviewed',
        'approved',
        'rejected'
    )),
    ocr_extracted_text JSONB DEFAULT '{}'::jsonb,
    duplicate_risk_score DECIMAL(5, 2) DEFAULT 0.0,
    admin_notes TEXT,
    dispute_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. APPLICATIONS TABLE (Distinct Rent, Lease, Sale workflows)
CREATE TABLE IF NOT EXISTS public.applications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    applicant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    application_type TEXT NOT NULL CHECK (application_type IN ('rent', 'lease', 'sale_buyer')),
    status TEXT NOT NULL CHECK (status IN ('submitted', 'under_review', 'document_requested', 'approved', 'rejected', 'withdrawn')) DEFAULT 'submitted',
    proposed_price DECIMAL(15, 2) NOT NULL,
    move_in_date DATE,
    tenure_months INTEGER,
    intended_use TEXT,
    financing_mode TEXT, -- loan_preapproved, cash, self_funded, etc.
    notes TEXT,
    ml_suitability_score DECIMAL(5, 2),
    ml_analysis_summary JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. APPLICATION DOCUMENTS TABLE (Sensitive tenant/buyer ID & income proof)
CREATE TABLE IF NOT EXISTS public.application_documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
    applicant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    document_type TEXT NOT NULL CHECK (document_type IN ('identity_proof', 'income_proof', 'bank_statement', 'business_proof', 'other')),
    document_url TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. INQUIRIES TABLE
CREATE TABLE IF NOT EXISTS public.inquiries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    contact_phone TEXT,
    status TEXT NOT NULL CHECK (status IN ('unread', 'read', 'replied')) DEFAULT 'unread',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    link TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    type TEXT DEFAULT 'info',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. SAVED PROPERTIES TABLE (Favorites)
CREATE TABLE IF NOT EXISTS public.saved_properties (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, property_id)
);

-- 11. PROPERTY COMPARISONS TABLE (Max 3 per user)
CREATE TABLE IF NOT EXISTS public.property_comparisons (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, property_id)
);

-- 12. MAINTENANCE REQUESTS TABLE
CREATE TABLE IF NOT EXISTS public.maintenance_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    requested_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    category TEXT NOT NULL CHECK (category IN ('plumbing', 'electrical', 'structural', 'hvac', 'other')),
    priority TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high', 'urgent')) DEFAULT 'medium',
    description TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')) DEFAULT 'open',
    assigned_to TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. AUDIT LOGS TABLE
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- INDEXES FOR OPTIMAL PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_properties_status ON public.properties(status);
CREATE INDEX IF NOT EXISTS idx_properties_city ON public.properties(city);
CREATE INDEX IF NOT EXISTS idx_properties_listing_type ON public.properties(listing_type);
CREATE INDEX IF NOT EXISTS idx_properties_category ON public.properties(category);
CREATE INDEX IF NOT EXISTS idx_properties_owner ON public.properties(owner_id);
CREATE INDEX IF NOT EXISTS idx_applications_applicant ON public.applications(applicant_id);
CREATE INDEX IF NOT EXISTS idx_applications_property ON public.applications(property_id);
CREATE INDEX IF NOT EXISTS idx_inquiries_recipient ON public.inquiries(recipient_id);

-- TRIGGER FOR AUTOMATIC PROFILE CREATION ON AUTH USER SIGNUP
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name, role)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', SPLIT_PART(NEW.email, '@', 1)),
        COALESCE(NEW.raw_user_meta_data->>'role', 'customer')
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ROW LEVEL SECURITY (RLS) POLICIES

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_comparisons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Public profiles read" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users edit own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Properties Policies
CREATE POLICY "Anyone view published properties" ON public.properties FOR SELECT USING (status = 'published' OR owner_id = auth.uid());
CREATE POLICY "Owners insert properties" ON public.properties FOR INSERT WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "Owners update own properties" ON public.properties FOR UPDATE USING (auth.uid() = owner_id);
CREATE POLICY "Owners delete own properties" ON public.properties FOR DELETE USING (auth.uid() = owner_id);

-- Property Images Policies
CREATE POLICY "Anyone view images" ON public.property_images FOR SELECT USING (true);
CREATE POLICY "Owners manage images" ON public.property_images FOR ALL USING (
    EXISTS (SELECT 1 FROM public.properties WHERE id = property_images.property_id AND owner_id = auth.uid())
);

-- Property Documents Policies (Restricted to owner and admin)
CREATE POLICY "Owner and Admin view docs" ON public.property_documents FOR SELECT USING (
    owner_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY "Owners upload docs" ON public.property_documents FOR INSERT WITH CHECK (owner_id = auth.uid());

-- Applications Policies
CREATE POLICY "Applicants and Owners view applications" ON public.applications FOR SELECT USING (
    applicant_id = auth.uid() OR 
    EXISTS (SELECT 1 FROM public.properties WHERE id = applications.property_id AND owner_id = auth.uid()) OR
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY "Applicants submit applications" ON public.applications FOR INSERT WITH CHECK (applicant_id = auth.uid());
CREATE POLICY "Owners update application status" ON public.applications FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.properties WHERE id = applications.property_id AND owner_id = auth.uid()) OR
    applicant_id = auth.uid() OR
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Application Documents Policies
CREATE POLICY "Applicant, Owner, Admin view app docs" ON public.application_documents FOR SELECT USING (
    applicant_id = auth.uid() OR 
    EXISTS (
        SELECT 1 FROM public.applications a
        JOIN public.properties p ON p.id = a.property_id
        WHERE a.id = application_documents.application_id AND p.owner_id = auth.uid()
    ) OR
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY "Applicant upload app docs" ON public.application_documents FOR INSERT WITH CHECK (applicant_id = auth.uid());

-- Saved Properties Policies
CREATE POLICY "Users manage saved properties" ON public.saved_properties FOR ALL USING (user_id = auth.uid());

-- Property Comparisons Policies
CREATE POLICY "Users manage property comparisons" ON public.property_comparisons FOR ALL USING (user_id = auth.uid());

-- Inquiries Policies
CREATE POLICY "Users view relevant inquiries" ON public.inquiries FOR SELECT USING (sender_id = auth.uid() OR recipient_id = auth.uid());
CREATE POLICY "Users send inquiries" ON public.inquiries FOR INSERT WITH CHECK (sender_id = auth.uid());

-- Notifications Policies
CREATE POLICY "Users manage own notifications" ON public.notifications FOR ALL USING (user_id = auth.uid());

-- Maintenance Requests Policies
CREATE POLICY "Users and Owners view maintenance" ON public.maintenance_requests FOR SELECT USING (
    requested_by = auth.uid() OR
    EXISTS (SELECT 1 FROM public.properties WHERE id = maintenance_requests.property_id AND owner_id = auth.uid())
);
CREATE POLICY "Users create maintenance" ON public.maintenance_requests FOR INSERT WITH CHECK (requested_by = auth.uid());

-- Admin Full Access Policies
CREATE POLICY "Admins full properties control" ON public.properties FOR ALL USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY "Admins full verification reviews" ON public.verification_reviews FOR ALL USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);
