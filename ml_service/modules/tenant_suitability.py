"""
PropNexa Consent-Based Applicant Suitability & Affordability Model.
Provides explainable financial readiness analytics for rental and lease applications.

Ethical & Responsible AI Compliance:
- Strictly excludes all sensitive personal demographic traits (caste, religion, gender, marital status).
- Decisions are grounded solely in mathematical financial solvency and tenant consent.
- Mandatory human review fallback when rent-to-income exceeds 40%.
"""

from typing import Dict, Any, List

class ApplicantSuitabilityEvaluator:
    @staticmethod
    def evaluate_affordability(
        monthly_income: float,
        proposed_price: float,
        tenure_months: int = 11,
        employment_type: str = "salaried",
        has_existing_loans: bool = False
    ) -> Dict[str, Any]:
        """
        Evaluate tenant affordability and financial sustainability.
        """
        if monthly_income <= 0:
            return {
                "status": "error",
                "message": "Monthly income must be strictly greater than 0."
            }

        rent_ratio = (proposed_price / monthly_income) * 100.0
        disposable_income = monthly_income - proposed_price
        
        # Stability adjustment by employment
        emp_weights = {
            "salaried": 1.0,
            "business": 0.95,
            "self_employed": 0.90,
            "student": 0.80
        }
        stability_factor = emp_weights.get(employment_type.lower(), 0.90)

        # Base score (0 to 100)
        # 30% or less ratio gives maximum points
        if rent_ratio <= 30.0:
            base_score = 95.0
            risk = "low"
            evaluation_summary = "Strong Affordability — Recommended"
            review_required = False
        elif rent_ratio <= 40.0:
            base_score = 80.0
            risk = "moderate"
            evaluation_summary = "Acceptable Affordability — Standard Terms"
            review_required = False
        elif rent_ratio <= 50.0:
            base_score = 62.0
            risk = "medium_high"
            evaluation_summary = "Moderate Rent Burden — Guarantor Recommended"
            review_required = True
        else:
            base_score = 40.0
            risk = "high"
            evaluation_summary = "High Rent Burden — Exceeds 50% Affordability Threshold"
            review_required = True

        # Loan obligation adjustment
        if has_existing_loans:
            base_score -= 8.0

        final_score = max(10.0, min(100.0, round(base_score * stability_factor, 1)))

        audit_explanations = [
            f"Rent burden constitutes {round(rent_ratio, 1)}% of verified monthly earnings.",
            f"Estimated monthly disposable buffer after rent: INR {disposable_income:,.2f}.",
            f"Employment profile factor ({employment_type.capitalize()}): {int(stability_factor * 100)}% stability index applied.",
            "Algorithm complies with non-discrimination standards: demographic and protected traits are excluded by design."
        ]

        if review_required:
            audit_explanations.append(
                "Human review required: Applicant rent ratio exceeds the conservative 40% income threshold."
            )

        return {
            "status": "success",
            "suitability_score": final_score,
            "risk_level": risk,
            "rent_to_income_ratio_percent": round(rent_ratio, 1),
            "disposable_income_inr": round(disposable_income, 2),
            "evaluation_summary": evaluation_summary,
            "human_review_recommended": review_required,
            "explanation": audit_explanations,
            "compliance_notice": "Responsible AI: Evaluates consented financial readiness only. No automated rejection."
        }
