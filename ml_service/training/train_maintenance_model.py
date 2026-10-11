"""
PropNexa - Maintenance NLP Classifier Training Pipeline
Trains TF-IDF + Multinomial Naive Bayes models on maintenance issue reports.
Evaluates on genuinely held-out test set with Precision, Recall, F1, and Confusion Matrix.
"""

import os
import sys
import json
import random
from collections import defaultdict

# Ensure modules package can be imported
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from modules.nlp_maintenance import MaintenanceRoutingPipeline

def train_test_split_custom(records, test_size=0.20, seed=42):
    random.seed(seed)
    shuffled = records[:]
    random.shuffle(shuffled)
    n_test = int(len(shuffled) * test_size)
    test_set = shuffled[:n_test]
    train_set = shuffled[n_test:]
    return train_set, test_set

def compute_classification_metrics(y_true, y_pred, classes):
    # Confusion Matrix: matrix[true_class][pred_class]
    matrix = {c_true: {c_pred: 0 for c_pred in classes} for c_true in classes}
    for t, p in zip(y_true, y_pred):
        if t in matrix and p in matrix[t]:
            matrix[t][p] += 1
            
    class_metrics = {}
    f1_list = []
    
    for c in classes:
        tp = matrix[c][c]
        fp = sum(matrix[other][c] for other in classes if other != c)
        fn = sum(matrix[c][other] for other in classes if other != c)
        
        precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = (2 * precision * recall) / (precision + recall) if (precision + recall) > 0 else 0.0
        support = sum(matrix[c].values())
        
        class_metrics[c] = {
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1_score": round(f1, 4),
            "support": support
        }
        f1_list.append(f1)
        
    accuracy = sum(1 for t, p in zip(y_true, y_pred) if t == p) / len(y_true) if y_true else 0.0
    macro_f1 = sum(f1_list) / len(f1_list) if f1_list else 0.0
    
    return {
        "accuracy": round(accuracy, 4),
        "macro_f1": round(macro_f1, 4),
        "per_class": class_metrics,
        "confusion_matrix": matrix
    }

def run_maintenance_training():
    data_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "maintenance_benchmark.json")
    with open(data_path, "r") as f:
        data = json.load(f)
        
    print(f"Loaded {len(data)} maintenance benchmark records.")
    
    train_set, test_set = train_test_split_custom(data, test_size=0.20, seed=42)
    print(f"Dataset split: Train={len(train_set)} samples, Held-out Test={len(test_set)} samples")
    
    train_docs = [r["description"] for r in train_set]
    train_cats = [r["category"] for r in train_set]
    train_prios = [r["priority"] for r in train_set]
    
    test_docs = [r["description"] for r in test_set]
    test_cats = [r["category"] for r in test_set]
    test_prios = [r["priority"] for r in test_set]
    
    # Baseline comparison (Majority class baseline)
    majority_cat = max(set(train_cats), key=train_cats.count)
    cat_baseline_preds = [majority_cat] * len(test_cats)
    baseline_cat_acc = sum(1 for t, p in zip(test_cats, cat_baseline_preds) if t == p) / len(test_cats)
    print(f"\n--- BASELINE MAJORITY CLASS (Held-out Test) ---")
    print(f"Baseline Category Accuracy: {baseline_cat_acc * 100:.2f}% (Predicting '{majority_cat}')")
    
    # Train Pipeline
    pipeline = MaintenanceRoutingPipeline()
    pipeline.fit(train_docs, train_cats, train_prios)
    
    # Predict on held-out test set
    test_predictions = [pipeline.predict_one(doc) for doc in test_docs]
    pred_cats = [p["category"] for p in test_predictions]
    pred_prios = [p["priority"] for p in test_predictions]
    
    unique_cats = sorted(list(set(train_cats)))
    unique_prios = sorted(list(set(train_prios)))
    
    cat_metrics = compute_classification_metrics(test_cats, pred_cats, unique_cats)
    prio_metrics = compute_classification_metrics(test_prios, pred_prios, unique_prios)
    
    print("\n--- PROPNEXA NLP MAINTENANCE CLASSIFIER (Held-out Test) ---")
    print(f"Category Accuracy: {cat_metrics['accuracy'] * 100:.2f}%")
    print(f"Category Macro F1: {cat_metrics['macro_f1']:.4f}")
    for c, m in cat_metrics["per_class"].items():
        print(f"  Class '{c}': Precision={m['precision']:.3f}, Recall={m['recall']:.3f}, F1={m['f1_score']:.3f} (n={m['support']})")
        
    print(f"\nPriority Accuracy: {prio_metrics['accuracy'] * 100:.2f}%")
    print(f"Priority Macro F1: {prio_metrics['macro_f1']:.4f}")
    
    # Export Model Artifact
    models_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models")
    os.makedirs(models_dir, exist_ok=True)
    
    model_artifact_path = os.path.join(models_dir, "maintenance_classifier.json")
    pipeline.save(model_artifact_path)
    print(f"\nSaved trained model artifact to {model_artifact_path}")
    
    # Save Metrics File
    evaluation_record = {
        "model_type": "TF-IDF + Multinomial Naive Bayes",
        "dataset_name": "PropNexa Maintenance Benchmark",
        "dataset_total_samples": len(data),
        "split_strategy": "80/20 train/test split with fixed seed 42",
        "train_samples": len(train_set),
        "held_out_test_samples": len(test_set),
        "baseline_majority": {
            "predicted_class": majority_cat,
            "accuracy": round(baseline_cat_acc, 4)
        },
        "category_metrics": cat_metrics,
        "priority_metrics": prio_metrics,
        "classes": {
            "categories": unique_cats,
            "priorities": unique_prios
        },
        "known_limitations": [
            "Evaluated on standard residential and commercial property maintenance terminology in English.",
            "Colloquial phrases or non-English complaint logs trigger automated fallback to 'other' / manual review.",
            "Urgent safety override rule active for physical hazard terminology (sparks, fire, shocks, gas leaks)."
        ]
    }
    
    metrics_path = os.path.join(models_dir, "maintenance_evaluation_metrics.json")
    with open(metrics_path, "w") as f:
        json.dump(evaluation_record, f, indent=2)
    print(f"Saved evaluation metrics to {metrics_path}")

if __name__ == "__main__":
    run_maintenance_training()
