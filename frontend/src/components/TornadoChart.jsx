import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCompactEuro, formatEuro, formatPercent } from '../utils/formatters';

function TornadoTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="bg-[#FFFFFF] dark:bg-[#161920] border border-[#E2E0D8] dark:border-[#262A34] rounded-md p-3 shadow-lg text-xs space-y-1.5 min-w-[235px]">
      <div className="font-mono text-[11px] uppercase tracking-wider text-[#52525B] dark:text-[#9CA3AF] border-b border-[#E2E0D8] dark:border-[#262A34] pb-1">
        {row.label} (Base: {formatPercent(row.base_value, 2)})
      </div>
      <div className="flex items-center justify-between gap-4 tabular-nums">
        <span className="text-[#52525B] dark:text-[#9CA3AF]">
          -1 pp ({formatPercent(row.low_param, 2)})
        </span>
        <span
          className={`font-mono font-semibold ${
            row.delta_low >= 0
              ? 'text-[#1E3A8A] dark:text-[#60A5FA]'
              : 'text-[#C2410C] dark:text-[#FB923C]'
          }`}
        >
          {formatEuro(row.delta_low, { signed: true })}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 tabular-nums">
        <span className="text-[#52525B] dark:text-[#9CA3AF]">
          +1 pp ({formatPercent(row.high_param, 2)})
        </span>
        <span
          className={`font-mono font-semibold ${
            row.delta_high >= 0
              ? 'text-[#1E3A8A] dark:text-[#60A5FA]'
              : 'text-[#C2410C] dark:text-[#FB923C]'
          }`}
        >
          {formatEuro(row.delta_high, { signed: true })}
        </span>
      </div>
      <div className="pt-1 border-t border-[#E2E0D8] dark:border-[#262A34] flex items-center justify-between tabular-nums">
        <span className="text-[#52525B] dark:text-[#9CA3AF]">Total Swing</span>
        <span className="font-mono font-semibold text-[#18181B] dark:text-[#F3F4F6]">
          {formatEuro(row.impact_spread)}
        </span>
      </div>
    </div>
  );
}

export default function TornadoChart({ simulation, theme }) {
  const sensitivity = simulation?.sensitivity;
  if (!sensitivity || sensitivity.length === 0) return null;

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#262A34' : '#E2E0D8';
  const axisColor = isDark ? '#9CA3AF' : '#52525B';
  const posColor = isDark ? '#60A5FA' : '#1E3A8A';
  const negColor = isDark ? '#FB923C' : '#C2410C';

  // Transform so each row exposes negativeDelta (<=0) and positiveDelta (>=0)
  const data = sensitivity.map((bar) => ({
    ...bar,
    negImpact: Math.min(bar.delta_low, bar.delta_high, 0),
    posImpact: Math.max(bar.delta_low, bar.delta_high, 0),
  }));

  return (
    <section className="bg-[#FFFFFF] dark:bg-[#161920] border border-[#E2E0D8] dark:border-[#262A34] rounded-lg p-5 flex flex-col justify-between">
      <div>
        <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#52525B] dark:text-[#9CA3AF]">
          One-at-a-Time Sensitivity (±1.0 pp)
        </span>
        <h2 className="text-base font-semibold text-[#18181B] dark:text-[#F3F4F6] mt-0.5 mb-4">
          Tornado Impact on Buy Net Wealth Advantage
        </h2>
      </div>

      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 6, right: 16, left: 10, bottom: 4 }}
            stackOffset="sign"
            barSize={22}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
            <XAxis
              type="number"
              tickFormatter={(v) => formatCompactEuro(v, { signed: true })}
              stroke={axisColor}
              tick={{ fontSize: 11, fill: axisColor }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={136}
              stroke={axisColor}
              tick={{ fontSize: 11, fill: axisColor }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<TornadoTooltip />} />
            <ReferenceLine x={0} stroke={isDark ? '#6B7280' : '#52525B'} strokeWidth={1.2} />
            <Bar dataKey="negImpact" stackId="tornado" fill={negColor} isAnimationActive={false} />
            <Bar dataKey="posImpact" stackId="tornado" fill={posColor} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 pt-3 border-t border-[#E2E0D8] dark:border-[#262A34] flex flex-wrap items-center justify-between gap-2 text-xs text-[#52525B] dark:text-[#9CA3AF]">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: posColor }} />
          Helps Buy Advantage
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: negColor }} />
          Helps Rent Advantage
        </span>
      </div>
    </section>
  );
}
