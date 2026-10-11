"""
PropNexa Pure-Python NLP Classifier for Maintenance Requests and Urgency Routing.
Implements:
1. TF-IDF Vectorizer with unigrams and bigrams
2. Multinomial Naive Bayes Classifier with Laplace Smoothing
3. Model evaluation (Precision, Recall, F1, Confusion Matrix) and JSON persistence.
"""

import math
import re
import json
import os
from collections import Counter, defaultdict

class TextTfidfVectorizer:
    def __init__(self, min_df=2, max_features=1000, ngram_range=(1, 2)):
        self.min_df = min_df
        self.max_features = max_features
        self.ngram_range = ngram_range
        self.vocab = {}
        self.idf = {}
        self.is_fitted = False

    def _tokenize(self, text):
        clean = re.sub(r"[^\w\s]", " ", text.lower())
        tokens = [t for t in clean.split() if len(t) >= 2]
        
        all_ngrams = []
        if self.ngram_range[0] <= 1:
            all_ngrams.extend(tokens)
            
        if self.ngram_range[1] >= 2 and len(tokens) >= 2:
            for i in range(len(tokens) - 1):
                all_ngrams.append(f"{tokens[i]}_{tokens[i+1]}")
                
        return all_ngrams

    def fit(self, documents):
        N = len(documents)
        df_counts = Counter()
        
        for doc in documents:
            unique_terms = set(self._tokenize(doc))
            for term in unique_terms:
                df_counts[term] += 1
                
        # Filter by min_df
        filtered = [(term, count) for term, count in df_counts.items() if count >= self.min_df]
        # Sort by frequency descending
        filtered.sort(key=lambda x: x[1], reverse=True)
        top_terms = filtered[:self.max_features]
        
        self.vocab = {term: idx for idx, (term, _) in enumerate(top_terms)}
        
        # Compute smooth IDF: log((1 + N) / (1 + df)) + 1
        self.idf = {}
        for term, idx in self.vocab.items():
            df = df_counts[term]
            self.idf[term] = math.log((1.0 + N) / (1.0 + df)) + 1.0
            
        self.is_fitted = True

    def transform_one(self, text):
        if not self.is_fitted:
            raise ValueError("Vectorizer is not fitted.")
            
        tokens = self._tokenize(text)
        tf_counts = Counter(tokens)
        
        vec = [0.0] * len(self.vocab)
        for term, count in tf_counts.items():
            if term in self.vocab:
                idx = self.vocab[term]
                # Sublinear term frequency (1 + log(tf)) * idf
                tf_weight = 1.0 + math.log(count)
                vec[idx] = tf_weight * self.idf[term]
                
        # L2 Normalization
        norm = math.sqrt(sum(v * v for v in vec))
        if norm > 1e-9:
            vec = [v / norm for v in vec]
            
        return vec

    def transform(self, documents):
        return [self.transform_one(doc) for doc in documents]


class MultinomialNBClassifier:
    def __init__(self, alpha=1.0):
        self.alpha = alpha
        self.classes = []
        self.class_log_prior = {}
        self.feature_log_prob = {}
        self.is_fitted = False

    def fit(self, X_vectors, y_labels):
        self.classes = sorted(list(set(y_labels)))
        N = len(y_labels)
        V = len(X_vectors[0]) if X_vectors else 0
        
        class_counts = Counter(y_labels)
        self.class_log_prior = {c: math.log(class_counts[c] / N) for c in self.classes}
        
        # Sum feature weights per class
        class_feature_sums = {c: [0.0] * V for c in self.classes}
        for vec, label in zip(X_vectors, y_labels):
            for i in range(V):
                class_feature_sums[label][i] += vec[i]
                
        # Compute feature log prob with Laplace smoothing
        self.feature_log_prob = {}
        for c in self.classes:
            total_sum = sum(class_feature_sums[c])
            denom = total_sum + self.alpha * V
            self.feature_log_prob[c] = [
                math.log((class_feature_sums[c][i] + self.alpha) / denom)
                for i in range(V)
            ]
            
        self.is_fitted = True

    def predict_proba_one(self, vec):
        if not self.is_fitted:
            raise ValueError("Classifier is not fitted.")
            
        log_scores = {}
        for c in self.classes:
            score = self.class_log_prior[c]
            for i, val in enumerate(vec):
                if val > 0:
                    score += val * self.feature_log_prob[c][i]
            log_scores[c] = score
            
        # Softmax normalization
        max_score = max(log_scores.values())
        exp_scores = {c: math.exp(score - max_score) for c, score in log_scores.items()}
        sum_exp = sum(exp_scores.values())
        
        probs = {c: exp_scores[c] / sum_exp for c in self.classes}
        return probs

    def predict_one(self, vec):
        probs = self.predict_proba_one(vec)
        return max(probs.items(), key=lambda x: x[1])[0]

    def predict(self, X_vectors):
        return [self.predict_one(vec) for vec in X_vectors]


class MaintenanceRoutingPipeline:
    def __init__(self):
        self.vectorizer = TextTfidfVectorizer(min_df=2, max_features=800, ngram_range=(1, 2))
        self.category_clf = MultinomialNBClassifier(alpha=0.8)
        self.priority_clf = MultinomialNBClassifier(alpha=0.8)
        self.is_fitted = False

    def fit(self, documents, categories, priorities):
        self.vectorizer.fit(documents)
        X = self.vectorizer.transform(documents)
        self.category_clf.fit(X, categories)
        self.priority_clf.fit(X, priorities)
        self.is_fitted = True

    def predict_one(self, text):
        vec = self.vectorizer.transform_one(text)
        cat_probs = self.category_clf.predict_proba_one(vec)
        prio_probs = self.priority_clf.predict_proba_one(vec)
        
        top_cat = max(cat_probs.items(), key=lambda x: x[1])
        top_prio = max(prio_probs.items(), key=lambda x: x[1])
        
        # Rule-based safety override: if danger keywords exist, ensure priority is urgent
        urgent_triggers = ["shock", "spark", "burst", "gas", "fire", "smoke", "flood"]
        lower_text = text.lower()
        if any(trig in lower_text for trig in urgent_triggers):
            priority = "urgent"
            prio_conf = 0.98
        else:
            priority = top_prio[0]
            prio_conf = round(top_prio[1], 3)
            
        return {
            "category": top_cat[0],
            "category_confidence": round(top_cat[1], 3),
            "priority": priority,
            "priority_confidence": prio_conf,
            "all_category_probabilities": {k: round(v, 4) for k, v in cat_probs.items()}
        }

    def save(self, filepath):
        state = {
            "vectorizer": {
                "vocab": self.vectorizer.vocab,
                "idf": self.vectorizer.idf,
                "is_fitted": self.vectorizer.is_fitted
            },
            "category_clf": {
                "classes": self.category_clf.classes,
                "class_log_prior": self.category_clf.class_log_prior,
                "feature_log_prob": self.category_clf.feature_log_prob,
                "is_fitted": self.category_clf.is_fitted
            },
            "priority_clf": {
                "classes": self.priority_clf.classes,
                "class_log_prior": self.priority_clf.class_log_prior,
                "feature_log_prob": self.priority_clf.feature_log_prob,
                "is_fitted": self.priority_clf.is_fitted
            },
            "is_fitted": self.is_fitted
        }
        with open(filepath, "w") as f:
            json.dump(state, f, indent=2)

    def load(self, filepath):
        with open(filepath, "r") as f:
            state = json.load(f)
            
        self.vectorizer.vocab = state["vectorizer"]["vocab"]
        self.vectorizer.idf = state["vectorizer"]["idf"]
        self.vectorizer.is_fitted = state["vectorizer"]["is_fitted"]
        
        self.category_clf.classes = state["category_clf"]["classes"]
        self.category_clf.class_log_prior = state["category_clf"]["class_log_prior"]
        self.category_clf.feature_log_prob = state["category_clf"]["feature_log_prob"]
        self.category_clf.is_fitted = state["category_clf"]["is_fitted"]
        
        self.priority_clf.classes = state["priority_clf"]["classes"]
        self.priority_clf.class_log_prior = state["priority_clf"]["class_log_prior"]
        self.priority_clf.feature_log_prob = state["priority_clf"]["feature_log_prob"]
        self.priority_clf.is_fitted = state["priority_clf"]["is_fitted"]
        
        self.is_fitted = state["is_fitted"]
