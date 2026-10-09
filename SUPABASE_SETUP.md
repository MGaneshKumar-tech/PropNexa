# PropNexa — Supabase Configuration & Execution Manual

## Quick Setup Steps
1. Create a free project at [supabase.com](https://supabase.com).
2. Copy credentials into `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   ```
3. Run the SQL script from `supabase/migrations/01_initial_schema.sql` in the Supabase SQL Editor.
4. Create 3 Storage Buckets in Supabase Dashboard:
   - `property-media` (Public Access: ON)
   - `verification-docs` (Public Access: OFF - Private)
   - `applicant-docs` (Public Access: OFF - Private)
