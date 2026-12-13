import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Table2 } from 'lucide-react';
import { formatEuro } from '../utils/formatters';

export default function YearLedgerTable({ simulation }) {
  const [expanded, setExpanded] = useState(false);
  const ledger = simulation?.active?.ledger;
  if (!ledger || ledger.length === 0) return null;

  const visibleRows = expanded
    ? ledger
    : ledger.filter(
        (row, idx) =>
          idx === 0 ||
          row.year % 5 === 0 ||
          idx === ledger.length - 1
      );

  const firstPositiveYear = ledger.find((r) => r.net_difference >= 0)?.year ?? null;

  return (
    <section className="bg-[#FFFFFF] dark:bg-[#161920] border border-[#E2E0D8] dark:border-[#262A34] rounded-lg overflow-hidden">
      <div className="px-5 py-4 border-b border-[#E2E0D8] dark:border-[#262A34] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Table2 className="w-4 h-4 text-[#1E3A8A] dark:text-[#60A5FA]" />
          <div>
            <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#52525B] dark:text-[#9CA3AF]">
              Deterministic Annual Ledger ({simulation.real_terms ? 'Real CPI-Adjusted' : 'Nominal'})
            </span>
            <h2 className="text-base font-semibold text-[#18181B] dark:text-[#F3F4F6]">
              Year-by-Year Balance Sheet Comparison
            </h2>
          </div>
        </div>

        {ledger.length > 4 && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#E2E0D8] dark:border-[#262A34] bg-[#FAF9F6] dark:bg-[#0F1115] hover:border-[#1E3A8A] dark:hover:border-[#60A5FA] text-[#18181B] dark:text-[#F3F4F6] transition-colors self-start sm:self-auto"
          >
            {expanded ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Show Milestones Only</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Expand All {ledger.length} Years</span>
              </>
            )}
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#FAF9F6] dark:bg-[#0F1115] border-b border-[#E2E0D8] dark:border-[#262A34] text-[11px] font-mono uppercase tracking-wider text-[#52525B] dark:text-[#9CA3AF]">
              <th className="py-2.5 px-4">Year</th>
              <th className="py-2.5 px-4 text-right">Home Value</th>
              <th className="py-2.5 px-4 text-right">Remaining Mortgage</th>
              <th className="py-2.5 px-4 text-right">Buy Net Equity</th>
              <th className="py-2.5 px-4 text-right">Rent ETF Portfolio</th>
              <th className="py-2.5 px-4 text-right">Net Difference (Buy − Rent)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E0D8] dark:divide-[#262A34] tabular-nums">
            {visibleRows.map((row) => {
              const isFlip = row.year === firstPositiveYear;
              const diffPositive = row.net_difference >= 0;

              return (
                <tr
                  key={row.year}
                  className={`hover:bg-[#FAF9F6]/70 dark:hover:bg-[#1F242E]/50 transition-colors ${
                    isFlip ? 'bg-[#1E3A8A]/[0.04] dark:bg-[#60A5FA]/[0.06]' : ''
                  }`}
                >
                  <td className="py-2.5 px-4 font-mono font-medium text-[#18181B] dark:text-[#F3F4F6]">
                    <div className="flex items-center gap-2">
                      <span>Yr {row.year}</span>
                      {isFlip && (
                        <span className="px-1.5 py-0.5 text-[9px] font-mono uppercase rounded bg-[#1E3A8A]/10 text-[#1E3A8A] dark:bg-[#60A5FA]/20 dark:text-[#60A5FA]">
                          Crossover
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-[#18181B] dark:text-[#F3F4F6]">
                    {formatEuro(row.home_value)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-[#52525B] dark:text-[#9CA3AF]">
                    {formatEuro(row.remaining_mortgage)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-medium text-[#1E3A8A] dark:text-[#60A5FA]">
                    {formatEuro(row.buy_net_equity)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-medium text-[#C2410C] dark:text-[#FB923C]">
                    {formatEuro(row.rent_etf_portfolio)}
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono font-semibold ${
                      diffPositive
                        ? 'text-[#1E3A8A] dark:text-[#60A5FA]'
                        : 'text-[#C2410C] dark:text-[#FB923C]'
                    }`}
                  >
                    {formatEuro(row.net_difference, { signed: true })}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
