# PropNexa — Production Deployment Guide

---

## 1. Prerequisites & Environment Configuration

1. **Copy Environment Template**:
   ```bash
   cp .env.example .env.local
   ```
2. **Configure Supabase Credentials in `.env.local`**:
   ```env
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   NEXT_PUBLIC_SUPABASE_URL=https://imqfxmxtietgxjurrxbc.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-actual-supabase-anon-key-here
   SUPABASE_SERVICE_ROLE_KEY=your-actual-supabase-service-role-key-here
   NEXT_PUBLIC_ML_SERVICE_URL=http://127.0.0.1:8000
   ```

---

## 2. Database Migration

Run `supabase/migrations/01_initial_schema.sql` in your Supabase SQL Editor.

---

## 3. Storage Bucket Setup

Create the following 3 buckets in Supabase Dashboard:
- `property-images` (Public: ON)
- `ownership-documents` (Public: OFF - Private)
- `tenant-documents` (Public: OFF - Private)

---

## 4. Launch Application

```bash
npm run build
npm run start
```
