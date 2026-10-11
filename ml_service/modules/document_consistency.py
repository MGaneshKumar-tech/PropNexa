"""
PropNexa Document Consistency and Identity Cross-Referencing Engine.
Analyzes extracted document metadata against property listing details and owner profiles
to detect identity mismatches, survey number conflicts, or fraudulent uploads.
"""

import re
from typing import Dict, Any, List

def levenshtein_ratio(s1: str, s2: str) -> float:
    """Calculate normalized similarity ratio between two strings using Levenshtein distance."""
    s1, s2 = s1.lower().strip(), s2.lower().strip()
    if s1 == s2:
        return 1.0
    if not s1 or not s2:
        return 0.0

    m, n = len(s1), len(s2)
    dp = [[0] * (n + 1) for _ in range(m + 1)]

    for i in range(m + 1):
        dp[i][0] = i
    for j in range(n + 1):
        dp[0][j] = j

    for i in range(1, m + 1):
        for j in range(1, n + 1):
            cost = 0 if s1[i - 1] == s2[j - 1] else 1
            dp[i][j] = min(
                dp[i - 1][j] + 1,      # deletion
                dp[i][j - 1] + 1,      # insertion
                dp[i - 1][j - 1] + cost # substitution
            )

    dist = dp[m][n]
    max_len = max(m, n)
    return 1.0 - (dist / max_len)

class DocumentConsistencyValidator:
    @staticmethod
    def validate_property_document(
        listing_data: Dict[str, Any], 
        extracted_doc: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Cross-reference document metadata against listing data.
        
        listing_data: {
            "owner_name": "Ganesh Kumar",
            "address": "12/4 Anna Nagar, Chennai",
            "survey_number": "412/3B",
            "category": "residential"
        }
        extracted_doc: {
            "document_type": "patta_chitta",
            "extracted_owner": "Ganesh Kumar M",
            "extracted_survey_number": "412/3B",
            "extracted_locality": "Anna Nagar",
            "extracted_district": "Chennai"
        }
        """
        checklist = []
        scores = []
        discrepancies = []

        # 1. Owner Name Verification
        listed_owner = listing_data.get("owner_name", "").strip()
        doc_owner = extracted_doc.get("extracted_owner", "").strip()
        
        if listed_owner and doc_owner:
            name_score = levenshtein_ratio(listed_owner, doc_owner)
            scores.append(name_score * 0.40) # 40% weight
            
            if name_score >= 0.85:
                checklist.append({"field": "owner_name", "status": "match", "detail": f"High confidence match ({int(name_score*100)}%)"})
            elif name_score >= 0.65:
                checklist.append({"field": "owner_name", "status": "partial_match", "detail": f"Partial match ({int(name_score*100)}%): Name variations detected"})
                discrepancies.append(f"Owner name in document ('{doc_owner}') slightly differs from listing owner ('{listed_owner}').")
            else:
                checklist.append({"field": "owner_name", "status": "mismatch", "detail": f"Low match ({int(name_score*100)}%)"})
                discrepancies.append(f"Owner name mismatch: Document states '{doc_owner}', listing states '{listed_owner}'.")
        else:
            checklist.append({"field": "owner_name", "status": "unverified", "detail": "Missing name field in document or listing"})
            scores.append(0.20)

        # 2. Survey Number Verification
        listed_survey = str(listing_data.get("survey_number", "")).strip().lower()
        doc_survey = str(extracted_doc.get("extracted_survey_number", "")).strip().lower()

        if listed_survey and doc_survey:
            # Normalize slashes and dashes
            clean_l = re.sub(r"[\s\-_/]", "", listed_survey)
            clean_d = re.sub(r"[\s\-_/]", "", doc_survey)
            if clean_l == clean_d:
                checklist.append({"field": "survey_number", "status": "match", "detail": f"Exact survey number match: {listed_survey}"})
                scores.append(0.35)
            else:
                checklist.append({"field": "survey_number", "status": "mismatch", "detail": f"Discrepancy: Listed '{listed_survey}' vs Doc '{doc_survey}'"})
                discrepancies.append(f"Survey number mismatch: Document states '{doc_survey}', listing has '{listed_survey}'.")
                scores.append(0.0)
        elif listed_survey or doc_survey:
            checklist.append({"field": "survey_number", "status": "partial", "detail": "Survey number provided in only one source"})
            scores.append(0.15)
        else:
            checklist.append({"field": "survey_number", "status": "not_applicable", "detail": "No survey number specified"})
            scores.append(0.25)

        # 3. Locality / District Verification
        listed_addr = listing_data.get("address", "").lower()
        doc_locality = extracted_doc.get("extracted_locality", "").lower()
        doc_district = extracted_doc.get("extracted_district", "").lower()

        loc_match = False
        if doc_locality and doc_locality in listed_addr:
            loc_match = True
        if doc_district and doc_district in listed_addr:
            loc_match = True

        if loc_match:
            checklist.append({"field": "locality", "status": "match", "detail": "Property locality confirmed in deed"})
            scores.append(0.25)
        else:
            checklist.append({"field": "locality", "status": "unverified", "detail": "Locality tokens could not be confirmed in extracted deed"})
            scores.append(0.10)

        # Aggregate confidence score
        overall_confidence = round(sum(scores), 2)
        
        if overall_confidence >= 0.80 and not any(c["status"] == "mismatch" for c in checklist):
            verdict = "consistent"
            rec_action = "Approve document verification"
        elif overall_confidence >= 0.50:
            verdict = "review_recommended"
            rec_action = "Manual administrative review required before publishing"
        else:
            verdict = "inconsistent"
            rec_action = "Reject document or request re-upload with clear deed copy"

        return {
            "status": "success",
            "verdict": verdict,
            "overall_consistency_score": overall_confidence,
            "checklist": checklist,
            "discrepancies": discrepancies,
            "recommended_action": rec_action
        }
