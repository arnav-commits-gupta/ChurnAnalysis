"""
Real-Time Customer Churn Prediction & Retention Analytics Platform
==================================================================
Single-file backend. Run with:
    uvicorn main:app --reload --port 8000

Sections in this file:
  1. Imports & Config
  2. Database Setup (SQLite — no PostgreSQL needed)
  3. ML Pipeline (feature engineering + prediction + SHAP)
  4. Retention Engine (rule-based recommendations)
  5. Pydantic Schemas
  6. API Routes
  7. Startup (data ingestion + model training)
"""

# ══════════════════════════════════════════════════════════════════════════════
# 1. IMPORTS & CONFIG
# ══════════════════════════════════════════════════════════════════════════════

import os, json, pickle, logging, random, warnings
from datetime import datetime, timedelta
from pathlib import Path
from typing import Optional, Any
warnings.filterwarnings("ignore")

import numpy as np
import pandas as pd
import shap
from fastapi import FastAPI, HTTPException, Depends, Security, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import APIKeyHeader
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import (
    create_engine, Column, String, Float, Integer, Boolean,
    DateTime, Text, BigInteger, text
)
from sqlalchemy.orm import DeclarativeBase, sessionmaker, Session
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score, f1_score, classification_report
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from xgboost import XGBClassifier

# ── Config ────────────────────────────────────────────────────────────────────
DATABASE_URL  = os.getenv("DATABASE_URL",  "sqlite:///./churn.db")
API_KEY       = os.getenv("API_KEY",       "dev-key-123")
MODEL_DIR     = Path(os.getenv("MODEL_DIR", "models"))
DATA_DIR      = Path(os.getenv("DATA_DIR",  "data"))
CHURN_THRESH  = float(os.getenv("CHURN_THRESHOLD", "0.55"))
HIGH_THRESH   = float(os.getenv("HIGH_THRESHOLD",  "0.75"))
MODEL_DIR.mkdir(exist_ok=True)

# ── Logging ───────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
)
log = logging.getLogger("churn")

# ══════════════════════════════════════════════════════════════════════════════
# 2. DATABASE SETUP
# ══════════════════════════════════════════════════════════════════════════════

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

class Base(DeclarativeBase): pass

class Customer(Base):
    __tablename__ = "customers"
    customer_id             = Column(String(20), primary_key=True)
    gender                  = Column(String(10))
    age                     = Column(Integer)
    senior_citizen          = Column(Boolean)
    married                 = Column(Boolean)
    number_of_dependents    = Column(Integer)
    tenure_months           = Column(Integer)
    number_of_referrals     = Column(Integer)
    contract                = Column(String(30))
    payment_method          = Column(String(50))
    internet_type           = Column(String(30))
    offer                   = Column(String(20))
    monthly_charge          = Column(Float)
    total_charges           = Column(Float)
    total_refunds           = Column(Float)
    total_extra_data_charges= Column(Float)
    total_long_distance_charges = Column(Float)
    total_revenue           = Column(Float)
    avg_monthly_gb_download = Column(Float)
    avg_monthly_long_distance_charges = Column(Float)
    phone_service           = Column(Boolean)
    internet_service        = Column(Boolean)
    online_security         = Column(Boolean)
    online_backup           = Column(Boolean)
    device_protection_plan  = Column(Boolean)
    premium_tech_support    = Column(Boolean)
    streaming_tv            = Column(Boolean)
    streaming_movies        = Column(Boolean)
    streaming_music         = Column(Boolean)
    unlimited_data          = Column(Boolean)
    paperless_billing       = Column(Boolean)
    satisfaction_score      = Column(Integer)
    churn_value             = Column(Integer)
    cltv                    = Column(Integer)
    churn_category          = Column(String(50))
    churn_reason            = Column(String(200))

class CustomerRisk(Base):
    __tablename__ = "customer_risk"
    customer_id             = Column(String(20), primary_key=True)
    churn_probability       = Column(Float)
    risk_tier               = Column(String(10))
    top_risk_factors        = Column(Text)   # JSON string
    engagement_score        = Column(Float)
    inactivity_score        = Column(Float)
    loyalty_score           = Column(Float)
    support_risk_score      = Column(Float)
    revenue_at_risk         = Column(Float)
    recommendation          = Column(Text)   # JSON string
    last_predicted_at       = Column(DateTime)

class CustomerActivity(Base):
    __tablename__ = "customer_activity"
    id              = Column(BigInteger, primary_key=True, autoincrement=True)
    customer_id     = Column(String(20), index=True)
    event_type      = Column(String(50))
    event_payload   = Column(Text)
    occurred_at     = Column(DateTime, default=datetime.utcnow)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# ══════════════════════════════════════════════════════════════════════════════
# 3. ML PIPELINE
# ══════════════════════════════════════════════════════════════════════════════

NUM_FEATURES = [
    "age", "number_of_dependents", "tenure_months", "number_of_referrals",
    "avg_monthly_long_distance_charges", "avg_monthly_gb_download",
    "monthly_charge", "total_charges", "total_refunds",
    "total_extra_data_charges", "total_long_distance_charges", "total_revenue",
    "cltv", "satisfaction_score",
    "engagement_score", "inactivity_score", "loyalty_score",
    "support_risk_score", "charge_per_service", "refund_rate",
]
CAT_FEATURES = ["gender", "contract", "payment_method", "internet_type", "offer"]
TARGET       = "churn_value"

# Singleton model store
_model        = None
_preprocessor = None
_explainer    = None
_metadata     = {}


def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """Add computed columns to any customer DataFrame."""
    df = df.copy()

    bool_svc = ["phone_service","internet_service","streaming_tv",
                "streaming_movies","streaming_music"]
    for col in bool_svc:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0)

    service_count = df[[c for c in bool_svc if c in df.columns]].sum(axis=1)

    df["engagement_score"] = (
        service_count * 5 +
        df.get("number_of_referrals", pd.Series(0, index=df.index)).fillna(0) * 5 +
        df.get("avg_monthly_gb_download", pd.Series(0, index=df.index)).fillna(0) / 2
    ).clip(0, 100)

    df["inactivity_score"] = (
        (df.get("tenure_months", pd.Series(12, index=df.index)) < 3).astype(int) * 30 +
        (df.get("avg_monthly_gb_download", pd.Series(20, index=df.index)) < 5).astype(int) * 25 +
        (df.get("number_of_referrals", pd.Series(0, index=df.index)) == 0).astype(int) * 10
    ).clip(0, 100)

    contract = df.get("contract", pd.Series("", index=df.index)).fillna("")
    contract_pts = contract.map({"Month-to-Month": 0, "One Year": 15, "Two Year": 30}).fillna(0)
    df["loyalty_score"] = (
        df.get("tenure_months", pd.Series(0, index=df.index)).fillna(0) * 0.8 +
        contract_pts +
        df.get("number_of_referrals", pd.Series(0, index=df.index)).fillna(0) * 5
    ).clip(0, 100)

    df["support_risk_score"] = (
        (5 - df.get("satisfaction_score", pd.Series(3, index=df.index)).fillna(3)) / 4 * 40 +
        (df.get("total_extra_data_charges", pd.Series(0, index=df.index)) > 30).astype(int) * 30 +
        (df.get("total_refunds", pd.Series(0, index=df.index)) > 0).astype(int) * 10
    ).clip(0, 100)

    df["charge_per_service"] = (
        df.get("monthly_charge", pd.Series(50, index=df.index)).fillna(50) /
        service_count.replace(0, 1)
    )
    total_ch = df.get("total_charges", pd.Series(1, index=df.index)).replace(0, np.nan)
    df["refund_rate"] = df.get("total_refunds", pd.Series(0, index=df.index)).fillna(0) / total_ch
    df["refund_rate"] = df["refund_rate"].fillna(0)

    return df


def train_model(df: pd.DataFrame):
    """Train XGBoost + RF + LR, pick best by AUC, save to disk."""
    global _model, _preprocessor, _explainer, _metadata

    log.info("Training ML models...")
    df = engineer_features(df)

    for col in NUM_FEATURES:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce").fillna(df[col].median() if df[col].dtype != object else 0)
        else:
            df[col] = 0
    for col in CAT_FEATURES:
        df[col] = df[col].fillna("Unknown").astype(str)

    X = df[NUM_FEATURES + CAT_FEATURES]
    y = df[TARGET].astype(int)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=42
    )

    preprocessor = ColumnTransformer([
        ("num", Pipeline([("scaler", StandardScaler())]), NUM_FEATURES),
        ("cat", Pipeline([("ohe", OneHotEncoder(handle_unknown="ignore", sparse_output=False))]), CAT_FEATURES),
    ])
    X_tr = preprocessor.fit_transform(X_train)
    X_te = preprocessor.transform(X_test)

    pos_weight = round((y == 0).sum() / max(y.sum(), 1), 1)
    candidates = {
        "xgboost": XGBClassifier(
            n_estimators=300, max_depth=6, learning_rate=0.05,
            scale_pos_weight=pos_weight, eval_metric="logloss",
            random_state=42, n_jobs=-1
        ),
        "random_forest": RandomForestClassifier(
            n_estimators=200, class_weight="balanced", random_state=42, n_jobs=-1
        ),
        "logistic_regression": LogisticRegression(
            max_iter=1000, class_weight="balanced", random_state=42
        ),
    }

    results = {}
    for name, m in candidates.items():
        m.fit(X_tr, y_train)
        auc = roc_auc_score(y_test, m.predict_proba(X_te)[:, 1])
        f1  = f1_score(y_test, m.predict(X_te))
        results[name] = {"auc": auc, "f1": f1, "model": m}
        log.info(f"  {name}: AUC={auc:.4f}  F1={f1:.4f}")

    best_name = max(results, key=lambda k: results[k]["auc"])
    best_m    = results[best_name]["model"]
    log.info(f"Best model: {best_name} (AUC={results[best_name]['auc']:.4f})")
    log.info("\n" + classification_report(y_test, best_m.predict(X_te), target_names=["Active","Churned"]))

    with open(MODEL_DIR / "model.pkl",       "wb") as f: pickle.dump(best_m, f)
    with open(MODEL_DIR / "preprocessor.pkl","wb") as f: pickle.dump(preprocessor, f)

    meta = {
        "model_name":    best_name,
        "model_version": datetime.utcnow().strftime("%Y%m%d_%H%M%S"),
        "metrics": {k: {"auc": round(v["auc"],4), "f1": round(v["f1"],4)} for k,v in results.items()},
        "churn_threshold": CHURN_THRESH,
        "training_rows":   len(df),
    }
    with open(MODEL_DIR / "metadata.json", "w") as f: json.dump(meta, f, indent=2)

    _model        = best_m
    _preprocessor = preprocessor
    _metadata     = meta

    try:
        _explainer = shap.TreeExplainer(best_m)
    except Exception:
        _explainer = None

    log.info("Model saved.")


def load_model():
    """Load saved model from disk into memory."""
    global _model, _preprocessor, _explainer, _metadata
    mp = MODEL_DIR / "model.pkl"
    pp = MODEL_DIR / "preprocessor.pkl"
    if not mp.exists():
        raise FileNotFoundError("No trained model found. Call /train first or restart after data ingestion.")
    with open(mp, "rb") as f: _model        = pickle.load(f)
    with open(pp, "rb") as f: _preprocessor = pickle.load(f)
    meta_p = MODEL_DIR / "metadata.json"
    if meta_p.exists():
        with open(meta_p) as f: _metadata = json.load(f)
    try:
        _explainer = shap.TreeExplainer(_model)
    except Exception:
        _explainer = None
    log.info(f"Model loaded: {_metadata.get('model_name')} v{_metadata.get('model_version')}")


def prob_to_tier(p: float) -> str:
    if p >= 0.80:   return "CRITICAL"
    if p >= HIGH_THRESH: return "HIGH"
    if p >= CHURN_THRESH: return "MEDIUM"
    return "LOW"


def predict_customer(row: dict) -> dict:
    """Run inference on one customer dict. Returns full prediction result."""
    if _model is None:
        load_model()

    df = pd.DataFrame([row])
    df = engineer_features(df)

    for col in NUM_FEATURES:
        if col not in df.columns: df[col] = 0
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0)
    for col in CAT_FEATURES:
        if col not in df.columns: df[col] = "Unknown"
        df[col] = df[col].fillna("Unknown").astype(str)

    X   = df[NUM_FEATURES + CAT_FEATURES]
    X_t = _preprocessor.transform(X)

    prob = float(_model.predict_proba(X_t)[0, 1])
    tier = prob_to_tier(prob)

    # SHAP top risk factors
    risk_factors = []
    if _explainer:
        try:
            sv = _explainer.shap_values(X_t)
            if isinstance(sv, list): sv = sv[1]
            sv = sv[0]
            try:
                cat_names = _preprocessor.named_transformers_["cat"]\
                    .named_steps["ohe"].get_feature_names_out(CAT_FEATURES).tolist()
            except Exception:
                cat_names = []
            all_names = NUM_FEATURES + cat_names
            pairs = sorted(zip(all_names, sv), key=lambda x: abs(x[1]), reverse=True)[:5]
            risk_factors = [
                {"feature": n, "impact": round(float(v), 4),
                 "direction": "increases_churn" if v > 0 else "decreases_churn"}
                for n, v in pairs
            ]
        except Exception as e:
            log.warning(f"SHAP failed: {e}")

    monthly = float(row.get("monthly_charge") or 0)
    return {
        "churn_probability":         round(prob, 4),
        "risk_tier":                 tier,
        "top_risk_factors":          risk_factors,
        "engagement_score":          round(float(df["engagement_score"].iloc[0]), 2),
        "inactivity_score":          round(float(df["inactivity_score"].iloc[0]), 2),
        "loyalty_score":             round(float(df["loyalty_score"].iloc[0]), 2),
        "support_risk_score":        round(float(df["support_risk_score"].iloc[0]), 2),
        "estimated_revenue_at_risk": round(monthly * prob, 2),
        "model_version":             _metadata.get("model_version", "unknown"),
        "predicted_at":              datetime.utcnow().isoformat(),
    }

# ══════════════════════════════════════════════════════════════════════════════
# 4. RETENTION ENGINE
# ══════════════════════════════════════════════════════════════════════════════

def generate_recommendations(snapshot: dict) -> list[dict]:
    """7 business rules → list of retention actions."""
    actions = []
    prob    = snapshot.get("churn_probability", 0)
    seen    = set()

    def add(action_type, priority, desc, save_prob):
        if action_type not in seen:
            actions.append({
                "action_type": action_type, "priority": priority,
                "description": desc, "estimated_save_probability": save_prob
            })
            seen.add(action_type)

    # Rule 1: Premium customer at risk
    if (snapshot.get("cltv") or 0) >= 4000 and prob >= 0.65:
        add("ESCALATE", "CRITICAL",
            f"High-value customer (CLTV ${snapshot.get('cltv')}) at critical risk. "
            "Assign account manager. Authorise 25% discount for 3 months.", 0.65)

    # Rule 2: High extra data charges = billing friction
    if (snapshot.get("total_extra_data_charges") or 0) > 30:
        add("DISCOUNT", "HIGH",
            f"Customer has ${snapshot.get('total_extra_data_charges'):.0f} in overage charges. "
            "Offer Unlimited Data upgrade at 20% off to prevent bill-shock churn.", 0.45)

    # Rule 3: Month-to-month + high risk
    if "month" in str(snapshot.get("contract") or "").lower() and prob >= 0.55:
        add("UPGRADE_OFFER", "HIGH",
            "Month-to-month customer with high churn risk. "
            "Offer 1-year contract with 2 free months.", 0.50)

    # Rule 4: Low satisfaction
    if (snapshot.get("satisfaction_score") or 3) <= 2:
        add("SUPPORT_CALL", "HIGH",
            f"Satisfaction score {snapshot.get('satisfaction_score')}/5. "
            "Schedule proactive support call within 48 hours.", 0.40)

    # Rule 5: High inactivity
    if (snapshot.get("inactivity_score") or 0) >= 60:
        add("REMINDER", "MEDIUM",
            "Low product engagement detected. "
            "Send personalised re-engagement email with unused feature highlights.", 0.35)

    # Rule 6: Competitor risk (from churn history)
    if "competitor" in str(snapshot.get("churn_category") or "").lower():
        add("DISCOUNT", "MEDIUM",
            "Competitor-risk segment. Issue loyalty offer: 3 months at 20% off.", 0.38)

    # Rule 7: New customer churning early
    if (snapshot.get("tenure_months") or 99) <= 3 and prob >= 0.50:
        add("REMINDER", "MEDIUM",
            "New customer showing early churn signals. "
            "Trigger onboarding health-check and assign customer success rep.", 0.42)

    if not actions:
        add("REMINDER", "LOW",
            "No critical risk signals. Send monthly newsletter with new feature highlights.", 0.10)

    priority_order = {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2, "LOW": 3}
    actions.sort(key=lambda a: priority_order.get(a["priority"], 9))
    return actions

# ══════════════════════════════════════════════════════════════════════════════
# 5. PYDANTIC SCHEMAS
# ══════════════════════════════════════════════════════════════════════════════

class ActivityEvent(BaseModel):
    customer_id:   str
    event_type:    str
    event_payload: Optional[dict[str, Any]] = None

    @field_validator("event_type")
    @classmethod
    def check_event(cls, v):
        allowed = {"LOGIN","LOGOUT","COMPLAINT","PAYMENT_FAIL","PAYMENT_SUCCESS",
                   "UPGRADE","DOWNGRADE","INACTIVITY","RENEWAL"}
        v = v.upper()
        if v not in allowed:
            raise ValueError(f"event_type must be one of {allowed}")
        return v

class PredictRequest(BaseModel):
    customer_id: str

class SimRequest(BaseModel):
    num_events:  int = Field(default=10, ge=1, le=500)
    event_types: Optional[list[str]] = None

from typing import Any  # already imported above but making explicit

# ══════════════════════════════════════════════════════════════════════════════
# 6. FASTAPI APP & ROUTES
# ══════════════════════════════════════════════════════════════════════════════

app = FastAPI(
    title="Churn Analytics Platform",
    version="1.0.0",
    description="Real-time churn prediction, retention recommendations, and dashboard APIs."
)

app.add_middleware(CORSMiddleware, allow_origins=["*"],
                   allow_methods=["*"], allow_headers=["*"])

# ── API Key Auth ──────────────────────────────────────────────────────────────
api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)

def auth(key: str = Security(api_key_header)):
    if key != API_KEY:
        raise HTTPException(status_code=403, detail="Invalid or missing API key.")
    return key

# ── Helper: fetch customer row from DB ───────────────────────────────────────
def get_customer_dict(customer_id: str, db: Session) -> dict:
    row = db.query(Customer).filter(Customer.customer_id == customer_id).first()
    if not row:
        raise HTTPException(status_code=404, detail=f"Customer '{customer_id}' not found.")
    return {c.name: getattr(row, c.name) for c in Customer.__table__.columns}

# ── Helper: save prediction to DB ────────────────────────────────────────────
def save_risk(customer_id: str, pred: dict, recs: list, db: Session):
    existing = db.query(CustomerRisk).filter(CustomerRisk.customer_id == customer_id).first()
    data = dict(
        customer_id=customer_id,
        churn_probability=pred["churn_probability"],
        risk_tier=pred["risk_tier"],
        top_risk_factors=json.dumps(pred["top_risk_factors"]),
        engagement_score=pred["engagement_score"],
        inactivity_score=pred["inactivity_score"],
        loyalty_score=pred["loyalty_score"],
        support_risk_score=pred["support_risk_score"],
        revenue_at_risk=pred["estimated_revenue_at_risk"],
        recommendation=json.dumps(recs),
        last_predicted_at=datetime.utcnow(),
    )
    if existing:
        for k, v in data.items(): setattr(existing, k, v)
    else:
        db.add(CustomerRisk(**data))
    db.commit()


# ── GET /health ───────────────────────────────────────────────────────────────
@app.get("/health", tags=["System"])
def health():
    return {"status": "ok", "version": "1.0.0", "model_loaded": _model is not None}


# ── POST /predict ─────────────────────────────────────────────────────────────
@app.post("/api/v1/predict", tags=["Predictions"])
def predict(body: PredictRequest, db: Session = Depends(get_db), _=Depends(auth)):
    """
    Full churn prediction for a customer.

    Example request:
        POST /api/v1/predict
        {"customer_id": "8779-QRDMV"}

    Example response:
        {
          "customer_id": "8779-QRDMV",
          "churn_probability": 0.82,
          "risk_tier": "CRITICAL",
          "top_risk_factors": [...],
          "engagement_score": 30.0,
          "loyalty_score": 25.0,
          "estimated_revenue_at_risk": 65.5,
          "recommendation_summary": "[CRITICAL] ESCALATE: ...",
          "predicted_at": "2024-01-01T00:00:00"
        }
    """
    customer = get_customer_dict(body.customer_id, db)
    pred     = predict_customer(customer)
    recs     = generate_recommendations({**customer, **pred})
    save_risk(body.customer_id, pred, recs, db)

    top_action = recs[0] if recs else {}
    summary    = f"[{top_action.get('priority')}] {top_action.get('action_type')}: {top_action.get('description','')[:100]}"

    log.info(f"Predicted {body.customer_id}: prob={pred['churn_probability']} tier={pred['risk_tier']}")
    return {
        "customer_id":               body.customer_id,
        "churn_probability":         pred["churn_probability"],
        "risk_tier":                 pred["risk_tier"],
        "top_risk_factors":          pred["top_risk_factors"],
        "engagement_score":          pred["engagement_score"],
        "loyalty_score":             pred["loyalty_score"],
        "estimated_revenue_at_risk": pred["estimated_revenue_at_risk"],
        "recommendation_summary":    summary,
        "predicted_at":              pred["predicted_at"],
    }


# ── POST /customer/activity ───────────────────────────────────────────────────
@app.post("/api/v1/customer/activity", tags=["Customers"])
def record_activity(event: ActivityEvent, db: Session = Depends(get_db), _=Depends(auth)):
    """
    Record a real-time customer event and immediately re-run prediction.

    Example request:
        {
          "customer_id": "8779-QRDMV",
          "event_type": "COMPLAINT",
          "event_payload": {"severity": "high"}
        }
    """
    customer = get_customer_dict(event.customer_id, db)

    # Log event
    db.add(CustomerActivity(
        customer_id=event.customer_id,
        event_type=event.event_type,
        event_payload=json.dumps(event.event_payload) if event.event_payload else None,
        occurred_at=datetime.utcnow(),
    ))
    db.commit()

    # Boost risk signals for negative events
    if event.event_type in ("COMPLAINT", "PAYMENT_FAIL"):
        customer["satisfaction_score"] = max(1, (customer.get("satisfaction_score") or 3) - 1)
        customer["total_extra_data_charges"] = (customer.get("total_extra_data_charges") or 0) + 10

    pred = predict_customer(customer)
    recs = generate_recommendations({**customer, **pred})
    save_risk(event.customer_id, pred, recs, db)

    log.info(f"Activity: {event.customer_id} → {event.event_type} | risk={pred['risk_tier']}")
    return {
        "customer_id":      event.customer_id,
        "event_type":       event.event_type,
        "occurred_at":      datetime.utcnow().isoformat(),
        "churn_probability": pred["churn_probability"],
        "risk_tier":        pred["risk_tier"],
        "message":          f"Event '{event.event_type}' recorded. Risk score updated.",
    }


# ── GET /customers/high-risk ──────────────────────────────────────────────────
@app.get("/api/v1/customers/high-risk", tags=["Customers"])
def high_risk_customers(limit: int = 50, db: Session = Depends(get_db), _=Depends(auth)):
    """Returns all CRITICAL and HIGH risk customers, sorted by churn probability."""
    risks = (
        db.query(CustomerRisk)
        .filter(CustomerRisk.risk_tier.in_(["CRITICAL", "HIGH"]))
        .order_by(CustomerRisk.churn_probability.desc())
        .limit(limit)
        .all()
    )
    result = []
    for r in risks:
        cust = db.query(Customer).filter(Customer.customer_id == r.customer_id).first()
        factors = []
        try:
            factors = [f["feature"] for f in json.loads(r.top_risk_factors or "[]")][:3]
        except Exception:
            pass
        result.append({
            "customer_id":        r.customer_id,
            "churn_probability":  r.churn_probability,
            "risk_tier":          r.risk_tier,
            "monthly_charge":     cust.monthly_charge if cust else None,
            "tenure_months":      cust.tenure_months if cust else None,
            "contract":           cust.contract if cust else None,
            "top_risk_factors":   factors,
            "revenue_at_risk":    r.revenue_at_risk,
        })
    return {"total": len(result), "customers": result}


# ── GET /recommendations ──────────────────────────────────────────────────────
@app.get("/api/v1/recommendations", tags=["Retention"])
def recommendations(customer_id: str, db: Session = Depends(get_db), _=Depends(auth)):
    """
    Returns retention action plan for a customer.
    Serves cached result if available, else runs fresh prediction.

    Example:
        GET /api/v1/recommendations?customer_id=8779-QRDMV
    """
    # Try cached first
    risk = db.query(CustomerRisk).filter(CustomerRisk.customer_id == customer_id).first()
    if risk and risk.recommendation:
        try:
            return {
                "customer_id":       customer_id,
                "churn_probability": risk.churn_probability,
                "risk_tier":         risk.risk_tier,
                "actions":           json.loads(risk.recommendation),
                "generated_at":      risk.last_predicted_at.isoformat() if risk.last_predicted_at else None,
            }
        except Exception:
            pass

    # Fresh prediction
    customer = get_customer_dict(customer_id, db)
    pred     = predict_customer(customer)
    recs     = generate_recommendations({**customer, **pred})
    save_risk(customer_id, pred, recs, db)

    return {
        "customer_id":       customer_id,
        "churn_probability": pred["churn_probability"],
        "risk_tier":         pred["risk_tier"],
        "actions":           recs,
        "generated_at":      datetime.utcnow().isoformat(),
    }


# ── GET /metrics ──────────────────────────────────────────────────────────────
@app.get("/api/v1/metrics", tags=["Dashboard"])
def dashboard_metrics(db: Session = Depends(get_db), _=Depends(auth)):
    """
    Aggregated metrics for Power BI / dashboard.
    Connect Power BI via: Get Data → Web → this URL with X-API-Key header.
    """
    customers = db.query(Customer).all()
    risks     = db.query(CustomerRisk).all()

    total    = len(customers)
    churned  = sum(1 for c in customers if c.churn_value == 1)
    active   = total - churned

    total_revenue  = sum(c.monthly_charge or 0 for c in customers)
    rev_at_risk    = sum(r.revenue_at_risk or 0 for r in risks if r.risk_tier in ("HIGH","CRITICAL"))
    avg_tenure     = sum(c.tenure_months or 0 for c in customers) / max(total, 1)
    avg_satisf     = sum(c.satisfaction_score or 3 for c in customers) / max(total, 1)

    from collections import Counter
    risk_dist      = Counter(r.risk_tier for r in risks if r.risk_tier)
    churn_cats     = Counter(c.churn_category for c in customers if c.churn_category)
    churn_reasons  = Counter(c.churn_reason for c in customers if c.churn_reason)

    return {
        "generated_at": datetime.utcnow().isoformat(),
        "churn_rate": {
            "total_customers":  total,
            "churned":          churned,
            "active":           active,
            "churn_rate_pct":   round(churned / max(total, 1) * 100, 2),
        },
        "revenue": {
            "total_monthly_revenue": round(total_revenue, 2),
            "revenue_at_risk":       round(rev_at_risk, 2),
            "revenue_at_risk_pct":   round(rev_at_risk / max(total_revenue, 1) * 100, 2),
        },
        "risk_distribution": {
            "critical": risk_dist.get("CRITICAL", 0),
            "high":     risk_dist.get("HIGH", 0),
            "medium":   risk_dist.get("MEDIUM", 0),
            "low":      risk_dist.get("LOW", 0),
        },
        "avg_satisfaction_score": round(avg_satisf, 2),
        "avg_tenure_months":      round(avg_tenure, 1),
        "top_churn_reasons":      [{"reason": r, "count": c} for r, c in churn_reasons.most_common(10)],
        "churn_by_category":      [{"category": k, "count": v} for k, v in churn_cats.most_common()],
    }


# ── POST /simulate ────────────────────────────────────────────────────────────
@app.post("/api/v1/simulate", tags=["Simulation"])
def simulate(body: SimRequest, db: Session = Depends(get_db), _=Depends(auth)):
    """
    Fires fake customer events to populate risk scores and test the pipeline.
    Useful before building a Power BI dashboard.
    """
    all_ids = [row[0] for row in db.query(Customer.customer_id).limit(500).all()]
    if not all_ids:
        raise HTTPException(status_code=400, detail="No customers in database. Run ingestion first.")

    sample_ids  = random.sample(all_ids, min(body.num_events, len(all_ids)))
    event_types = body.event_types or [
        "LOGIN","COMPLAINT","PAYMENT_FAIL","PAYMENT_SUCCESS","INACTIVITY","RENEWAL"
    ]
    results = []

    for cid in sample_ids:
        etype    = random.choice(event_types).upper()
        payload  = {"simulated": True, "event": etype}
        customer = {c.name: getattr(db.query(Customer).filter(Customer.customer_id == cid).first(), c.name)
                    for c in Customer.__table__.columns}

        db.add(CustomerActivity(customer_id=cid, event_type=etype,
                                event_payload=json.dumps(payload), occurred_at=datetime.utcnow()))

        if etype in ("COMPLAINT", "PAYMENT_FAIL"):
            customer["satisfaction_score"] = max(1, (customer.get("satisfaction_score") or 3) - 1)

        try:
            pred = predict_customer(customer)
            recs = generate_recommendations({**customer, **pred})
            save_risk(cid, pred, recs, db)
            results.append({"customer_id": cid, "event_type": etype,
                            "churn_probability": pred["churn_probability"],
                            "risk_tier": pred["risk_tier"]})
        except Exception as e:
            log.warning(f"Sim failed for {cid}: {e}")

    db.commit()
    log.info(f"Simulation: {len(results)} events generated.")
    return {"events_generated": len(results), "events": results}


# ── POST /train ───────────────────────────────────────────────────────────────
@app.post("/api/v1/train", tags=["System"])
def retrain(_=Depends(auth)):
    """Retrain the model using current data in the database."""
    db = SessionLocal()
    try:
        rows = db.query(Customer).all()
        if len(rows) < 100:
            raise HTTPException(status_code=400, detail="Need at least 100 customers to train.")
        df = pd.DataFrame([{c.name: getattr(r, c.name) for c in Customer.__table__.columns} for r in rows])
        df = df[df[TARGET].notna()]
        train_model(df)
        return {"message": "Model retrained successfully.", "metadata": _metadata}
    finally:
        db.close()


# ══════════════════════════════════════════════════════════════════════════════
# 7. STARTUP — INGEST DATA + TRAIN MODEL
# ══════════════════════════════════════════════════════════════════════════════

def ingest_data():
    """Load all 6 Excel files, merge, clean, insert into SQLite."""
    excel_files = {
        "demographics": DATA_DIR / "Telco_customer_churn_demographics.xlsx",
        "services":     DATA_DIR / "Telco_customer_churn_services.xlsx",
        "status":       DATA_DIR / "Telco_customer_churn_status.xlsx",
        "location":     DATA_DIR / "Telco_customer_churn_location.xlsx",
    }
    missing = [k for k, v in excel_files.items() if not v.exists()]
    if missing:
        log.warning(f"Missing Excel files: {missing}. Skipping ingestion.")
        return False

    log.info("Ingesting data from Excel files...")

    demo = pd.read_excel(excel_files["demographics"])
    svc  = pd.read_excel(excel_files["services"])
    stat = pd.read_excel(excel_files["status"])

    demo.rename(columns={"Customer ID": "customer_id"}, inplace=True)
    svc .rename(columns={"Customer ID": "customer_id"}, inplace=True)
    stat.rename(columns={"Customer ID": "customer_id"}, inplace=True)

    df = demo.merge(svc, on="customer_id", how="inner")
    df = df.merge(stat[["customer_id","Satisfaction Score","Churn Value","CLTV",
                         "Churn Category","Churn Reason"]], on="customer_id", how="inner")

    # ── Clean ─────────────────────────────────────────────────────────────
    df["Offer"]          = df["Offer"].fillna("None")
    df["Internet Type"]  = df["Internet Type"].fillna("No Internet")
    df["Churn Category"] = df["Churn Category"].fillna("Active")
    df["Churn Reason"]   = df["Churn Reason"].fillna("")
    df["Satisfaction Score"] = df["Satisfaction Score"].fillna(3)

    yn_cols = ["Phone Service","Internet Service","Streaming TV","Streaming Movies",
               "Streaming Music","Online Security","Online Backup","Device Protection Plan",
               "Premium Tech Support","Unlimited Data","Paperless Billing",
               "Referred a Friend","Multiple Lines"]
    for col in yn_cols:
        if col in df.columns:
            df[col] = (df[col].astype(str).str.strip().str.lower() == "yes").astype(int)

    num_cols = df.select_dtypes(include=[np.number]).columns
    df[num_cols] = df[num_cols].fillna(df[num_cols].median())

    # ── Column mapping → DB columns ───────────────────────────────────────
    col_map = {
        "customer_id": "customer_id",
        "Gender": "gender", "Age": "age", "Senior Citizen": "senior_citizen",
        "Married": "married", "Number of Dependents": "number_of_dependents",
        "Tenure in Months": "tenure_months", "Number of Referrals": "number_of_referrals",
        "Contract": "contract", "Payment Method": "payment_method",
        "Internet Type": "internet_type", "Offer": "offer",
        "Monthly Charge": "monthly_charge", "Total Charges": "total_charges",
        "Total Refunds": "total_refunds",
        "Total Extra Data Charges": "total_extra_data_charges",
        "Total Long Distance Charges": "total_long_distance_charges",
        "Total Revenue": "total_revenue",
        "Avg Monthly GB Download": "avg_monthly_gb_download",
        "Avg Monthly Long Distance Charges": "avg_monthly_long_distance_charges",
        "Phone Service": "phone_service", "Internet Service": "internet_service",
        "Online Security": "online_security", "Online Backup": "online_backup",
        "Device Protection Plan": "device_protection_plan",
        "Premium Tech Support": "premium_tech_support",
        "Streaming TV": "streaming_tv", "Streaming Movies": "streaming_movies",
        "Streaming Music": "streaming_music", "Unlimited Data": "unlimited_data",
        "Paperless Billing": "paperless_billing",
        "Satisfaction Score": "satisfaction_score", "Churn Value": "churn_value",
        "CLTV": "cltv", "Churn Category": "churn_category", "Churn Reason": "churn_reason",
    }
    df = df.rename(columns=col_map)
    db_cols = [c.name for c in Customer.__table__.columns]
    df = df[[c for c in db_cols if c in df.columns]]

    # ── Upsert to SQLite ─────────────────────────────────────────────────
    db = SessionLocal()
    try:
        records = df.where(pd.notnull(df), None).to_dict("records")
        for rec in records:
            existing = db.query(Customer).filter(Customer.customer_id == rec["customer_id"]).first()
            if existing:
                for k, v in rec.items(): setattr(existing, k, v)
            else:
                db.add(Customer(**{k: v for k, v in rec.items() if k in db_cols}))
        db.commit()
        log.info(f"Ingested {len(records)} customers into database.")
    finally:
        db.close()

    return True


@app.on_event("startup")
def startup():
    """On startup: create tables, ingest data (if Excel files present), train model."""
    Base.metadata.create_all(bind=engine)
    log.info("Database tables ready.")

    data_loaded = ingest_data()

    if data_loaded:
        db = SessionLocal()
        try:
            df_rows = db.query(Customer).all()
            if df_rows:
                df = pd.DataFrame([{c.name: getattr(r, c.name) for c in Customer.__table__.columns}
                                   for r in df_rows])
                df = df[df[TARGET].notna()]
                train_model(df)
        finally:
            db.close()
    elif (MODEL_DIR / "model.pkl").exists():
        load_model()
    else:
        log.warning("No data and no saved model. Add Excel files to /data and restart.")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=5001, reload=True, log_level="info")
