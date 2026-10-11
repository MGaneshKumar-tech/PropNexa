"""
PropNexa Pure-Python Statistical Machine Learning Engine for Property Valuation.
Implements Feature Preprocessing (One-Hot Encoding, Feature Scaling) and
L2-Regularized Multi-Variate Ridge Regression with analytical normal equation solving.
Designed to execute deterministically without external binary C-extensions.
"""

import math
import json
import os
import random

class PropertyValueRegressor:
    def __init__(self, l2_alpha=1.0, log_target=True):
        self.l2_alpha = l2_alpha
        self.log_target = log_target
        self.feature_names = []
        self.means = {}
        self.stds = {}
        self.categories_map = {}
        self.weights = []
        self.bias = 0.0
        self.is_fitted = False
        
    def _extract_features(self, sample):
        """Convert a property dictionary into a numerical vector based on learned vocabulary."""
        vec = []
        # Numerical features
        for nf in ["area_sqft", "bedrooms", "bathrooms", "amenities_count"]:
            val = float(sample.get(nf, 0))
            mean = self.means.get(nf, 0.0)
            std = self.stds.get(nf, 1.0)
            normalized = (val - mean) / std if std > 0 else 0.0
            vec.append(normalized)
            
        # Categorical one-hot features
        for cat_field in ["city", "category", "transaction_type"]:
            val = str(sample.get(cat_field, "")).strip().lower()
            known_cats = self.categories_map.get(cat_field, [])
            for c in known_cats:
                vec.append(1.0 if val == c else 0.0)
                
        return vec

    def fit(self, X_records, y_values):
        """
        Fit the Ridge Regression model on training records.
        """
        num_fields = ["area_sqft", "bedrooms", "bathrooms", "amenities_count"]
        # 1. Compute means and stds for numerical fields
        for nf in num_fields:
            vals = [float(r.get(nf, 0)) for r in X_records]
            m = sum(vals) / len(vals)
            var = sum((v - m) ** 2 for v in vals) / len(vals)
            s = math.sqrt(var)
            self.means[nf] = m
            self.stds[nf] = s if s > 1e-6 else 1.0

        # 2. Extract unique categories
        for cat_field in ["city", "category", "transaction_type"]:
            cats = sorted(list(set(str(r.get(cat_field, "")).strip().lower() for r in X_records)))
            self.categories_map[cat_field] = cats

        # 3. Build design matrix X (with bias column 1.0 at index 0)
        N = len(X_records)
        X_mat = []
        for r in X_records:
            feat_vec = [1.0] + self._extract_features(r)
            X_mat.append(feat_vec)
            
        D = len(X_mat[0])
        self.feature_dim = D
        
        # Target transform if enabled
        transformed_y = [math.log(max(1.0, y)) for y in y_values] if self.log_target else y_values
        
        # 4. Solve (X^T * X + alpha * I) * w = X^T * y using Gaussian Elimination
        XtX = [[0.0 for _ in range(D)] for _ in range(D)]
        for i in range(D):
            for j in range(i, D):
                val = sum(X_mat[k][i] * X_mat[k][j] for k in range(N))
                XtX[i][j] = val
                XtX[j][i] = val
                
        # Add L2 regularization penalty to diagonal (except bias at index 0)
        for i in range(1, D):
            XtX[i][i] += self.l2_alpha
            
        # Compute X^T * y (D x 1)
        Xty = [0.0 for _ in range(D)]
        for i in range(D):
            Xty[i] = sum(X_mat[k][i] * transformed_y[k] for k in range(N))
            
        # Solve linear system using Gaussian Elimination with partial pivoting
        augmented = [XtX[i][:] + [Xty[i]] for i in range(D)]
        
        for i in range(D):
            # Pivot
            max_row = i
            max_val = abs(augmented[i][i])
            for k in range(i + 1, D):
                if abs(augmented[k][i]) > max_val:
                    max_val = abs(augmented[k][i])
                    max_row = k
            if max_row != i:
                augmented[i], augmented[max_row] = augmented[max_row], augmented[i]
                
            pivot = augmented[i][i]
            if abs(pivot) < 1e-9:
                pivot = 1e-9
                
            for j in range(i, D + 1):
                augmented[i][j] /= pivot
                
            for k in range(D):
                if k != i:
                    factor = augmented[k][i]
                    for j in range(i, D + 1):
                        augmented[k][j] -= factor * augmented[i][j]
                        
        weights_sol = [augmented[i][D] for i in range(D)]
        self.bias = weights_sol[0]
        self.weights = weights_sol[1:]
        self.is_fitted = True

    def predict_one(self, sample):
        """Predict expected valuation / rent for a single property sample."""
        if not self.is_fitted:
            raise ValueError("Model is not fitted yet.")
        feat_vec = self._extract_features(sample)
        pred = self.bias + sum(w * f for w, f in zip(self.weights, feat_vec))
        if self.log_target:
            return max(0.0, math.exp(pred))
        return max(0.0, pred)

    def predict(self, records):
        """Predict expected valuations for multiple samples."""
        return [self.predict_one(r) for r in records]

    def save(self, filepath):
        """Serialize model parameters to JSON."""
        state = {
            "l2_alpha": self.l2_alpha,
            "log_target": self.log_target,
            "means": self.means,
            "stds": self.stds,
            "categories_map": self.categories_map,
            "bias": self.bias,
            "weights": self.weights,
            "is_fitted": self.is_fitted
        }
        with open(filepath, "w") as f:
            json.dump(state, f, indent=2)

    def load(self, filepath):
        """Deserialize model parameters from JSON."""
        with open(filepath, "r") as f:
            state = json.load(f)
        self.l2_alpha = state.get("l2_alpha", 1.0)
        self.log_target = state.get("log_target", True)
        self.means = state["means"]
        self.stds = state["stds"]
        self.categories_map = state["categories_map"]
        self.bias = state["bias"]
        self.weights = state["weights"]
        self.is_fitted = state["is_fitted"]
