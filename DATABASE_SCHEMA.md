# PropNexa — Complete PostgreSQL Database Schema & Architecture

**Project Title:** PropNexa: Intelligent Property Recommendation and Requirement Matching System Using Multi-Criteria Decision-Making  
**Database Engine:** PostgreSQL (Supabase)  
**Migration Directory:** `supabase/migrations/`  
**Latest Migration:** `05_recommendation_feedback_and_three_hour_rule.sql`

---

## 1. Entity-Relationship Overview

```mermaid
erDiagram
    PROFILES ||--o{ PROPERTIES : "owns"
    PROFILES ||--o{ PROPERTY_REQUIREMENTS : "submits"
    PROFILES ||--o{ CONVERSATIONS : "participates"
    PROFILES ||--o{ OFFERS : "makes_or_receives"
    PROFILES ||--o{ VISIT_BOOKINGS : "books"
    PROFILES ||--o{ PROPERTY_REPORTS : "files"
    PROFILES ||--o{ SAVED_SEARCHES : "saves"
    PROFILES ||--o{ NOTIFICATIONS : "receives"

    PROPERTIES ||--o{ PROPERTY_IMAGES : "has"
    PROPERTIES ||--o{ PROPERTY_DOCUMENTS : "has_evidence"
    PROPERTIES ||--o{ CONVERSATIONS : "subject_of"
    PROPERTIES ||--o{ OFFERS : "targeted_by"
    PROPERTIES ||--o{ VISIT_SLOTS : "hosts"
    PROPERTIES ||--o{ VISIT_BOOKINGS : "scheduled_for"
    PROPERTIES ||--o{ PROPERTY_REPORTS : "reported_by"
    PROPERTIES ||--o{ PROPERTY_VIEWS : "logged_for"
    PROPERTIES ||--o{ PRICE_HISTORY : "tracks_price"

    CONVERSATIONS ||--o{ MESSAGES : "contains"
    VISIT_SLOTS ||--o{ VISIT_BOOKINGS : "fulfills"
```

---

## 2. Complete Database Entities

### A. Core User & Listing Entities

#### 1. `profiles`
- **Primary Key:** `id` (UUID, references `auth.users(id) ON DELETE CASCADE`)
- **Columns:**
  - `role`: VARCHAR(20) CHECK (`role IN ('customer', 'owner', 'admin')`) DEFAULT `'customer'`
  - `full_name`: TEXT
  - `phone`: VARCHAR(20)
  - `avatar_url`: TEXT
  - `created_at`: TIMESTAMPTZ DEFAULT `NOW()`
  - `updated_at`: TIMESTAMPTZ DEFAULT `NOW()`

#### 2. `properties`
- **Primary Key:** `id` (UUID DEFAULT `gen_random_uuid()`)
- **Foreign Keys:** `owner_id` (UUID, references `profiles(id)`)
- **Columns:**
  - `title`: TEXT NOT NULL
  - `description`: TEXT
  - `category`: VARCHAR(50) NOT NULL (`residential`, `commercial`, `land`, `warehouse`)
  - `sub_category`: VARCHAR(50) DEFAULT `'Apartment'`
  - `listing_type`: VARCHAR(20) NOT NULL (`sale`, `rent`, `lease`)
  - `price`: NUMERIC(15,2) NOT NULL
  - `security_deposit`: NUMERIC(15,2) DEFAULT 0
  - `area_sqft`: NUMERIC(10,2) NOT NULL
  - `bedrooms`: INT DEFAULT 0
  - `bathrooms`: INT DEFAULT 0
  - `address`: TEXT NOT NULL
  - `locality`: VARCHAR(100) (Used directly for MCDM location scoring)
  - `city`: VARCHAR(100) NOT NULL
  - `state`: VARCHAR(100) NOT NULL
  - `pincode`: VARCHAR(20) NOT NULL
  - `amenities`: JSONB DEFAULT `'[]'::jsonb`
  - `status`: VARCHAR(20) CHECK (`status IN ('draft', 'published', 'paused', 'under_review', 'rejected', 'archived', 'sold', 'rented', 'leased', 'expired')`) DEFAULT `'under_review'`
  - `verification_stage`: VARCHAR(50) DEFAULT `'evidence_submitted'`
  - `estimated_rent_min`: NUMERIC(15,2)
  - `estimated_rent_max`: NUMERIC(15,2)
  - `expires_at`: TIMESTAMPTZ (Lifecycle expiration date)
  - `created_at`: TIMESTAMPTZ DEFAULT `NOW()`
  - `updated_at`: TIMESTAMPTZ DEFAULT `NOW()`

#### 3. `property_images`
- **Primary Key:** `id` (UUID DEFAULT `gen_random_uuid()`)
- **Foreign Keys:** `property_id` (UUID, references `properties(id) ON DELETE CASCADE`)
- **Columns:**
  - `image_url`: TEXT NOT NULL (Public URL in `property-images` storage bucket)
  - `is_primary`: BOOLEAN DEFAULT `FALSE`
  - `display_order`: INT DEFAULT 0
  - `created_at`: TIMESTAMPTZ DEFAULT `NOW()`

#### 4. `property_documents` (Private)
- **Primary Key:** `id` (UUID DEFAULT `gen_random_uuid()`)
- **Foreign Keys:** `property_id` (UUID, references `properties(id)`), `owner_id` (UUID, references `profiles(id)`)
- **Columns:**
  - `document_type`: VARCHAR(50) NOT NULL (`patta`, `ec`, `sale_deed`, `tax_receipt`)
  - `document_url`: TEXT NOT NULL (Path in private `ownership-documents` bucket)
  - `verification_status`: VARCHAR(20) DEFAULT `'pending'`
  - `notes`: TEXT
  - `created_at`: TIMESTAMPTZ DEFAULT `NOW()`

---

### B. MCDM & Matching Entities

#### 5. `property_requirements` (Customer Preferences & Reverse Matching)
- **Primary Key:** `id` (UUID DEFAULT `gen_random_uuid()`)
- **Foreign Keys:** `user_id` (UUID, references `profiles(id) ON DELETE CASCADE`)
- **Columns:**
  - `title`: VARCHAR(200) NOT NULL
  - `transaction_type`: VARCHAR(20) NOT NULL CHECK (`transaction_type IN ('sale', 'rent', 'lease')`)
  - `category`: VARCHAR(50) NOT NULL CHECK (`category IN ('residential', 'commercial', 'land', 'warehouse')`)
  - `property_type`: VARCHAR(50)
  - `city`: VARCHAR(100) NOT NULL
  - `locality`: VARCHAR(100)
  - `min_budget`: NUMERIC(15,2) DEFAULT 0
  - `max_budget`: NUMERIC(15,2) NOT NULL
  - `flexible_budget`: BOOLEAN DEFAULT `TRUE`
  - `bedrooms`: INT DEFAULT 1
  - `bathrooms`: INT DEFAULT 1
  - `min_area_sqft`: NUMERIC(10,2) DEFAULT 0
  - `amenities`: JSONB DEFAULT `'[]'::jsonb`
  - `is_active`: BOOLEAN DEFAULT `TRUE`
  - `created_at`: TIMESTAMPTZ DEFAULT `NOW()`
  - `updated_at`: TIMESTAMPTZ DEFAULT `NOW()`

#### 6. `saved_searches`
- **Primary Key:** `id` (UUID DEFAULT `gen_random_uuid()`)
- **Foreign Keys:** `user_id` (UUID, references `profiles(id) ON DELETE CASCADE`)
- **Columns:**
  - `name`: VARCHAR(150) NOT NULL
  - `criteria`: JSONB NOT NULL
  - `notify_email`: BOOLEAN DEFAULT `TRUE`
  - `is_active`: BOOLEAN DEFAULT `TRUE`
  - `created_at`: TIMESTAMPTZ DEFAULT `NOW()`

---

### C. Communication & Transaction Entities

#### 7. `conversations`
- **Primary Key:** `id` (UUID DEFAULT `gen_random_uuid()`)
- **Foreign Keys:** 
  - `property_id` (UUID, references `properties(id) ON DELETE SET NULL`)
  - `customer_id` (UUID, references `profiles(id) ON DELETE CASCADE`)
  - `owner_id` (UUID, references `profiles(id) ON DELETE CASCADE`)
- **Unique Constraint:** `(property_id, customer_id, owner_id)`
- **Columns:**
  - `last_message_at`: TIMESTAMPTZ DEFAULT `NOW()`
  - `created_at`: TIMESTAMPTZ DEFAULT `NOW()`

#### 8. `messages`
- **Primary Key:** `id` (UUID DEFAULT `gen_random_uuid()`)
- **Foreign Keys:** 
  - `conversation_id` (UUID, references `conversations(id) ON DELETE CASCADE`)
  - `sender_id` (UUID, references `profiles(id) ON DELETE CASCADE`)
- **Columns:**
  - `content`: TEXT NOT NULL
  - `is_read`: BOOLEAN DEFAULT `FALSE`
  - `created_at`: TIMESTAMPTZ DEFAULT `NOW()`

#### 9. `offers` (Structured Offer / Counteroffer Negotiation)
- **Primary Key:** `id` (UUID DEFAULT `gen_random_uuid()`)
- **Foreign Keys:** 
  - `property_id` (UUID, references `properties(id) ON DELETE CASCADE`)
  - `customer_id` (UUID, references `profiles(id) ON DELETE CASCADE`)
  - `owner_id` (UUID, references `profiles(id) ON DELETE CASCADE`)
- **Columns:**
  - `offer_amount`: NUMERIC(15,2) NOT NULL
  - `counter_amount`: NUMERIC(15,2)
  - `currency`: VARCHAR(10) DEFAULT `'INR'`
  - `status`: VARCHAR(20) NOT NULL CHECK (`status IN ('pending', 'countered', 'accepted', 'rejected', 'withdrawn', 'expired')`) DEFAULT `'pending'`
  - `terms`: TEXT
  - `expires_at`: TIMESTAMPTZ
  - `created_at`: TIMESTAMPTZ DEFAULT `NOW()`
  - `updated_at`: TIMESTAMPTZ DEFAULT `NOW()`

---

### D. Visit Scheduling & Conflict Prevention Entities

#### 10. `visit_slots` (Owner Availability Calendar)
- **Primary Key:** `id` (UUID DEFAULT `gen_random_uuid()`)
- **Foreign Keys:** 
  - `property_id` (UUID, references `properties(id) ON DELETE CASCADE`)
  - `owner_id` (UUID, references `profiles(id) ON DELETE CASCADE`)
- **Columns:**
  - `start_time`: TIMESTAMPTZ NOT NULL
  - `end_time`: TIMESTAMPTZ NOT NULL
  - `is_booked`: BOOLEAN DEFAULT `FALSE`
  - `created_at`: TIMESTAMPTZ DEFAULT `NOW()`
- **Constraint:** `CHECK (end_time > start_time)`

#### 11. `visit_bookings` (Concurrency-Safe Booking Enforced by Trigger)
- **Primary Key:** `id` (UUID DEFAULT `gen_random_uuid()`)
- **Foreign Keys:** 
  - `slot_id` (UUID, references `visit_slots(id) ON DELETE SET NULL`)
  - `property_id` (UUID, references `properties(id) ON DELETE CASCADE`)
  - `customer_id` (UUID, references `profiles(id) ON DELETE CASCADE`)
  - `owner_id` (UUID, references `profiles(id) ON DELETE CASCADE`)
- **Columns:**
  - `start_time`: TIMESTAMPTZ NOT NULL
  - `end_time`: TIMESTAMPTZ NOT NULL
  - `status`: VARCHAR(20) NOT NULL CHECK (`status IN ('pending', 'confirmed', 'rejected', 'rescheduled', 'cancelled', 'completed')`) DEFAULT `'pending'`
  - `notes`: TEXT
  - `rescheduled_from_id`: UUID (references `visit_bookings(id)`)
  - `created_at`: TIMESTAMPTZ DEFAULT `NOW()`
  - `updated_at`: TIMESTAMPTZ DEFAULT `NOW()`
- **Constraint:** `CHECK (end_time > start_time)`

---

### E. Analytics, Reporting & Audit Entities

#### 12. `property_reports`
- **Primary Key:** `id` (UUID DEFAULT `gen_random_uuid()`)
- **Foreign Keys:** 
  - `property_id` (UUID, references `properties(id) ON DELETE CASCADE`)
  - `reporter_id` (UUID, references `profiles(id) ON DELETE CASCADE`)
  - `reviewed_by`: UUID (references `profiles(id)`)
- **Columns:**
  - `reason`: VARCHAR(50) NOT NULL CHECK (`reason IN ('incorrect_info', 'unavailable_property', 'potential_duplicate', 'inappropriate_content', 'suspected_fraud', 'other')`)
  - `description`: TEXT NOT NULL
  - `status`: VARCHAR(20) NOT NULL CHECK (`status IN ('pending', 'investigating', 'resolved', 'dismissed')`) DEFAULT `'pending'`
  - `admin_notes`: TEXT
  - `reviewed_at`: TIMESTAMPTZ
  - `created_at`: TIMESTAMPTZ DEFAULT `NOW()`

#### 13. `property_views`
- **Primary Key:** `id` (UUID DEFAULT `gen_random_uuid()`)
- **Foreign Keys:** 
  - `property_id` (UUID, references `properties(id) ON DELETE CASCADE`)
  - `viewer_id` (UUID, references `profiles(id) ON DELETE SET NULL`)
- **Columns:**
  - `session_id`: VARCHAR(100) (Used to calculate unique views vs repeat refreshes)
  - `ip_hash`: VARCHAR(64)
  - `created_at`: TIMESTAMPTZ DEFAULT `NOW()`

#### 14. `price_history`
- **Primary Key:** `id` (UUID DEFAULT `gen_random_uuid()`)
- **Foreign Keys:** `property_id` (UUID, references `properties(id) ON DELETE CASCADE`)
- **Columns:**
  - `old_price`: NUMERIC(15,2) NOT NULL
  - `new_price`: NUMERIC(15,2) NOT NULL
  - `changed_by`: UUID (references `profiles(id)`)
  - `changed_at`: TIMESTAMPTZ DEFAULT `NOW()`

---

## 3. Database Triggers & Functions

### A. Concurrency-Safe Visit Conflict Trigger (`trg_check_visit_booking_overlap`)
Enforces the Interval Overlap condition ($Start_A < End_B \land Start_B < End_A$) across all concurrent transactions inserting or updating `visit_bookings`:

```sql
CREATE OR REPLACE FUNCTION fn_check_visit_booking_overlap()
RETURNS TRIGGER AS $$
DECLARE
  v_conflict_count INTEGER;
BEGIN
  IF NEW.status IN ('cancelled', 'rejected') THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*)
  INTO v_conflict_count
  FROM visit_bookings
  WHERE property_id = NEW.property_id
    AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
    AND status IN ('pending', 'confirmed')
    AND start_time < NEW.end_time
    AND end_time > NEW.start_time;

  IF v_conflict_count > 0 THEN
    RAISE EXCEPTION 'Concurrency conflict: this property already has an active visit booking during the requested time window.';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_check_visit_booking_overlap
  BEFORE INSERT OR UPDATE ON visit_bookings
  FOR EACH ROW
  EXECUTE FUNCTION fn_check_visit_booking_overlap();
```

### B. Automated Price Change Tracker (`trg_track_property_price_change`)
Logs any price modification on `properties` into `price_history`:

```sql
CREATE OR REPLACE FUNCTION fn_track_property_price_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.price IS DISTINCT FROM NEW.price THEN
    INSERT INTO price_history (property_id, old_price, new_price, changed_by)
    VALUES (NEW.id, OLD.price, NEW.price, auth.uid());
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_track_property_price_change
  AFTER UPDATE OF price ON properties
  FOR EACH ROW
  EXECUTE FUNCTION fn_track_property_price_change();
```

---

## 4. Row Level Security (RLS) Policy Matrix

| Table | SELECT | INSERT | UPDATE | DELETE |
| :--- | :--- | :--- | :--- | :--- |
| `properties` | Published to Public; all statuses to owner or admin | Authenticated Owner | Owner (own property only) or Admin | Owner (own property only) or Admin |
| `property_requirements`| Own requirements to Customer; all active to Owner / Admin | Authenticated Customer | Customer (own requirement) | Customer (own requirement) |
| `saved_searches` | Own searches (`user_id = auth.uid()`) | Customer | Customer (own search) | Customer (own search) |
| `conversations` | Participants (`customer_id = auth.uid() OR owner_id = auth.uid()`) | Authenticated Customer / Owner | Participants | Participants |
| `messages` | Conversation participants only | Sender (`sender_id = auth.uid()`) | None | None |
| `offers` | Offer participants (`customer_id = auth.uid() OR owner_id = auth.uid()`) | Customer | Customer or Owner (offer party) | Customer (before acceptance) |
| `visit_slots` | Public / Authenticated | Property Owner | Property Owner | Property Owner |
| `visit_bookings` | Booking participants (`customer_id = auth.uid() OR owner_id = auth.uid()`) | Customer | Participants or Admin | Participants |
| `property_reports` | Reporter or Admin | Customer | Admin only | Admin only |
| `property_views` | Property owner or Admin | Anyone (public view logging) | None | None |
| `price_history` | Public / Authenticated | Database Trigger only | None | None |
| `recommendation_feedback` | Own feedback to Customer (`customer_id = auth.uid()`) or Admin | Authenticated Customer (`customer_id = auth.uid()`) | None | None |

---

## 5. Storage Buckets & Access Controls

| Bucket Name | Visibility | Allowed MIME Types | Max Size | Access Rules |
| :--- | :---: | :--- | :---: | :--- |
| `property-images` | **Public** | `image/jpeg`, `image/png`, `image/webp` | 10 MB | Public read; Upload restricted to authenticated owners |
| `ownership-documents`| **Private** | `application/pdf`, `image/jpeg`, `image/png` | 10 MB | Signed URLs only; accessible by listing owner & admins |
| `tenant-documents` | **Private** | `application/pdf`, `image/jpeg`, `image/png` | 10 MB | Signed URLs only; accessible by applicant & listing owner |
