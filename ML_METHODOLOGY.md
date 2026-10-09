# PropNexa — Machine Learning Methodology & Explainability Report

## 1. Objectives & Scope
The PropNexa ML Engine (`ml_service/main.py`) provides decision-support tools:
1. **Fair Market Rent Estimation**: Parametric regression model estimating rent ranges based on sq.ft area, city location factors, BHK configuration, and amenities.
2. **Consent-Based Applicant Suitability**: Rule-backed affordability evaluator analyzing rent-to-income ratios.
3. **Maintenance NLP Classification**: Natural language processing model for categorizing user tickets.

## 2. Responsible AI & Non-Discrimination
- Protected attributes (gender, caste, religion, marital status) are explicitly excluded from model features.
- Model scores serve as advisory review signals for landlords and administrators; automatic rejection solely based on ML score is disabled.
