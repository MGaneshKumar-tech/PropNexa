# PropNexa — Technical Architecture & Component Flow

## System Layer Architecture

```text
[ Client Browser / PWA ]
       │
       ▼
[ Next.js 14+ App Router ] ── (Server Actions / Server Components)
       │
       ├──────────────────────────┐
       ▼                          ▼
[ Supabase Services ]     [ Python FastAPI ML Microservice ]
   ├── Auth (JWT)            ├── /predict-rent
   ├── Postgres DB + RLS     ├── /application-suitability
   └── Private Storage       └── /categorize-maintenance
```

## Key Architectural Principles
1. **Server-Side Security First**: Authentication and authorization are validated on the server via `@supabase/ssr` cookies and PostgreSQL RLS.
2. **Modular Microservice**: Machine learning components run as a decoupled Python FastAPI microservice, accessible via Next.js API route proxies.
3. **Responsive Design System**: Utility-first CSS using Tailwind with custom brand tokens:
   - Primary Navy: `#0F2D4A`
   - Emerald Accent: `#10B981`
   - Mint Background Accent: `#D1F7E7`
   - Warm White Base: `#FAFCFB`
