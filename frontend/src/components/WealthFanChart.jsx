import React, { useMemo } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCompactEuro, formatEuro } from '../utils/formatters';

function FanTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="bg-[#FFFFFF] dark:bg-[#161920] border border-[#E2E0D8] dark:border-[#262A34] rounded-md p-3 shadow-lg text-xs space-y-2 min-w-[230px]">
      <div className="font-mono text-[11px] uppercase tracking-wider text-[#52525B] dark:text-[#9CA3AF] border-b border-[#E2E0D8] dark:border-[#262A34] pb-1">
        Year {label} Net Wealth
      </div>
      <div className="space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="font-medium text-[#1E3A8A] dark:text-[#60A5FA]">Buy Median (p50)</span>
          <span className="font-mono font-semibold text-[#18181B] dark:text-[#F3F4F6]">
            {formatEuro(row.buy_p50)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 text-[11px] text-[#52525B] dark:text-[#9CA3AF]">
          <span>Buy p10 – p90</span>
          <span className="font-mono">
            {formatCompactEuro(row.buy_p10)} – {formatCompactEuro(row.buy_p90)}
          </span>
        </div>
      </div>

      <div className="space-y-1 tabular-nums pt-1 border-t border-[#E2E0D8] dark:border-[#262A34]">
        <div className="flex items-center justify-between gap-4">
          <span className="font-medium text-[#C2410C] dark:text-[#FB923C]">Rent Median (p50)</span>
          <span className="font-mono font-semibold text-[#18181B] dark:text-[#F3F4F6]">
            {formatEuro(row.rent_p50)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 text-[11px] text-[#52525B] dark:text-[#9CA3AF]">
          <span>Rent p10 – p90</span>
          <span className="font-mono">
            {formatCompactEuro(row.rent_p10)} – {formatCompactEuro(row.rent_p90)}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function WealthFanChart({ simulation, theme }) {
  const isDark = theme === 'dark';
  const buyStroke = isDark ? '#60A5FA' : '#1E3A8A';
  const rentStroke = isDark ? '#FB923C' : '#C2410C';
  const gridColor = isDark ? '#262A34' : '#E2E0D8';
  const axisColor = isDark ? '#9CA3AF' : '#52525B';

  const mc = simulation?.monte_carlo?.active;
  const breakevenYear = simulation?.active?.breakeven_year;
  const realTerms = simulation?.real_terms;

  const chartData = useMemo(() => {
    if (!mc) return [];
    return mc.years.map((year, idx) => ({
      year,
      buy_p10: mc.buy_p10[idx],
      buy_p50: mc.buy_p50[idx],
      buy_p90: mc.buy_p90[idx],
      buyBand: [mc.buy_p10[idx], mc.buy_p90[idx]],
      rent_p10: mc.rent_p10[idx],
      rent_p50: mc.rent_p50[idx],
      rent_p90: mc.rent_p90[idx],
      rentBand: [mc.rent_p10[idx], mc.rent_p90[idx]],
    }));
  }, [mc]);

  if (!mc) return null;

  const roundedBreakeven =
    breakevenYear !== null && breakevenYear !== undefined
      ? Math.round(breakevenYear)
      : null;

  return (
    <section className="bg-[#FFFFFF] dark:bg-[#161920] border border-[#E2E0D8] dark:border-[#262A34] rounded-lg p-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#52525B] dark:text-[#9CA3AF]">
            Monte Carlo Wealth Distribution ({simulation.monte_carlo.runs.toLocaleString()} Runs ·{' '}
            {realTerms ? 'Real CPI-Adjusted' : 'Nominal'})
          </span>
          <h2 className="text-base font-semibold text-[#18181B] dark:text-[#F3F4F6] mt-0.5">
            Net Wealth Trajectory: Median (p50) &amp; p10–p90 Confidence Bands
          </h2>
        </div>

        {/* Custom Editorial Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span
              className="w-3 h-0.5 inline-block"
              style={{ backgroundColor: buyStroke }}
            />
            <span
              className="w-2.5 h-2.5 rounded-sm inline-block opacity-25"
              style={{ backgroundColor: buyStroke }}
            />
            <span className="text-[#18181B] dark:text-[#F3F4F6] font-medium">
              Buy Net Equity
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className="w-3 h-0.5 inline-block"
              style={{ backgroundColor: rentStroke }}
            />
            <span
              className="w-2.5 h-2.5 rounded-sm inline-block opacity-25"
              style={{ backgroundColor: rentStroke }}
            />
            <span className="text-[#18181B] dark:text-[#F3F4F6] font-medium">
              Rent + ETF Portfolio
            </span>
          </div>
        </div>
      </div>

      <div className="h-[340px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 12, right: 16, left: 6, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            <XAxis
              dataKey="year"
              tickFormatter={(v) => `Y${v}`}
              stroke={axisColor}
              tick={{ fontSize: 11, fill: axisColor }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => formatCompactEuro(v)}
              stroke={axisColor}
              tick={{ fontSize: 11, fill: axisColor }}
              tickLine={false}
              axisLine={false}
              width={66}
            />
            <Tooltip content={<FanTooltip />} />

            {/* p10-p90 Shaded Confidence Bands */}
            <Area
              type="monotone"
              dataKey="rentBand"
              stroke="none"
              fill={rentStroke}
              fillOpacity={isDark ? 0.16 : 0.13}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="buyBand"
              stroke="none"
              fill={buyStroke}
              fillOpacity={isDark ? 0.18 : 0.14}
              isAnimationActive={false}
            />

            {/* Median (p50) Lines */}
            <Line
              type="monotone"
              dataKey="rent_p50"
              stroke={rentStroke}
              strokeWidth={2.4}
              dot={false}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="buy_p50"
              stroke={buyStroke}
              strokeWidth={2.4}
              dot={false}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />

            {/* Vertical Breakeven Reference Line */}
            {roundedBreakeven !== null && roundedBreakeven <= simulation.horizon_years && (
              <ReferenceLine
                x={roundedBreakeven}
                stroke={isDark ? '#E5E7EB' : '#18181B'}
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: `Breakeven (${breakevenYear.toFixed(1)}y)`,
                  position: 'insideTopRight',
                  fill: isDark ? '#F3F4F6' : '#18181B',
                  fontSize: 11,
                  fontFamily: 'JetBrains Mono, monospace',
                }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
