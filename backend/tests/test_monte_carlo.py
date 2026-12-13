"""Unit tests for Cholesky correlation stability and Monte Carlo percentiles."""

from __future__ import annotations

import numpy as np
import pytest

from app.engine.monte_carlo import CORR_MATRIX, get_cholesky_factor, run_monte_carlo
from app.models import SimulationRequest


def test_cholesky_decomposition_stability() -> None:
    chol = get_cholesky_factor()
    # Lower triangular check
    assert np.allclose(chol, np.tril(chol))
    # Reconstruction check: L @ L.T == CORR_MATRIX
    assert np.allclose(chol @ chol.T, CORR_MATRIX, atol=1e-12)
    # Positive definite eigenvalues
    eigvals = np.linalg.eigvalsh(CORR_MATRIX)
    assert np.all(eigvals > 0.0)


def test_cholesky_empirical_correlation_convergence() -> None:
    rng = np.random.default_rng(123)
    chol = get_cholesky_factor()
    z = rng.standard_normal(size=(20_000, 3))
    z_corr = z @ chol.T
    emp_corr = np.corrcoef(z_corr, rowvar=False)
    assert np.allclose(emp_corr, CORR_MATRIX, atol=0.025)


def test_monte_carlo_percentile_ordering_and_deflation() -> None:
    req = SimulationRequest(
        purchase_price=320_000.0,
        horizon_years=15,
        cpi_inflation=2.0,
        monte_carlo_runs=1_000,
        random_seed=42,
    )
    mc = run_monte_carlo(req)

    assert mc.runs == 1_000
    assert 0.0 <= mc.prob_buy_wins <= 100.0
    assert len(mc.nominal.years) == 16
    assert mc.nominal.years == list(range(0, 16))

    for traj in (mc.nominal, mc.real):
        for i in range(len(traj.years)):
            assert traj.buy_p10[i] <= traj.buy_p25[i] <= traj.buy_p50[i] <= traj.buy_p75[i] <= traj.buy_p90[i]
            assert traj.rent_p10[i] <= traj.rent_p25[i] <= traj.rent_p50[i] <= traj.rent_p75[i] <= traj.rent_p90[i]

    # Check final-year CPI deflation on median trajectory
    deflator = (1.02) ** 15
    assert mc.real.buy_p50[-1] == pytest.approx(mc.nominal.buy_p50[-1] / deflator, abs=1.0)
    assert mc.real.rent_p50[-1] == pytest.approx(mc.nominal.rent_p50[-1] / deflator, abs=1.0)


def test_monte_carlo_directional_win_probability() -> None:
    buy_dominant = SimulationRequest(
        home_appreciation=6.5,
        etf_return=2.0,
        monthly_rent=2_000.0,
        mortgage_rate=2.0,
        horizon_years=15,
        monte_carlo_runs=500,
        random_seed=7,
    )
    rent_dominant = SimulationRequest(
        home_appreciation=0.5,
        etf_return=10.5,
        monthly_rent=800.0,
        mortgage_rate=5.5,
        horizon_years=15,
        monte_carlo_runs=500,
        random_seed=7,
    )

    mc_buy = run_monte_carlo(buy_dominant)
    mc_rent = run_monte_carlo(rent_dominant)

    assert mc_buy.prob_buy_wins > 75.0
    assert mc_rent.prob_buy_wins < 25.0
