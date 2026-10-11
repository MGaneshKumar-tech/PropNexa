"""
Unit and Integration Tests for PropNexa Machine Learning Pipelines.
Tests valuation regressor, NLP maintenance classifier, duplicate detector,
document consistency validator, and tenant affordability model.
"""

import os
import sys
import unittest

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.append(BASE_DIR)

from modules.rent_model import PropertyValueRegressor
from modules.nlp_maintenance import MaintenanceRoutingPipeline
from modules.duplicate_detector import DuplicateListingDetector
from modules.document_consistency import DocumentConsistencyValidator, levenshtein_ratio
from modules.tenant_suitability import ApplicantSuitabilityEvaluator

class TestPropNexaMLPipelines(unittest.TestCase):
    def setUp(self):
        models_dir = os.path.join(BASE_DIR, "models")
        self.rent_model = PropertyValueRegressor()
        rent_path = os.path.join(models_dir, "rent_estimator.json")
        if os.path.exists(rent_path):
            self.rent_model.load(rent_path)
            
        self.maint_pipeline = MaintenanceRoutingPipeline()
        maint_path = os.path.join(models_dir, "maintenance_classifier.json")
        if os.path.exists(maint_path):
            self.maint_pipeline.load(maint_path)

    def test_rent_model_inference(self):
        """Test rent model generates positive bounded predictions with log transform."""
        sample = {
            "area_sqft": 1200,
            "bedrooms": 2,
            "bathrooms": 2,
            "amenities_count": 4,
            "city": "chennai",
            "category": "residential",
            "transaction_type": "rent"
        }
        pred = self.rent_model.predict_one(sample)
        self.assertGreater(pred, 10000.0)
        self.assertLess(pred, 100000.0)

    def test_maintenance_classification(self):
        """Test NLP model correctly maps plumbing and electrical issues."""
        plumbing_res = self.maint_pipeline.predict_one("Severe pipe leak under washbasin")
        self.assertEqual(plumbing_res["category"], "plumbing")

        electrical_res = self.maint_pipeline.predict_one("Sparks flying from main switchboard")
        self.assertEqual(electrical_res["category"], "electrical")
        self.assertEqual(electrical_res["priority"], "urgent")

    def test_duplicate_detector(self):
        """Test duplicate listing detection accurately flags high-similarity duplicates."""
        detector = DuplicateListingDetector()
        existing = [{
            "id": "PROP-001",
            "title": "3 BHK Luxury Apartment in Adyar",
            "locality": "Adyar",
            "city": "chennai",
            "description": "Spacious flat with modular kitchen and 2 balconies near beach.",
            "area_sqft": 1800,
            "price": 55000
        }]
        detector.index_listings(existing)

        # Exact copy
        copy_candidate = {
            "id": "PROP-999",
            "title": "3 BHK Luxury Apartment in Adyar",
            "locality": "Adyar",
            "city": "chennai",
            "description": "Spacious flat with modular kitchen and 2 balconies near beach.",
            "area_sqft": 1800,
            "price": 55000
        }
        dup_result = detector.check_duplicate(copy_candidate)
        self.assertTrue(dup_result["is_duplicate_suspected"])
        self.assertGreater(dup_result["similarity_score"], 0.85)

        # Distinct property
        distinct_candidate = {
            "id": "PROP-888",
            "title": "Commercial Retail Shop in T Nagar",
            "locality": "T Nagar",
            "city": "chennai",
            "description": "Prime high-street ground floor retail shop space.",
            "area_sqft": 600,
            "price": 120000
        }
        distinct_result = detector.check_duplicate(distinct_candidate)
        self.assertFalse(distinct_result["is_duplicate_suspected"])

    def test_document_consistency_validator(self):
        """Test document cross-referencing flags name and survey number matching."""
        listing = {
            "owner_name": "Ganesh Kumar",
            "address": "45 Gandhi Road, Anna Nagar, Chennai",
            "survey_number": "104/1A"
        }
        matched_doc = {
            "extracted_owner": "Ganesh Kumar M",
            "extracted_survey_number": "104/1A",
            "extracted_locality": "Anna Nagar",
            "extracted_district": "Chennai"
        }
        res_match = DocumentConsistencyValidator.validate_property_document(listing, matched_doc)
        self.assertEqual(res_match["verdict"], "consistent")
        self.assertGreaterEqual(res_match["overall_consistency_score"], 0.80)

        # Mismatched survey number
        mismatched_doc = {
            "extracted_owner": "Different Person",
            "extracted_survey_number": "999/9Z",
            "extracted_locality": "Tambaram",
            "extracted_district": "Kanchipuram"
        }
        res_mismatch = DocumentConsistencyValidator.validate_property_document(listing, mismatched_doc)
        self.assertIn(res_mismatch["verdict"], ["review_recommended", "inconsistent"])
        self.assertTrue(len(res_mismatch["discrepancies"]) > 0)

    def test_tenant_suitability_evaluator(self):
        """Test explainable tenant affordability rules."""
        # 25% rent burden (Affordable)
        res_low = ApplicantSuitabilityEvaluator.evaluate_affordability(
            monthly_income=100000,
            proposed_price=25000,
            employment_type="salaried"
        )
        self.assertEqual(res_low["risk_level"], "low")
        self.assertFalse(res_low["human_review_recommended"])

        # 55% rent burden (High burden)
        res_high = ApplicantSuitabilityEvaluator.evaluate_affordability(
            monthly_income=50000,
            proposed_price=27500,
            employment_type="salaried"
        )
        self.assertEqual(res_high["risk_level"], "high")
        self.assertTrue(res_high["human_review_recommended"])

if __name__ == "__main__":
    unittest.main()
