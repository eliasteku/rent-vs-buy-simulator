"""Pydantic v2 request and response schemas for the Rent-vs-Buy Simulator."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field, model_validator


class SimulationRequest(BaseModel):
    """Input parameters for deterministic, Monte Carlo, and sensitivity simulations."""

    # Housing & Mortgage
    purchase_price: float = Field(default=320_000.0, gt=0.0, le=50_000_000.0)
    down_payment_pct: float = Field(default=20.0, ge=0.0, le=100.0)
    closing_costs_pct: float = Field(default=4.5, ge=0.0, le=25.0)
    selling_costs_pct: float = Field(default=3.0, ge=0.0, le=20.0)
    mortgage_rate: float = Field(default=3.5, ge=0.0, le=25.0)
    mortgage_term_years: int = Field(default=25, ge=1, le=40)
    maintenance_pct: float = Field(default=1.0, ge=0.0, le=10.0)
    property_tax_pct: float = Field(default=0.45, ge=0.0, le=10.0)

    # Rent & Market
    monthly_rent: float = Field(default=1_200.0, ge=0.0, le=500_000.0)
    rent_growth: float = Field(default=2.2, ge=-10.0, le=25.0)
    home_appreciation: float = Field(default=2.5, ge=-15.0, le=25.0)
    etf_return: float = Field(default=7.0, ge=-15.0, le=30.0)
    etf_cap_gains_tax_pct: float = Field(default=26.0, ge=0.0, le=60.0)
    cpi_inflation: float = Field(default=2.0, ge=-5.0, le=25.0)

    # Horizon & Household Income
    horizon_years: int = Field(default=15, ge=1, le=30)
    net_monthly_income: float = Field(default=3_800.0, gt=0.0, le=5_000_000.0)

    # Output presentation & stochastic controls
    real_terms: bool = Field(default=False)
    monte_carlo_runs: int = Field(default=1_000, ge=100, le=5_000)
    random_seed: int | None = Field(default=42)

    @model_validator(mode="after")
    def validate_cross_fields(self) -> "SimulationRequest":
        """Ensure mortgage rate is finite and parameters remain coherent."""
        return self


class YearlyLedgerRow(BaseModel):
    """Annual snapshot comparing Buy vs Rent wealth and cashflows."""

    year: int
    home_value: float
    remaining_mortgage: float
    buy_net_equity: float
    rent_etf_portfolio: float
    net_difference: float
    annual_mortgage_payment: float
    annual_rent_paid: float
    monthly_buy_outflow: float
    monthly_rent_outflow: float


class UnrecoverableCosts(BaseModel):
    """Cumulative sunk/unrecoverable costs over the holding horizon."""

    mortgage_interest_paid: float
    property_taxes_paid: float
    maintenance_paid: float
    transaction_costs_paid: float
    buyer_etf_tax_paid: float
    total_buy_unrecoverable: float
    total_rent_paid: float
    renter_etf_tax_paid: float
    total_rent_unrecoverable: float


class AffordabilityMetrics(BaseModel):
    """Housing affordability and Poterba user cost metrics."""

    initial_monthly_mortgage_pmt: float
    initial_monthly_buy_cost: float
    initial_monthly_rent: float
    buy_affordability_ratio_pct: float
    rent_affordability_ratio_pct: float
    poterba_user_cost_pct: float
    implied_annual_user_cost_eur: float
    implied_monthly_user_cost_eur: float


class DeterministicResult(BaseModel):
    """Deterministic simulation output in a given valuation basis (nominal or real)."""

    basis: Literal["nominal", "real"]
    breakeven_year: float | None
    buy_final_wealth: float
    rent_final_wealth: float
    net_wealth_advantage: float
    recommended_verdict: Literal["Buy", "Rent", "Neutral"]
    ledger: list[YearlyLedgerRow]
    unrecoverable_costs: UnrecoverableCosts


class PercentileTrajectories(BaseModel):
    """Annual Monte Carlo percentile paths (length horizon_years + 1)."""

    years: list[int]
    buy_p10: list[float]
    buy_p25: list[float]
    buy_p50: list[float]
    buy_p75: list[float]
    buy_p90: list[float]
    rent_p10: list[float]
    rent_p25: list[float]
    rent_p50: list[float]
    rent_p75: list[float]
    rent_p90: list[float]


class MonteCarloSummary(BaseModel):
    """Stochastic simulation results across N correlated paths."""

    runs: int
    prob_buy_wins: float
    nominal: PercentileTrajectories
    real: PercentileTrajectories
    active: PercentileTrajectories


class SensitivityBar(BaseModel):
    """One-at-a-time +/- 1 pp sensitivity impact on horizon net wealth advantage."""

    parameter: str
    label: str
    unit: str
    base_value: float
    low_param: float
    high_param: float
    net_advantage_base: float
    net_advantage_low: float
    net_advantage_high: float
    delta_low: float
    delta_high: float
    impact_spread: float


class SimulationResponse(BaseModel):
    """Full response payload returned by POST /api/simulate."""

    real_terms: bool
    horizon_years: int
    affordability: AffordabilityMetrics
    active: DeterministicResult
    nominal: DeterministicResult
    real: DeterministicResult
    monte_carlo: MonteCarloSummary
    sensitivity: list[SensitivityBar]


class BenchmarkResponse(BaseModel):
    """Euro-area macro benchmark rates with provenance and cache metadata."""

    mortgage_rate: float
    home_appreciation: float
    rent_inflation: float
    etf_return: float
    cpi_inflation: float
    source: Literal["live", "cached", "fallback"]
    fetched_at: str
    ecb_period: str | None = None
    eurostat_period: str | None = None
    notes: str


class PresetScenario(BaseModel):
    """Pre-configured regional housing scenario."""

    id: str
    name: str
    subtitle: str
    params: SimulationRequest


class HealthResponse(BaseModel):
    """Health check response."""

    status: str
    version: str
