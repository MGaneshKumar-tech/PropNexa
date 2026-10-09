# PropNexa — Security & Privacy Architecture

---

## 1. Security Overview

PropNexa implements a defense-in-depth security model protecting property ownership evidence, tenant financial records, and administrative moderation channels.

---

## 2. Key Security Controls

### A. Zero Secret Exposure
- `SUPABASE_SERVICE_ROLE_KEY` is strictly confined to server-side components ([`src/lib/supabase/server.ts`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/src/lib/supabase/server.ts)).
- Browser clients consume only the public `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

### B. PostgreSQL Row Level Security (RLS)
RLS is enabled across all database tables:
- `profiles`: Users edit only their own profile.
- `properties`: Published listings are publicly viewable; editing/deletion is restricted to verified owners (`auth.uid() = owner_id`).
- `property_documents` & `application_documents`: Restricted strictly to the document owner or platform administrators.

### C. Storage Bucket Access Control
- `property-images`: Public bucket for listing photos.
- `ownership-documents`: Private bucket. Access requires short-lived Signed URLs generated server-side for authenticated owners/admins.
- `tenant-documents`: Private bucket for sensitive identity and income proofs.
- **Path Enforcement**: Storage object paths enforce `{user_id}/...` as the root folder segment to align with storage RLS policies.

### D. Responsible Non-Discriminatory AI
- The ML suitability engine explicitly excludes caste, religion, gender, and ethnicity.
- Evaluation relies solely on consented financial parameters (rent-to-income ratio).
