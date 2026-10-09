# PropNexa — PostgreSQL Database Schema & RLS Specification

## Overview of Database Entities
The PostgreSQL schema is managed via `supabase/migrations/01_initial_schema.sql`.

| Entity Name | Primary Key | Key Foreign Keys | Purpose |
| :--- | :--- | :--- | :--- |
| `profiles` | `id` (UUID) | `auth.users(id)` | User roles (`customer`, `owner`, `admin`), phone, full name. |
| `properties` | `id` (UUID) | `owner_id` -> `profiles(id)` | Listing metadata, sq.ft, bedrooms, city, verification stage, status. |
| `property_images` | `id` (UUID) | `property_id` -> `properties(id)` | Property photos and floor plans. |
| `property_documents` | `id` (UUID) | `owner_id`, `property_id` | Patta, EC, Sale Deed, Tax Receipts (Private access). |
| `verification_reviews`| `id` (UUID) | `property_id`, `reviewer_id` | Admin review history, OCR match scores, moderation notes. |
| `applications` | `id` (UUID) | `applicant_id`, `property_id` | Rent, Lease, Sale applications, ML suitability score. |
| `application_documents`| `id` (UUID)| `application_id`, `applicant_id`| Sensitive tenant/buyer ID & income proofs (Private access). |
| `inquiries` | `id` (UUID) | `sender_id`, `recipient_id` | Direct messages between applicants and owners. |
| `notifications` | `id` (UUID) | `user_id` -> `profiles(id)` | User alert notifications. |
| `saved_properties` | `id` (UUID) | `user_id`, `property_id` | Favorite saved listings. |
| `property_comparisons`| `id` (UUID) | `user_id`, `property_id` | Comparison matrix selection (Max 3 per user). |
| `maintenance_requests`| `id` (UUID) | `requested_by`, `property_id`| Maintenance tickets (Plumbing, Electrical, HVAC, Structural). |
| `audit_logs` | `id` (UUID) | `user_id` | System-wide audit log for compliance. |

---

## Row Level Security (RLS) Summary
- **Public**: Published listings (`status = 'published'`) can be read by anyone.
- **Owners**: Full CRUD control over properties and document uploads belonging to `owner_id = auth.uid()`.
- **Applicants**: Full read/write access to their submitted applications and application document uploads.
- **Admins**: Elevated RLS access for verification review and moderation across all records.
