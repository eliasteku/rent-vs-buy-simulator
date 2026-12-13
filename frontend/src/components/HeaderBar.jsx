import React from 'react';
import { BookOpen, RefreshCw, Sun, Moon, Landmark } from 'lucide-react';
import { formatPercent } from '../utils/formatters';

export default function HeaderBar({
  benchmarks,
  benchmarksLoading,
  onRefreshBenchmarks,
  onApplyBenchmarks,
  realTerms,
  onToggleRealTerms,
  theme,
  onToggleTheme,
  onOpenMethodology,
}) {
  const sourceLabel =
    benchmarks?.source === 'live'
      ? 'LIVE ECB / EUROSTAT'
      : benchmarks?.source === 'cached'
        ? 'CACHED 24H'
        : 'BASELINE FALLBACK';

  const sourceDotColor =
    benchmarks?.source === 'live'
      ? 'bg-emerald-600 dark:bg-emerald-400'
      : benchmarks?.source === 'cached'
        ? 'bg-sky-600 dark:bg-sky-400'
        : 'bg-amber-600 dark:bg-amber-400';

  return (
    <header className="border-b border-[#E2E0D8] dark:border-[#262A34] bg-[#FFFFFF]/90 dark:bg-[#161920]/95 backdrop-blur-sm sticky top-0 z-30">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Brand & Masthead */}
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#52525B] dark:text-[#9CA3AF]">
              <span>Euro-Area Housing Research</span>
              <span aria-hidden="true">·</span>
              <span>Deterministic &amp; Stochastic Engine</span>
            </div>
            <h1 className="mt-0.5 text-lg sm:text-xl font-semibold tracking-tight text-[#18181B] dark:text-[#F3F4F6]">
              Smart Rent-vs-Buy &amp; Housing Affordability Simulator
            </h1>
          </div>

          {/* Right controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* ECB / Eurostat Benchmark Badge */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-[#E2E0D8] dark:border-[#262A34] bg-[#FAF9F6] dark:bg-[#0F1115] text-xs">
              <Landmark className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#60A5FA] shrink-0" />
              <div className="flex items-center gap-1.5">
                <span className={`w-1.5 h-1.5 rounded-full ${sourceDotColor}`} />
                <span className="font-mono text-[10px] tracking-wider text-[#52525B] dark:text-[#9CA3AF]">
                  {sourceLabel}
                </span>
              </div>
              {benchmarks && (
                <span className="font-mono tabular-nums text-[#18181B] dark:text-[#F3F4F6] border-l border-[#E2E0D8] dark:border-[#262A34] pl-2">
                  MIR {formatPercent(benchmarks.mortgage_rate, 2)} · HPI{' '}
                  {formatPercent(benchmarks.home_appreciation, 1)}
                </span>
              )}
              <button
                type="button"
                onClick={onApplyBenchmarks}
                disabled={!benchmarks}
                title="Apply Euro-area benchmark rates to sliders"
                className="ml-1 px-1.5 py-0.5 text-[10px] font-medium rounded border border-[#E2E0D8] dark:border-[#262A34] bg-white dark:bg-[#161920] hover:border-[#1E3A8A] dark:hover:border-[#60A5FA] text-[#1E3A8A] dark:text-[#60A5FA] transition-colors disabled:opacity-40"
              >
                Apply
              </button>
              <button
                type="button"
                onClick={onRefreshBenchmarks}
                disabled={benchmarksLoading}
                title="Refresh ECB / Eurostat benchmarks"
                aria-label="Refresh benchmarks"
                className="p-0.5 text-[#52525B] dark:text-[#9CA3AF] hover:text-[#18181B] dark:hover:text-[#F3F4F6] transition-colors disabled:opacity-40"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${benchmarksLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Nominal vs Real Toggle */}
            <div
              role="group"
              aria-label="Valuation basis"
              className="inline-flex rounded-md border border-[#E2E0D8] dark:border-[#262A34] bg-[#FAF9F6] dark:bg-[#0F1115] p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => onToggleRealTerms(false)}
                className={`px-2.5 py-1 rounded-[4px] font-medium transition-colors ${
                  !realTerms
                    ? 'bg-[#18181B] text-white dark:bg-[#F3F4F6] dark:text-[#0F1115]'
                    : 'text-[#52525B] dark:text-[#9CA3AF] hover:text-[#18181B] dark:hover:text-[#F3F4F6]'
                }`}
              >
                Nominal €
              </button>
              <button
                type="button"
                onClick={() => onToggleRealTerms(true)}
                className={`px-2.5 py-1 rounded-[4px] font-medium transition-colors ${
                  realTerms
                    ? 'bg-[#18181B] text-white dark:bg-[#F3F4F6] dark:text-[#0F1115]'
                    : 'text-[#52525B] dark:text-[#9CA3AF] hover:text-[#18181B] dark:hover:text-[#F3F4F6]'
                }`}
              >
                Real (CPI-Adj)
              </button>
            </div>

            {/* Methodology Trigger */}
            <button
              type="button"
              onClick={onOpenMethodology}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#E2E0D8] dark:border-[#262A34] bg-white dark:bg-[#161920] hover:bg-[#FAF9F6] dark:hover:bg-[#1F242E] text-xs font-medium text-[#18181B] dark:text-[#F3F4F6] transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#60A5FA]" />
              <span>Methodology</span>
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="p-2 rounded-md border border-[#E2E0D8] dark:border-[#262A34] bg-white dark:bg-[#161920] hover:bg-[#FAF9F6] dark:hover:bg-[#1F242E] text-[#18181B] dark:text-[#F3F4F6] transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
