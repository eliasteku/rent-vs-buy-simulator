"""Unit tests for Tornado sensitivity analysis and ECB/Eurostat benchmark caching."""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

from app.data import benchmarks as bm
from app.engine.sensitivity import run_sensitivity_analysis
from app.models import SimulationRequest


def test_sensitivity_tornado_ordering_and_signs() -> None:
    req = SimulationRequest(
        purchase_price=350_000.0,
        down_payment_pct=20.0,
        mortgage_rate=3.5,
        home_appreciation=2.5,
        etf_return=7.0,
        rent_growth=2.2,
        horizon_years=15,
    )
    bars = run_sensitivity_analysis(req)
    assert len(bars) == 4
    # Sorted descending by impact_spread
    spreads = [b.impact_spread for b in bars]
    assert spreads == sorted(spreads, reverse=True)

    by_param = {b.parameter: b for b in bars}
    # Higher home appreciation helps Buy
    assert by_param["home_appreciation"].delta_high > 0.0
    assert by_param["home_appreciation"].delta_low < 0.0
    # Higher ETF return helps Rent (reduces Buy advantage)
    assert by_param["etf_return"].delta_high < 0.0
    assert by_param["etf_return"].delta_low > 0.0
    # Higher mortgage rate hurts Buy
    assert by_param["mortgage_rate"].delta_high < 0.0
    assert by_param["mortgage_rate"].delta_low > 0.0
    # Higher rent growth hurts Rent (helps Buy)
    assert by_param["rent_growth"].delta_high > 0.0
    assert by_param["rent_growth"].delta_low < 0.0


def test_sensitivity_clamps_mortgage_rate_at_zero() -> None:
    req = SimulationRequest(mortgage_rate=0.5)
    bars = run_sensitivity_analysis(req)
    mort_bar = next(b for b in bars if b.parameter == "mortgage_rate")
    assert mort_bar.low_param == 0.0
    assert mort_bar.high_param == 1.5


def test_benchmarks_cache_and_fallback(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    cache_file = tmp_path / "benchmarks.json"

    # Simulate offline network failure -> deterministic fallback
    def _fail_live(timeout_seconds: float = 3.5) -> bm.BenchmarkResponse:
        return bm.BenchmarkResponse(
            mortgage_rate=3.5,
            home_appreciation=2.5,
            rent_inflation=2.2,
            etf_return=7.0,
            cpi_inflation=2.0,
            source="fallback",
            fetched_at=datetime.now(timezone.utc).isoformat(),
            notes="offline fallback",
        )

    monkeypatch.setattr(bm, "fetch_live_benchmarks", _fail_live)
    fallback_res = bm.get_benchmarks(cache_path=cache_file)
    assert fallback_res.source == "fallback"
    assert fallback_res.mortgage_rate == 3.5
    assert fallback_res.home_appreciation == 2.5

    # Write a fresh cache (<24h) and confirm cache hit is served
    fresh_payload = {
        "mortgage_rate": 3.25,
        "home_appreciation": 2.9,
        "rent_inflation": 2.2,
        "etf_return": 7.0,
        "cpi_inflation": 2.0,
        "source": "live",
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "ecb_period": "2026-10",
        "eurostat_period": "2026-Q3",
        "notes": "cached test payload",
    }
    cache_file.write_text(json.dumps(fresh_payload), encoding="utf-8")
    cached_res = bm.get_benchmarks(cache_path=cache_file)
    assert cached_res.source == "cached"
    assert cached_res.mortgage_rate == 3.25
    assert cached_res.ecb_period == "2026-10"

    # Expire the cache (>24h) -> falls back to fetch_live_benchmarks
    stale_payload = dict(fresh_payload)
    stale_payload["fetched_at"] = (datetime.now(timezone.utc) - timedelta(hours=25)).isoformat()
    cache_file.write_text(json.dumps(stale_payload), encoding="utf-8")
    expired_res = bm.get_benchmarks(cache_path=cache_file)
    assert expired_res.source == "fallback"
    assert expired_res.mortgage_rate == 3.5
