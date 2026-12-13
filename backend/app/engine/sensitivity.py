"""One-at-a-time (+/- 1 pp) parameter sensitivity analysis for Tornado chart."""

from __future__ import annotations

from app.engine.amortization import run_deterministic_simulation
from app.models import SensitivityBar, SimulationRequest

SENSITIVITY_SPECS: list[tuple[str, str, float | None]] = [
    ("home_appreciation", "Home Appreciation", None),
    ("etf_return", "Equity ETF Return", None),
    ("mortgage_rate", "Mortgage Interest Rate", 0.0),
    ("rent_growth", "Annual Rent Growth", None),
]


def _evaluate_net_advantage(req: SimulationRequest) -> float:
    """Return deterministic net wealth advantage (Buy - Rent) in active basis."""
    _, nom_res, real_res = run_deterministic_simulation(req)
    active = real_res if req.real_terms else nom_res
    return active.net_wealth_advantage


def run_sensitivity_analysis(
    req: SimulationRequest,
    step_pp: float = 1.0,
) -> list[SensitivityBar]:
    """Perturb key rate drivers +/- 1 percentage point and rank by wealth spread."""
    base_adv = _evaluate_net_advantage(req)
    bars: list[SensitivityBar] = []

    for field_name, label, min_bound in SENSITIVITY_SPECS:
        base_val = float(getattr(req, field_name))
        low_param = base_val - step_pp
        if min_bound is not None:
            low_param = max(min_bound, low_param)
        high_param = base_val + step_pp

        low_req = req.model_copy(update={field_name: low_param})
        high_req = req.model_copy(update={field_name: high_param})

        adv_low = _evaluate_net_advantage(low_req)
        adv_high = _evaluate_net_advantage(high_req)

        bars.append(
            SensitivityBar(
                parameter=field_name,
                label=label,
                unit="pp",
                base_value=round(base_val, 2),
                low_param=round(low_param, 2),
                high_param=round(high_param, 2),
                net_advantage_base=round(base_adv, 2),
                net_advantage_low=round(adv_low, 2),
                net_advantage_high=round(adv_high, 2),
                delta_low=round(adv_low - base_adv, 2),
                delta_high=round(adv_high - base_adv, 2),
                impact_spread=round(abs(adv_high - adv_low), 2),
            )
        )

    bars.sort(key=lambda b: b.impact_spread, reverse=True)
    return bars
