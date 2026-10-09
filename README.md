# PropNexa — Smart Property Management System with ML-Based Tenant Verification

[![Next.js](https://img.shields.io/badge/Next.js-16.3-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.0-38B2AC?logo=tailwind-css)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%26_Auth-3ECF8E?logo=supabase)](https://supabase.com/)
[![FastAPI](https://img.shields.io/badge/Python-FastAPI_ML-009688?logo=fastapi)](https://fastapi.tiangolo.com/)

**Academic Project:** Final-year B.E. Computer Science & Engineering  
**Brand Identity:** PropNexa — Property + Next-Generation Technology  
**Repository:** [MGaneshKumar-tech/PropNexa](https://github.com/MGaneshKumar-tech/PropNexa)  

---

## 1. Project Identity & Vision

PropNexa is an India-first, evidence-based property management and transaction-support platform designed to address real-world real estate challenges:

- **Evidence-First Property Listings**: Listings are linked with title evidence (Patta, EC, Sale Deed, Tax Receipts), OCR extraction, and moderation status.
- **Remote Owner Management**: Enables NRIs and out-of-city owners to manage listings, tenant applications, and maintenance requests remotely.
- **Responsible ML Decision Support**: Explainable, consent-based tenant affordability evaluation (rent-to-income ratio) and automated rental estimation. Protected traits (caste, religion, gender) are strictly excluded.
- **Privacy-First Security**: PostgreSQL Row Level Security (RLS) and private storage buckets protect sensitive ownership and applicant documents.

---

## 2. Technology Stack

- **Frontend Framework**: Next.js App Router (16.3) with TypeScript & Tailwind CSS
- **Backend & Auth**: Supabase Auth, PostgreSQL Database, Supabase SSR
- **Storage**: Supabase Storage Buckets (`property-images`, `ownership-documents`, `tenant-documents`)
- **Machine Learning**: Python FastAPI Microservice (`ml_service/main.py`) with NumPy & Scikit-learn algorithms

---

## 3. Comprehensive Project Documentation (`docs/`)

- [**Requirements Traceability Matrix**](docs/REQUIREMENTS_TRACEABILITY.md) — Unique requirement IDs, implementation status, and verification tests.
- [**System Architecture**](docs/ARCHITECTURE.md) — Next.js routing, PostgreSQL schema, RLS policies, and ML service integration.
- [**Security & Privacy**](docs/SECURITY.md) — Auth flow, zero secret leakage, RLS policies, and private document security.
- [**Verification Workflow**](docs/VERIFICATION_WORKFLOW.md) — 5-tier evidence verification, OCR extraction, and moderation queue.
- [**ML Methodology & Dataset Strategy**](docs/ML_DATASET_AND_TRAINING.md) — Algorithmic models, dataset provenance, metrics, and ethical guardrails.
- [**Engineering Test Report**](docs/TEST_REPORT.md) — Verification logs for TypeScript checks, Next.js build, and server routes.
- [**Deployment Guide**](docs/DEPLOYMENT.md) — Step-by-step setup, environment configuration, and migration instructions.

---

## 4. Quick Start

### A. Environment Configuration
Create a `.env.local` file in the project root:
```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://imqfxmxtietgxjurrxbc.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-actual-supabase-anon-key-here
SUPABASE_SERVICE_ROLE_KEY=your-actual-supabase-service-role-key-here
NEXT_PUBLIC_ML_SERVICE_URL=http://127.0.0.1:8000
```

### B. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### C. Run Python ML Microservice
```bash
cd ml_service
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

---

## 5. Verification Commands

```bash
# Run TypeScript compilation check
npx tsc --noEmit

# Run production build
npm run build
```
