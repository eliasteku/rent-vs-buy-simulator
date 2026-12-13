"""Unit tests for deterministic amortization, breakeven, real deflation, and edge cases."""

from __future__ import annotations

import numpy as np
import pytest

from app.engine.amortization import (
    compute_mortgage_schedule,
    run_deterministic_simulation,
)
from app.models import SimulationRequest


def test_fixed_rate_mortgage_amortization_identity() -> None:
    loan = 240_000.0
    rate = 3.6
    term_years = 20
    schedule = compute_mortgage_schedule(loan, rate, term_years, horizon_months=240)

    r_m = (rate / 100.0) / 12.0
    n = term_years * 12
    expected_pmt = loan * (r_m * (1 + r_m) ** n) / ((1 + r_m) ** n - 1)

    assert schedule.monthly_payment == pytest.approx(expected_pmt, rel=1e-9)
    assert schedule.balance[0] == pytest.approx(loan)
    assert schedule.balance[-1] == pytest.approx(0.0, abs=1e-6)
    # Balance identity: B[m-1] - principal[m] == B[m]
    assert np.allclose(schedule.balance[:-1] - schedule.principal[1:], schedule.balance[1:], atol=1e-6)
    # Payment identity: principal[m] + interest[m] == payment[m]
    assert np.allclose(schedule.principal[1:] + schedule.interest[1:], schedule.payments[1:], atol=1e-6)
    assert np.sum(schedule.principal[1:]) == pytest.approx(loan, abs=1e-4)


def test_zero_percent_interest_edge_case() -> None:
    req = SimulationRequest(
        purchase_price=240_000.0,
        down_payment_pct=20.0,
        mortgage_rate=0.0,
        mortgage_term_years=20,
        horizon_years=10,
    )
    affordability, nom, _ = run_deterministic_simulation(req)
    loan = 240_000.0 * 0.80
    expected_pmt = loan / (20 * 12)

    assert affordability.initial_monthly_mortgage_pmt == pytest.approx(expected_pmt, abs=1e-2)
    assert nom.unrecoverable_costs.mortgage_interest_paid == 0.0
    # After 10 years of a 20y 0% loan, exactly half of principal remains
    assert nom.ledger[-1].remaining_mortgage == pytest.approx(loan * 0.5, abs=1e-2)


def test_hundred_percent_down_payment_edge_case() -> None:
    req = SimulationRequest(
        purchase_price=300_000.0,
        down_payment_pct=100.0,
        closing_costs_pct=3.0,
        selling_costs_pct=3.0,
        mortgage_rate=4.0,
        maintenance_pct=1.0,
        property_tax_pct=0.4,
        monthly_rent=1_500.0,
        horizon_years=10,
        etf_return=7.0,
        etf_cap_gains_tax_pct=0.0,
    )
    affordability, nom, _ = run_deterministic_simulation(req)

    assert affordability.initial_monthly_mortgage_pmt == 0.0
    assert nom.unrecoverable_costs.mortgage_interest_paid == 0.0
    assert all(row.remaining_mortgage == 0.0 for row in nom.ledger)
    # Initial monthly owner outflow is ~350/mo vs 1500/mo rent -> buyer accumulates side ETF wealth
    expected_home_after_sell = 300_000.0 * (1.025 ** 10) * 0.97
    assert nom.buy_final_wealth > expected_home_after_sell


def test_one_year_horizon_edge_case() -> None:
    req = SimulationRequest(
        purchase_price=250_000.0,
        down_payment_pct=20.0,
        horizon_years=1,
        monthly_rent=1_100.0,
    )
    affordability, nom, real = run_deterministic_simulation(req)

    assert len(nom.ledger) == 1
    assert len(real.ledger) == 1
    assert nom.ledger[0].year == 1
    assert affordability.buy_affordability_ratio_pct > 0.0
    assert affordability.rent_affordability_ratio_pct > 0.0


def test_breakeven_detection_buy_wins_vs_never() -> None:
    # Strong appreciation + high rent -> clear early breakeven
    buy_favored = SimulationRequest(
        purchase_price=250_000.0,
        down_payment_pct=20.0,
        closing_costs_pct=2.0,
        selling_costs_pct=2.0,
        mortgage_rate=2.5,
        home_appreciation=5.0,
        etf_return=4.0,
        monthly_rent=1_400.0,
        rent_growth=3.5,
        horizon_years=20,
    )
    _, nom_buy, _ = run_deterministic_simulation(buy_favored)
    assert nom_buy.breakeven_year is not None
    assert 0.0 < nom_buy.breakeven_year < 20.0
    assert nom_buy.recommended_verdict == "Buy"

    # High ETF return + low appreciation + low rent -> Rent dominates
    rent_favored = SimulationRequest(
        purchase_price=400_000.0,
        down_payment_pct=20.0,
        closing_costs_pct=6.0,
        selling_costs_pct=4.0,
        mortgage_rate=5.0,
        home_appreciation=1.0,
        etf_return=9.5,
        etf_cap_gains_tax_pct=0.0,
        monthly_rent=900.0,
        rent_growth=1.5,
        horizon_years=15,
    )
    _, nom_rent, _ = run_deterministic_simulation(rent_favored)
    assert nom_rent.breakeven_year is None
    assert nom_rent.recommended_verdict == "Rent"
    assert nom_rent.net_wealth_advantage < 0.0


def test_nominal_vs_real_cpi_deflation() -> None:
    req = SimulationRequest(
        purchase_price=300_000.0,
        cpi_inflation=2.5,
        horizon_years=12,
    )
    _, nom, real = run_deterministic_simulation(req)

    deflator_12 = (1.0 + 0.025) ** 12
    assert real.buy_final_wealth == pytest.approx(nom.buy_final_wealth / deflator_12, abs=0.5)
    assert real.rent_final_wealth == pytest.approx(nom.rent_final_wealth / deflator_12, abs=0.5)
    assert real.breakeven_year == nom.breakeven_year

    # With 0% CPI inflation, nominal and real match identically
    req_zero_cpi = req.model_copy(update={"cpi_inflation": 0.0})
    _, nom0, real0 = run_deterministic_simulation(req_zero_cpi)
    assert real0.buy_final_wealth == pytest.approx(nom0.buy_final_wealth, abs=1e-2)
    assert real0.rent_final_wealth == pytest.approx(nom0.rent_final_wealth, abs=1e-2)


def test_etf_capital_gains_tax_reduces_rent_wealth() -> None:
    req_no_tax = SimulationRequest(etf_return=8.0, etf_cap_gains_tax_pct=0.0, horizon_years=15)
    req_with_tax = SimulationRequest(etf_return=8.0, etf_cap_gains_tax_pct=26.0, horizon_years=15)

    _, nom_no_tax, _ = run_deterministic_simulation(req_no_tax)
    _, nom_tax, _ = run_deterministic_simulation(req_with_tax)

    assert nom_tax.unrecoverable_costs.renter_etf_tax_paid > 0.0
    assert nom_tax.rent_final_wealth < nom_no_tax.rent_final_wealth
