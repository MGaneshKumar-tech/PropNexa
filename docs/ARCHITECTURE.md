# PropNexa — System Architecture Documentation

**Brand:** PropNexa — Smart Property Management System with ML-Based Tenant Verification  
**Tech Stack:** Next.js App Router (16.3), TypeScript, Tailwind CSS, Supabase PostgreSQL, Supabase Auth, Supabase Storage, Python FastAPI ML Microservice  

---

## 1. System Overview

PropNexa is an India-first, evidence-based property management and transaction platform. It connects property owners, prospective tenants, buyers, and platform administrators through a secure, transparent, and AI-assisted workflow.

```mermaid
graph TD
    Client[Next.js App Router Frontend] -->|Auth / SSR API| SupabaseSSR[Supabase SSR Package]
    Client -->|REST Calls| FastAPI[Python FastAPI ML Microservice]
    SupabaseSSR -->|PostgreSQL & RLS| DB[(Supabase PostgreSQL Database)]
    SupabaseSSR -->|Storage API| Storage[(Supabase Storage Buckets)]
    
    subgraph Storage Buckets
        PublicBucket[property-images - Public]
        PrivateDocs[ownership-documents - Private]
        PrivateTenant[tenant-documents - Private]
    end
    
    subgraph ML Microservice
        RentModel[Rent Predictor]
        SuitabilityModel[Tenant Affordability Evaluator]
        NLPClassifier[Maintenance Classifier]
    end
```

---

## 2. Directory & Route Architecture

### App Router Structure (`src/app`)
- `(auth)/`: Login (`/login`) and Registration (`/register`) portals.
- `(dashboard)/`: Secured portals protected by Next.js middleware:
  - `/customer`: Tenant / Buyer hub (applications, saved properties, profile).
  - `/owner`: Property Owner portal (my properties, applications received, activity).
  - `/owner/create-listing`: 8-Step property wizard with title document uploads.
  - `/admin`: Moderation queue, OCR review, verification actions.
  - `/settings`: Profile management and security preferences.
- `(public)/`: Public routes (`/explore`, `/property/[id]`, `/verification-process`, `/how-it-works`, `/faq`, `/about`, `/privacy`, `/terms`).
- `api/ml/`: Next.js server-side API proxy routes for the ML microservice.

---

## 3. Database Schema Overview

The database runs on Supabase PostgreSQL with 13 core tables:

1. `profiles`: Extends `auth.users` (`id`, `email`, `full_name`, `phone`, `role`).
2. `properties`: Core property records (`category`, `sub_category`, `listing_type`, `price`, `security_deposit`, `verification_stage`, `status`).
3. `property_images`: Public image gallery linked to properties.
4. `property_documents`: Sensitive ownership evidence (Patta, EC, Sale Deed, Tax Receipts).
5. `verification_reviews`: Moderation logs, OCR text metadata, and risk scores.
6. `applications`: Rental/Sale/Lease applications with suitability scores.
7. `application_documents`: Sensitive tenant identity and income proof.
8. `inquiries`: Direct messaging records between users and owners.
9. `notifications`: In-app notification dispatch records.
10. `saved_properties`: User favorites.
11. `property_comparisons`: Comparison matrix records.
12. `maintenance_requests`: Tenant maintenance tickets.
13. `audit_logs`: Immutable security and action log records.

---

## 4. Machine Learning Microservice Integration

The Python FastAPI microservice operates on port 8000 and provides decision-support APIs:
- `/predict-rent`: Parametric regression estimating rental ranges based on city tier, built-up area, BHK, and verified amenities.
- `/application-suitability`: Responsible affordability evaluator computing rent-to-income ratios without discriminating on protected traits.
- `/categorize-maintenance`: NLP keyword classifier prioritizing maintenance tickets.
