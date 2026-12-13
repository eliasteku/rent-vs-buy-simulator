"""Vectorized month-by-month deterministic Rent-vs-Buy & amortization engine."""

from __future__ import annotations

from dataclasses import dataclass
import numpy as np

from app.models import (
    AffordabilityMetrics,
    DeterministicResult,
    SimulationRequest,
    UnrecoverableCosts,
    YearlyLedgerRow,
)


@dataclass(frozen=True)
class MortgageSchedule:
    """Vectorized monthly fixed-rate mortgage schedule of length M + 1 (index 0..M)."""

    monthly_payment: float
    payments: np.ndarray
    interest: np.ndarray
    principal: np.ndarray
    balance: np.ndarray


def compute_mortgage_schedule(
    loan_amount: float,
    annual_rate_pct: float,
    term_years: int,
    horizon_months: int,
) -> MortgageSchedule:
    """Compute exact vectorized fixed-rate amortization over `horizon_months`."""
    n_term = term_years * 12
    months = np.arange(horizon_months + 1, dtype=np.float64)

    payments = np.zeros(horizon_months + 1, dtype=np.float64)
    interest = np.zeros(horizon_months + 1, dtype=np.float64)
    principal = np.zeros(horizon_months + 1, dtype=np.float64)
    balance = np.zeros(horizon_months + 1, dtype=np.float64)

    if loan_amount <= 0.0:
        return MortgageSchedule(0.0, payments, interest, principal, balance)

    r_m = (annual_rate_pct / 100.0) / 12.0
    if r_m == 0.0:
        pmt = loan_amount / n_term
        active_mask = (months >= 1) & (months <= n_term)
        balance[0] = loan_amount
        m_active = months[active_mask]
        balance[active_mask] = np.maximum(0.0, loan_amount * (1.0 - m_active / n_term))
        payments[active_mask] = pmt
        principal[active_mask] = pmt
        return MortgageSchedule(float(pmt), payments, interest, principal, balance)

    compound_n = (1.0 + r_m) ** n_term
    pmt = loan_amount * (r_m * compound_n) / (compound_n - 1.0)

    balance[0] = loan_amount
    active_mask = (months >= 1) & (months <= n_term)
    m_active = months[active_mask]
    balance[active_mask] = np.maximum(
        0.0,
        loan_amount * (compound_n - (1.0 + r_m) ** m_active) / (compound_n - 1.0),
    )
    payments[active_mask] = pmt
    # Start-of-month balance for month m is balance[m - 1]
    prev_balances = balance[:-1][active_mask[1:]]
    interest[active_mask] = prev_balances * r_m
    principal[active_mask] = pmt - interest[active_mask]

    return MortgageSchedule(float(pmt), payments, interest, principal, balance)


def compound_etf_after_tax(
    initial_capital: float,
    monthly_contributions: np.ndarray,
    monthly_return_factors: np.ndarray,
    cap_gains_tax_pct: float,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Compound an ETF portfolio with arbitrary monthly return factors.

    Args:
        initial_capital: Lump sum invested at t=0.
        monthly_contributions: Array of shape (..., M + 1) where index 0 is ignored.
        monthly_return_factors: Array of shape (..., M) of gross factors (1 + r_m).
        cap_gains_tax_pct: Capital gains tax rate (0..100) applied to positive gains.

    Returns:
        Tuple of (gross_value, after_tax_value, tax_if_liquidated), each shape (..., M + 1).
    """
    m_total = monthly_return_factors.shape[-1]
    tax_rate = cap_gains_tax_pct / 100.0

    # Build cumulative growth factors G_cum[..., m] = prod_{k=1..m} factor_k, with G_cum[..., 0] = 1
    ones_shape = monthly_return_factors.shape[:-1] + (1,)
    cum_growth = np.concatenate(
        [np.ones(ones_shape, dtype=np.float64), np.cumprod(monthly_return_factors, axis=-1)],
        axis=-1,
    )

    contrib = np.array(monthly_contributions, dtype=np.float64, copy=True)
    contrib[..., 0] = 0.0

    discounted_contrib = contrib / cum_growth
    gross_value = cum_growth * (initial_capital + np.cumsum(discounted_contrib, axis=-1))

    cost_basis = initial_capital + np.cumsum(contrib, axis=-1)
    # Enforce exact t=0 initial state
    if gross_value.ndim == 1:
        gross_value[0] = initial_capital
    else:
        gross_value[..., 0] = initial_capital

    taxable_gain = np.maximum(0.0, gross_value - cost_basis)
    tax_on_liquidation = taxable_gain * tax_rate
    after_tax_value = gross_value - tax_on_liquidation

    assert gross_value.shape[-1] == m_total + 1
    return gross_value, after_tax_value, tax_on_liquidation


def find_breakeven_year(
    buy_wealth: np.ndarray,
    rent_wealth: np.ndarray,
) -> float | None:
    """Return fractional breakeven year when Buy wealth >= Rent wealth, or None."""
    diff = buy_wealth - rent_wealth
    if diff[0] >= 0.0:
        return 0.0

    crossing_indices = np.where(diff[1:] >= 0.0)[0]
    if len(crossing_indices) == 0:
        return None

    m = int(crossing_indices[0]) + 1
    prev_diff = float(diff[m - 1])
    curr_diff = float(diff[m])
    if curr_diff == prev_diff:
        exact_month = float(m)
    else:
        frac = -prev_diff / (curr_diff - prev_diff)
        exact_month = (m - 1) + float(np.clip(frac, 0.0, 1.0))
    return round(exact_month / 12.0, 2)


def compute_affordability_metrics(
    req: SimulationRequest,
    monthly_mortgage_pmt: float,
) -> AffordabilityMetrics:
    """Compute initial monthly affordability ratios and Poterba user cost."""
    initial_maint = req.purchase_price * (req.maintenance_pct / 100.0) / 12.0
    initial_prop_tax = req.purchase_price * (req.property_tax_pct / 100.0) / 12.0
    initial_monthly_buy_cost = monthly_mortgage_pmt + initial_maint + initial_prop_tax

    buy_ratio = (initial_monthly_buy_cost / req.net_monthly_income) * 100.0
    rent_ratio = (req.monthly_rent / req.net_monthly_income) * 100.0

    # Implied Poterba User Cost of Housing (% per annum of home value)
    ltv = 1.0 - req.down_payment_pct / 100.0
    weighted_capital_cost = ltv * req.mortgage_rate + (1.0 - ltv) * req.etf_return
    amortized_tx_cost = (req.closing_costs_pct + req.selling_costs_pct) / req.horizon_years
    poterba_pct = (
        weighted_capital_cost
        + req.property_tax_pct
        + req.maintenance_pct
        + amortized_tx_cost
        - req.home_appreciation
    )
    annual_user_cost = req.purchase_price * (poterba_pct / 100.0)
    monthly_user_cost = annual_user_cost / 12.0

    return AffordabilityMetrics(
        initial_monthly_mortgage_pmt=round(monthly_mortgage_pmt, 2),
        initial_monthly_buy_cost=round(initial_monthly_buy_cost, 2),
        initial_monthly_rent=round(req.monthly_rent, 2),
        buy_affordability_ratio_pct=round(buy_ratio, 2),
        rent_affordability_ratio_pct=round(rent_ratio, 2),
        poterba_user_cost_pct=round(poterba_pct, 2),
        implied_annual_user_cost_eur=round(annual_user_cost, 2),
        implied_monthly_user_cost_eur=round(monthly_user_cost, 2),
    )


def _build_deterministic_result(
    basis: str,
    horizon_years: int,
    deflator: np.ndarray,
    home_value: np.ndarray,
    mortgage: MortgageSchedule,
    maint: np.ndarray,
    prop_tax: np.ndarray,
    owner_outflow: np.ndarray,
    rent: np.ndarray,
    upfront_closing_costs: float,
    selling_cost: np.ndarray,
    buy_wealth_nom: np.ndarray,
    rent_wealth_nom: np.ndarray,
    buyer_etf_tax_nom: np.ndarray,
    renter_etf_tax_nom: np.ndarray,
) -> DeterministicResult:
    """Package nominal or CPI-deflated deterministic outputs."""
    buy_w = buy_wealth_nom / deflator
    rent_w = rent_wealth_nom / deflator
    home_v = home_value / deflator
    rem_mort = mortgage.balance / deflator

    breakeven = find_breakeven_year(buy_w, rent_w)
    buy_final = float(buy_w[-1])
    rent_final = float(rent_w[-1])
    advantage = buy_final - rent_final

    if abs(advantage) < 1.0:
        verdict = "Neutral"
    elif advantage > 0.0:
        verdict = "Buy"
    else:
        verdict = "Rent"

    # Deflate flow arrays (month 1..M)
    mort_pmt_d = mortgage.payments / deflator
    interest_d = mortgage.interest / deflator
    maint_d = maint / deflator
    prop_tax_d = prop_tax / deflator
    owner_out_d = owner_outflow / deflator
    rent_d = rent / deflator

    ledger: list[YearlyLedgerRow] = []
    for y in range(1, horizon_years + 1):
        m_start = (y - 1) * 12 + 1
        m_end = y * 12
        ledger.append(
            YearlyLedgerRow(
                year=y,
                home_value=round(float(home_v[m_end]), 2),
                remaining_mortgage=round(float(rem_mort[m_end]), 2),
                buy_net_equity=round(float(buy_w[m_end]), 2),
                rent_etf_portfolio=round(float(rent_w[m_end]), 2),
                net_difference=round(float(buy_w[m_end] - rent_w[m_end]), 2),
                annual_mortgage_payment=round(float(np.sum(mort_pmt_d[m_start : m_end + 1])), 2),
                annual_rent_paid=round(float(np.sum(rent_d[m_start : m_end + 1])), 2),
                monthly_buy_outflow=round(float(owner_out_d[m_end]), 2),
                monthly_rent_outflow=round(float(rent_d[m_end]), 2),
            )
        )

    interest_sum = float(np.sum(interest_d[1:]))
    prop_tax_sum = float(np.sum(prop_tax_d[1:]))
    maint_sum = float(np.sum(maint_d[1:]))
    tx_sum = float(upfront_closing_costs / deflator[0] + selling_cost[-1] / deflator[-1])
    buyer_tax_end = float(buyer_etf_tax_nom[-1] / deflator[-1])
    total_buy_unrec = interest_sum + prop_tax_sum + maint_sum + tx_sum + buyer_tax_end

    rent_sum = float(np.sum(rent_d[1:]))
    renter_tax_end = float(renter_etf_tax_nom[-1] / deflator[-1])
    total_rent_unrec = rent_sum + renter_tax_end

    unrecoverable = UnrecoverableCosts(
        mortgage_interest_paid=round(interest_sum, 2),
        property_taxes_paid=round(prop_tax_sum, 2),
        maintenance_paid=round(maint_sum, 2),
        transaction_costs_paid=round(tx_sum, 2),
        buyer_etf_tax_paid=round(buyer_tax_end, 2),
        total_buy_unrecoverable=round(total_buy_unrec, 2),
        total_rent_paid=round(rent_sum, 2),
        renter_etf_tax_paid=round(renter_tax_end, 2),
        total_rent_unrecoverable=round(total_rent_unrec, 2),
    )

    return DeterministicResult(
        basis=basis,  # type: ignore[arg-type]
        breakeven_year=breakeven,
        buy_final_wealth=round(buy_final, 2),
        rent_final_wealth=round(rent_final, 2),
        net_wealth_advantage=round(advantage, 2),
        recommended_verdict=verdict,  # type: ignore[arg-type]
        ledger=ledger,
        unrecoverable_costs=unrecoverable,
    )


def run_deterministic_simulation(
    req: SimulationRequest,
) -> tuple[AffordabilityMetrics, DeterministicResult, DeterministicResult]:
    """Run vectorized deterministic simulation returning affordability + nominal + real."""
    horizon_months = req.horizon_years * 12
    months = np.arange(horizon_months + 1, dtype=np.float64)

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

    g_home_m = (1.0 + req.home_appreciation / 100.0) ** (1.0 / 12.0) - 1.0
    g_rent_m = (1.0 + req.rent_growth / 100.0) ** (1.0 / 12.0) - 1.0
    r_etf_m = (1.0 + req.etf_return / 100.0) ** (1.0 / 12.0) - 1.0
    cpi_m = (1.0 + req.cpi_inflation / 100.0) ** (1.0 / 12.0) - 1.0

    home_value = req.purchase_price * (1.0 + g_home_m) ** months
    deflator = (1.0 + cpi_m) ** months

    maint = np.zeros(horizon_months + 1, dtype=np.float64)
    prop_tax = np.zeros(horizon_months + 1, dtype=np.float64)
    maint[1:] = home_value[:-1] * (req.maintenance_pct / 100.0) / 12.0
    prop_tax[1:] = home_value[:-1] * (req.property_tax_pct / 100.0) / 12.0

    owner_outflow = mortgage.payments + maint + prop_tax

    rent = np.zeros(horizon_months + 1, dtype=np.float64)
    rent[1:] = req.monthly_rent * (1.0 + g_rent_m) ** (months[1:] - 1.0)

    cash_diff = owner_outflow - rent
    renter_contrib = np.maximum(0.0, cash_diff)
    buyer_contrib = np.maximum(0.0, -cash_diff)

    etf_factors = np.full(horizon_months, 1.0 + r_etf_m, dtype=np.float64)
    _, renter_etf_after_tax, renter_etf_tax = compound_etf_after_tax(
        initial_capital=initial_buy_cash,
        monthly_contributions=renter_contrib,
        monthly_return_factors=etf_factors,
        cap_gains_tax_pct=req.etf_cap_gains_tax_pct,
    )
    _, buyer_side_etf_after_tax, buyer_etf_tax = compound_etf_after_tax(
        initial_capital=0.0,
        monthly_contributions=buyer_contrib,
        monthly_return_factors=etf_factors,
        cap_gains_tax_pct=req.etf_cap_gains_tax_pct,
    )

    selling_cost = home_value * (req.selling_costs_pct / 100.0)
    buy_wealth_nom = home_value - mortgage.balance - selling_cost + buyer_side_etf_after_tax
    rent_wealth_nom = renter_etf_after_tax

    affordability = compute_affordability_metrics(req, mortgage.monthly_payment)

    nominal_res = _build_deterministic_result(
        basis="nominal",
        horizon_years=req.horizon_years,
        deflator=np.ones_like(deflator),
        home_value=home_value,
        mortgage=mortgage,
        maint=maint,
        prop_tax=prop_tax,
        owner_outflow=owner_outflow,
        rent=rent,
        upfront_closing_costs=upfront_closing_costs,
        selling_cost=selling_cost,
        buy_wealth_nom=buy_wealth_nom,
        rent_wealth_nom=rent_wealth_nom,
        buyer_etf_tax_nom=buyer_etf_tax,
        renter_etf_tax_nom=renter_etf_tax,
    )

    real_res = _build_deterministic_result(
        basis="real",
        horizon_years=req.horizon_years,
        deflator=deflator,
        home_value=home_value,
        mortgage=mortgage,
        maint=maint,
        prop_tax=prop_tax,
        owner_outflow=owner_outflow,
        rent=rent,
        upfront_closing_costs=upfront_closing_costs,
        selling_cost=selling_cost,
        buy_wealth_nom=buy_wealth_nom,
        rent_wealth_nom=rent_wealth_nom,
        buyer_etf_tax_nom=buyer_etf_tax,
        renter_etf_tax_nom=renter_etf_tax,
    )

    return affordability, nominal_res, real_res
