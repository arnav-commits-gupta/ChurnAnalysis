/**
 * API Client for Churn Prediction Backend
 * Backend running on http://localhost:5000
 */

const API_BASE = "/api/v1";
const API_KEY = import.meta.env.VITE_API_KEY || "dev-key-123";

interface PredictionResponse {
  customer_id: string;
  churn_probability: number;
  risk_tier: string;
  top_risk_factors: string[];
  engagement_score: number;
  loyalty_score: number;
  estimated_revenue_at_risk: number;
  recommendation_summary: string;
  predicted_at: string;
}

interface ActivityEvent {
  customer_id: string;
  event_type: string;
  event_payload?: Record<string, any>;
}

interface HealthResponse {
  status: string;
  version: string;
  model_loaded: boolean;
}

/**
 * Check backend health status
 */
export async function checkHealth(): Promise<HealthResponse> {
  const res = await fetch("/health");
  if (!res.ok) throw new Error(`Health check failed: ${res.statusText}`);
  return res.json();
}

/**
 * Get churn prediction for a customer
 */
export async function predictCustomer(customerId: string): Promise<PredictionResponse> {
  const res = await fetch(`${API_BASE}/predict`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": API_KEY,
    },
    body: JSON.stringify({ customer_id: customerId }),
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.detail || `Prediction failed: ${res.statusText}`);
  }

  return res.json();
}

/**
 * Record a customer activity event
 */
export async function recordActivity(event: ActivityEvent): Promise<any> {
  const res = await fetch(`${API_BASE}/customer/activity`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": API_KEY,
    },
    body: JSON.stringify(event),
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.detail || `Activity recording failed: ${res.statusText}`);
  }

  return res.json();
}

/**
 * Get top customers at risk (assumes endpoint exists)
 */
export async function getTopRiskCustomers(limit: number = 10): Promise<any[]> {
  const res = await fetch(`${API_BASE}/customers/top-risk?limit=${limit}`, {
    headers: {
      "X-API-Key": API_KEY,
    },
  });

  if (!res.ok) {
    console.warn("Top risk customers endpoint not available");
    return [];
  }

  return res.json();
}

/**
 * Train model (admin endpoint)
 */
export async function trainModel(): Promise<any> {
  const res = await fetch(`${API_BASE}/train`, {
    method: "POST",
    headers: {
      "X-API-Key": API_KEY,
    },
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.detail || "Model training failed");
  }

  return res.json();
}
