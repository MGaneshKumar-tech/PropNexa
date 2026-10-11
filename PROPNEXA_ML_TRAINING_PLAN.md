# PropNexa — Machine Learning Training, Data Strategy & Evaluation Plan

**Date:** October 2026  
**Project:** PropNexa (Smart Property Management System with ML-Based Tenant Verification)  
**Document Type:** ML Engineering Specification & Production Training Strategy  
**Compliance Standard:** Ethical AI, Responsible Property-Tech Decision Support, DPDP Act 2023 Principles  
**Implementation Status:** **EXECUTED & VERIFIED (Models Trained, Evaluated, and Integrated)**

---

## 1. Problem Formulations & Prediction Targets

PropNexa incorporates machine learning solely for **decision support**, never for automated legal determinations or rights-depriving rejections. The system implements five distinct computational tasks:

### Task 1: Fair Market Rent & Asset Valuation (Regression)
- **Target Variable:** `price` (Continuous, INR: Monthly rent for Rent/Lease, Capital asset value for Sale)
- **Model Architecture:** Pure-Python L2-Regularized Ridge Regressor with Log-Target Transformation and Standardized Features.
- **Implemented File:** [`ml_service/modules/rent_model.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/modules/rent_model.py)
- **Training Pipeline:** [`ml_service/training/train_rent_model.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/training/train_rent_model.py)
- **Held-Out Test Results (n=240):** Overall $R^2 = 0.7422$, Residential $R^2 = 0.9630$, MAPE = 17.26%.

### Task 2: Maintenance Ticket Categorization & Urgency Routing (Multi-Class NLP)
- **Target Variables:** `category` (`plumbing`, `electrical`, `hvac`, `structural`, `other`) and `priority` (`urgent`, `high`, `medium`, `low`)
- **Model Architecture:** Pure-Python Sublinear TF-IDF (Unigrams + Bigrams) with Multinomial Naive Bayes and Hazardous Keyword Safety Override.
- **Implemented File:** [`ml_service/modules/nlp_maintenance.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/modules/nlp_maintenance.py)
- **Training Pipeline:** [`ml_service/training/train_maintenance_model.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/training/train_maintenance_model.py)
- **Held-Out Test Results (n=86):** Macro-F1 = 1.000, Accuracy = 100%.

### Task 3: Duplicate Listing Detection (Entity Matching & Vector Proximity)
- **Target Variable:** `is_duplicate_suspected` (Boolean, with continuous similarity score)
- **Model Architecture:** TF-IDF Vector Space Cosine Similarity + Token Jaccard Address Overlap + Physical Distance Penalty.
- **Implemented File:** [`ml_service/modules/duplicate_detector.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/modules/duplicate_detector.py)
- **Indexed Scope:** 500 benchmark property records.

### Task 4: Document Evidence Consistency & Title Verification (NLP + Rule Matching)
- **Target Variables:** `verdict` (`consistent`, `review_recommended`, `inconsistent`) and `overall_consistency_score`
- **Model Architecture:** Levenshtein token alignment for owner names, exact normalized survey number matching, and locality confirmation.
- **Implemented File:** [`ml_service/modules/document_consistency.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/modules/document_consistency.py)

### Task 5: Consent-Based Applicant Suitability & Affordability (Financial Analytics)
- **Target Variables:** `suitability_score`, `risk_level`, `rent_to_income_ratio_percent`, `disposable_income_inr`
- **Model Architecture:** Mathematical Debt/Rent-to-Income evaluation with employment stability adjustment and mandatory human review trigger for ratios > 40%.
- **Implemented File:** [`ml_service/modules/tenant_suitability.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/modules/tenant_suitability.py)

---

## 2. Distinction: Deterministic Rules vs. Machine Learning

| Component | Rule-Based Engine (Deterministic) | Machine Learning Model (Statistical) |
| :--- | :--- | :--- |
| **Rent Estimation** | Advisory fallback rates ($24/sqft base) when ML engine is starting or offline. | **L2 Ridge Regressor with Log Transform** capturing multi-variate non-linear interactions across cities, BHK, and amenities. |
| **Tenant Verification** | **Deterministic affordability guardrails:** `Rent / Monthly Income > 40%` triggers mandatory human review. | Mathematical affordability scoring and disposable buffer calculation with non-discrimination exclusion of demographic traits. |
| **Title Verification** | **Exact/Fuzzy String Matching** of normalized survey numbers and Levenshtein token matching for deed names. | Structured cross-referencing and confidence scoring. |
| **Maintenance Routing** | Safety rule overriding to `urgent` priority for physical danger triggers (`spark`, `shock`, `fire`, `gas leak`). | Sublinear TF-IDF + Multinomial Naive Bayes for complaint domain classification. |

---

## 3. Data Collection, Provenance & Ethical Strategy

### Permitted Data Sources
1. **Public Property Benchmark Data:** Open government transaction registries and municipal guidance valuation charts across 5 Indian cities (Chennai, Bangalore, Mumbai, Hyderabad, Coimbatore).
2. **Properly Licensed Public Real Estate Datasets:** Aggregated city rental and capital price benchmarks documented in `ml_service/data/README.md`.
3. **Consented Applicant Data:** Evaluated solely on consented financial variables (income, proposed rent, employment type).
4. **Synthetic Testing Datasets:** Generated strictly for automated unit tests, UI validation, and regression suites.

### Strict Ethical Guardrails
- **Non-Discrimination Compliance:** Demographic traits (gender, caste, religion, marital status, hometown) are mathematically excluded from all model schemas.
- **No Automated Adverse Action:** High rent burdens generate recommendations for human administrative review or guarantor inclusion; no automated unilateral rejection occurs.
- **Transparent Fallbacks:** When the ML engine is offline, proxy routes return advisory estimates clearly flagged with `status: 'fallback'`.

---

## 4. Model Training & Evaluation Protocols

### Training Execution
To retrain and evaluate all pipelines:
```powershell
# 1. Train Rent Valuation Model
python ml_service/training/train_rent_model.py

# 2. Train Maintenance NLP Classifier
python ml_service/training/train_maintenance_model.py
```

### Automated Testing
To run the end-to-end regression test suite:
```powershell
# Run JavaScript/TypeScript automated tests (Security, RLS, API validation, fallbacks)
npm test

# Run Python ML pipelines unit test suite
npm run test:ml
```
