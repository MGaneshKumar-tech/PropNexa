# PropNexa — Security, Privacy & Compliance Architecture

## 1. Secret Management
- `SUPABASE_SERVICE_ROLE_KEY` is restricted strictly to server-side executions (`src/lib/supabase/server.ts`).
- Public browser client (`src/lib/supabase/client.ts`) consumes only `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## 2. PostgreSQL Row Level Security (RLS)
- Every table has RLS explicitly enabled (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`).
- Sensitive ownership deeds and Patta proofs are restricted to document owners and admins.

## 3. Privacy & Non-Discrimination
- ML suitability algorithms evaluate consented financial indicators only. Protected demographic attributes (gender, caste, religion) are prohibited.
- Private user dashboards and document URLs specify `noindex, nofollow` headers to prevent search engine indexing.
