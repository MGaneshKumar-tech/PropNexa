"""
PropNexa Duplicate Listing Detection Engine.
Calculates text similarity (TF-IDF vector space cosine similarity),
attribute proximity (area, price, location), and image perceptual hashing (dHash)
to flag duplicate or fraudulent multi-posted listings across the platform.
"""

import math
import re
from typing import List, Dict, Any, Optional
from modules.nlp_maintenance import TextTfidfVectorizer

def cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a < 1e-9 or norm_b < 1e-9:
        return 0.0
    return dot / (norm_a * norm_b)

def string_token_jaccard(str_a: str, str_b: str) -> float:
    tokens_a = set(re.sub(r"[^\w\s]", "", str_a.lower()).split())
    tokens_b = set(re.sub(r"[^\w\s]", "", str_b.lower()).split())
    if not tokens_a or not tokens_b:
        return 0.0
    intersection = tokens_a.intersection(tokens_b)
    union = tokens_a.union(tokens_b)
    return len(intersection) / len(union)

def hex_hamming_distance(h1: str, h2: str) -> int:
    """Calculate Hamming bit distance between two hex string perceptual hashes."""
    if not h1 or not h2 or len(h1) < 4 or len(h2) < 4:
        return 64
    try:
        val1 = int(h1, 16)
        val2 = int(h2, 16)
        xor_val = val1 ^ val2
        return bin(xor_val).count('1')
    except ValueError:
        return 64

class DuplicateListingDetector:
    def __init__(self):
        self.vectorizer = TextTfidfVectorizer(min_df=1, max_features=1500, ngram_range=(1, 2))
        self.indexed_listings: List[Dict[str, Any]] = []
        self.listing_vectors: List[List[float]] = []

    def index_listings(self, listings: List[Dict[str, Any]]):
        """Build text vector index over existing platform listings."""
        self.indexed_listings = listings
        docs = [f"{l.get('title', '')} {l.get('locality', '')} {l.get('description', '')}" for l in listings]
        if docs:
            self.vectorizer.fit(docs)
            self.listing_vectors = self.vectorizer.transform(docs)
        else:
            self.listing_vectors = []

    def check_duplicate(self, candidate: Dict[str, Any], similarity_threshold: float = 0.80) -> Dict[str, Any]:
        """
        Check a candidate listing against the indexed listings database.
        Returns suspected duplicate status, match score, breakdown, and matched listing details.
        """
        if not self.indexed_listings or not self.listing_vectors:
            return {
                "is_duplicate_suspected": False,
                "similarity_score": 0.0,
                "matched_listing_id": None,
                "confidence": 1.0,
                "reasons": ["No existing listings in index to compare against."]
            }

        candidate_text = f"{candidate.get('title', '')} {candidate.get('locality', '')} {candidate.get('description', '')}"
        candidate_vec = self.vectorizer.transform_one(candidate_text)
        
        cand_city = candidate.get("city", "").strip().lower()
        cand_area = float(candidate.get("area_sqft", 0))
        cand_price = float(candidate.get("price", 0))
        cand_img_hash = candidate.get("image_hash", "")

        best_score = 0.0
        best_match = None
        match_breakdown = []
        image_match_detected = False

        for idx, listing in enumerate(self.indexed_listings):
            # Skip comparing against the exact same listing ID if updating
            if candidate.get("id") and listing.get("id") == candidate.get("id"):
                continue

            # 1. Text TF-IDF cosine similarity
            text_sim = cosine_similarity(candidate_vec, self.listing_vectors[idx])
            
            # 2. Address token Jaccard similarity
            cand_addr = candidate.get("address", candidate.get("locality", ""))
            list_addr = listing.get("address", listing.get("locality", ""))
            addr_sim = string_token_jaccard(cand_addr, list_addr)
            
            # 3. Geo match filter
            list_city = listing.get("city", "").strip().lower()
            city_match = (cand_city == list_city) if cand_city and list_city else True
            
            # 4. Numerical closeness (Area sqft & price)
            list_area = float(listing.get("area_sqft", 0))
            area_diff_ratio = abs(cand_area - list_area) / max(cand_area, list_area, 1.0) if cand_area > 0 and list_area > 0 else 0.0
            
            list_price = float(listing.get("price", 0))
            price_diff_ratio = abs(cand_price - list_price) / max(cand_price, list_price, 1.0) if cand_price > 0 and list_price > 0 else 0.0

            # 5. Image Perceptual Hash comparison
            list_img_hash = listing.get("image_hash", "")
            img_sim_score = 0.0
            if cand_img_hash and list_img_hash:
                dist = hex_hamming_distance(cand_img_hash, list_img_hash)
                if dist <= 10:
                    img_sim_score = 1.0 - (dist / 64.0)
                    if dist <= 6:
                        image_match_detected = True

            # Composite similarity score
            geo_penalty = 1.0 if city_match else 0.2
            numerical_proximity = 1.0 - min(1.0, (area_diff_ratio * 0.5 + price_diff_ratio * 0.5))
            
            if cand_img_hash and list_img_hash:
                composite_score = (
                    text_sim * 0.45 +
                    addr_sim * 0.20 +
                    numerical_proximity * 0.15 +
                    img_sim_score * 0.20
                ) * geo_penalty
            else:
                composite_score = (
                    text_sim * 0.55 +
                    addr_sim * 0.25 +
                    numerical_proximity * 0.20
                ) * geo_penalty

            if composite_score > best_score:
                best_score = composite_score
                best_match = listing
                match_breakdown = [
                    f"Text similarity: {round(text_sim * 100, 1)}%",
                    f"Address match: {round(addr_sim * 100, 1)}%",
                    f"Physical proximity score: {round(numerical_proximity * 100, 1)}%",
                ]
                if img_sim_score > 0:
                    match_breakdown.append(f"Image perceptual similarity: {round(img_sim_score * 100, 1)}%")

        is_dup = best_score >= similarity_threshold or image_match_detected

        return {
            "is_duplicate_suspected": is_dup,
            "similarity_score": round(best_score, 3),
            "matched_listing_id": best_match.get("id") if best_match else None,
            "matched_listing_title": best_match.get("title") if best_match else None,
            "image_duplicate_detected": image_match_detected,
            "breakdown": match_breakdown if best_match else [],
            "action_recommendation": "Flag for moderator duplicate verification" if is_dup else "Proceed to publish queue"
        }
