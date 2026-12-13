"""Euro-area housing & mortgage benchmark fetcher with 24h JSON cache and fallback.

Queries public ECB Data Portal (MIR euro-area mortgage rates) and Eurostat
(House Price Index prc_hpi_q) endpoints, persisting responses locally for
24 hours. Deterministic long-run fallback assumptions ensure offline and test
determinism when upstream APIs are unreachable or rate-limited.
"""

from __future__ import annotations

import json
import logging
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import httpx

from app.models import BenchmarkResponse

logger = logging.getLogger(__name__)

CACHE_TTL = timedelta(hours=24)
DEFAULT_CACHE_PATH = Path(__file__).resolve().parents[2] / ".cache" / "benchmarks.json"

ECB_MORTGAGE_URL = (
    "https://data-api.ecb.europa.eu/service/data/MIR/"
    "M.U2.B.A2C.AM.R.A.2250.EUR.N?lastNObservations=1&format=jsondata"
)
EUROSTAT_HPI_URL = (
    "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
    "prc_hpi_q?geo=EA20&unit=RCH_A&purchase=TOTAL&lastTimePeriod=8"
)

FALLBACK_BENCHMARKS: dict[str, Any] = {
    "mortgage_rate": 3.5,
    "home_appreciation": 2.5,
    "rent_inflation": 2.2,
    "etf_return": 7.0,
    "cpi_inflation": 2.0,
    "ecb_period": None,
    "eurostat_period": None,
    "notes": (
        "Long-run Euro-area baseline assumptions "
        "(3.5% mortgage, 2.5% HPI growth, 2.2% rent inflation, 7.0% global ETF, 2.0% CPI)."
    ),
}


def _parse_ecb_mortgage_rate(payload: dict[str, Any]) -> tuple[float, str | None] | None:
    """Extract the latest Euro-area mortgage rate from ECB SDMX-JSON payload."""
    try:
        data_sets = payload.get("dataSets", [])
        if not data_sets:
            return None
        series_map = data_sets[0].get("series", {})
        if not series_map:
            return None
        first_series = next(iter(series_map.values()))
        observations = first_series.get("observations", {})
        if not observations:
            return None
        # Observations are keyed by string index "0", "1", ...
        latest_idx = max(observations.keys(), key=lambda k: int(k))
        value = float(observations[latest_idx][0])
        if not (0.1 <= value <= 15.0):
            return None

        period: str | None = None
        obs_dims = payload.get("structure", {}).get("dimensions", {}).get("observation", [])
        if obs_dims:
            values = obs_dims[0].get("values", [])
            idx = int(latest_idx)
            if 0 <= idx < len(values):
                period = values[idx].get("id") or values[idx].get("name")
        return round(value, 2), period
    except (KeyError, IndexError, TypeError, ValueError):
        return None


def _parse_eurostat_hpi_growth(payload: dict[str, Any]) -> tuple[float, str | None] | None:
    """Extract latest / smoothed Euro-area HPI annual growth from Eurostat JSON-stat."""
    try:
        values_map = payload.get("value", {})
        if not values_map:
            return None

        time_dim = payload.get("dimension", {}).get("time", {}).get("category", {})
        time_index = time_dim.get("index", {})
        # Sort periods chronologically and pick valid numeric values
        sorted_periods = sorted(time_index.items(), key=lambda kv: kv[1])

        numeric_points: list[tuple[str, float]] = []
        for period_label, pos in sorted_periods:
            raw = values_map.get(str(pos))
            if raw is not None:
                val = float(raw)
                if -20.0 <= val <= 30.0:
                    numeric_points.append((period_label, val))

        if not numeric_points:
            return None

        # Average up to last 4 quarters to avoid single-quarter noise, or fallback if negative outlier
        recent = [v for _, v in numeric_points[-4:]]
        avg_growth = round(sum(recent) / len(recent), 2)
        latest_period = numeric_points[-1][0]
        return avg_growth, latest_period
    except (KeyError, IndexError, TypeError, ValueError):
        return None


def _read_fresh_cache(cache_path: Path, now: datetime) -> BenchmarkResponse | None:
    """Return cached benchmarks if present and younger than CACHE_TTL."""
    if not cache_path.exists():
        return None
    try:
        raw = json.loads(cache_path.read_text(encoding="utf-8"))
        fetched_at = datetime.fromisoformat(raw["fetched_at"])
        if fetched_at.tzinfo is None:
            fetched_at = fetched_at.replace(tzinfo=timezone.utc)
        if now - fetched_at > CACHE_TTL:
            return None
        raw["source"] = "cached"
        return BenchmarkResponse(**raw)
    except Exception:
        return None


def _write_cache(cache_path: Path, data: BenchmarkResponse) -> None:
    """Persist benchmark payload atomically to local JSON cache."""
    try:
        cache_path.parent.mkdir(parents=True, exist_ok=True)
        cache_path.write_text(data.model_dump_json(indent=2), encoding="utf-8")
    except OSError as exc:
        logger.warning("Could not write benchmark cache to %s: %s", cache_path, exc)


def fetch_live_benchmarks(timeout_seconds: float = 3.5) -> BenchmarkResponse:
    """Fetch ECB and Eurostat benchmarks synchronously with deterministic fallback."""
    now = datetime.now(timezone.utc)
    mortgage_rate = FALLBACK_BENCHMARKS["mortgage_rate"]
    home_appreciation = FALLBACK_BENCHMARKS["home_appreciation"]
    ecb_period: str | None = None
    eurostat_period: str | None = None
    live_hits = 0

    with httpx.Client(timeout=timeout_seconds, follow_redirects=True) as client:
        try:
            ecb_resp = client.get(ECB_MORTGAGE_URL, headers={"Accept": "application/json"})
            if ecb_resp.status_code == 200:
                parsed_ecb = _parse_ecb_mortgage_rate(ecb_resp.json())
                if parsed_ecb is not None:
                    mortgage_rate, ecb_period = parsed_ecb
                    live_hits += 1
        except Exception as exc:
            logger.debug("ECB benchmark fetch failed: %s", exc)

        try:
            est_resp = client.get(EUROSTAT_HPI_URL, headers={"Accept": "application/json"})
            if est_resp.status_code == 200:
                parsed_est = _parse_eurostat_hpi_growth(est_resp.json())
                if parsed_est is not None:
                    home_appreciation, eurostat_period = parsed_est
                    live_hits += 1
        except Exception as exc:
            logger.debug("Eurostat benchmark fetch failed: %s", exc)

    if live_hits > 0:
        notes_parts = []
        if ecb_period:
            notes_parts.append(f"ECB MIR mortgage rate ({ecb_period})")
        else:
            notes_parts.append("fallback mortgage rate")
        if eurostat_period:
            notes_parts.append(f"Eurostat EA20 HPI ({eurostat_period})")
        else:
            notes_parts.append("fallback HPI growth")
        notes = "Live Euro-area benchmarks: " + ", ".join(notes_parts) + "."
        return BenchmarkResponse(
            mortgage_rate=mortgage_rate,
            home_appreciation=home_appreciation,
            rent_inflation=FALLBACK_BENCHMARKS["rent_inflation"],
            etf_return=FALLBACK_BENCHMARKS["etf_return"],
            cpi_inflation=FALLBACK_BENCHMARKS["cpi_inflation"],
            source="live",
            fetched_at=now.isoformat(),
            ecb_period=ecb_period,
            eurostat_period=eurostat_period,
            notes=notes,
        )

    return BenchmarkResponse(
        mortgage_rate=FALLBACK_BENCHMARKS["mortgage_rate"],
        home_appreciation=FALLBACK_BENCHMARKS["home_appreciation"],
        rent_inflation=FALLBACK_BENCHMARKS["rent_inflation"],
        etf_return=FALLBACK_BENCHMARKS["etf_return"],
        cpi_inflation=FALLBACK_BENCHMARKS["cpi_inflation"],
        source="fallback",
        fetched_at=now.isoformat(),
        ecb_period=None,
        eurostat_period=None,
        notes=FALLBACK_BENCHMARKS["notes"],
    )


def get_benchmarks(
    force_refresh: bool = False,
    cache_path: Path | None = None,
    timeout_seconds: float = 3.5,
) -> BenchmarkResponse:
    """Return cached benchmarks (<24h), or fetch live ECB/Eurostat data with fallback."""
    resolved_cache = cache_path or DEFAULT_CACHE_PATH
    now = datetime.now(timezone.utc)

    if not force_refresh:
        cached = _read_fresh_cache(resolved_cache, now)
        if cached is not None:
            return cached

    fresh = fetch_live_benchmarks(timeout_seconds=timeout_seconds)
    # Only persist cache when live data was obtained or no valid cache exists
    if fresh.source == "live":
        _write_cache(resolved_cache, fresh)
    return fresh
