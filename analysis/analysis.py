"""
Churn Prediction — Complete Analysis Script
============================================
Covers:
  1. Load train/test datasets
  2. Exploratory Data Analysis (EDA)
  3. Feature Engineering (verify engineered columns)
  4. Model Training — XGBoost, Random Forest, Logistic Regression
  5. Model Evaluation — Accuracy, AUC, F1, Precision, Recall, Confusion Matrix
  6. Cross-Validation
  7. SHAP Feature Importance
  8. Threshold Tuning
  9. Business Impact Analysis (revenue saved)
 10. Save all results to /results folder

Run:
    python analysis.py

All charts and results saved to:  results/
"""

import os, json, warnings
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")          # non-interactive backend — works without display
import matplotlib.pyplot as plt
import seaborn as sns
warnings.filterwarnings("ignore")

from pathlib import Path
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score, roc_auc_score, f1_score, precision_score, recall_score,
    confusion_matrix, classification_report, roc_curve, precision_recall_curve,
    average_precision_score
)
from sklearn.model_selection import StratifiedKFold, cross_validate
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from xgboost import XGBClassifier
import shap

# ── Paths ─────────────────────────────────────────────────────────────────────
script_dir = Path(__file__).resolve().parent
DATASET_DIR = script_dir / "dataset"
RESULTS_DIR = script_dir / "results"
RESULTS_DIR.mkdir(exist_ok=True)

print("=" * 65)
print("  CHURN PREDICTION — COMPLETE ANALYSIS")
print("=" * 65)

# ══════════════════════════════════════════════════════════════════
# 1. LOAD DATA
# ══════════════════════════════════════════════════════════════════
print("\n[1] Loading datasets...")

train = pd.read_csv(DATASET_DIR / "train.csv")
test  = pd.read_csv(DATASET_DIR / "test.csv")
full  = pd.read_csv(DATASET_DIR / "full_cleaned.csv")

print(f"    Train : {train.shape[0]} rows × {train.shape[1]} cols")
print(f"    Test  : {test.shape[0]}  rows × {test.shape[1]} cols")
print(f"    Full  : {full.shape[0]} rows × {full.shape[1]} cols")
print(f"    Train churn rate : {train['Churn Value'].mean():.1%}")
print(f"    Test  churn rate : {test['Churn Value'].mean():.1%}")

# ══════════════════════════════════════════════════════════════════
# 2. EDA — EXPLORATORY DATA ANALYSIS
# ══════════════════════════════════════════════════════════════════
print("\n[2] Running EDA...")

fig, axes = plt.subplots(2, 4, figsize=(22, 10))
fig.suptitle("Exploratory Data Analysis — Churn vs Key Features", fontsize=15, fontweight="bold")

# 2a. Churn distribution
ax = axes[0, 0]
churn_counts = full["Churn Value"].value_counts()
bars = ax.bar(["Active (0)", "Churned (1)"], churn_counts.values,
              color=["#2ecc71", "#e74c3c"], edgecolor="white", linewidth=1.5)
ax.set_title("Churn Distribution", fontweight="bold")
ax.set_ylabel("Count")
for bar, val in zip(bars, churn_counts.values):
    ax.text(bar.get_x() + bar.get_width()/2, bar.get_height() + 50,
            f"{val}\n({val/len(full):.1%})", ha="center", va="bottom", fontsize=10)
ax.set_ylim(0, max(churn_counts.values) * 1.2)

# 2b. Churn by contract type
ax = axes[0, 1]
ct = full.groupby("Contract")["Churn Value"].mean().sort_values(ascending=False)
bars = ax.bar(ct.index, ct.values * 100, color=["#e74c3c","#f39c12","#2ecc71"])
ax.set_title("Churn Rate by Contract Type", fontweight="bold")
ax.set_ylabel("Churn Rate (%)")
for bar, val in zip(bars, ct.values * 100):
    ax.text(bar.get_x() + bar.get_width()/2, bar.get_height() + 0.5,
            f"{val:.1f}%", ha="center", va="bottom", fontsize=10, fontweight="bold")
ax.set_ylim(0, max(ct.values * 100) * 1.3)

# 2c. Churn by Internet Type
ax = axes[0, 2]
it = full.groupby("Internet Type")["Churn Value"].mean().sort_values(ascending=False)
colors = ["#e74c3c","#f39c12","#3498db","#2ecc71"]
bars = ax.bar(it.index, it.values * 100, color=colors[:len(it)])
ax.set_title("Churn Rate by Internet Type", fontweight="bold")
ax.set_ylabel("Churn Rate (%)")
for bar, val in zip(bars, it.values * 100):
    ax.text(bar.get_x() + bar.get_width()/2, bar.get_height() + 0.3,
            f"{val:.1f}%", ha="center", va="bottom", fontsize=9)
ax.set_ylim(0, max(it.values * 100) * 1.3)
plt.setp(ax.xaxis.get_majorticklabels(), rotation=15, ha="right")

# 2d. Tenure distribution by churn
ax = axes[0, 3]
churned    = full[full["Churn Value"] == 1]["Tenure in Months"]
not_churned = full[full["Churn Value"] == 0]["Tenure in Months"]
ax.hist(not_churned, bins=30, alpha=0.6, color="#2ecc71", label="Active",  edgecolor="white")
ax.hist(churned,     bins=30, alpha=0.6, color="#e74c3c", label="Churned", edgecolor="white")
ax.set_title("Tenure Distribution by Churn", fontweight="bold")
ax.set_xlabel("Tenure (Months)")
ax.set_ylabel("Count")
ax.legend()

# 2e. Monthly charge distribution
ax = axes[1, 0]
ax.hist(full[full["Churn Value"]==0]["Monthly Charge"], bins=30, alpha=0.6,
        color="#2ecc71", label="Active", edgecolor="white")
ax.hist(full[full["Churn Value"]==1]["Monthly Charge"], bins=30, alpha=0.6,
        color="#e74c3c", label="Churned", edgecolor="white")
ax.set_title("Monthly Charge by Churn", fontweight="bold")
ax.set_xlabel("Monthly Charge ($)")
ax.set_ylabel("Count")
ax.legend()

# 2f. Satisfaction score
ax = axes[1, 1]
sat = full.groupby("Satisfaction Score")["Churn Value"].mean() * 100
ax.bar(sat.index.astype(str), sat.values,
       color=["#e74c3c","#e67e22","#f1c40f","#2ecc71","#27ae60"])
ax.set_title("Churn Rate by Satisfaction Score", fontweight="bold")
ax.set_xlabel("Satisfaction Score (1=Low, 5=High)")
ax.set_ylabel("Churn Rate (%)")
for i, val in enumerate(sat.values):
    ax.text(i, val + 0.5, f"{val:.1f}%", ha="center", va="bottom", fontsize=9)

# 2g. Churn by payment method
ax = axes[1, 2]
pm = full.groupby("Payment Method")["Churn Value"].mean().sort_values(ascending=False)
ax.barh(pm.index, pm.values * 100, color="#3498db")
ax.set_title("Churn Rate by Payment Method", fontweight="bold")
ax.set_xlabel("Churn Rate (%)")
for i, val in enumerate(pm.values * 100):
    ax.text(val + 0.2, i, f"{val:.1f}%", va="center", fontsize=9)

# 2h. Engineered: engagement vs inactivity by churn
ax = axes[1, 3]
ax.scatter(full[full["Churn Value"]==0]["engagement_score"],
           full[full["Churn Value"]==0]["inactivity_score"],
           alpha=0.3, color="#2ecc71", label="Active", s=10)
ax.scatter(full[full["Churn Value"]==1]["engagement_score"],
           full[full["Churn Value"]==1]["inactivity_score"],
           alpha=0.3, color="#e74c3c", label="Churned", s=10)
ax.set_title("Engagement vs Inactivity Score", fontweight="bold")
ax.set_xlabel("Engagement Score")
ax.set_ylabel("Inactivity Score")
ax.legend(markerscale=3)

plt.tight_layout()
plt.savefig(RESULTS_DIR / "1_eda.png", dpi=150, bbox_inches="tight")
plt.close()
print("    Saved: results/1_eda.png")

# Print EDA summary stats
print("\n    --- EDA Summary ---")
print(f"    Avg tenure (active)  : {not_churned.mean():.1f} months")
print(f"    Avg tenure (churned) : {churned.mean():.1f} months")
print(f"    Avg monthly charge (active)  : ${full[full['Churn Value']==0]['Monthly Charge'].mean():.2f}")
print(f"    Avg monthly charge (churned) : ${full[full['Churn Value']==1]['Monthly Charge'].mean():.2f}")
print(f"    Churn by contract:")
for contract, rate in ct.items():
    print(f"      {contract}: {rate:.1%}")

# ══════════════════════════════════════════════════════════════════
# 3. FEATURE SETUP
# ══════════════════════════════════════════════════════════════════
print("\n[3] Setting up features...")

NUM_FEATURES = [
    "Age", "Number of Dependents", "Tenure in Months", "Number of Referrals",
    "Avg Monthly Long Distance Charges", "Avg Monthly GB Download",
    "Monthly Charge", "Total Charges", "Total Refunds",
    "Total Extra Data Charges", "Total Long Distance Charges", "Total Revenue",
    "CLTV", "Satisfaction Score",
    "engagement_score", "inactivity_score", "loyalty_score",
    "support_risk_score", "charge_per_service", "refund_rate",
]
CAT_FEATURES = ["Gender", "Contract", "Payment Method", "Internet Type", "Offer"]
TARGET = "Churn Value"

# Keep only columns that exist in the dataset
NUM_FEATURES = [c for c in NUM_FEATURES if c in train.columns]
CAT_FEATURES = [c for c in CAT_FEATURES if c in train.columns]

X_train = train[NUM_FEATURES + CAT_FEATURES].copy()
y_train = train[TARGET].astype(int)
X_test  = test[NUM_FEATURES + CAT_FEATURES].copy()
y_test  = test[TARGET].astype(int)

# Fill any remaining nulls
for col in NUM_FEATURES:
    X_train[col] = pd.to_numeric(X_train[col], errors="coerce").fillna(X_train[col].median())
    X_test[col]  = pd.to_numeric(X_test[col],  errors="coerce").fillna(X_train[col].median())
for col in CAT_FEATURES:
    X_train[col] = X_train[col].fillna("Unknown").astype(str)
    X_test[col]  = X_test[col].fillna("Unknown").astype(str)

print(f"    Numeric features  : {len(NUM_FEATURES)}")
print(f"    Categorical features : {len(CAT_FEATURES)}")
print(f"    Total features    : {len(NUM_FEATURES) + len(CAT_FEATURES)}")
print(f"    X_train shape     : {X_train.shape}")
print(f"    X_test shape      : {X_test.shape}")
print(f"    Class imbalance   : {y_train.mean():.1%} churn")

# ── Preprocessor ──────────────────────────────────────────────────
preprocessor = ColumnTransformer([
    ("num", Pipeline([("scaler", StandardScaler())]),                              NUM_FEATURES),
    ("cat", Pipeline([("ohe",   OneHotEncoder(handle_unknown="ignore",
                                               sparse_output=False))]),            CAT_FEATURES),
])

X_train_t = preprocessor.fit_transform(X_train)
X_test_t  = preprocessor.transform(X_test)

# ══════════════════════════════════════════════════════════════════
# 4. TRAIN ALL MODELS
# ══════════════════════════════════════════════════════════════════
print("\n[4] Training models...")

pos_weight = round((y_train == 0).sum() / max(y_train.sum(), 1), 1)

MODELS = {
    "XGBoost": XGBClassifier(
        n_estimators=300, max_depth=6, learning_rate=0.05,
        subsample=0.8, colsample_bytree=0.8,
        scale_pos_weight=pos_weight,
        eval_metric="logloss", random_state=42, n_jobs=-1,
    ),
    "Random Forest": RandomForestClassifier(
        n_estimators=200, max_depth=12, min_samples_leaf=5,
        class_weight="balanced", random_state=42, n_jobs=-1,
    ),
    "Logistic Regression": LogisticRegression(
        max_iter=1000, class_weight="balanced",
        C=0.5, random_state=42,
    ),
    "Gradient Boosting": GradientBoostingClassifier(
        n_estimators=200, max_depth=5, learning_rate=0.05,
        subsample=0.8, random_state=42,
    ),
}

trained    = {}
all_probs  = {}

for name, model in MODELS.items():
    print(f"    Training {name}...", end=" ")
    model.fit(X_train_t, y_train)
    prob = model.predict_proba(X_test_t)[:, 1]
    trained[name]   = model
    all_probs[name] = prob
    auc = roc_auc_score(y_test, prob)
    f1  = f1_score(y_test, model.predict(X_test_t))
    print(f"AUC={auc:.4f}  F1={f1:.4f}")

# ══════════════════════════════════════════════════════════════════
# 5. FULL EVALUATION — ALL METRICS
# ══════════════════════════════════════════════════════════════════
print("\n[5] Evaluating all models...")

results = {}
for name, model in trained.items():
    pred = model.predict(X_test_t)
    prob = all_probs[name]
    cm   = confusion_matrix(y_test, pred)
    tn, fp, fn, tp = cm.ravel()

    results[name] = {
        "Accuracy":        round(accuracy_score(y_test, pred), 4),
        "ROC-AUC":         round(roc_auc_score(y_test, prob), 4),
        "F1 Score":        round(f1_score(y_test, pred), 4),
        "Precision":       round(precision_score(y_test, pred), 4),
        "Recall":          round(recall_score(y_test, pred), 4),
        "Avg Precision":   round(average_precision_score(y_test, prob), 4),
        "True Positives":  int(tp),
        "True Negatives":  int(tn),
        "False Positives": int(fp),
        "False Negatives": int(fn),
    }

results_df = pd.DataFrame(results).T
results_df.to_csv(RESULTS_DIR / "2_model_comparison.csv")

print("\n    ┌─────────────────────────────────────────────────────────────────┐")
print("    │                     MODEL COMPARISON                           │")
print("    ├────────────────────┬──────────┬─────────┬────────┬────────────┤")
print("    │ Model              │ Accuracy │ ROC-AUC │   F1   │  Recall    │")
print("    ├────────────────────┼──────────┼─────────┼────────┼────────────┤")
for name, r in results.items():
    print(f"    │ {name:<18} │  {r['Accuracy']:.4f}  │ {r['ROC-AUC']:.4f}  │ {r['F1 Score']:.4f} │   {r['Recall']:.4f}   │")
print("    └────────────────────┴──────────┴─────────┴────────┴────────────┘")

# Pick best by AUC
best_name  = max(results, key=lambda k: results[k]["ROC-AUC"])
best_model = trained[best_name]
best_prob  = all_probs[best_name]
best_pred  = best_model.predict(X_test_t)
print(f"\n    Best model: {best_name} (AUC={results[best_name]['ROC-AUC']})")
print(f"\n    Full classification report ({best_name}):")
print(classification_report(y_test, best_pred, target_names=["Active","Churned"]))

# ══════════════════════════════════════════════════════════════════
# 6. CONFUSION MATRICES + ROC CURVES (chart)
# ══════════════════════════════════════════════════════════════════
print("\n[6] Generating evaluation charts...")

fig, axes = plt.subplots(2, 4, figsize=(24, 10))
fig.suptitle("Model Evaluation — Confusion Matrices & ROC Curves", fontsize=14, fontweight="bold")

model_names = list(trained.keys())
for i, name in enumerate(model_names):
    model = trained[name]
    pred  = model.predict(X_test_t)
    prob  = all_probs[name]
    cm    = confusion_matrix(y_test, pred)

    # Confusion matrix
    ax = axes[0, i]
    sns.heatmap(cm, annot=True, fmt="d", cmap="Blues", ax=ax,
                xticklabels=["Active","Churned"], yticklabels=["Active","Churned"],
                linewidths=1, linecolor="white")
    auc = results[name]["ROC-AUC"]
    ax.set_title(f"{name}\nAUC={auc:.4f}", fontweight="bold")
    ax.set_xlabel("Predicted")
    ax.set_ylabel("Actual")

    # ROC curve
    ax2 = axes[1, i]
    fpr, tpr, _ = roc_curve(y_test, prob)
    ax2.plot(fpr, tpr, color="#e74c3c", linewidth=2,
             label=f"AUC = {auc:.4f}")
    ax2.plot([0,1],[0,1], "k--", linewidth=1, alpha=0.5)
    ax2.fill_between(fpr, tpr, alpha=0.1, color="#e74c3c")
    ax2.set_title(f"ROC Curve — {name}", fontweight="bold")
    ax2.set_xlabel("False Positive Rate")
    ax2.set_ylabel("True Positive Rate")
    ax2.legend(loc="lower right")
    ax2.set_xlim([0, 1])
    ax2.set_ylim([0, 1.02])

plt.tight_layout()
plt.savefig(RESULTS_DIR / "3_confusion_roc.png", dpi=150, bbox_inches="tight")
plt.close()
print("    Saved: results/3_confusion_roc.png")

# ══════════════════════════════════════════════════════════════════
# 7. CROSS-VALIDATION (5-fold)
# ══════════════════════════════════════════════════════════════════
print("\n[7] Running 5-fold cross-validation (on full dataset)...")

X_full = full[NUM_FEATURES + CAT_FEATURES].copy()
y_full = full[TARGET].astype(int)
for col in NUM_FEATURES:
    X_full[col] = pd.to_numeric(X_full[col], errors="coerce").fillna(X_full[col].median())
for col in CAT_FEATURES:
    X_full[col] = X_full[col].fillna("Unknown").astype(str)

# Build full pipeline for CV (preprocessor must be inside pipeline)
cv_results_all = {}
skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

print(f"\n    {'Model':<22} {'CV-AUC Mean':>12} {'CV-AUC Std':>12} {'CV-F1 Mean':>12}")
print(f"    {'-'*60}")

for name, model in trained.items():
    pipe = Pipeline([
        ("pre", ColumnTransformer([
            ("num", StandardScaler(), list(range(len(NUM_FEATURES)))),
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                    list(range(len(NUM_FEATURES), len(NUM_FEATURES)+len(CAT_FEATURES)))),
        ])),
        ("clf", model)
    ])
    cv_res = cross_validate(
        pipe, X_full, y_full,
        cv=skf,
        scoring={"auc": "roc_auc", "f1": "f1"},
        n_jobs=-1
    )
    cv_results_all[name] = {
        "cv_auc_mean": round(cv_res["test_auc"].mean(), 4),
        "cv_auc_std":  round(cv_res["test_auc"].std(),  4),
        "cv_f1_mean":  round(cv_res["test_f1"].mean(),  4),
        "cv_f1_std":   round(cv_res["test_f1"].std(),   4),
    }
    r = cv_results_all[name]
    print(f"    {name:<22} {r['cv_auc_mean']:>12.4f} {r['cv_auc_std']:>12.4f} {r['cv_f1_mean']:>12.4f}")

pd.DataFrame(cv_results_all).T.to_csv(RESULTS_DIR / "4_cross_validation.csv")
print("    Saved: results/4_cross_validation.csv")

# ══════════════════════════════════════════════════════════════════
# 8. PRECISION-RECALL CURVE
# ══════════════════════════════════════════════════════════════════
print("\n[8] Precision-Recall curves...")

fig, ax = plt.subplots(figsize=(9, 6))
colors_pr = ["#e74c3c","#3498db","#2ecc71","#f39c12"]

for (name, prob), color in zip(all_probs.items(), colors_pr):
    precision, recall, _ = precision_recall_curve(y_test, prob)
    ap = average_precision_score(y_test, prob)
    ax.plot(recall, precision, color=color, linewidth=2, label=f"{name} (AP={ap:.4f})")

baseline = y_test.mean()
ax.axhline(baseline, color="gray", linestyle="--", linewidth=1,
           label=f"Baseline (no skill) = {baseline:.3f}")
ax.set_title("Precision-Recall Curve — All Models", fontsize=13, fontweight="bold")
ax.set_xlabel("Recall")
ax.set_ylabel("Precision")
ax.legend(loc="upper right", fontsize=9)
ax.set_xlim([0, 1])
ax.set_ylim([0, 1.05])
ax.grid(True, alpha=0.3)

plt.tight_layout()
plt.savefig(RESULTS_DIR / "5_precision_recall.png", dpi=150, bbox_inches="tight")
plt.close()
print("    Saved: results/5_precision_recall.png")

# ══════════════════════════════════════════════════════════════════
# 9. SHAP FEATURE IMPORTANCE (best model)
# ══════════════════════════════════════════════════════════════════
print(f"\n[9] SHAP analysis on {best_name}...")

try:
    explainer  = shap.TreeExplainer(best_model)
    shap_vals  = explainer.shap_values(X_test_t)

    if isinstance(shap_vals, list):
        shap_vals = shap_vals[1]

    # Get feature names after OHE
    try:
        cat_names = preprocessor.named_transformers_["cat"]\
            .named_steps["ohe"].get_feature_names_out(CAT_FEATURES).tolist()
    except Exception:
        cat_names = [f"cat_{i}" for i in range(X_test_t.shape[1] - len(NUM_FEATURES))]
    all_feat_names = NUM_FEATURES + cat_names

    # Mean absolute SHAP
    mean_shap = np.abs(shap_vals).mean(axis=0)
    shap_df   = pd.DataFrame({
        "Feature": all_feat_names[:len(mean_shap)],
        "Mean |SHAP|": mean_shap
    }).sort_values("Mean |SHAP|", ascending=False).head(20)

    shap_df.to_csv(RESULTS_DIR / "6_shap_importance.csv", index=False)

    # Chart: Top 20 SHAP features
    fig, ax = plt.subplots(figsize=(10, 8))
    colors_shap = ["#e74c3c" if i < 5 else "#f39c12" if i < 10 else "#3498db"
                   for i in range(len(shap_df))]
    bars = ax.barh(shap_df["Feature"][::-1], shap_df["Mean |SHAP|"][::-1],
                   color=colors_shap[::-1])
    ax.set_title(f"SHAP Feature Importance — {best_name}\n(Top 20 Churn Drivers)",
                 fontsize=13, fontweight="bold")
    ax.set_xlabel("Mean |SHAP Value|")

    # Add value labels
    for bar, val in zip(bars, shap_df["Mean |SHAP|"][::-1]):
        ax.text(bar.get_width() + 0.001, bar.get_y() + bar.get_height()/2,
                f"{val:.4f}", va="center", fontsize=8)

    plt.tight_layout()
    plt.savefig(RESULTS_DIR / "7_shap_importance.png", dpi=150, bbox_inches="tight")
    plt.close()
    print("    Saved: results/7_shap_importance.png")

    print(f"\n    Top 10 Churn Drivers ({best_name}):")
    print(f"    {'Rank':<6} {'Feature':<40} {'Mean |SHAP|':>12}")
    print(f"    {'-'*60}")
    for rank, (_, row) in enumerate(shap_df.head(10).iterrows(), 1):
        print(f"    {rank:<6} {row['Feature']:<40} {row['Mean |SHAP|']:>12.4f}")

except Exception as e:
    print(f"    SHAP skipped: {e}")
    shap_df = pd.DataFrame()

# ══════════════════════════════════════════════════════════════════
# 10. THRESHOLD TUNING
# ══════════════════════════════════════════════════════════════════
print(f"\n[10] Threshold tuning ({best_name})...")

thresholds  = np.arange(0.1, 0.9, 0.05)
thresh_data = []

for t in thresholds:
    pred_t = (best_prob >= t).astype(int)
    thresh_data.append({
        "Threshold":  round(t, 2),
        "Precision":  round(precision_score(y_test, pred_t, zero_division=0), 4),
        "Recall":     round(recall_score(y_test,    pred_t, zero_division=0), 4),
        "F1":         round(f1_score(y_test,         pred_t, zero_division=0), 4),
        "Accuracy":   round(accuracy_score(y_test,   pred_t),                 4),
        "Flagged":    int(pred_t.sum()),
    })

thresh_df = pd.DataFrame(thresh_data)
thresh_df.to_csv(RESULTS_DIR / "8_threshold_tuning.csv", index=False)

# Find best threshold by F1
best_thresh = thresh_df.loc[thresh_df["F1"].idxmax()]
print(f"    Default threshold (0.50): F1={thresh_df[thresh_df['Threshold']==0.50]['F1'].values[0]:.4f}")
print(f"    Best threshold ({best_thresh['Threshold']:.2f}):   F1={best_thresh['F1']:.4f}  "
      f"Precision={best_thresh['Precision']:.4f}  Recall={best_thresh['Recall']:.4f}")

fig, ax = plt.subplots(figsize=(10, 5))
ax.plot(thresh_df["Threshold"], thresh_df["Precision"], "b-o", markersize=4, label="Precision")
ax.plot(thresh_df["Threshold"], thresh_df["Recall"],    "r-o", markersize=4, label="Recall")
ax.plot(thresh_df["Threshold"], thresh_df["F1"],        "g-o", markersize=4, label="F1 Score", linewidth=2)
ax.axvline(best_thresh["Threshold"], color="gray", linestyle="--",
           label=f"Best Threshold = {best_thresh['Threshold']:.2f}")
ax.set_title(f"Threshold Tuning — {best_name}", fontsize=13, fontweight="bold")
ax.set_xlabel("Decision Threshold")
ax.set_ylabel("Score")
ax.legend()
ax.grid(True, alpha=0.3)
ax.set_xlim([0.1, 0.9])

plt.tight_layout()
plt.savefig(RESULTS_DIR / "9_threshold_tuning.png", dpi=150, bbox_inches="tight")
plt.close()
print("    Saved: results/9_threshold_tuning.png")

# ══════════════════════════════════════════════════════════════════
# 11. FEATURE IMPORTANCE (tree-based, no SHAP)
# ══════════════════════════════════════════════════════════════════
print("\n[11] Feature importance (tree-based)...")

try:
    importances = best_model.feature_importances_
    try:
        cat_names_fi = preprocessor.named_transformers_["cat"]\
            .named_steps["ohe"].get_feature_names_out(CAT_FEATURES).tolist()
    except Exception:
        cat_names_fi = []
    all_names_fi = NUM_FEATURES + cat_names_fi
    fi_df = pd.DataFrame({
        "Feature":    all_names_fi[:len(importances)],
        "Importance": importances
    }).sort_values("Importance", ascending=False).head(20)

    fi_df.to_csv(RESULTS_DIR / "10_feature_importance.csv", index=False)

    fig, ax = plt.subplots(figsize=(10, 7))
    ax.barh(fi_df["Feature"][::-1], fi_df["Importance"][::-1],
            color=["#e74c3c" if i < 5 else "#3498db" for i in range(len(fi_df))][::-1])
    ax.set_title(f"Feature Importance — {best_name} (Top 20)", fontsize=13, fontweight="bold")
    ax.set_xlabel("Feature Importance Score")
    plt.tight_layout()
    plt.savefig(RESULTS_DIR / "10_feature_importance.png", dpi=150, bbox_inches="tight")
    plt.close()
    print("    Saved: results/10_feature_importance.png")
except AttributeError:
    print("    Skipped (Logistic Regression has no feature_importances_)")

# ══════════════════════════════════════════════════════════════════
# 12. CORRELATION HEATMAP
# ══════════════════════════════════════════════════════════════════
print("\n[12] Correlation heatmap...")

corr_cols = [
    "Tenure in Months", "Monthly Charge", "Total Charges", "Total Refunds",
    "Satisfaction Score", "CLTV", "engagement_score", "inactivity_score",
    "loyalty_score", "support_risk_score", "Number of Referrals", "Churn Value"
]
corr_cols = [c for c in corr_cols if c in full.columns]
corr_df   = full[corr_cols].copy()
for col in corr_cols:
    corr_df[col] = pd.to_numeric(corr_df[col], errors="coerce")

fig, ax = plt.subplots(figsize=(13, 10))
mask = np.triu(np.ones_like(corr_df.corr(), dtype=bool))
sns.heatmap(corr_df.corr(), mask=mask, annot=True, fmt=".2f", cmap="RdYlGn",
            center=0, square=True, ax=ax, linewidths=0.5,
            annot_kws={"size": 8})
ax.set_title("Feature Correlation Matrix", fontsize=13, fontweight="bold")
plt.tight_layout()
plt.savefig(RESULTS_DIR / "11_correlation_heatmap.png", dpi=150, bbox_inches="tight")
plt.close()
print("    Saved: results/11_correlation_heatmap.png")

# ══════════════════════════════════════════════════════════════════
# 13. BUSINESS IMPACT ANALYSIS
# ══════════════════════════════════════════════════════════════════
print("\n[13] Business impact analysis...")

test_with_pred = test.copy()
test_with_pred["churn_probability"] = best_prob
test_with_pred["predicted_churn"]   = best_pred
test_with_pred["risk_tier"] = pd.cut(
    best_prob,
    bins=[0, 0.55, 0.75, 0.80, 1.0],
    labels=["LOW", "MEDIUM", "HIGH", "CRITICAL"]
)

monthly_col = "Monthly Charge" if "Monthly Charge" in test_with_pred.columns else None

if monthly_col:
    total_monthly_revenue  = test_with_pred[monthly_col].sum()
    actual_churn_revenue   = test_with_pred[test_with_pred["Churn Value"]==1][monthly_col].sum()
    predicted_churn_rev    = test_with_pred[test_with_pred["predicted_churn"]==1][monthly_col].sum()

    # TP = correctly caught churners (can intervene)
    tp_mask         = (test_with_pred["Churn Value"]==1) & (test_with_pred["predicted_churn"]==1)
    revenue_saveable = test_with_pred[tp_mask][monthly_col].sum()
    # Assume 40% retention rate with intervention
    revenue_saved   = revenue_saveable * 0.40

    print(f"\n    --- Business Impact (Test Set) ---")
    print(f"    Total monthly revenue at stake : ${total_monthly_revenue:,.2f}")
    print(f"    Actual churn revenue loss      : ${actual_churn_revenue:,.2f}")
    print(f"    Model-identified at-risk rev   : ${predicted_churn_rev:,.2f}")
    print(f"    Correctly flagged churn rev    : ${revenue_saveable:,.2f}")
    print(f"    Estimated revenue saved (40%)  : ${revenue_saved:,.2f}")

    risk_summary = test_with_pred.groupby("risk_tier", observed=True).agg(
        customers   = ("customer_id", "count"),
        total_rev   = (monthly_col, "sum"),
        churn_count = ("Churn Value", "sum"),
    ).reset_index()
    risk_summary["avg_monthly_rev"] = (risk_summary["total_rev"] / risk_summary["customers"]).round(2)
    risk_summary.to_csv(RESULTS_DIR / "12_business_impact.csv", index=False)

    print(f"\n    Risk tier breakdown:")
    print(f"    {'Tier':<10} {'Customers':>10} {'Churned':>10} {'Total Rev':>12}")
    print(f"    {'-'*45}")
    for _, row in risk_summary.iterrows():
        print(f"    {str(row['risk_tier']):<10} {int(row['customers']):>10} "
              f"{int(row['churn_count']):>10} ${row['total_rev']:>10,.0f}")

# ══════════════════════════════════════════════════════════════════
# 14. SAVE FINAL SUMMARY
# ══════════════════════════════════════════════════════════════════
print("\n[14] Saving final summary...")

summary = {
    "best_model":          best_name,
    "test_accuracy":       results[best_name]["Accuracy"],
    "test_roc_auc":        results[best_name]["ROC-AUC"],
    "test_f1":             results[best_name]["F1 Score"],
    "test_precision":      results[best_name]["Precision"],
    "test_recall":         results[best_name]["Recall"],
    "best_threshold":      float(best_thresh["Threshold"]),
    "best_threshold_f1":   float(best_thresh["F1"]),
    "train_rows":          int(len(train)),
    "test_rows":           int(len(test)),
    "num_features":        len(NUM_FEATURES),
    "cat_features":        len(CAT_FEATURES),
    "churn_rate_test":     round(float(y_test.mean()), 4),
    "all_model_results":   results,
    "cv_results":          cv_results_all,
}

with open(RESULTS_DIR / "0_final_summary.json", "w") as f:
    json.dump(summary, f, indent=2)

# ══════════════════════════════════════════════════════════════════
# 15. FINAL PRINT SUMMARY
# ══════════════════════════════════════════════════════════════════
print("\n" + "=" * 65)
print("  RESULTS SUMMARY")
print("=" * 65)
print(f"\n  Best Model      : {best_name}")
print(f"  Accuracy        : {results[best_name]['Accuracy']:.4f}  ({results[best_name]['Accuracy']*100:.2f}%)")
print(f"  ROC-AUC         : {results[best_name]['ROC-AUC']:.4f}")
print(f"  F1 Score        : {results[best_name]['F1 Score']:.4f}")
print(f"  Precision       : {results[best_name]['Precision']:.4f}")
print(f"  Recall          : {results[best_name]['Recall']:.4f}")
print(f"  Best Threshold  : {best_thresh['Threshold']:.2f} (F1={best_thresh['F1']:.4f})")
print(f"\n  True Positives  : {results[best_name]['True Positives']}  (churners correctly caught)")
print(f"  False Negatives : {results[best_name]['False Negatives']}  (churners missed)")
print(f"  False Positives : {results[best_name]['False Positives']}  (wrongly flagged as churn)")
print(f"  True Negatives  : {results[best_name]['True Negatives']}  (correctly kept)")

print(f"\n  All results saved to: results/")
print(f"  ├── 0_final_summary.json")
print(f"  ├── 1_eda.png")
print(f"  ├── 2_model_comparison.csv")
print(f"  ├── 3_confusion_roc.png")
print(f"  ├── 4_cross_validation.csv")
print(f"  ├── 5_precision_recall.png")
print(f"  ├── 6_shap_importance.csv")
print(f"  ├── 7_shap_importance.png")
print(f"  ├── 8_threshold_tuning.csv")
print(f"  ├── 9_threshold_tuning.png")
print(f"  ├── 10_feature_importance.csv")
print(f"  ├── 10_feature_importance.png")
print(f"  ├── 11_correlation_heatmap.png")
print(f"  └── 12_business_impact.csv")
print("=" * 65)
