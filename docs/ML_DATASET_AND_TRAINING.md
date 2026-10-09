# PropNexa — Machine Learning Methodology & Dataset Strategy

---

## 1. Overview & Problem Definition

PropNexa incorporates responsible decision-support machine learning models to assist property owners and applicants:

1. **Rent Estimation Model**: Predicts fair market rental ranges based on property characteristics.
2. **Tenant Affordability Model**: Evaluates consented financial metrics (rent-to-income ratio).
3. **NLP Maintenance Categorization**: Classifies tenant maintenance tickets by urgency and category.

---

## 2. Dataset Strategy & Provenance

### A. Rent Estimation Dataset
- **Unit of Observation**: Residential and commercial property listings in Tier 1 & Tier 2 Indian cities (Chennai, Bangalore, Mumbai, Hyderabad, Coimbatore).
- **Features**: Built-up area (Sq.Ft), BHK configuration, bathroom count, city base rate, verified amenities.
- **Preprocessing**: Removal of extreme pricing outliers, feature scaling, and 80/10/10 Train/Val/Test splitting.

### B. Responsible Tenant Assessment Guardrails
- **Inputs**: Verified monthly income, proposed rent/installment, tenure length, employment type.
- **Ethical Guardrails**: Protected attributes (caste, religion, gender, ethnicity) are strictly excluded from dataset schemas and model signatures.
- **Evaluation Metrics**: MAE & RMSE for rent prediction; F1-score & Confusion Matrix for affordability categorization.
