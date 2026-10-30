# PropNexa — System Audit & Enhancement Roadmap

**Project Title:** PropNexa: Intelligent Property Recommendation and Requirement Matching System Using Multi-Criteria Decision-Making  
**Tagline:** Property + Next-Generation Technology  
**Date:** October 2026  
**Auditor:** Senior Full-Stack Software Architect, Database Engineer & Security Engineer  

---

## 1. Existing Features & Implementation Locations

| Feature Area | Implementation Location | Current Status |
| :--- | :--- | :--- |
| **Landing & Showcase** | [src/app/page.tsx](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/src/app/page.tsx), [src/app/(public)/how-it-works/page.tsx](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/src/app/(public)/how-it-works/page.tsx) | Operational with WSM preview & algorithm explainer sandboxes |
| **Search & Compare** | [src/app/(public)/explore/page.tsx](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/src/app/(public)/explore/page.tsx), [src/components/ui/CompareModal.tsx](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/src/components/ui/CompareModal.tsx) | Up to 4 property comparisons, multi-attribute filter |
| **Property Details** | [src/app/(public)/property/[id]/page.tsx](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/src/app/(public)/property/[id]/page.tsx) | Details view, visit modal, offer modal, report modal |
| **Customer Workspace**| [src/app/(dashboard)/customer/page.tsx](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/src/app/(dashboard)/customer/page.tsx) | 6 tabs: Recommendations, Requirements CRUD, Favorites, Offers, Visits, Inquiries |
| **Owner Workspace** | [src/app/(dashboard)/owner/page.tsx](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/src/app/(dashboard)/owner/page.tsx), [owner/create-listing](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/src/app/(dashboard)/owner/create-listing/page.tsx) | 6 tabs: Analytics, Listings lifecycle, Reverse Matching, Offers, Visits, Inquiries |
| **Admin Console** | [src/app/(dashboard)/admin/page.tsx](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/src/app/(dashboard)/admin/page.tsx) | Platform Overview, Moderation Queue, Reports, Duplicate Review, Benchmark |
| **MCDM Engine** | [src/lib/algorithms/mcdmRecommendation.ts](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/src/lib/algorithms/mcdmRecommendation.ts) | WSM scoring: Location 30%, Budget 30%, Type 15%, Bedrooms 15%, Amenities 10% |
| **Reverse Matching** | [src/lib/algorithms/reverseMatching.ts](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/src/lib/algorithms/reverseMatching.ts) | Owner property to customer requirement scoring |
| **Similarity Engine** | [src/lib/algorithms/similarityDetection.ts](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/src/lib/algorithms/similarityDetection.ts) | Jaccard amenity index + Weighted Attribute Similarity |
| **Interval Overlap** | [src/lib/algorithms/intervalOverlap.ts](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/src/lib/algorithms/intervalOverlap.ts) | Interval Overlap checker: $StartA < EndB \land StartB < EndA$ |

---

## 2. Existing Database Tables & Relationships

From `supabase/migrations/01_initial_schema.sql` through `04_propnexa_mcdm_and_workflows.sql`:
1. `profiles`: `id` (FK `auth.users`), `role` (`customer`, `owner`, `admin`), `full_name`, `phone`.
2. `properties`: `owner_id` (FK `profiles`), `title`, `price`, `area_sqft`, `locality`, `city`, `bedrooms`, `bathrooms`, `category`, `listing_type`, `status`, `amenities`, `expires_at`.
3. `property_images`: `property_id` (FK `properties`), `image_url`, `is_primary`, `display_order`.
4. `property_requirements`: `user_id` (FK `profiles`), `transaction_type`, `category`, `locality`, `city`, `min_budget`, `max_budget`, `flexible_budget`, `bedrooms`, `amenities`.
5. `conversations`: `property_id`, `customer_id`, `owner_id`. Unique combination constraint.
6. `messages`: `conversation_id`, `sender_id`, `content`, `is_read`, `created_at`.
7. `offers`: `property_id`, `customer_id`, `owner_id`, `offer_amount`, `counter_amount`, `status`.
8. `visit_slots`: `property_id`, `owner_id`, `start_time`, `end_time`, `is_available`.
9. `visit_bookings`: `slot_id`, `property_id`, `customer_id`, `owner_id`, `start_time`, `end_time`, `status`.
10. `property_reports`: `property_id`, `reporter_id`, `reason`, `description`, `status`, `admin_notes`.
11. `property_views`: `property_id`, `viewer_id`, `session_id`, `ip_hash`, `viewed_at`.
12. `price_history`: `property_id`, `old_price`, `new_price`, `changed_by`, `created_at`.

---

## 3. Existing Authentication & RLS Policies

- **Auth Provider:** Supabase Auth JWT-based session handling via `@supabase/ssr` cookies.
- **Server Guard:** `requireAuth` ([src/lib/security/authGuard.ts](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/src/lib/security/authGuard.ts)) validates user ID and database role against PostgreSQL on every protected request.
- **Row Level Security (RLS):**
  - `properties`: Public can view published listings; Owners manage only own listings; Admins moderate all.
  - `property_requirements`: Customers manage only own requirements; Owners can view active requirements for reverse matching.
  - `conversations` & `messages`: Restricted strictly to participating customer and owner (`customer_id = auth.uid() OR owner_id = auth.uid()`).
  - `visit_bookings`: Visible only to booking customer, listing owner, or admin.

---

## 4. Analysis of Missing Functionality & Required Enhancements

### A. Feature A: Property-Specific Customer-Owner Chatbot / Messaging
- **Current State:** API `/api/chat` exists and handles conversation deduplication. A basic inquiry modal exists on the property page.
- **Missing / Needs Improvement:**
  1. Visible **"Chat with Owner"** button on the property details page.
  2. Modern floating / docked chat drawer on desktop and mobile with full property thumbnail, price, location, and owner display name.
  3. Real-time message streaming with sent/received bubble alignment, timestamps, read indicators, and empty state.
  4. Fully integrated **Messages** tab in both Customer and Owner dashboards with active conversation switcher, unread counters, and direct reply capability.

### B. Feature B: "Find My Ideal Property" Guided Wizard
- **Current State:** Basic search inputs exist on `/explore` and standard requirement forms exist in `/customer`.
- **Missing / Needs Improvement:**
  1. A prominent, 7-step guided search wizard ("Tell us what you're looking for. We'll find properties that match your needs.") on customer dashboard and explore page.
  2. Large selectable visual cards: Buy/Rent/Lease, Category/Type cards, Location, Budget, Specifications, and explicit **Mandatory vs. Flexible** preferences toggle.
  3. Direct execution of MCDM WSM matching with breakdown cards ("Location: Matched", "Budget: Matched", etc.) and empty-state relaxing of flexible criteria with permission.
  4. Owner reverse matching interface respecting customer privacy.

### C. Feature D: Owner-Wide 3-Hour Scheduling Rule
- **Current State:** PostgreSQL trigger `check_visit_booking_overlap` checks interval overlaps for the *same property*.
- **Missing / Needs Improvement:**
  1. The prompt requires that for the **same owner**, two appointments on the same date must have **at least three hours between their scheduled start times**, regardless of property.
  2. Must update PostgreSQL trigger to check across *all* properties belonging to `NEW.owner_id` for the same date: `ABS(EXTRACT(EPOCH FROM (NEW.start_time - existing.start_time))) < 10800`.
  3. Backend validation and UI time slot generator enforcing 3-hour buffer with clear communication: scheduled time is the *arrival/start time*, NOT a forced departure countdown!

### D. Feature E: Recommendation Feedback & Explainability
- **Current State:** Explainability breakdowns exist in WSM, but user feedback is not persisted.
- **Missing / Needs Improvement:**
  1. Create `recommendation_feedback` table in Supabase (`customer_id`, `property_id`, `is_relevant`, `unmatched_reason`, `feedback_notes`).
  2. "Relevant" / "Not Relevant" interactive action on recommendation cards with reason selector.
  3. Real aggregation in the Admin Dashboard showing total recommendations, feedback ratios, and top unmatched criteria.

---

## 5. Implementation Phases Plan

- **Phase 1: Database Migration `05`** — Add `recommendation_feedback` table and upgrade visit booking trigger for owner-wide 3-hour buffer rule.
- **Phase 2: Property-Specific Private Chat System** — Floating chat panel on `/property/[id]`, real-time message exchange, and rich Messages tab in Customer & Owner dashboards.
- **Phase 3: "Find My Ideal Property" Guided Experience** — 7-step wizard on explore/customer pages with mandatory vs flexible handling and reverse matching.
- **Phase 4: Visit Scheduling 3-Hour Owner Buffer** — Atomic backend enforcement, calendar slot generator, and arrival-time UX.
- **Phase 5: Recommendation Feedback Engine & Admin Analytics** — Feedback API, card actions, and database analytics.
- **Phase 6: Testing, Production Build, and Documentation** — Verify test suite (53+ tests), compile Next.js 16 build, and update documentation.
