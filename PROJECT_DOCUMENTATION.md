# PropNexa — Intelligent Property Discovery & Document Analysis Platform

**Academic Project Title:** Intelligent Property Recommendation and Requirement Matching System Using Multi-Criteria Decision-Making  
**Platform Name:** PropNexa (*Property + Next-Generation Technology*)  
**Repository:** https://github.com/MGaneshKumar-tech/PropNexa  
**Project Supervisor:** S. Viswanathan  
**Project Team Members:**
- **Ganesh Kumar M**
- **Alagar Sundaram G**

---

## 1. Project Abstract

PropNexa (*Property + Next-Generation Technology*) is a full-stack real-estate discovery, requirement matching, and property management platform engineered with Next.js App Router, TypeScript, Tailwind CSS, and Supabase (PostgreSQL, Auth, SSR, and Storage). Unlike conventional property portals that rely on rigid binary filters, suffer from duplicate broker listings, expose users to uncoordinated visit double-bookings, and lack structured offer transparency, PropNexa introduces deterministic algorithmic decision support across the entire property discovery lifecycle.

Property seekers (Customers) can browse real owner-created listings or submit structured and natural-language requirements evaluated using a Multi-Criteria Decision-Making (MCDM) Weighted Sum Model (WSM) with transparent percentage match breakdowns. Property Owners gain access to reverse requirement matching (discovering active customer preferences aligned with their listings), listing lifecycle management, property-specific messaging, consent-controlled offer transparency, and conflict-free visit scheduling enforced via PostgreSQL triggers and advisory transaction locks enforcing a 180-minute same-owner buffer. Administrative moderation supports OCR text extraction assistance (`Patta`, `Encumbrance Certificate (EC)`, and `Sale Deed`), duplicate similarity screening using Jaccard overlap, user account moderation, and audit logging.

> **Important Technical & Legal Scope Statement:**
> - **No Machine Learning model training is performed** for recommendations or ownership verification; recommendations use transparent deterministic weighted similarity.
> - **OCR performs text extraction and inconsistency flagging only.** PropNexa does not certify document authenticity, legal ownership, or legal title clearance.

---

## 2. Problem Statement

Conventional online real-estate platforms suffer from five recurring structural failures:
1. **Rigid Binary Filtering:** A listing priced slightly over a user's budget or located in an adjacent locality is completely excluded instead of ranked as a close match.
2. **One-Way Discovery:** Property owners passively wait for inquiries without visibility into active buyer/renter demand.
3. **Duplicate & Low-Trust Listings:** Identical properties posted multiple times obscure fair market comparison and distort search results.
4. **Visit Scheduling Collisions:** Owners managing multiple properties frequently experience overlapping or back-to-back walkthrough bookings without travel/preparation buffer time.
5. **Opaque Offer Discovery & Privacy Risks:** Seekers lack visibility into competing market interest, while naive public listing of offers risks exposing personal contact details.

---

## 3. Objectives

1. Support **three strict role-based workspaces**: **Administrator** (single platform admin), **Customer**, and **Owner** (with zero obsolete tenant login workflows).
2. Implement deterministic **MCDM Weighted Sum Model (WSM)** recommendations across Location (`30%`), Budget (`30%`), Property Type (`15%`), Bedrooms (`15%`), and Amenities (`10%`).
3. Enable **Reverse Property Matching** so owners can discover matching active customer requirement profiles.
4. Provide **OCR Document Text Extraction & Field Consistency Comparison** for `Patta`, `EC`, and `Sale Deed` uploads, flagging missing or mismatched attributes for manual review without asserting legal authenticity.
5. Enforce **conflict-free visit scheduling** across all properties of the same owner using Interval Overlap Detection and a strict **180-minute (3-hour) IST calendar-date buffer** backed by PostgreSQL advisory locks.
6. Implement **consent-controlled Offer & Customer Interest Transparency** via a hardened `SECURITY DEFINER` RPC (`get_public_property_transparency`) without leaking PII.
7. Guarantee **database, API, and storage security** via PostgreSQL Row-Level Security (RLS), server-side JWT verification, timing-safe admin bootstrap, and private Storage buckets.

---

## 4. Existing System vs. Proposed System

| Dimension | Existing Portals | Proposed PropNexa System |
|---|---|---|
| **Search & Matching** | Hard SQL `WHERE` cutoffs hide near-matches | Continuous MCDM WSM (0–100 score) with transparent match breakdown |
| **Owner-Seeker Discovery** | One-directional (customers search only) | Bi-directional (Customers search + Owners run Reverse Matching) |
| **Duplicate Control** | Manual flagging only | Automated Jaccard + weighted attribute similarity flagging (`>= 85%`) |
| **Visit Scheduling** | Unchecked calendar forms | Interval overlap + 180-min same-owner IST buffer with `pg_advisory_xact_lock` |
| **Offer Transparency** | Completely hidden or exposes user identities | Dual-consent (`owner toggle` + `customer consent`) anonymized labels (`Customer A..Z`) |
| **Document Review** | Static file attachments | Automated PDF/deed OCR text extraction & field mismatch flagging for manual review |
| **Access Security** | Client-side role checks | Server-side `requireAuth`, RLS policies, single-admin partial unique index |

---

## 5. System Architecture

PropNexa follows a three-tier serverless-compatible architecture:
1. **Presentation Tier (Next.js 16 App Router + Tailwind CSS):** Role-aware UI routes (`/`, `/explore`, `/property/[id]`, `/customer`, `/owner`, `/owner/create-listing`, `/admin`, `/settings`, `/how-it-works`) with accessible top-to-bottom scroll reveals (`prefers-reduced-motion` compliant).
2. **Application & API Tier (Next.js Route Handlers + TypeScript):** Server-side authentication guards (`src/lib/security/authGuard.ts`), deterministic algorithm modules (`src/lib/algorithms/*`), OCR analyzer (`src/lib/ocr/documentAnalyzer.ts`), Zod schema validation (`src/lib/validation/schemas.ts`), and SSR Supabase clients.
3. **Data, Auth & Storage Tier (Supabase PostgreSQL + Auth + Storage):** 24 normalized PostgreSQL tables protected by Row-Level Security, database triggers, `SECURITY DEFINER` RPCs, and isolated public (`property-images`) and private (`ownership-documents`) Storage buckets.

```mermaid
flowchart TB
    User["Customer / Owner / Single Admin Browser"] --> NextUI["Next.js 16 App Router UI"]
    NextUI --> Middleware["SSR Auth & Role Route Middleware"]
    NextUI --> API["Next.js Server API Routes (/api/*)"]
    API --> Guard["requireAuth() & Zod Validation"]
    Guard --> Algo["Deterministic Engines: WSM, Reverse Match, Jaccard, Interval Check, OCR"]
    Guard --> SupaDB["Supabase PostgreSQL + RLS + Triggers + RPCs"]
    NextUI --> SupaAuth["Supabase Authentication"]
    NextUI --> SupaStore["Supabase Storage (property-images, ownership-documents)"]
```

---

## 6. Module Descriptions

1. **Authentication & Single-Admin Bootstrap (`src/app/(auth)/*`, `src/app/api/admin/bootstrap`):** Public signup restricted strictly to `customer` and `owner` via `handle_new_user()` trigger clamping. Administrator promotion requires `ADMIN_BOOTSTRAP_SECRET` verified with `crypto.timingSafeEqual`, rate limiting, advisory locking, and `idx_single_admin`.
2. **Property Discovery & Management (`src/app/(public)/explore`, `src/app/api/properties`, `src/app/(dashboard)/owner/*`):** Multi-filter search, comparison up to 4 listings, favorites, and complete owner CRUD (create, edit, pause/unpublish, delete, photos, documents).
3. **MCDM Recommendation & Reverse Search (`src/lib/algorithms/mcdmRecommendation.ts`, `src/lib/algorithms/reverseMatching.ts`):** Evaluates and ranks published properties against customer requirements and supports plain-English quick extraction.
4. **OCR Document Analysis (`src/lib/ocr/documentAnalyzer.ts`, `src/app/api/documents/analyze`):** Extracts text from PDF `FlateDecode` streams and text operators, parses `Patta`, `EC`, and `Sale Deed` fields, compares against listing metadata, and flags discrepancies for manual review.
5. **Private Messaging & Notifications (`src/app/api/chat`, `src/app/api/notifications`, `src/components/ui/ConversationsInbox.tsx`):** Property-scoped private customer-owner conversations with read receipts and user-isolated notification alerts.
6. **Offers & Consent-Controlled Transparency (`src/app/api/offers`, `get_public_property_transparency` RPC):** Supports offer submission, acceptance, rejection, counteroffers, withdrawal, and independent customer transparency consent toggling.
7. **Concurrency-Safe Visit Scheduling (`src/lib/algorithms/intervalOverlap.ts`, `src/app/api/visits`, `check_visit_booking_overlap` trigger):** Enforces per-property interval non-overlap and owner-wide 180-minute IST start-time spacing.
8. **Administrative Moderation Console (`src/app/(dashboard)/admin`, `src/app/api/admin/*`):** Platform statistics, customer/owner account moderation, listing approval/rejection/pause/re-upload workflow, OCR evidence review, duplicate screening, and audit logs.

---

## 7. Technology Stack

- **Frontend Framework:** Next.js `16.3.8` (App Router, React `19.2.8`, TypeScript `5`)
- **Styling & Icons:** Tailwind CSS `v4`, `lucide-react`, `recharts`
- **Backend & Validation:** Next.js Route Handlers, `zod`
- **Database & Security:** Supabase PostgreSQL, Row-Level Security (RLS), PL/pgSQL Triggers & RPCs
- **Authentication & Storage:** `@supabase/ssr`, `@supabase/supabase-js`, Supabase Storage
- **Testing:** Node.js native test runner (`node --test`), TypeScript compiler (`tsc --noEmit`), ESLint `9`

---

## 8. Database Schema & Entity-Relationship Diagram

Core application tables (`24` total in `public` schema):
- **Identity & Listings:** `profiles`, `properties`, `property_images`, `property_documents`, `verification_reviews`
- **Discovery & Analytics:** `property_requirements`, `saved_searches`, `saved_properties`, `property_comparisons`, `property_views`, `price_history`, `recommendation_feedback`
- **Transactions & Communication:** `conversations`, `messages`, `offers`, `visit_slots`, `visit_bookings`, `inquiries`, `notifications`
- **Governance & Legacy Compatibility:** `property_reports`, `audit_logs`, `applications`, `application_documents`, `maintenance_requests`

```mermaid
erDiagram
    PROFILES ||--o{ PROPERTIES : owns
    PROFILES ||--o{ PROPERTY_REQUIREMENTS : defines
    PROFILES ||--o{ CONVERSATIONS : participates
    PROFILES ||--o{ OFFERS : submits_or_receives
    PROFILES ||--o{ VISIT_BOOKINGS : books_or_hosts
    PROFILES ||--o{ NOTIFICATIONS : receives
    PROPERTIES ||--o{ PROPERTY_IMAGES : has
    PROPERTIES ||--o{ PROPERTY_DOCUMENTS : has
    PROPERTIES ||--o{ VERIFICATION_REVIEWS : undergoes
    PROPERTIES ||--o{ CONVERSATIONS : linked_to
    PROPERTIES ||--o{ OFFERS : receives
    PROPERTIES ||--o{ VISIT_BOOKINGS : scheduled_for
    CONVERSATIONS ||--o{ MESSAGES : contains
    VISIT_SLOTS ||--o{ VISIT_BOOKINGS : fulfills
```

---

## 9. Data Flow & Use-Case Diagrams

### Level-1 Data Flow Diagram
```mermaid
flowchart LR
    Customer((Customer)) -->|Search / Requirements| RecEngine[WSM Matching Engine]
    RecEngine -->|Published Query| DB[(PostgreSQL + RLS)]
    DB -->|Ranked Scores + Explanations| Customer
    Customer -->|Message / Offer / Visit| TxAPI[Next.js API Guards]
    TxAPI -->|180m Trigger + Consent Checks| DB
    DB -->|Notifications| Owner((Owner))
    Owner -->|Listing + Patta/EC/Deed| Storage[(Private Storage)]
    Owner -->|Reverse Match Query| RecEngine
    Admin((Single Admin)) -->|OCR Analysis + Moderation| DB
```

### Use-Case Diagram
```mermaid
flowchart LR
    C((Customer)) --> UC1["Explore & Filter Listings"]
    C --> UC2["Guided & Natural-Language Search"]
    C --> UC3["Compare, Save & Message Owner"]
    C --> UC4["Submit Offer & Manage Consent"]
    C --> UC5["Book Conflict-Free Visit"]

    O((Owner)) --> UC6["Create, Edit & Manage Listings"]
    O --> UC7["Upload Photos & Title Documents"]
    O --> UC8["Reverse Match Active Requirements"]
    O --> UC9["Toggle Public Offer Transparency"]
    O --> UC10["Respond to Offers & Visit Requests"]

    A((Single Admin)) --> UC11["Manage Customer & Owner Accounts"]
    A --> UC12["Run OCR Check & Moderate Listings"]
    A --> UC13["Review Reports, Duplicates & Audit Logs"]
```

---

## 10. Core Algorithms Explained (Viva Reference)

### A. Weighted Sum Model (WSM) Recommendation Algorithm
Given a property $P$ and customer requirement $R$, mandatory invariants are checked first:
1. $P.\text{status} = \text{'published'}$ and not expired.
2. $P.\text{listing\_type} = R.\text{transaction\_type}$ and $P.\text{category} = R.\text{category}$.
3. If `flexible_budget` is `false`, $P.\text{price} \le R.\text{max\_budget}$.

For eligible properties, five normalized criterion utilities $s_i \in [0, 100]$ are computed:
- **Location ($w_1 = 0.30$):** Exact city & locality $= 100$; same city & generic/partial locality $= 65$–$85$; same city different locality $= 50$; different city $= 0$.
- **Budget ($w_2 = 0.30$):** Within max budget $= 100$; if flexible and $0\% < \text{overage} \le 50\%$, linearly decayed score $= \max(0, 100 - \text{overage} \times 200)$; $> 50\%$ overage $= 0$.
- **Property Type ($w_3 = 0.15$):** Exact sub-category $= 100$; partial name overlap $= 80$; compatible category $= 50$; category mismatch $= 0$.
- **Bedrooms ($w_4 = 0.15$):** $\Delta = |P_{\text{bed}} - R_{\text{bed}}|$ gives $100$ ($\Delta=0$), $70$ ($\Delta=1$), $40$ ($\Delta=2$), $10$ ($\Delta>2$).
- **Amenities ($w_5 = 0.10$):** Percentage of requested amenities matched on the property ($100$ if none specified).

$$\text{Score}(P, R) = \text{round}\left(0.30 s_{\text{loc}} + 0.30 s_{\text{bud}} + 0.15 s_{\text{type}} + 0.15 s_{\text{bed}} + 0.10 s_{\text{amen}}\right)$$

### B. Duplicate Detection & Similarity
Jaccard similarity on normalized amenity sets $J(A, B) = \frac{|A \cap B|}{|A \cup B|}$ (handling empty sets safely without division by zero) is combined with city, sub-category, price proximity, and built-up area proximity into an overall similarity score ($0$–$100$). Listings exceeding $85\%$ similarity during creation are automatically logged in `audit_logs` for admin review.

### C. OCR Document Analysis Workflow
1. Validates file extension (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.webp`) and size ($\le 5\text{ MB}$).
2. Decompresses PDF `FlateDecode` streams and extracts `BT...ET` text strings (`Tj`/`TJ` operators); detects encrypted PDFs (`ENCRYPTED_PDF`), empty files (`EMPTY_FILE`), and bitmap/raster scans (`NO_EXTRACTABLE_TEXT` / `IMAGE_REQUIRES_MANUAL_REVIEW`).
3. Parses deed attributes (Survey No, Patta No, Owner Name, District/Locality) via regex patterns.
4. Compares extracted attributes against listing metadata using normalized Levenshtein similarity $1 - \frac{d(a,b)}{\max(|a|,|b|)}$ and outputs neutral status signals: *"Information extracted successfully"*, *"Potential inconsistency detected"*, or *"Manual review recommended"*.

### D. Conflict-Free Visit Scheduling Algorithm (180-Minute Rule)
Enforced at both Next.js API (`/api/visits`) and PostgreSQL trigger (`trg_check_visit_booking_overlap`):
1. Acquires transaction-scoped owner lock: `pg_advisory_xact_lock(hashtext('visit_owner_' || NEW.owner_id::text))`.
2. Checks same-property interval overlap (`StartA < EndB AND StartB < EndA`) among active statuses (`pending`, `confirmed`).
3. Checks **all properties owned by `NEW.owner_id`** on the same `Asia/Kolkata` calendar date and rejects if $|\text{NEW.start\_time} - \text{existing.start\_time}| < 10800\text{ seconds}$ (180 minutes).
4. Excludes `cancelled`, `rejected`, and `completed` records, and excludes `NEW.id` during updates/rescheduling.

---

## 11. Security Architecture

- **Role Integrity:** Public registration clamps metadata roles to `'customer'` or `'owner'`. Trigger `protect_profile_role_escalation()` blocks self-escalation via `UPDATE public.profiles`.
- **Single Administrator Constraint:** Partial unique index `idx_single_admin` (`WHERE role = 'admin'`) allows at most one admin row in PostgreSQL. One-time bootstrap requires `ADMIN_BOOTSTRAP_SECRET` compared with `crypto.timingSafeEqual`, IP rate limiting (5 failures / 15 min), and `pg_advisory_xact_lock`. Legacy `promote_user_to_admin` is revoked from `PUBLIC, anon, authenticated`.
- **Server-Side Auth Guards:** Protected routes (`/api/admin/*`, `/api/properties` mutations, `/api/offers`, `/api/visits`, `/api/chat`, `/api/notifications`, `/api/documents/analyze`) verify JWT cookies and database roles via `requireAuth()`.
- **Storage Isolation:** `ownership-documents` is private (`5 MB` ceiling, path-traversal sanitized `{userId}/{entityId}/{timestamp}_{file}`) and served strictly via short-lived signed URLs.

---

## 12. Limitations & Future Enhancements

- **Limitations:**
  - Embedded text-layer extraction handles digital PDFs directly in Node.js; rasterized/handwritten scanned PDFs and photos are flagged for manual administrative review rather than running cloud OCR APIs.
  - In-memory rate limiting on `/api/admin/bootstrap` resets across serverless cold starts (complemented by PostgreSQL advisory locking and the single-admin unique index).
- **Future Enhancements:**
  - Optional self-hosted Tesseract worker integration for bitmap-only deed scans.
  - Geospatial map polygon search (PostGIS) and multilingual Tamil/Hindi UI localization.
