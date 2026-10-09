# PropNexa — Master Project Requirements & Specifications

## 1. Project Purpose & Scope
**PropNexa** (Property + Next-Generation Technology) is an intelligent real-estate management platform engineered for property owners, Non-Resident Indians (NRIs), tenants, buyers, commercial applicants, and administrators. 

### Academic Context
- **Title**: Smart Property Management System with ML-Based Tenant Verification
- **Degree**: B.E. Computer Science and Engineering Capstone Project
- **Target Audience**: NRIs, landlords, property buyers, residential/commercial tenants, platform admins.

---

## 2. Core Functional Modules

### A. Property Management & Categories
- **Residential**: Independent Houses, Apartments, Villas, Gated Communities.
- **Commercial**: Retail Shops, Corporate Offices, Commercial Buildings, Warehouses.
- **Land & Plots**: Residential Plots, Commercial Land, Industrial Land.
- **Listing Types**: Sale, Rent, Long-term Lease.

### B. Distinct Application Workflows
1. **Rent Application**: Verified applicant identity, income proof, rent-to-income ratio evaluation, requested move-in date.
2. **Lease Application**: Intended business/commercial use, proposed lease tenure, company registration proof.
3. **Sale Buyer Application**: Buyer readiness, financing mode (cash / home loan pre-approval), purchase conditions.

### C. 5-Tier Property Verification Pipeline
1. `Identity Checked`: Landlord authentication via Supabase Auth.
2. `Evidence Submitted`: Secure upload of Patta certificate, Encumbrance Certificate (EC), registered Sale Deed, and Tax Receipts.
3. `Evidence Reviewed`: OCR document text extraction and cross-document survey number consistency audit.
4. `Listing Moderated`: Platform admin moderation queue with duplicate listing score review.
5. `Listing Approved`: Issue Verified Badge and enable public discovery indexing.

### D. Machine Learning Module (Python FastAPI)
- **Rent Estimator**: Regression model estimating fair market rent ranges using location, area sq.ft, BHK configuration, and amenities.
- **Explainable Tenant Suitability**: Objective, consented financial scoring algorithm excluding protected demographic traits.
- **Maintenance NLP Classifier**: Natural Language Processing ticket categorization and priority assignment.
- **Duplicate & Anomaly Detection**: Image perceptual hashing and description text similarity check.

---

## 3. Mandatory Security & Privacy Rules
- **No Service-Role Key Leakage**: Browser code strictly uses `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- **Row Level Security (RLS)**: Mandatory PostgreSQL RLS on all tables.
- **Private Storage**: Sensitive deeds, Patta certificates, and applicant identity documents are stored in private buckets with short-lived signed URLs.
- **Non-Indexing**: Private dashboard routes (`/customer`, `/owner`, `/admin`) enforce `noindex, nofollow`.
