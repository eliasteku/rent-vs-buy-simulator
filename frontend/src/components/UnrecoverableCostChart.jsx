import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCompactEuro, formatEuro } from '../utils/formatters';

function SunkTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  const total = payload.reduce((acc, item) => acc + (Number(item.value) || 0), 0);

  return (
    <div className="bg-[#FFFFFF] dark:bg-[#161920] border border-[#E2E0D8] dark:border-[#262A34] rounded-md p-3 shadow-lg text-xs space-y-1.5 min-w-[210px]">
      <div className="font-mono text-[11px] uppercase tracking-wider text-[#52525B] dark:text-[#9CA3AF] border-b border-[#E2E0D8] dark:border-[#262A34] pb-1">
        {label}
      </div>
      {payload
        .filter((entry) => Number(entry.value) > 0)
        .map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4 tabular-nums">
            <span className="flex items-center gap-1.5 text-[#18181B] dark:text-[#F3F4F6]">
              <span
                className="w-2 h-2 rounded-sm inline-block"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-medium">{formatEuro(entry.value)}</span>
          </div>
        ))}
      <div className="pt-1 border-t border-[#E2E0D8] dark:border-[#262A34] flex items-center justify-between font-semibold tabular-nums">
        <span>Total Sunk</span>
        <span className="font-mono">{formatEuro(total)}</span>
      </div>
    </div>
  );
}

export default function UnrecoverableCostChart({ simulation, theme }) {
  const unrec = simulation?.active?.unrecoverable_costs;
  if (!unrec) return null;

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#262A34' : '#E2E0D8';
  const axisColor = isDark ? '#9CA3AF' : '#52525B';

  const data = [
    {
      strategy: 'Buy Strategy',
      'Mortgage Interest': unrec.mortgage_interest_paid,
      'Property Taxes': unrec.property_taxes_paid,
      Maintenance: unrec.maintenance_paid,
      'Closing & Selling': unrec.transaction_costs_paid,
      'Rent Paid': 0,
      'ETF Gains Tax': unrec.buyer_etf_tax_paid,
    },
    {
      strategy: 'Rent Strategy',
      'Mortgage Interest': 0,
      'Property Taxes': 0,
      Maintenance: 0,
      'Closing & Selling': 0,
      'Rent Paid': unrec.total_rent_paid,
      'ETF Gains Tax': unrec.renter_etf_tax_paid,
    },
  ];

  return (
    <section className="bg-[#FFFFFF] dark:bg-[#161920] border border-[#E2E0D8] dark:border-[#262A34] rounded-lg p-5 flex flex-col justify-between">
      <div>
        <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#52525B] dark:text-[#9CA3AF]">
          Cumulative Sunk Costs ({simulation.horizon_years}y)
        </span>
        <h2 className="text-base font-semibold text-[#18181B] dark:text-[#F3F4F6] mt-0.5 mb-4">
          Unrecoverable Outflows Breakdown
        </h2>
      </div>

      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 4 }} barSize={58}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            <XAxis
              dataKey="strategy"
              stroke={axisColor}
              tick={{ fontSize: 12, fill: axisColor }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => formatCompactEuro(v)}
              stroke={axisColor}
              tick={{ fontSize: 11, fill: axisColor }}
              tickLine={false}
              axisLine={false}
              width={60}
            />
            <Tooltip content={<SunkTooltip />} />
            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
            <Bar
              dataKey="Mortgage Interest"
              stackId="sunk"
              fill={isDark ? '#60A5FA' : '#1E3A8A'}
              isAnimationActive={false}
            />
            <Bar
              dataKey="Closing & Selling"
              stackId="sunk"
              fill={isDark ? '#3B82F6' : '#3B82F6'}
              isAnimationActive={false}
            />
            <Bar
              dataKey="Maintenance"
              stackId="sunk"
              fill={isDark ? '#93C5FD' : '#64748B'}
              isAnimationActive={false}
            />
            <Bar
              dataKey="Property Taxes"
              stackId="sunk"
              fill={isDark ? '#CBD5E1' : '#94A3B8'}
              isAnimationActive={false}
            />
            <Bar
              dataKey="Rent Paid"
              stackId="sunk"
              fill={isDark ? '#FB923C' : '#C2410C'}
              isAnimationActive={false}
            />
            <Bar
              dataKey="ETF Gains Tax"
              stackId="sunk"
              fill={isDark ? '#FDBA74' : '#EA580C'}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 pt-3 border-t border-[#E2E0D8] dark:border-[#262A34] grid grid-cols-2 gap-3 text-xs tabular-nums">
        <div>
          <span className="text-[#52525B] dark:text-[#9CA3AF]">Buy Unrecoverable</span>
          <div className="font-mono font-semibold text-[#1E3A8A] dark:text-[#60A5FA] mt-0.5">
            {formatEuro(unrec.total_buy_unrecoverable)}
          </div>
        </div>
        <div>
          <span className="text-[#52525B] dark:text-[#9CA3AF]">Rent Unrecoverable</span>
          <div className="font-mono font-semibold text-[#C2410C] dark:text-[#FB923C] mt-0.5">
            {formatEuro(unrec.total_rent_unrecoverable)}
          </div>
        </div>
      </div>
    </section>
  );
}
