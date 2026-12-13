import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function MethodologyModal({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="methodology-title"
    >
      <div
        className="max-w-2xl w-full max-h-[85vh] overflow-y-auto bg-[#FFFFFF] dark:bg-[#161920] border border-[#E2E0D8] dark:border-[#262A34] rounded-lg shadow-2xl p-6 space-y-5 text-sm text-[#18181B] dark:text-[#F3F4F6]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E0D8] dark:border-[#262A34] pb-3">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#52525B] dark:text-[#9CA3AF]">
              Quantitative Documentation
            </span>
            <h2 id="methodology-title" className="text-lg font-semibold mt-0.5">
              Financial Engine &amp; Econometric Methodology
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close methodology modal"
            className="p-1.5 rounded-md border border-[#E2E0D8] dark:border-[#262A34] hover:bg-[#FAF9F6] dark:hover:bg-[#1F242E] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 text-xs sm:text-sm leading-relaxed text-[#52525B] dark:text-[#9CA3AF]">
          <section className="space-y-1">
            <h3 className="font-semibold text-[#18181B] dark:text-[#F3F4F6]">
              1. Monthly Fixed-Rate Amortization
            </h3>
            <p>
              Mortgage cash flows are computed month-by-month using the exact annuity formula{' '}
              <code className="font-mono text-xs px-1 py-0.5 rounded bg-[#FAF9F6] dark:bg-[#0F1115] border border-[#E2E0D8] dark:border-[#262A34]">
                PMT = L · r(1+r)^n / ((1+r)^n - 1)
              </code>
              . Each month separates principal repayment (equity accumulation) from interest expense
              (unrecoverable cost), cleanly handling 0% interest and 100% down-payment edge cases.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-semibold text-[#18181B] dark:text-[#F3F4F6]">
              2. Opportunity Cost &amp; Symmetric ETF Reinvestment
            </h3>
            <p>
              To preserve strict cash-flow parity, the renter invests the buyer&apos;s upfront
              down payment plus closing/notary taxes into a global equity ETF at{' '}
              <span className="font-mono">t = 0</span>. Each month, whichever household faces a
              lower cash outflow invests the exact monthly surplus into the ETF portfolio. At the
              holding horizon, ETF gains above cost basis are taxed at the configured capital gains
              rate, while property equity nets out selling brokerage fees.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-semibold text-[#18181B] dark:text-[#F3F4F6]">
              3. Implied Poterba User Cost of Housing
            </h3>
            <p>
              Following Poterba (1984), the annual economic cost of owning a home as a percentage
              of property value is{' '}
              <code className="font-mono text-xs px-1 py-0.5 rounded bg-[#FAF9F6] dark:bg-[#0F1115] border border-[#E2E0D8] dark:border-[#262A34]">
                u = [LTV·r_m + (1-LTV)·r_etf] + τ_prop + m + (c_buy+c_sell)/H - g_home
              </code>
              . Comparing <span className="font-mono">u · Price / 12</span> against initial monthly
              rent provides an instant equilibrium benchmark.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-semibold text-[#18181B] dark:text-[#F3F4F6]">
              4. Cholesky-Correlated Monte Carlo Bands
            </h3>
            <p>
              The stochastic engine simulates <span className="font-mono">N = 1,000</span> joint
              monthly paths for home appreciation (<span className="font-mono">σ = 5.5%</span>),
              rent inflation (<span className="font-mono">σ = 2.5%</span>), and equity ETF returns
              (<span className="font-mono">σ = 16.0%</span>) correlated via Cholesky decomposition (
              <span className="font-mono">ρ_home,rent = 0.35</span>,{' '}
              <span className="font-mono">ρ_home,etf = 0.25</span>,{' '}
              <span className="font-mono">ρ_rent,etf = 0.15</span>). Shaded fan areas display the
              10th–90th percentile wealth confidence interval.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-semibold text-[#18181B] dark:text-[#F3F4F6]">
              5. Non-Financial Mobility &amp; Concentration Trade-offs
            </h3>
            <p>
              Quantitative net-worth models omit career mobility flexibility, idiosyncratic
              single-asset concentration risk in local real estate, forced savings discipline of
              mortgage amortization, and the utility value of tenure security and customization.
              Always weigh short horizons (&lt;5 years) against transaction friction.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
