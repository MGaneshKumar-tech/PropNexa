# PropNexa — Technical System Architecture

**Project Title:** PropNexa: Intelligent Property Recommendation and Requirement Matching System Using Multi-Criteria Decision-Making  
**Tagline:** Property + Next-Generation Technology  
**Framework:** Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4  
**Data & Auth:** Supabase PostgreSQL + Supabase Auth + Supabase Storage  

---

## 1. High-Level System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                     Client Browser (Desktop / Tablet / Mobile)           │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ HTTPS / JWT Cookie
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│              Next.js 16 App Router Server Layer (Turbopack)             │
│                                                                         │
│  ┌───────────────────────┐  ┌───────────────────┐  ┌─────────────────┐  │
│  │ HTTP Security Headers │  │ Server Auth Guard │  │ Rate Limiter    │  │
│  │ (CSP, HSTS, X-Frame)  │  │ (requireAuth)     │  │ (Sliding Window)│  │
│  └───────────────────────┘  └───────────────────┘  └─────────────────┘  │
│                                                                         │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │                     API Route Handlers (Edge / Node)              │  │
│  │  /api/recommendations      /api/reverse-matching  /api/similarity │  │
│  │  /api/visits               /api/offers            /api/reports    │  │
│  │  /api/requirements         /api/properties        /api/analytics  │  │
│  └─────────────────────────────────┬─────────────────────────────────┘  │
│                                    │                                    │
│  ┌─────────────────────────────────▼─────────────────────────────────┐  │
│  │                 PropNexa Pure Algorithmic Engine                  │  │
│  │                                                                   │  │
│  │  1. Multi-Criteria Decision-Making (Weighted Sum Model - WSM)     │  │
│  │  2. Bi-Directional Reverse Requirement Matching                   │  │
│  │  3. Jaccard Index & Weighted Attribute Similarity (Duplicates)    │  │
│  │  4. Interval Overlap Scheduling Conflict Checker                  │  │
│  └─────────────────────────────────┬─────────────────────────────────┘  │
└────────────────────────────────────┼────────────────────────────────────┘
                                     │ Supabase Client / SSR
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    Supabase PostgreSQL Cloud Services                   │
│                                                                         │
│  ┌─────────────────────────┐  ┌──────────────────────────────────────┐  │
│  │ Row Level Security(RLS) │  │ PostgreSQL Concurrency Triggers      │  │
│  │ (10+ Table Policies)    │  │ (trg_check_visit_booking_overlap)    │  │
│  └─────────────────────────┘  └──────────────────────────────────────┘  │
│                                                                         │
│  ┌─────────────────────────┐  ┌──────────────────────────────────────┐  │
│  │ Relational Entities     │  │ Supabase Storage Buckets             │  │
│  │ (properties, offers,    │  │ • property-images (Public)           │  │
│  │  visits, requirements)  │  │ • ownership-documents (Private)      │  │
│  └─────────────────────────┘  │ • tenant-documents (Private)         │  │
│                               └──────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Layered Architecture Principles

### Layer 1: Presentation & User Experience Layer
- **Responsive Role Portals:** Dedicated portals for Customers (`/customer`), Property Owners (`/owner`), and Platform Administrators (`/admin`).
- **Algorithm Transparency:** Interactive live demonstration sandbox at `/how-it-works` allowing users to tweak weights and observe score changes in real time.
- **Design Tokens:**
  - Primary Navy: `#0F2D4A`
  - Emerald Accent: `#10B981`
  - Mint Accent: `#D1F7E7`
  - Crisp Light Base: `#FAFCFB`

### Layer 2: Business & Algorithm Layer (`src/lib/algorithms/`)
- Fully decoupled, pure TypeScript mathematical models:
  - `mcdmRecommendation.ts`: Multi-attribute evaluation with WSM, configurable weight distribution, and transparency explanations.
  - `reverseMatching.ts`: Reverse requirement matching allowing owners to discover seekers.
  - `similarityDetection.ts`: Jaccard index for amenities and weighted attribute similarity for duplicate detection.
  - `intervalOverlap.ts`: Scheduling conflict detector ($StartA < EndB \land StartB < EndA$).

### Layer 3: Security & Authorization Layer (`src/lib/security/`)
- **SSR Session Management:** `@supabase/ssr` cookies with HttpOnly, Secure, and SameSite enforcement.
- **Server Guard (`requireAuth`):** Verifies authenticated user ID and database role (`customer`, `owner`, `admin`) directly against PostgreSQL.
- **Input Validation:** Zod schemas ([src/lib/validation/schemas.ts](src/lib/validation/schemas.ts)) strictly validating all property, requirement, offer, and booking payloads.
- **In-Memory Rate Limiting:** Sliding-window rate limiter preventing brute-force or spam submissions.

### Layer 4: Persistence & Storage Layer
- **PostgreSQL Database:** Normalized tables with foreign key cascades and updated-at triggers.
- **Database-Level Concurrency:** Interval overlap enforcement trigger (`trg_check_visit_booking_overlap`) preventing race conditions during simultaneous booking requests.
- **Isolated Storage:**
  - `property-images`: Public CDN access for property photos.
  - `ownership-documents` & `tenant-documents`: Private buckets accessible exclusively via short-lived signed URLs.

---

## 3. Application Route Hierarchy

| Route Path | Access Level | Description |
| :--- | :---: | :--- |
| `/` | Public | Landing page with hero, search, algorithm highlights, and FAQ |
| `/explore` | Public | Multi-attribute search, filter, and property cards |
| `/property/[id]` | Public / Auth | Property details, visit booking modal, offer modal, report modal |
| `/how-it-works` | Public | Interactive Algorithm Sandbox (WSM, Jaccard, Overlap) |
| `/login` & `/register` | Public | Supabase authentication with role-based onboarding |
| `/customer` | Protected (Customer) | Seeker workspace: requirements, recommendations, offers, visits, chats |
| `/owner` | Protected (Owner) | Owner workspace: listings, reverse matching, analytics, offers, calendar |
| `/owner/create-listing`| Protected (Owner) | Multi-step listing creation wizard with duplicate pre-screening |
| `/admin` | Protected (Admin) | Platform overview, moderation queue, duplicate review, benchmark |
