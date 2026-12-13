"""FastAPI application for the Smart Rent-vs-Buy & Housing Affordability Simulator."""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.data.benchmarks import get_benchmarks
from app.engine.amortization import run_deterministic_simulation
from app.engine.monte_carlo import run_monte_carlo
from app.engine.sensitivity import run_sensitivity_analysis
from app.models import (
    BenchmarkResponse,
    HealthResponse,
    PresetScenario,
    SimulationRequest,
    SimulationResponse,
)

app = FastAPI(
    title="Smart Rent-vs-Buy & Housing Affordability Simulator",
    version="1.0.0",
    description=(
        "Institutional-grade deterministic amortization, Cholesky Monte Carlo wealth "
        "simulation, Poterba user-cost, and parameter sensitivity API."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


PRESETS: list[PresetScenario] = [
    PresetScenario(
        id="italian-regional",
        name="Italian Regional City",
        subtitle="Bologna / Turin / Padua mid-market 2-bed apartment",
        params=SimulationRequest(
            purchase_price=280_000.0,
            down_payment_pct=20.0,
            closing_costs_pct=4.5,
            selling_costs_pct=3.0,
            mortgage_rate=3.4,
            mortgage_term_years=25,
            maintenance_pct=1.0,
            property_tax_pct=0.40,
            monthly_rent=1_050.0,
            rent_growth=2.2,
            home_appreciation=2.3,
            etf_return=7.0,
            etf_cap_gains_tax_pct=26.0,
            cpi_inflation=2.0,
            horizon_years=15,
            net_monthly_income=3_300.0,
            real_terms=False,
        ),
    ),
    PresetScenario(
        id="european-metro",
        name="European Metro",
        subtitle="Milan / Munich / Amsterdam urban core property",
        params=SimulationRequest(
            purchase_price=520_000.0,
            down_payment_pct=20.0,
            closing_costs_pct=5.0,
            selling_costs_pct=3.0,
            mortgage_rate=3.5,
            mortgage_term_years=30,
            maintenance_pct=1.0,
            property_tax_pct=0.50,
            monthly_rent=1_950.0,
            rent_growth=2.8,
            home_appreciation=3.0,
            etf_return=7.0,
            etf_cap_gains_tax_pct=26.0,
            cpi_inflation=2.0,
            horizon_years=15,
            net_monthly_income=5_500.0,
            real_terms=False,
        ),
    ),
    PresetScenario(
        id="first-time-starter",
        name="First-Time Buyer Starter",
        subtitle="Low down payment starter flat with shorter 10y horizon",
        params=SimulationRequest(
            purchase_price=210_000.0,
            down_payment_pct=10.0,
            closing_costs_pct=3.5,
            selling_costs_pct=3.0,
            mortgage_rate=3.7,
            mortgage_term_years=30,
            maintenance_pct=0.9,
            property_tax_pct=0.35,
            monthly_rent=900.0,
            rent_growth=2.2,
            home_appreciation=2.5,
            etf_return=7.0,
            etf_cap_gains_tax_pct=20.0,
            cpi_inflation=2.0,
            horizon_years=10,
            net_monthly_income=2_800.0,
            real_terms=False,
        ),
    ),
]


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    """Service liveness endpoint."""
    return HealthResponse(status="ok", version="1.0.0")


@app.get("/api/benchmarks", response_model=BenchmarkResponse)
def benchmarks(refresh: bool = Query(default=False)) -> BenchmarkResponse:
    """Return latest ECB/Eurostat benchmarks (24h cached with deterministic fallback)."""
    return get_benchmarks(force_refresh=refresh)


@app.get("/api/presets", response_model=list[PresetScenario])
def presets() -> list[PresetScenario]:
    """Return curated Euro-area housing scenarios."""
    return PRESETS


@app.post("/api/simulate", response_model=SimulationResponse)
def simulate(request: SimulationRequest) -> SimulationResponse:
    """Execute deterministic, Monte Carlo, and sensitivity simulations."""
    affordability, nominal_res, real_res = run_deterministic_simulation(request)
    mc_summary = run_monte_carlo(request)
    sensitivity_bars = run_sensitivity_analysis(request)

    active_res = real_res if request.real_terms else nominal_res

    return SimulationResponse(
        real_terms=request.real_terms,
        horizon_years=request.horizon_years,
        affordability=affordability,
        active=active_res,
        nominal=nominal_res,
        real=real_res,
        monte_carlo=mc_summary,
        sensitivity=sensitivity_bars,
    )


FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if (FRONTEND_DIST / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")


@app.get("/", include_in_schema=False)
def serve_root():
    """Serve built SPA at root if available, otherwise return API discovery info."""
    index_file = FRONTEND_DIST / "index.html"
    if index_file.is_file():
        return FileResponse(index_file)
    return JSONResponse(
        {
            "service": "Smart Rent-vs-Buy & Housing Affordability Simulator API",
            "docs": "/docs",
            "health": "/api/health",
            "frontend_dev": "http://localhost:5173",
        }
    )
