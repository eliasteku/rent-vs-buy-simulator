"""FastAPI endpoint integration tests."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi.testclient import TestClient

from app.data import benchmarks as bm
from app.main import app

client = TestClient(app)


def test_root_endpoint() -> None:
    resp = client.get("/")
    assert resp.status_code == 200


def test_health_endpoint() -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert "version" in body


def test_presets_endpoint() -> None:
    resp = client.get("/api/presets")
    assert resp.status_code == 200
    presets = resp.json()
    names = {p["name"] for p in presets}
    assert names == {
        "Italian Regional City",
        "European Metro",
        "First-Time Buyer Starter",
    }


def test_benchmarks_endpoint(monkeypatch) -> None:
    monkeypatch.setattr(
        bm,
        "fetch_live_benchmarks",
        lambda timeout_seconds=3.5: bm.BenchmarkResponse(
            mortgage_rate=3.5,
            home_appreciation=2.5,
            rent_inflation=2.2,
            etf_return=7.0,
            cpi_inflation=2.0,
            source="fallback",
            fetched_at=datetime.now(timezone.utc).isoformat(),
            notes="mocked offline",
        ),
    )
    resp = client.get("/api/benchmarks?refresh=true")
    assert resp.status_code == 200
    body = resp.json()
    assert body["mortgage_rate"] == 3.5
    assert body["etf_return"] == 7.0
    assert body["source"] in {"live", "cached", "fallback"}


def test_simulate_endpoint_nominal_and_real() -> None:
    payload = {
        "purchase_price": 300000,
        "down_payment_pct": 20,
        "mortgage_rate": 3.5,
        "monthly_rent": 1200,
        "horizon_years": 15,
        "real_terms": True,
        "monte_carlo_runs": 500,
        "random_seed": 42,
    }
    resp = client.post("/api/simulate", json=payload)
    assert resp.status_code == 200
    data = resp.json()

    assert data["real_terms"] is True
    assert data["active"]["basis"] == "real"
    assert data["nominal"]["basis"] == "nominal"
    assert data["real"]["basis"] == "real"
    assert len(data["active"]["ledger"]) == 15
    assert len(data["sensitivity"]) == 4
    assert data["monte_carlo"]["runs"] == 500
    assert data["monte_carlo"]["active"] == data["monte_carlo"]["real"]
    assert data["affordability"]["poterba_user_cost_pct"] is not None


def test_simulate_validation_error_on_invalid_input() -> None:
    resp = client.post("/api/simulate", json={"purchase_price": -100})
    assert resp.status_code == 422
