# PropNexa — Intelligent Property Recommendation and Requirement Matching System Using Multi-Criteria Decision-Making

[![Next.js](https://img.shields.io/badge/Next.js-16.3-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.0-38B2AC?logo=tailwind-css)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%26_Auth-3ECF8E?logo=supabase)](https://supabase.com/)
[![Node.js Tests](https://img.shields.io/badge/Node.js_Tests-53%20Passing-brightgreen)](tests/)

**Project Title:** PropNexa: Intelligent Property Recommendation and Requirement Matching System Using Multi-Criteria Decision-Making  
**Tagline:** Property + Next-Generation Technology  
**Academic Degree:** Final-Year B.E. Computer Science and Engineering Project  
**Repository:** [MGaneshKumar-tech/PropNexa](https://github.com/MGaneshKumar-tech/PropNexa)

---

## 1. Project Objective & Identity

PropNexa is an algorithm-driven real estate recommendation and requirement matching platform connecting property owners and seekers. Unlike conventional property listing portals that rely on rigid binary filters and unverified duplicate ads, PropNexa introduces:

1. **Multi-Criteria Decision-Making (MCDM):** Evaluates multi-attribute trade-offs using the Weighted Sum Model (WSM) across location, budget, property type, bedrooms, and amenities.
2. **Bi-Directional Reverse Requirement Matching:** Empowers property owners to evaluate their properties against active customer requirement profiles to proactively discover qualified buyers/tenants.
3. **Similarity & Duplicate Listing Detection:** Employs Jaccard Similarity on amenity sets ($J = |A \cap B| / |A \cup B|$) and Weighted Attribute Similarity to flag potential duplicate listings ($\ge 80\%$) for administrative review.
4. **Concurrency-Safe Property Visit Scheduling:** Utilizes the Interval Overlap Detection Algorithm ($StartA < EndB \land StartB < EndA$) enforced at the PostgreSQL database level to guarantee zero double-booked appointments.
5. **Three Role Ecosystem:** Purpose-built, secure workspaces for **Customers**, **Property Owners**, and **Platform Administrators**.

> **Design Principle:** Pure algorithm-based engine. No external paid APIs, no machine learning dependencies, and no third-party black-box services.

---

## 2. Technology Stack

- **Frontend Framework:** Next.js 16 App Router (with React 19, TypeScript, and Tailwind CSS v4)
- **Backend & Database:** Supabase PostgreSQL, Supabase Auth (JWT SSR sessions), and Supabase Storage
- **Security:** PostgreSQL Row Level Security (RLS) on all tables, HttpOnly cookie sessions, rate limiting, and HTTP security headers
- **Algorithm Engine:** Pure TypeScript mathematical models ([src/lib/algorithms/](src/lib/algorithms/))
- **Testing:** Node.js native test runner ([tests/](tests/)) with 53 automated unit and integration tests

---

## 3. Four Core Algorithmic Contributions

| Algorithm | Formula / Technique | Purpose |
| :--- | :--- | :--- |
| **Weighted Sum Model (WSM)** | $\text{Score} = \sum_{i=1}^{5} (w_i \times s_i)$ | Ranks properties by balancing Location (30%), Budget (30%), Type (15%), Bedrooms (15%), and Amenities (10%). |
| **Reverse Property Matching** | $\text{Match} = \text{WSM}(\text{OwnerProperty}, \text{CustomerRequirement})$ | Matches owner properties against seekers' requirements. |
| **Jaccard Amenity Similarity** | $J(A, B) = \frac{\|A \cap B\|}{\|A \cup B\|}$ | Computes discrete amenity set overlap between listings. |
| **Weighted Attribute Similarity** | $\sum (w_j \times S_j) \ge 80\%$ | Flags potential duplicate property advertisements for administrative moderation. |
| **Interval Overlap Detection** | $StartA < EndB \land StartB < EndA$ | Enforces conflict-free calendar booking in PostgreSQL triggers. |

For mathematical formulations, criteria scoring utility curves, and complexity benchmarks, read [ALGORITHMS.md](ALGORITHMS.md).

---

## 4. Role-Based Capabilities

### A. Customer / Seeker Workspace (`/customer`)
- Multi-attribute property search and filtering across Sale, Rent, and Lease
- Submit, edit, and deactivate customized property requirement profiles
- View transparent WSM recommendation scores and match explanations
- Compare up to 4 properties side-by-side ([src/components/ui/CompareModal.tsx](src/components/ui/CompareModal.tsx))
- Save favorites and manage recently viewed listings
- Submit structured offers and counteroffers
- Book conflict-free property visit appointments
- Private, property-linked chat messaging with owners

### B. Property Owner & NRI Workspace (`/owner`)
- Multi-step property creation wizard with image uploads ([/owner/create-listing](src/app/(dashboard)/owner/create-listing/page.tsx))
- Real-time property analytics (total views, unique views, inquiries, visit conversions)
- Property lifecycle status management (Draft, Published, Paused, Sold, Rented, Leased, Expired)
- Reverse requirement matching showing interested seekers
- Respond to inquiries and negotiate customer offers
- Calendar visit slot management (confirm, reschedule, cancel)

### C. Administrator Console (`/admin`)
- Platform overview metrics and live PostgreSQL database counts
- Listing review queue with duplicate risk indicators
- Moderation queue for user-submitted property reports
- Flagged duplicate listing side-by-side inspection
- Interactive Algorithm Evaluation Benchmark Console

---

## 5. Security & Data Governance

1. **Server-Enforced Authorization:** Role verification occurs strictly on the server via `requireAuth` ([src/lib/security/authGuard.ts](src/lib/security/authGuard.ts)). Users cannot escalate their own roles.
2. **Row Level Security (RLS):** All 10+ tables enforce RLS policies preventing unauthorized cross-user reads and writes.
3. **Private Document Storage:** Title deeds and tenant documents reside in private storage buckets (`ownership-documents`, `tenant-documents`) accessible only via signed server URLs. `getPublicUrl()` is never used for private files.
4. **Concurrency Safety:** PostgreSQL trigger `trg_check_visit_booking_overlap` prevents simultaneous overlapping appointment reservations.
5. **Neutral Disclaimers:** Uses honest, legally accurate terminology: *"Owner-submitted listing"*, *"Listing information provided by owner"*, and *"Recommendation based on entered preferences"*.

---

## 6. Project Setup & Execution

### Prerequisites
- Node.js 20+ (LTS recommended)
- Supabase project credentials in `.env.local`

### A. Install Dependencies
```bash
npm install
```

### B. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### C. Run Automated Tests
```bash
npm test
```
Executes all 53 unit and integration tests covering MCDM calculations, reverse matching, Jaccard similarity, interval overlap, RLS policies, and API validation.

### D. Run TypeScript Validation
```bash
npx tsc --noEmit
```

### E. Run Production Build
```bash
npm run build
```

---

## 7. Key Project Documentation

- [**ALGORITHMS.md**](ALGORITHMS.md) — Comprehensive mathematical formulations, weight matrices, utility functions, and benchmark logs.
- [**DATABASE_SCHEMA.md**](DATABASE_SCHEMA.md) — Database design, entity relationship diagrams, tables, triggers, and RLS policies.
- [**ARCHITECTURE.md**](ARCHITECTURE.md) — System architecture, routing map, security models, and storage bucket configuration.
- [**supabase/migrations/**](supabase/migrations/) — Versioned SQL migration files including `04_propnexa_mcdm_and_workflows.sql`.

---

## 8. License & Academic Attribution
Developed as a final-year B.E. Computer Science and Engineering Capstone Project.  
Copyright © 2026 PropNexa Team. All rights reserved.
