# Churn Platform — Minimal Version

## Structure
```
churn_minimal/
├── main.py           ← entire backend (API + DB + ML + retention engine)
├── requirements.txt
├── data/             ← put your Excel files here
│   ├── Telco_customer_churn_demographics.xlsx
│   ├── Telco_customer_churn_services.xlsx
│   ├── Telco_customer_churn_status.xlsx
│   └── Telco_customer_churn_location.xlsx
└── models/           ← auto-created, stores trained model
```

## Setup & Run

```bash
# 1. Install dependencies
pip install -r requirements.txt

# 2. Copy Excel files into data/ folder
mkdir data
cp /path/to/excel/*.xlsx data/

# 3. Start server — ingests data + trains model automatically on startup
uvicorn main:app --reload --port 8000

# 4. Open docs
http://localhost:8000/docs
```

## API Endpoints

| Method | URL | Description |
|--------|-----|-------------|
| GET  | /health | Server status |
| POST | /api/v1/predict | Predict churn for a customer |
| POST | /api/v1/customer/activity | Record real-time event |
| GET  | /api/v1/customers/high-risk | List high/critical risk customers |
| GET  | /api/v1/recommendations?customer_id=X | Retention actions |
| GET  | /api/v1/metrics | Dashboard metrics (Power BI) |
| POST | /api/v1/simulate | Generate fake events for testing |
| POST | /api/v1/train | Retrain model |

## Auth
Add header to every request:
```
X-API-Key: dev-key-123
```

## Quick Test
```bash
# Predict churn
curl -X POST http://localhost:8000/api/v1/predict \
  -H "X-API-Key: dev-key-123" \
  -H "Content-Type: application/json" \
  -d '{"customer_id": "8779-QRDMV"}'

# Simulate 50 events to populate risk scores
curl -X POST http://localhost:8000/api/v1/simulate \
  -H "X-API-Key: dev-key-123" \
  -H "Content-Type: application/json" \
  -d '{"num_events": 50}'

# Dashboard metrics for Power BI
curl http://localhost:8000/api/v1/metrics \
  -H "X-API-Key: dev-key-123"
```

## Environment Variables (optional)
```
API_KEY=your-secret-key
MODEL_DIR=models
DATA_DIR=data
CHURN_THRESHOLD=0.55
HIGH_THRESHOLD=0.75
```
