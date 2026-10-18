# PropNexa — Machine Learning Improvement & Production Validation Plan

**Document Version:** 2.1.0  
**Status:** PROPOSED & PENDING TECHNICAL REVIEW (No code or models modified)  
**Author:** Senior Machine Learning & Application Security Review Lead  
**Audit Baseline:** [`ml_data_quality_and_accuracy_audit_report.md`](file:///C:/Users/Ganesh%20Kumar%20M/.gemini/antigravity-ide/brain/b9df5f6e-7327-45f5-a25f-fd0350a622c1/ml_data_quality_and_accuracy_audit_report.md)  
**Compliance Standard:** Ethical AI, DPDP Act 2023 Principles, Non-Adverse Automated Decision Boundaries  

---

## 1. Executive Strategy & Prioritization

Following the technical findings of the October 2026 Audit Report, this document establishes a concrete, reproducible engineering roadmap to transition PropNexa's machine learning components from **initial synthetic development benchmarks** to **empirically validated, production-grade decision-support systems**.

### Phased Priority Order
1. **Priority 1 (Phase 1): Maintenance NLP Classifier Generalization Overhaul**
   - *Problem:* Severe train/test contamination (36 synthetic templates expanded 12x) produced a false 100% test accuracy that collapsed to 27.38% on unseen templates.
   - *Target:* Replace template expansion with disjoint, real-world ticket distributions; implement out-of-distribution (OOD) uncertainty routing and strict GroupKFold evaluation.
2. **Priority 2 (Phase 2): Property Valuation Decoupling (Rent vs. Sale Regressors)**
   - *Problem:* Conflating monthly rent (₹10k–₹1.5L) with asset sales (₹30L–₹10Cr) distorted pooled metrics (pooled MAE of ₹25.3 Lakhs).
   - *Target:* Separate into dedicated `ResidentialRentRegressor` and `AssetSaleValuationRegressor` pipelines with city-specific guideline rate baselines.
3. **Priority 3 (Phase 3): Ground-Truth Benchmark for Duplicate Listing Detection**
   - *Problem:* Currently evaluated only on trivial exact-string unit tests; precision and recall under real-world paraphrasing or image variations are inconclusive.
   - *Target:* Curate a human-annotated 200-pair benchmark (true duplicates, near-duplicates, distinct properties) and tune decision threshold $\tau$ using Precision-Recall AUC.
4. **Phase 4: Affirmative Safeguards for Financial Suitability & Document Validation**
   - *Target:* Maintain strict rule-based boundaries; prevent unvalidated statistical models from rendering automated adverse rental decisions.

---

## 2. Model-by-Model Improvement Specifications

---

### Model 1: Maintenance Ticket NLP Classifier & Urgency Router

#### 1. Target Existing Files
- **Inference Module:** [`ml_service/modules/nlp_maintenance.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/modules/nlp_maintenance.py)
- **Training Pipeline:** [`ml_service/training/train_maintenance_model.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/training/train_maintenance_model.py)
- **Dataset Generation / Ingestion:** [`ml_service/data/generate_dataset.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/data/generate_dataset.py) $\rightarrow$ Replace with `ml_service/data/build_maintenance_corpus.py`
- **Benchmark Artifacts:** [`ml_service/data/maintenance_benchmark.json`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/data/maintenance_benchmark.json), [`ml_service/models/maintenance_classifier.json`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/models/maintenance_classifier.json), [`ml_service/models/maintenance_evaluation_metrics.json`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/models/maintenance_evaluation_metrics.json)
- **API Endpoint:** [`ml_service/main.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/main.py) (`/categorize-maintenance`)
- **Integration Tests:** [`ml_service/tests/test_ml_pipelines.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/tests/test_ml_pipelines.py)

#### 2. Real-World Data Acquisition & Permitted Sources
- **Source A (Open Civic Portals):** Public municipal service complaints from [data.gov.in](https://data.gov.in) (e.g., civic grievance categories for plumbing, sewage, public lighting, road/structural damage).
- **Source B (Permissively Licensed Ticket Benchmarks):** Open-source ITSM service desk and facility maintenance ticket logs under MIT / Apache 2.0 / CC-BY 4.0 licenses (e.g., Hugging Face Facility Maintenance Datasets).
- **Source C (Consented Platform Feedback):** Anonymized tenant maintenance requests submitted directly through PropNexa under user terms of service with explicit consent for service improvement.
- **Prohibited:** Scraping private customer forums, gated service portals without authorization, or fabricating synthetic boilerplate text disguised as real complaints.

#### 3. Data Provenance, Quality, Label & License Verification
- **Checksum Verification:** Store immutable SHA-256 hash in `ml_service/data/checksums.json`.
- **License Audit:** Verify license compatibility (MIT/Apache 2.0/Government Open Data License India) and store license text in dataset headers.
- **Label Hygiene & Inter-Annotator Agreement:**
  - For newly labelled tickets, require 2 independent annotators. Compute **Cohen’s Kappa ($\kappa$)**; reject batches where $\kappa < 0.75$.
  - Resolve edge cases (e.g., "water dripping onto switchboard" $\rightarrow$ multi-domain: plumbing cause, electrical risk) through standardized domain priority rules.
- **PII Scrubbing:** Run automated regex and named-entity redaction to scrub tenant names, flat numbers, phone numbers, email addresses, and vehicle registration numbers before saving records.

#### 4. Leakage & Contamination Prevention
- **Cluster / Template-Disjoint Split (GroupKFold):**
  - Compute sentence embeddings or character n-gram MinHash signatures to cluster semantically equivalent complaints.
  - Enforce that **no cluster or template spans both the training and test partitions**.
- **Deduplication:** Remove near-duplicates with token Jaccard similarity $> 0.80$ to ensure the test set contains distinct expressions.
- **Split Ratio:** 70% Train, 15% Validation (for vocabulary and smoothing tuning), 15% Untouched Test.

#### 5. Baselines & Evaluation Metrics
- **Baseline 1 (Majority Class):** Predict the most frequent class (`plumbing` or `electrical`).
- **Baseline 2 (Keyword Rule Matcher):** Rule-based dictionary lookups for standard keywords (`pipe`, `leak`, `tap` $\rightarrow$ plumbing; `wire`, `spark`, `mcb` $\rightarrow$ electrical).
- **Primary Evaluation Metrics:**
  - **Macro F1 Score** (unweighted mean across all 5 classes to penalize failure on minority classes).
  - **Per-Class Precision, Recall, and F1 Score**.
  - **Overall Accuracy**.
  - **Full 5x5 Category Confusion Matrix** and **4x4 Priority Confusion Matrix**.

#### 6. Minimum Evidence Required Before "Validated" Claim
- Dataset must contain **$\ge 1,000$ verified unique real-world or organically varied problem statements** across all 5 categories.
- Must achieve on an **untouched, template-disjoint test set**:
  - Category Macro F1 $\ge 0.82$.
  - Minimum class recall $\ge 0.70$ for every single class (preventing total blindspots).
  - Safety Override Recall $= 100\%$ on hazardous terms.
- Cross-validation variance across 5 folds must satisfy $\sigma_{\text{F1}} \le 0.04$.

#### 7. Safe Uncertainty & Out-of-Distribution (OOD) Fallbacks
- **Max Probability Thresholding:** If $\max_{c} P(c \mid \mathbf{x}) < 0.45$ (high classification entropy), the pipeline will:
  1. Set `category = "other"`.
  2. Flag `category_confidence = round(max_prob, 3)`.
  3. Set `requires_manual_triage = True`.
  4. Automatically assign standard SLA priority (`medium`) pending administrative dispatch.
- **Deterministic Hazard Override:** Physical danger keywords (`spark`, `shock`, `fire`, `burst`, `gas`, `smoke`, `flood`, `collapse`) bypass probabilistic classification and lock `priority = "urgent"` with immediate superintendent SMS alert.

---

### Model 2: Property Valuation Regressors (Decoupled Rent vs. Sale)

#### 1. Target Existing Files
- **Inference Module:** [`ml_service/modules/rent_model.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/modules/rent_model.py) $\rightarrow$ Refactor to host `ResidentialRentRegressor` and `PropertySaleRegressor`.
- **Training Pipeline:** [`ml_service/training/train_rent_model.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/training/train_rent_model.py) $\rightarrow$ Refactor into `train_rent_model.py` and `train_sale_model.py`.
- **Dataset Artifacts:**
  - [`ml_service/data/property_market_benchmark.json`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/data/property_market_benchmark.json) $\rightarrow$ Separate into `residential_rent_benchmark.json` and `property_sale_benchmark.json`.
- **Model Artifacts:**
  - Save `ml_service/models/rent_estimator.json` (Monthly rent only).
  - Save `ml_service/models/sale_estimator.json` (Capital purchase only).
  - Save `ml_service/models/rent_evaluation_metrics.json` and `ml_service/models/sale_evaluation_metrics.json`.
- **API Endpoints:** [`ml_service/main.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/main.py) (`/predict-rent` and new `/predict-sale-price`).

#### 2. Real-World Data Acquisition & Permitted Sources
- **Source A (State Government Guidance Values):**
  - Tamil Nadu: TNREGINET Street & Survey Number Guideline Value notifications (open public register).
  - Karnataka: Kaveri Online Services Guidance Valuation charts.
  - Telangana / Maharashtra: IGR unit area valuation registries.
- **Source B (Public RERA Disclosures):**
  - State RERA project filings (carpet area, building sanction dates, approved specifications, locality).
- **Source C (Academic Open Data):**
  - Open datasets on Kaggle/UCI under CC0 or CC-BY 4.0 licenses (e.g. historical property market transactions with PII removed).
- **Prohibited:** Unlicensed automated web-scraping against commercial portals with strict anti-bot Terms of Service (e.g. MagicBricks, 99acres).

#### 3. Data Provenance, Quality, Label & License Verification
- **Locality Standardization:** Map colloquial neighborhood names to official municipal postal pin codes and revenue wards.
- **Outlier Cleaning:** Filter extreme anomalies (e.g. residential flats reporting area $< 200$ sq.ft or $> 25,000$ sq.ft, or rental yields outside $1.5\%\text{--}8.0\%$ annualized capital asset ratio) with documented IQR trimming ($1.5 \times \text{IQR}$).
- **License & Version Documentation:** Record revision dates of municipal guidance charts in dataset metadata.

#### 4. Leakage & Contamination Prevention
- **Temporal Split (Time-Based Splitting):**
  - If historical transaction dates are available: train on transactions prior to date $T$, test on transactions from $T$ to $T_{\text{end}}$.
  - Prevents future market pricing trends from leaking into past predictions.
- **Geographic Cluster Disjoint Cross-Validation:**
  - In spatial validation, hold out entire sub-localities (e.g., hold out *Velachery* in Chennai or *Whitefield* in Bangalore) to verify spatial transferability.

#### 5. Baselines & Evaluation Metrics
- **Baseline 1 (Median Predictor):** Predict the median price of the training set.
- **Baseline 2 (Guideline Base Rate Lookup):** Predict price solely based on municipal circle rate:
  $$\text{Pred}_{\text{base}} = \text{area\_sqft} \times \text{CircleRate}_{\text{locality}}$$
- **Evaluation Metrics:**
  - **Mean Absolute Error (MAE)** in INR.
  - **Root Mean Squared Error (RMSE)** in INR.
  - **Coefficient of Determination ($R^2$)**.
  - **Mean Absolute Percentage Error (MAPE)**:
    $$\text{MAPE} = \frac{100\%}{n} \sum_{i=1}^{n} \left| \frac{y_i - \hat{y}_i}{y_i} \right|$$
  - **Prediction within 15% Accuracy (P15)**: Percentage of test properties where $|\hat{y} - y| / y \le 0.15$.

#### 6. Minimum Evidence Required Before "Validated" Claim
- **Rent Regressor:**
  - Evaluated on $N \ge 800$ verified rental agreements/listings.
  - Held-out test MAPE $\le 12.0\%$.
  - Held-out test $R^2 \ge 0.85$ across urban residential apartments.
- **Sale Regressor:**
  - Evaluated on $N \ge 800$ registered transactions.
  - Held-out test MAPE $\le 15.0\%$.
  - Held-out test $R^2 \ge 0.80$.
- Sliced metrics must be reported separately for every supported city; any city with $n_{\text{test}} < 30$ must be explicitly marked **"Inconclusive / Development Alpha"**.

#### 7. Safe Uncertainty & Out-of-Distribution (OOD) Fallbacks
- **Bounded Prediction Intervals:** The API returns not just a single point estimate, but a conservative valuation band $[\hat{y}_{\min}, \hat{y}_{\max}]$ calibrated from test-set residual variance (e.g., $\hat{y} \pm 1.28 \cdot \sigma_{\text{residuals}}$ for an 80% confidence interval).
- **Unseen Locality / Extreme Spec Handling:**
  - If `area_sqft` is outside the training distribution ($> 3\sigma$ from mean), or the city is unindexed:
    1. Model returns `status = "fallback"`.
    2. Emits an advisory guideline estimate using base municipal rates.
    3. Displays an explicit UI disclaimer: *"Input outside standard indexed distribution. Value shown is an uncalibrated advisory estimate; physical property appraisal required."*

---

### Model 3: Duplicate Listing Detection Engine

#### 1. Target Existing Files
- **Inference Module:** [`ml_service/modules/duplicate_detector.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/modules/duplicate_detector.py)
- **Evaluation Pipeline:** Create `ml_service/training/evaluate_duplicate_detector.py`
- **Benchmark Dataset:** Create `ml_service/data/duplicate_benchmark_pairs.json`
- **Metrics Artifact:** Create `ml_service/models/duplicate_evaluation_metrics.json`
- **API Endpoint:** [`ml_service/main.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/main.py) (`/check-duplicates`)

#### 2. Real-World Data Acquisition & Permitted Sources
- **Source A (Consented Multi-Broker Submissions):** Real-world property listings submitted to PropNexa by independent owners and brokerage agencies with consent to scan for multi-posting.
- **Source B (Permissively Licensed Multi-Modal Datasets):** Open image and text deduplication corpora (e.g. Kaggle Shopee or Airbnb listing matching competitions, adapted for structural property specs).
- **Labelled Benchmark Construction (200 pairs minimum):**
  - **Category 1: True Duplicates (70 pairs):** Same physical property with rewritten descriptions, price fluctuations ($\pm 5\%$), and identical or slightly cropped photos.
  - **Category 2: Hard Negatives / Near-Duplicates (60 pairs):** Different apartments located in the exact same building/society with similar area and price, but distinct unit numbers and layouts.
  - **Category 3: Easy Negatives (70 pairs):** Distinct properties in the same neighborhood or city.

#### 3. Data Provenance, Quality, Label & License Verification
- **Dual Reviewer Verification:** Each pair in `duplicate_benchmark_pairs.json` must have a binary ground-truth label `is_duplicate: true/false` verified by 2 human reviewers.
- **Image Integrity:** Validate that image URLs resolve to verifiable image buffers and compute SHA-256 and dHash hex representations.

#### 4. Leakage & Contamination Prevention
- When testing duplicate detection, listings used to construct the candidate pairs must **not** be present in the initial vector index if evaluating retrieval recall on unseen properties.
- In cross-validation, ensure properties from the same apartment complex are grouped together to prevent memorization of building descriptions.

#### 5. Baselines & Evaluation Metrics
- **Baseline 1 (Exact Token Jaccard):** Flags duplicate if title and address token Jaccard $> 0.70$.
- **Baseline 2 (Unimodal TF-IDF):** Flags duplicate solely based on text cosine similarity.
- **Primary Metrics:**
  - **Precision-Recall Curve (PR-AUC)**.
  - **ROC-AUC**.
  - **Precision, Recall, and F1 Score at the optimal operational threshold $\tau^*$**.
  - **False Positive Rate on Hard Negatives** (crucial to ensure distinct units in the same building are not erroneously blocked).

#### 6. Minimum Evidence Required Before "Validated" Claim
- Benchmark must contain **$\ge 200$ annotated pairs** with balanced distribution across true duplicates, hard negatives, and easy negatives.
- Operational threshold $\tau^*$ must achieve:
  - **Precision $\ge 0.90$** at **Recall $\ge 0.80$** on the test benchmark.
  - **False Positive Rate $\le 5.0\%$** on hard negative pairs (units in the same complex).

#### 7. Safe Uncertainty & Out-of-Distribution (OOD) Fallbacks
- **Dual-Threshold Architecture:**
  - If $\text{Score} \ge 0.88$: Flag as `suspected_duplicate = True` and queue for moderator approval.
  - If $0.70 \le \text{Score} < 0.88$: Mark `status = "manual_review_recommended"` without blocking publication.
  - If $\text{Score} < 0.70$: Publish immediately.
- **No Automated Hard Deletions:** Suspected duplicates are never deleted automatically; they are held in a pending administrative moderation queue with matched listing comparison side-by-side.

---

### Model 4 & 5: Governance for Tenant Suitability & Document Verification

#### 1. Target Existing Files
- [`ml_service/modules/tenant_suitability.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/modules/tenant_suitability.py)
- [`ml_service/modules/document_consistency.py`](file:///c:/Users/Ganesh%20Kumar%20M/OneDrive/Desktop/PropNexa/ml_service/modules/document_consistency.py)

#### 2. Boundary Distinctions (Rule Engine vs. ML)
- Both modules are **deterministic rule engines**, not statistical or predictive machine learning models.
- **Tenant Suitability:** Evaluates consented mathematical affordability (rent-to-income ratio). It must **never** be labeled as an "AI credit score" or "tenant risk prediction model" because it has not been trained on historical default data.
- **Document Consistency:** Evaluates string and regex alignment between an uploaded document's extracted fields and listing records. It must **never** be represented as "automated legal title verification" or "forgery detection".

#### 3. Responsible AI & Legal Safeguards
- **DPDP Act 2023 Principles:**
  - Processing tenant financial metrics requires explicit affirmative user consent.
  - Financial data is purged upon application lifecycle termination.
  - All demographic traits (religion, gender, caste, marital status, state of origin) remain permanently excluded.
- **No Automated Adverse Action:**
  - If rent burden exceeds 40%, the system flags `human_review_recommended = True` and prompts for optional guarantor details; it **never automatically rejects an application**.
- **Human In The Loop:**
  - Document discrepancies generate a checklist for owner clarification or administrative review; no property deed is automatically invalidated without human legal appraisal.

---

## 3. Development Benchmark vs. Production Validated Model Matrix

To prevent misleading claims during presentations, evaluations, or viva examinations, all PropNexa models must be described according to the following strict criteria:

| Standard Component | Current State (Audit Findings) | Development Benchmark Criteria | Production Validated Criteria |
| :--- | :--- | :--- | :--- |
| **Maintenance Classifier** | Contaminated Synthetic (Acc=100%, Disjoint=27.38%) | $\ge 400$ disjoint varied complaints; Disjoint F1 $\ge 0.65$; OOD routing active. | $\ge 1,000$ verified real-world/civic tickets; GroupKFold F1 $\ge 0.82$; Min recall $\ge 0.70$. |
| **Rent Valuation** | Pooled Synthetic (Rent + Sale) ($R^2=0.7422$) | Decoupled Rent Regressor; Synthetic benchmark $R^2 \ge 0.85$; MAPE $\le 12\%$. | $\ge 800$ verified real rental agreements; Time-split MAPE $\le 12\%$; City-level slices verified. |
| **Sale Valuation** | Pooled Synthetic ($R^2=0.7422$) | Decoupled Sale Regressor; Synthetic benchmark $R^2 \ge 0.80$; MAPE $\le 15\%$. | $\ge 800$ registered transactions; Spatial-split MAPE $\le 15\%$; Circle rate calibrated. |
| **Duplicate Detector** | Uncalibrated heuristic (Unit tests only) | Index of 500 listings; Exact copy testing; Normalized multimodal weights. | 200+ human-annotated test pairs; PR-AUC $\ge 0.85$; Hard negative FPR $\le 5\%$. |
| **Tenant Suitability** | Rule-based affordability engine | Mathematical rent-to-income bounds ($30\%/40\%/50\%$ tiers). | Non-discrimination verified; Mandatory human review trigger; Full DPDP audit. |
| **Document Consistency**| Rule-based text alignment engine | Levenshtein name match + Regex survey number normalization. | Multi-field cross-validation; Clear legal disclaimer: not deed authentication. |

---

## 4. Proposed Implementation Phases & Milestones

```mermaid
graph TD
    A["Phase 1: Maintenance NLP Classifier Overhaul"] --> B["Phase 2: Valuation Decoupling (Rent vs Sale)"]
    B --> C["Phase 3: Labelled Duplicate Detection Benchmark"]
    C --> D["Phase 4: Safety Gateways & Uncertainty Triage"]
    D --> E["Phase 5: Regression Testing & Production Readiness"]
```

### Phase 1: Maintenance NLP Overhaul (Week 1)
1. Write `ml_service/data/build_maintenance_corpus.py` to compile an expanded dataset ($\ge 600$ unique issue statements) combining public civic grievance tickets and varied tenant expressions without trivial prefix/suffix padding.
2. Implement **GroupKFold cross-validation** in `ml_service/training/train_maintenance_model.py`.
3. Add entropy-based out-of-distribution (OOD) detection in `ml_service/modules/nlp_maintenance.py`.
4. Re-evaluate against the majority-class and keyword-rule baselines; record verified metrics in `maintenance_evaluation_metrics.json`.

### Phase 2: Valuation Decoupling (Week 2)
1. Split `ml_service/modules/rent_model.py` into `ResidentialRentRegressor` and `PropertySaleRegressor`.
2. Generate isolated development benchmarks: `residential_rent_benchmark.json` ($n=800$) and `property_sale_benchmark.json` ($n=600$).
3. Build separate training pipelines: `train_rent_model.py` and `train_sale_model.py`.
4. Implement guidance circle rate baselines and evaluate MAE, RMSE, $R^2$, and MAPE independently for each transaction modality.

### Phase 3: Duplicate Listing Evaluation Benchmark (Week 3)
1. Curate `ml_service/data/duplicate_benchmark_pairs.json` with 200 annotated pairs (70 positive duplicates, 60 hard negative same-building pairs, 70 distinct pairs).
2. Create `ml_service/training/evaluate_duplicate_detector.py` to calculate PR-AUC, ROC-AUC, and calibrate the optimal decision threshold $\tau^*$.
3. Update `ml_service/modules/duplicate_detector.py` with dual-threshold moderation queues ($\tau \ge 0.88$ for auto-flag, $0.70 \le \tau < 0.88$ for review).

### Phase 4: Full Test Suite & Safe Verification (Week 4)
1. Update `ml_service/tests/test_ml_pipelines.py` to assert:
   - Template-disjoint NLP generalization.
   - Rent model inference within expected bounded intervals.
   - Duplicate detection on annotated benchmark pairs.
   - OOD fallback triggers on nonsensical or out-of-distribution inputs.
2. Run end-to-end integration tests (`npm test` and `npm run test:ml`).

---

## 5. Review & Authorization Checkpoints

Before executing any phase of this plan, the following checkpoints must be explicitly signed off:
- [ ] User review of `ml_service/PROPNEXA_ML_IMPROVEMENT_PLAN.md`.
- [ ] Approval of the proposed real-world data sources (data.gov.in civic logs, state circle rates, Kaggle CC0 benchmarks).
- [ ] Confirmation to begin Phase 1 (Maintenance NLP Classifier dataset expansion and GroupKFold implementation).
