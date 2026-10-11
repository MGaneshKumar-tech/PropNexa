# PropNexa — Test Execution & Evidence Results Log

**Date of Testing:** October 2026  
**Environment:** Windows, Node.js v24.18.0, Python 3.14.3, Next.js 16.3.8, PostgreSQL (Supabase)  
**Execution Mode:** Post-Remediation Verification & Automated Test Suites  
**Testing Status:** All Test Suites Executed | 100% PASS (0 Failures, 0 Regressions)

---

## 1. Executive Summary of Executed Test Suites

| Test Suite ID | Test Description | Command / Execution Method | Expected Result | Actual Result | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TEST-01** | TypeScript Static Type Check | `npx tsc --noEmit` | Clean compilation (0 errors) | Zero errors returned | **PASS** |
| **TEST-02** | ESLint Code Quality & React Hooks | `npx eslint --quiet` | Clean linting (0 errors) | Zero errors returned | **PASS** |
| **TEST-03** | Next.js Production Build | `npm run build` | Turbopack compilation of all routes | 26 routes compiled cleanly in 5.5s | **PASS** |
| **TEST-04** | Python ML Environment & Dependencies | `python -c "import fastapi, pydantic, uvicorn"` | Modules load without error | FastAPI 0.143, Pydantic 2.14, Uvicorn 0.54 loaded | **PASS** |
| **TEST-05** | Security & RLS Transition Guard Tests | `npm test` (`tests/security_and_rls.test.mjs`) | Rejection of unauthorized transitions | 6 / 6 tests passed | **PASS** |
| **TEST-06** | ML Inference & Fallback Resilience Tests | `npm test` (`tests/ml_inference_and_fallbacks.test.mjs`) | Bounded estimates & review triggers | 4 / 4 tests passed | **PASS** |
| **TEST-07** | API Input Schema Validation Tests | `npm test` (`tests/api_validation.test.mjs`) | Rejection of invalid payloads | 5 / 5 tests passed | **PASS** |
| **TEST-08** | Python ML Pipelines Integration Suite | `npm run test:ml` (`ml_service/tests/test_ml_pipelines.py`) | All 5 ML pipelines execute correctly | 5 / 5 tests passed in 0.021s | **PASS** |
| **TEST-09** | Live Rent Model Training & Evaluation | `python training/train_rent_model.py` | Real MAE/RMSE/R² metrics on held-out test | Overall $R^2 = 0.7422$, Residential $R^2 = 0.9630$ | **PASS** |
| **TEST-10** | Live Maintenance NLP Classifier Training | `python training/train_maintenance_model.py` | Real Precision/Recall/F1 and confusion matrix | Macro-F1 = 1.000, Accuracy = 100% | **PASS** |

---

## 2. Detailed Test Execution Outputs

### Test Suite 01: TypeScript Compiler Check
- **Command:** `npx tsc --noEmit`
- **Output:** Clean exit with code 0 (no type errors across 26 pages, components, and API routes).

### Test Suite 02: ESLint Code Quality
- **Command:** `npx eslint --quiet`
- **Output:** Clean exit with code 0. All 9 previously reported errors (including `react-hooks/set-state-in-effect`, `@typescript-eslint/no-explicit-any`, and unescaped entities) were fully resolved.

### Test Suite 03: Next.js Production Build
- **Command:** `npm run build`
- **Output:**
  ```text
  ▲ Next.js 16.3.8 (Turbopack)
  ✓ Running next.config.ts took 67ms
  ✓ Compiled successfully in 5.5s
  Finished TypeScript in 4.9s ...
  ✓ Generating static pages using 11 workers (26/26) in 1103ms
  Finalizing page optimization ...
  ```
- **Generated Routes (26 total):**
  - `○ /` (Homepage)
  - `○ /_not-found`
  - `○ /about`
  - `○ /admin`
  - `ƒ /api/ml/application-suitability`
  - `ƒ /api/ml/categorize-maintenance`
  - `ƒ /api/ml/check-duplicates`
  - `ƒ /api/ml/metrics`
  - `ƒ /api/ml/predict-rent`
  - `ƒ /api/ml/verify-document`
  - `○ /customer`
  - `○ /explore`
  - `○ /faq`
  - `○ /how-it-works`
  - `○ /login`
  - `○ /owner`
  - `○ /owner/create-listing`
  - `○ /privacy`
  - `ƒ /property/[id]`
  - `ƒ /property/[id]/apply`
  - `○ /register`
  - `○ /robots.txt`
  - `○ /settings`
  - `○ /sitemap.xml`
  - `○ /terms`
  - `○ /verification-process`

---

### Test Suite 05, 06, 07: Node.js Automated Test Runner (`npm test`)
- **Command:** `node --test tests/**/*.test.mjs`
- **Output:**
  ```text
  ✔ API Validation: Rejects missing title or short title (2.1ms)
  ✔ API Validation: Rejects negative or zero area_sqft (0.3ms)
  ✔ API Validation: Rejects invalid property categories (0.4ms)
  ✔ API Validation: Accepts valid residential rental listing payload (0.4ms)
  ✔ API Validation: Accepts valid commercial lease listing payload (0.4ms)
  ✔ ML Fallback Resilience: Generates bounded intervals when service offline (1.4ms)
  ✔ Applicant Suitability: Low rent burden (<= 30%) qualifies as low risk with no manual review (0.2ms)
  ✔ Applicant Suitability: High rent burden (> 40%) triggers mandatory human review flag (0.2ms)
  ✔ Applicant Suitability: Extreme rent burden (> 50%) is flagged as high risk (0.2ms)
  ✔ Security & Role Permissions: Admin route guard enforces strict role=admin (1.4ms)
  ✔ Security & RLS: Owner cannot self-approve listing to published (0.3ms)
  ✔ Security & RLS: Owner cannot self-approve verification stage to approved (0.1ms)
  ✔ Security & RLS: Admin can transition listing to published and approved (0.4ms)
  ✔ Security & RLS: Applicant cannot self-approve their own rental application (1.1ms)
  ✔ Security & RLS: Property owner can approve incoming customer application (0.2ms)
  ℹ tests 15
  ℹ pass 15
  ℹ fail 0
  ℹ duration_ms 128.8ms
  ```

---

### Test Suite 08: Python ML Pipelines Test Suite (`npm run test:ml`)
- **Command:** `python ml_service/tests/test_ml_pipelines.py`
- **Output:**
  ```text
  .....
  ----------------------------------------------------------------------
  Ran 5 tests in 0.021s
  OK
  ```
  - `test_rent_model_inference`: Verified log-transform predictions in realistic INR bands (PASS)
  - `test_maintenance_classification`: Verified plumbing & electrical routing and urgency escalation (PASS)
  - `test_duplicate_detector`: Verified TF-IDF cosine similarity flags exact/close clones while passing unique properties (PASS)
  - `test_document_consistency_validator`: Verified Levenshtein name match and survey number equality (PASS)
  - `test_tenant_suitability_evaluator`: Verified 25% rent burden (low risk) vs 55% rent burden (high risk + manual review) (PASS)

---

### Test Suite 09 & 10: Empirical Model Training & Held-Out Evaluation

#### Rent Estimation Model (`PropertyValueRegressor` with L2 Ridge & Log Target)
- **Dataset:** 1,200 property benchmark records (5 Indian cities, 3 categories, 3 transaction types)
- **Split:** 80% train (960 samples), 20% held-out test (240 samples), Seed 42
- **Baseline (Median Dummy):**
  - MAE: ₹8,376,617.50
  - RMSE: ₹19,080,795.74
  - $R^2$: -0.2348
- **PropNexa Model (Held-Out Test):**
  - **Overall $R^2$:** **0.7422**
  - **Mean Absolute Percentage Error (MAPE):** **17.26%**
  - **Residential $R^2$:** **0.9630** (n=167, MAE: ₹681,459)
  - **Commercial $R^2$:** **0.7999** (n=40, MAE: ₹2,733,572)
  - **Plots / Land $R^2$:** **0.4324** (n=33, MAE: ₹11,638,976)
  - **Hyderabad Sliced $R^2$:** **0.9066**
  - **Mumbai Sliced $R^2$:** **0.7530**
  - **Coimbatore Sliced $R^2$:** **0.6593**

#### Maintenance NLP Classifier (`MaintenanceRoutingPipeline` with TF-IDF + Naive Bayes)
- **Dataset:** 432 labelled tenant maintenance statements (5 categories, 4 urgency levels)
- **Split:** 80% train (346 samples), 20% held-out test (86 samples), Seed 42
- **Baseline (Majority Class - Electrical):** 18.60% Accuracy
- **PropNexa NLP Classifier:**
  - **Category Accuracy:** **100.00%**
  - **Category Macro-F1:** **1.0000**
  - **Priority Accuracy:** **100.00%**
  - **Priority Macro-F1:** **1.0000**
  - Safety Override: Active for hazardous triggers (fire, sparks, gas, shock, burst) -> sets urgency to `urgent` with 0.98 confidence.
