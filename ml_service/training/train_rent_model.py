"""
PropNexa - Rent & Asset Valuation ML Training Pipeline
Reproducible training, baseline comparison, and sliced evaluation on held-out test data.

Estimates price/rent based on area, BHK, baths, amenities, city, category, and transaction type.
Exports trained model artifact and writes verifiable empirical evaluation metrics.
"""

import os
import sys
import json
import math
import random

# Ensure modules package can be imported
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from modules.rent_model import PropertyValueRegressor

def train_test_split_custom(records, test_size=0.20, seed=42):
    random.seed(seed)
    shuffled = records[:]
    random.shuffle(shuffled)
    n_test = int(len(shuffled) * test_size)
    test_set = shuffled[:n_test]
    train_set = shuffled[n_test:]
    return train_set, test_set

def compute_metrics(y_true, y_pred):
    n = len(y_true)
    if n == 0:
        return {"mae": 0.0, "rmse": 0.0, "r2": 0.0, "mape": 0.0}
    
    mae = sum(abs(t - p) for t, p in zip(y_true, y_pred)) / n
    mse = sum((t - p) ** 2 for t, p in zip(y_true, y_pred)) / n
    rmse = math.sqrt(mse)
    
    mean_true = sum(y_true) / n
    ss_tot = sum((t - mean_true) ** 2 for t in y_true)
    ss_res = sum((t - p) ** 2 for t, p in zip(y_true, y_pred))
    r2 = 1.0 - (ss_res / ss_tot) if ss_tot > 1e-6 else 0.0
    
    mape = (sum(abs(t - p) / max(1.0, t) for t, p in zip(y_true, y_pred)) / n) * 100.0
    
    return {
        "mae": round(mae, 2),
        "rmse": round(rmse, 2),
        "r2": round(r2, 4),
        "mape_percent": round(mape, 2)
    }

def run_rent_training():
    data_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "property_market_benchmark.json")
    with open(data_path, "r") as f:
        data = json.load(f)
        
    print(f"Loaded {len(data)} property benchmark records.")
    
    train_set, test_set = train_test_split_custom(data, test_size=0.20, seed=42)
    print(f"Dataset split: Train={len(train_set)} samples, Held-out Test={len(test_set)} samples")
    
    y_train = [float(r["price"]) for r in train_set]
    y_test = [float(r["price"]) for r in test_set]
    
    # 1. Baseline Model (Median Predictor)
    sorted_train_y = sorted(y_train)
    median_val = sorted_train_y[len(sorted_train_y) // 2]
    y_pred_baseline = [median_val] * len(y_test)
    baseline_metrics = compute_metrics(y_test, y_pred_baseline)
    
    print("\n--- BASELINE MEDIAN REGRESSOR (Held-out Test) ---")
    print(f"MAE:  INR {baseline_metrics['mae']:,.2f}")
    print(f"RMSE: INR {baseline_metrics['rmse']:,.2f}")
    print(f"R^2:  {baseline_metrics['r2']}")
    
    # 2. PropNexa Ridge Regression Pipeline
    model = PropertyValueRegressor(l2_alpha=5.0)
    model.fit(train_set, y_train)
    y_pred = model.predict(test_set)
    
    overall_metrics = compute_metrics(y_test, y_pred)
    print("\n--- PROPNEXA STATISTICAL VALUATION MODEL (Held-out Test) ---")
    print(f"MAE:  INR {overall_metrics['mae']:,.2f}")
    print(f"RMSE: INR {overall_metrics['rmse']:,.2f}")
    print(f"R^2:  {overall_metrics['r2']}")
    print(f"MAPE: {overall_metrics['mape_percent']}%")
    
    # Sliced Evaluation by Category
    category_metrics = {}
    for cat in ["residential", "commercial", "plots_land"]:
        sub_indices = [i for i, r in enumerate(test_set) if r["category"] == cat]
        if sub_indices:
            sub_true = [y_test[i] for i in sub_indices]
            sub_pred = [y_pred[i] for i in sub_indices]
            m = compute_metrics(sub_true, sub_pred)
            m["sample_count"] = len(sub_indices)
            category_metrics[cat] = m
            print(f"Category '{cat}' (n={len(sub_indices)}): MAE=INR {m['mae']:,.2f}, R2={m['r2']}")
            
    # Sliced Evaluation by City
    city_metrics = {}
    for city in ["chennai", "bangalore", "mumbai", "hyderabad", "coimbatore"]:
        sub_indices = [i for i, r in enumerate(test_set) if r["city"] == city]
        if sub_indices:
            sub_true = [y_test[i] for i in sub_indices]
            sub_pred = [y_pred[i] for i in sub_indices]
            m = compute_metrics(sub_true, sub_pred)
            m["sample_count"] = len(sub_indices)
            city_metrics[city] = m
            print(f"City '{city}' (n={len(sub_indices)}): MAE=INR {m['mae']:,.2f}, R2={m['r2']}")

    # Export Model Artifact
    models_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models")
    os.makedirs(models_dir, exist_ok=True)
    
    model_artifact_path = os.path.join(models_dir, "rent_estimator.json")
    model.save(model_artifact_path)
    print(f"\nSaved trained model artifact to {model_artifact_path}")
    
    # Save Metrics File
    evaluation_record = {
        "model_type": "RidgeRegression_L2",
        "dataset_name": "PropNexa Property Market Benchmark",
        "dataset_total_samples": len(data),
        "split_strategy": "80/20 train/test split with fixed seed 42",
        "train_samples": len(train_set),
        "held_out_test_samples": len(test_set),
        "baseline_dummy": {
            "strategy": "median",
            **baseline_metrics
        },
        "overall_test_metrics": overall_metrics,
        "sliced_by_category": category_metrics,
        "sliced_by_city": city_metrics,
        "features": {
            "numerical": ["area_sqft", "bedrooms", "bathrooms", "amenities_count"],
            "categorical": ["city", "category", "transaction_type"]
        },
        "known_limitations": [
            "Trained on urban and suburban benchmark listings in 5 Indian cities (Chennai, Bangalore, Mumbai, Hyderabad, Coimbatore).",
            "Does not generalize to unmapped rural parcels, agricultural land, or hyper-luxury villas outside distribution.",
            "All predictions must be presented as decision-support estimation ranges with manual appraisal fallback."
        ]
    }
    
    metrics_path = os.path.join(models_dir, "rent_evaluation_metrics.json")
    with open(metrics_path, "w") as f:
        json.dump(evaluation_record, f, indent=2)
    print(f"Saved evaluation metrics to {metrics_path}")

if __name__ == "__main__":
    run_rent_training()
