"""Vectorized Monte Carlo housing wealth engine with Cholesky correlation."""

from __future__ import annotations

import numpy as np

from app.engine.amortization import compound_etf_after_tax, compute_mortgage_schedule
from app.models import MonteCarloSummary, PercentileTrajectories, SimulationRequest

# Annualized asset volatilities (Euro-area empirical baselines)
SIGMA_HOME = 0.055
SIGMA_RENT = 0.025
SIGMA_ETF = 0.160
SIGMA_VEC = np.array([SIGMA_HOME, SIGMA_RENT, SIGMA_ETF], dtype=np.float64)

# Correlation matrix across [Home Appreciation, Rent Inflation, Equity ETF Return]
CORR_MATRIX = np.array(
    [
        [1.00, 0.35, 0.25],
        [0.35, 1.00, 0.15],
        [0.25, 0.15, 1.00],
    ],
    dtype=np.float64,
)


def get_cholesky_factor() -> np.ndarray:
    """Compute lower-triangular Cholesky factor L such that L @ L.T == CORR_MATRIX."""
    return np.linalg.cholesky(CORR_MATRIX)


def _extract_percentiles(
    years: list[int],
    buy_annual: np.ndarray,
    rent_annual: np.ndarray,
) -> PercentileTrajectories:
    """Compute p10, p25, p50, p75, p90 trajectories across simulation paths."""
    pcts = [10, 25, 50, 75, 90]
    buy_q = np.percentile(buy_annual, pcts, axis=0)
    rent_q = np.percentile(rent_annual, pcts, axis=0)

    def _to_list(arr: np.ndarray) -> list[float]:
        return [round(float(x), 2) for x in arr]

    return PercentileTrajectories(
        years=years,
        buy_p10=_to_list(buy_q[0]),
        buy_p25=_to_list(buy_q[1]),
        buy_p50=_to_list(buy_q[2]),
        buy_p75=_to_list(buy_q[3]),
        buy_p90=_to_list(buy_q[4]),
        rent_p10=_to_list(rent_q[0]),
        rent_p25=_to_list(rent_q[1]),
        rent_p50=_to_list(rent_q[2]),
        rent_p75=_to_list(rent_q[3]),
        rent_p90=_to_list(rent_q[4]),
    )


def run_monte_carlo(req: SimulationRequest) -> MonteCarloSummary:
    """Run N correlated Monte Carlo simulations over the holding horizon."""
    runs = req.monte_carlo_runs
    horizon_months = req.horizon_years * 12
    dt = 1.0 / 12.0

    rng = np.random.default_rng(req.random_seed)
    chol = get_cholesky_factor()

    # Standard normal draws -> correlated shocks (N, M, 3)
    z = rng.standard_normal(size=(runs, horizon_months, 3))
    z_corr = z @ chol.T

    expected_rates = np.array(
        [req.home_appreciation, req.rent_growth, req.etf_return],
        dtype=np.float64,
    ) / 100.0
    # Drift adjustment so E[exp(log_ret)] == (1 + r_ann)^dt
    mu_log_ann = np.log(1.0 + expected_rates) - 0.5 * (SIGMA_VEC**2)
    log_factors = mu_log_ann * dt + (SIGMA_VEC * np.sqrt(dt)) * z_corr
    factors = np.exp(log_factors)

    home_factors = factors[:, :, 0]
    rent_factors = factors[:, :, 1]
    etf_factors = factors[:, :, 2]

    down_payment = req.purchase_price * (req.down_payment_pct / 100.0)
    loan_amount = req.purchase_price - down_payment
    upfront_closing_costs = req.purchase_price * (req.closing_costs_pct / 100.0)
    initial_buy_cash = down_payment + upfront_closing_costs

    mortgage = compute_mortgage_schedule(
        loan_amount=loan_amount,
        annual_rate_pct=req.mortgage_rate,
        term_years=req.mortgage_term_years,
        horizon_months=horizon_months,
    )

    home_value = np.empty((runs, horizon_months + 1), dtype=np.float64)
    home_value[:, 0] = req.purchase_price
    home_value[:, 1:] = req.purchase_price * np.cumprod(home_factors, axis=1)

    maint = np.zeros((runs, horizon_months + 1), dtype=np.float64)
    prop_tax = np.zeros((runs, horizon_months + 1), dtype=np.float64)
    maint[:, 1:] = home_value[:, :-1] * (req.maintenance_pct / 100.0) / 12.0
    prop_tax[:, 1:] = home_value[:, :-1] * (req.property_tax_pct / 100.0) / 12.0

    owner_outflow = mortgage.payments[None, :] + maint + prop_tax

    rent = np.zeros((runs, horizon_months + 1), dtype=np.float64)
    rent[:, 1] = req.monthly_rent
    if horizon_months > 1:
        rent[:, 2:] = req.monthly_rent * np.cumprod(rent_factors[:, :-1], axis=1)

    cash_diff = owner_outflow - rent
    renter_contrib = np.maximum(0.0, cash_diff)
    buyer_contrib = np.maximum(0.0, -cash_diff)

    _, renter_etf_after_tax, _ = compound_etf_after_tax(
        initial_capital=initial_buy_cash,
        monthly_contributions=renter_contrib,
        monthly_return_factors=etf_factors,
        cap_gains_tax_pct=req.etf_cap_gains_tax_pct,
    )
    _, buyer_side_etf_after_tax, _ = compound_etf_after_tax(
        initial_capital=0.0,
        monthly_contributions=buyer_contrib,
        monthly_return_factors=etf_factors,
        cap_gains_tax_pct=req.etf_cap_gains_tax_pct,
    )

    selling_cost = home_value * (req.selling_costs_pct / 100.0)
    buy_wealth_nom = home_value - mortgage.balance[None, :] - selling_cost + buyer_side_etf_after_tax
    rent_wealth_nom = renter_etf_after_tax

    year_indices = np.arange(0, horizon_months + 1, 12)
    years = list(range(0, req.horizon_years + 1))

    buy_annual_nom = buy_wealth_nom[:, year_indices]
    rent_annual_nom = rent_wealth_nom[:, year_indices]

    cpi_m = (1.0 + req.cpi_inflation / 100.0) ** (1.0 / 12.0) - 1.0
    deflator_annual = ((1.0 + cpi_m) ** year_indices)[None, :]
    buy_annual_real = buy_annual_nom / deflator_annual
    rent_annual_real = rent_annual_nom / deflator_annual

    prob_buy_wins = round(float(np.mean(buy_annual_nom[:, -1] > rent_annual_nom[:, -1]) * 100.0), 2)

    nom_pct = _extract_percentiles(years, buy_annual_nom, rent_annual_nom)
    real_pct = _extract_percentiles(years, buy_annual_real, rent_annual_real)

    return MonteCarloSummary(
        runs=runs,
        prob_buy_wins=prob_buy_wins,
        nominal=nom_pct,
        real=real_pct,
        active=real_pct if req.real_terms else nom_pct,
    )
