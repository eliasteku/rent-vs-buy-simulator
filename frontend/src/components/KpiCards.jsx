import React from 'react';
import {
  formatBreakeven,
  formatCompactEuro,
  formatEuro,
  formatPercent,
} from '../utils/formatters';

export default function KpiCards({ simulation }) {
  if (!simulation) return null;

  const { active, affordability, monte_carlo, horizon_years, real_terms } = simulation;
  const verdict = active.recommended_verdict;
  const probBuy = monte_carlo.prob_buy_wins;
  const netAdv = active.net_wealth_advantage;

  const verdictBadgeClass =
    verdict === 'Buy'
      ? 'bg-[#1E3A8A]/10 text-[#1E3A8A] border-[#1E3A8A]/25 dark:bg-[#60A5FA]/15 dark:text-[#60A5FA] dark:border-[#60A5FA]/30'
      : verdict === 'Rent'
        ? 'bg-[#C2410C]/10 text-[#C2410C] border-[#C2410C]/25 dark:bg-[#FB923C]/15 dark:text-[#FB923C] dark:border-[#FB923C]/30'
        : 'bg-zinc-200 text-zinc-800 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700';

  const advantageColor =
    netAdv >= 0
      ? 'text-[#1E3A8A] dark:text-[#60A5FA]'
      : 'text-[#C2410C] dark:text-[#FB923C]';

  const buyBurden = affordability.buy_affordability_ratio_pct;
  const rentBurden = affordability.rent_affordability_ratio_pct;
  const burdenWarning = buyBurden > 35;

  return (
    <section
      aria-label="Key Performance Indicators"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
    >
      {/* Card 1: Verdict & Monte Carlo Win Probability */}
      <article className="bg-[#FFFFFF] dark:bg-[#161920] border border-[#E2E0D8] dark:border-[#262A34] rounded-lg p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#52525B] dark:text-[#9CA3AF]">
            Verdict &amp; Win Prob.
          </span>
          <span className={`px-2 py-0.5 text-xs font-semibold rounded border ${verdictBadgeClass}`}>
            {verdict === 'Buy' ? 'Buy Favored' : verdict === 'Rent' ? 'Rent Favored' : 'Neutral'}
          </span>
        </div>

        <div className="mt-3">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums tracking-tight text-[#18181B] dark:text-[#F3F4F6]">
              {formatPercent(probBuy, 1)}
            </span>
            <span className="text-xs text-[#52525B] dark:text-[#9CA3AF]">
              Buy wins ({monte_carlo.runs.toLocaleString()} MC paths)
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-[#C2410C]/25 dark:bg-[#FB923C]/25 overflow-hidden">
            <div
              className="h-full bg-[#1E3A8A] dark:bg-[#60A5FA] transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, probBuy))}%` }}
            />
          </div>
        </div>
      </article>

      {/* Card 2: Breakeven Horizon & Poterba User Cost */}
      <article className="bg-[#FFFFFF] dark:bg-[#161920] border border-[#E2E0D8] dark:border-[#262A34] rounded-lg p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#52525B] dark:text-[#9CA3AF]">
            Breakeven Horizon
          </span>
          <span className="text-[11px] font-mono text-[#52525B] dark:text-[#9CA3AF]">
            {horizon_years}y Target
          </span>
        </div>

        <div className="mt-3">
          <div className="text-2xl font-semibold tabular-nums tracking-tight text-[#18181B] dark:text-[#F3F4F6]">
            {formatBreakeven(active.breakeven_year, horizon_years)}
          </div>
          <p className="mt-1.5 text-xs text-[#52525B] dark:text-[#9CA3AF] tabular-nums">
            Poterba User Cost:{' '}
            <span className="font-medium text-[#18181B] dark:text-[#F3F4F6]">
              {formatPercent(affordability.poterba_user_cost_pct, 2)}/yr
            </span>{' '}
            ({formatEuro(affordability.implied_monthly_user_cost_eur)}/mo)
          </p>
        </div>
      </article>

      {/* Card 3: Net Wealth Advantage at Horizon */}
      <article className="bg-[#FFFFFF] dark:bg-[#161920] border border-[#E2E0D8] dark:border-[#262A34] rounded-lg p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#52525B] dark:text-[#9CA3AF]">
            Net Wealth Advantage
          </span>
          <span className="text-[11px] font-mono text-[#52525B] dark:text-[#9CA3AF]">
            {real_terms ? 'REAL €' : 'NOMINAL €'}
          </span>
        </div>

        <div className="mt-3">
          <div className={`text-2xl font-semibold tabular-nums tracking-tight ${advantageColor}`}>
            {formatEuro(netAdv, { signed: true })}
          </div>
          <p className="mt-1.5 text-xs text-[#52525B] dark:text-[#9CA3AF] tabular-nums">
            Buy {formatCompactEuro(active.buy_final_wealth)} vs Rent{' '}
            {formatCompactEuro(active.rent_final_wealth)}
          </p>
        </div>
      </article>

      {/* Card 4: Monthly Housing Burden */}
      <article className="bg-[#FFFFFF] dark:bg-[#161920] border border-[#E2E0D8] dark:border-[#262A34] rounded-lg p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#52525B] dark:text-[#9CA3AF]">
            Monthly Burden (Yr 1)
          </span>
          <span
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
              burdenWarning
                ? 'border-amber-500/40 text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/40'
                : 'border-emerald-500/30 text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/40'
            }`}
          >
            {burdenWarning ? '>35% STRETCHED' : 'AFFORDABLE'}
          </span>
        </div>

        <div className="mt-3">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums tracking-tight text-[#18181B] dark:text-[#F3F4F6]">
              {formatPercent(buyBurden, 1)}
            </span>
            <span className="text-xs text-[#52525B] dark:text-[#9CA3AF] tabular-nums">
              Buy ({formatEuro(affordability.initial_monthly_buy_cost)}/mo)
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[#52525B] dark:text-[#9CA3AF] tabular-nums">
            Rent burden: {formatPercent(rentBurden, 1)} (
            {formatEuro(affordability.initial_monthly_rent)}/mo)
          </p>
        </div>
      </article>
    </section>
  );
}
