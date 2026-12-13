import React, { useCallback, useEffect, useRef, useState } from 'react';
import { fetchBenchmarks, fetchPresets, runSimulation } from './api/client';
import ControlPanel from './components/ControlPanel';
import HeaderBar from './components/HeaderBar';
import KpiCards from './components/KpiCards';
import MethodologyModal from './components/MethodologyModal';
import TornadoChart from './components/TornadoChart';
import UnrecoverableCostChart from './components/UnrecoverableCostChart';
import WealthFanChart from './components/WealthFanChart';
import YearLedgerTable from './components/YearLedgerTable';
import { applyTheme, getInitialTheme, toggleThemeValue } from './utils/theme';

const DEFAULT_PARAMS = {
  purchase_price: 280000,
  down_payment_pct: 20,
  closing_costs_pct: 4.5,
  selling_costs_pct: 3.0,
  mortgage_rate: 3.4,
  mortgage_term_years: 25,
  maintenance_pct: 1.0,
  property_tax_pct: 0.4,
  monthly_rent: 1050,
  rent_growth: 2.2,
  home_appreciation: 2.3,
  etf_return: 7.0,
  etf_cap_gains_tax_pct: 26.0,
  cpi_inflation: 2.0,
  horizon_years: 15,
  net_monthly_income: 3300,
  real_terms: false,
};

const FALLBACK_PRESETS = [
  {
    id: 'italian-regional',
    name: 'Italian Regional City',
    subtitle: 'Bologna / Turin / Padua mid-market 2-bed apartment',
    params: DEFAULT_PARAMS,
  },
];

export default function App() {
  const [theme, setTheme] = useState(() => getInitialTheme());
  const [presets, setPresets] = useState(FALLBACK_PRESETS);
  const [activePresetId, setActivePresetId] = useState('italian-regional');
  const [params, setParams] = useState(DEFAULT_PARAMS);
  const [benchmarks, setBenchmarks] = useState(null);
  const [benchmarksLoading, setBenchmarksLoading] = useState(false);
  const [simulation, setSimulation] = useState(null);
  const [simLoading, setSimLoading] = useState(true);
  const [error, setError] = useState(null);
  const [methodologyOpen, setMethodologyOpen] = useState(false);

  const debounceRef = useRef(null);
  const requestSeqRef = useRef(0);

  // Sync Tailwind dark class on mount and theme change
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Load presets & Euro-area benchmarks on mount
  useEffect(() => {
    let cancelled = false;
    fetchPresets()
      .then((list) => {
        if (!cancelled && Array.isArray(list) && list.length > 0) {
          setPresets(list);
          setActivePresetId(list[0].id);
          setParams((prev) => ({ ...list[0].params, real_terms: prev.real_terms }));
        }
      })
      .catch(() => {
        // Keep fallback preset silently
      });

    setBenchmarksLoading(true);
    fetchBenchmarks(false)
      .then((bm) => {
        if (!cancelled) setBenchmarks(bm);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setBenchmarksLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const executeSimulation = useCallback((nextParams) => {
    const seq = ++requestSeqRef.current;
    setSimLoading(true);
    runSimulation(nextParams)
      .then((res) => {
        if (seq === requestSeqRef.current) {
          setSimulation(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (seq === requestSeqRef.current) {
          setError(err.message || 'Failed to run simulation');
        }
      })
      .finally(() => {
        if (seq === requestSeqRef.current) {
          setSimLoading(false);
        }
      });
  }, []);

  // Debounced simulation trigger whenever params change
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    debounceRef.current = setTimeout(() => {
      executeSimulation(params);
    }, 120);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [params, executeSimulation]);

  const handleSelectPreset = (preset) => {
    setActivePresetId(preset.id);
    setParams((prev) => ({
      ...preset.params,
      real_terms: prev.real_terms,
    }));
  };

  const handleChangeParam = (key, value) => {
    setActivePresetId(null);
    setParams((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleToggleRealTerms = (isReal) => {
    setParams((prev) => ({
      ...prev,
      real_terms: isReal,
    }));
  };

  const handleRefreshBenchmarks = () => {
    setBenchmarksLoading(true);
    fetchBenchmarks(true)
      .then((bm) => setBenchmarks(bm))
      .catch(() => {})
      .finally(() => setBenchmarksLoading(false));
  };

  const handleApplyBenchmarks = () => {
    if (!benchmarks) return;
    setActivePresetId(null);
    setParams((prev) => ({
      ...prev,
      mortgage_rate: benchmarks.mortgage_rate,
      home_appreciation: benchmarks.home_appreciation,
      rent_growth: benchmarks.rent_inflation,
      etf_return: benchmarks.etf_return,
      cpi_inflation: benchmarks.cpi_inflation,
    }));
  };

  const handleToggleTheme = () => {
    setTheme((prev) => toggleThemeValue(prev));
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#18181B] dark:bg-[#0F1115] dark:text-[#F3F4F6] transition-colors">
      <HeaderBar
        benchmarks={benchmarks}
        benchmarksLoading={benchmarksLoading}
        onRefreshBenchmarks={handleRefreshBenchmarks}
        onApplyBenchmarks={handleApplyBenchmarks}
        realTerms={params.real_terms}
        onToggleRealTerms={handleToggleRealTerms}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenMethodology={() => setMethodologyOpen(true)}
      />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {error && (
          <div
            role="alert"
            className="mb-5 px-4 py-3 rounded-md border border-[#C2410C]/40 bg-[#C2410C]/10 text-xs text-[#C2410C] dark:text-[#FB923C]"
          >
            Simulation engine error: {error}. Ensure the FastAPI backend is running on port 8000.
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Parameter Rail */}
          <div className="lg:col-span-4 xl:col-span-3">
            <ControlPanel
              params={params}
              presets={presets}
              activePresetId={activePresetId}
              onSelectPreset={handleSelectPreset}
              onChangeParam={handleChangeParam}
            />
          </div>

          {/* Right Analytical Canvas */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-5">
            {simLoading && !simulation ? (
              <div className="bg-[#FFFFFF] dark:bg-[#161920] border border-[#E2E0D8] dark:border-[#262A34] rounded-lg p-12 text-center text-sm text-[#52525B] dark:text-[#9CA3AF]">
                Running 1,000 Cholesky-correlated Monte Carlo simulations...
              </div>
            ) : (
              <>
                <KpiCards simulation={simulation} />
                <WealthFanChart simulation={simulation} theme={theme} />
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                  <UnrecoverableCostChart simulation={simulation} theme={theme} />
                  <TornadoChart simulation={simulation} theme={theme} />
                </div>
                <YearLedgerTable simulation={simulation} />
              </>
            )}
          </div>
        </div>
      </main>

      <MethodologyModal
        isOpen={methodologyOpen}
        onClose={() => setMethodologyOpen(false)}
      />
    </div>
  );
}
