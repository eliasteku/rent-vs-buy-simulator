import React, { useState } from 'react';
import { ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
import { formatEuro, formatPercent } from '../utils/formatters';

function SliderField({
  id,
  label,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
  hint,
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={id}
          className="text-xs font-medium text-[#18181B] dark:text-[#F3F4F6]"
        >
          {label}
        </label>
        <span className="font-mono text-xs font-semibold tabular-nums text-[#1E3A8A] dark:text-[#60A5FA]">
          {displayValue}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full editorial-slider"
      />
      {hint && (
        <p className="text-[11px] text-[#52525B] dark:text-[#9CA3AF] leading-tight">
          {hint}
        </p>
      )}
    </div>
  );
}

export default function ControlPanel({
  params,
  presets,
  activePresetId,
  onSelectPreset,
  onChangeParam,
}) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <aside className="bg-[#FFFFFF] dark:bg-[#161920] border border-[#E2E0D8] dark:border-[#262A34] rounded-lg p-5 space-y-6">
      {/* Presets */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#52525B] dark:text-[#9CA3AF]">
            Scenario Presets
          </span>
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#52525B] dark:text-[#9CA3AF]" />
        </div>
        <div className="grid grid-cols-1 gap-2">
          {presets.map((preset) => {
            const isActive = preset.id === activePresetId;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`text-left px-3 py-2 rounded-md border transition-colors ${
                  isActive
                    ? 'border-[#1E3A8A] dark:border-[#60A5FA] bg-[#1E3A8A]/[0.05] dark:bg-[#60A5FA]/[0.08]'
                    : 'border-[#E2E0D8] dark:border-[#262A34] hover:border-[#52525B] dark:hover:border-[#6B7280]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#18181B] dark:text-[#F3F4F6]">
                    {preset.name}
                  </span>
                  {isActive && (
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#1E3A8A] dark:text-[#60A5FA]">
                      Active
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#52525B] dark:text-[#9CA3AF] mt-0.5">
                  {preset.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Group 1: Property & Mortgage */}
      <div className="pt-4 border-t border-[#E2E0D8] dark:border-[#262A34] space-y-4">
        <h2 className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#52525B] dark:text-[#9CA3AF]">
          Property &amp; Financing
        </h2>

        <SliderField
          id="purchase_price"
          label="Purchase Price"
          value={params.purchase_price}
          min={100000}
          max={1200000}
          step={10000}
          displayValue={formatEuro(params.purchase_price)}
          onChange={(v) => onChangeParam('purchase_price', v)}
        />

        <SliderField
          id="down_payment_pct"
          label="Down Payment"
          value={params.down_payment_pct}
          min={0}
          max={100}
          step={5}
          displayValue={`${formatPercent(params.down_payment_pct, 0)} (${formatEuro(
            (params.purchase_price * params.down_payment_pct) / 100
          )})`}
          onChange={(v) => onChangeParam('down_payment_pct', v)}
        />

        <SliderField
          id="mortgage_rate"
          label="Mortgage Interest Rate"
          value={params.mortgage_rate}
          min={0}
          max={8}
          step={0.1}
          displayValue={formatPercent(params.mortgage_rate, 2)}
          onChange={(v) => onChangeParam('mortgage_rate', v)}
        />

        <SliderField
          id="horizon_years"
          label="Holding Horizon"
          value={params.horizon_years}
          min={1}
          max={30}
          step={1}
          displayValue={`${params.horizon_years} ${params.horizon_years === 1 ? 'year' : 'years'}`}
          onChange={(v) => onChangeParam('horizon_years', v)}
        />
      </div>

      {/* Group 2: Rent, Capital Markets & Income */}
      <div className="pt-4 border-t border-[#E2E0D8] dark:border-[#262A34] space-y-4">
        <h2 className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#52525B] dark:text-[#9CA3AF]">
          Rent, Markets &amp; Household
        </h2>

        <SliderField
          id="monthly_rent"
          label="Initial Monthly Rent"
          value={params.monthly_rent}
          min={400}
          max={4500}
          step={50}
          displayValue={`${formatEuro(params.monthly_rent)}/mo`}
          onChange={(v) => onChangeParam('monthly_rent', v)}
        />

        <SliderField
          id="home_appreciation"
          label="Home Appreciation (p.a.)"
          value={params.home_appreciation}
          min={-2}
          max={8}
          step={0.1}
          displayValue={formatPercent(params.home_appreciation, 1)}
          onChange={(v) => onChangeParam('home_appreciation', v)}
        />

        <SliderField
          id="etf_return"
          label="Equity ETF Return (p.a.)"
          value={params.etf_return}
          min={0}
          max={12}
          step={0.1}
          displayValue={formatPercent(params.etf_return, 1)}
          onChange={(v) => onChangeParam('etf_return', v)}
        />

        <SliderField
          id="net_monthly_income"
          label="Net Monthly Income"
          value={params.net_monthly_income}
          min={1500}
          max={15000}
          step={100}
          displayValue={`${formatEuro(params.net_monthly_income)}/mo`}
          onChange={(v) => onChangeParam('net_monthly_income', v)}
        />
      </div>

      {/* Collapsible Secondary Assumptions */}
      <div className="pt-4 border-t border-[#E2E0D8] dark:border-[#262A34]">
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="w-full flex items-center justify-between text-xs font-medium text-[#52525B] dark:text-[#9CA3AF] hover:text-[#18181B] dark:hover:text-[#F3F4F6] transition-colors"
        >
          <span className="font-mono uppercase tracking-[0.1em] text-[11px]">
            Tax, Fee &amp; Inflation Assumptions
          </span>
          {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showAdvanced && (
          <div className="mt-4 space-y-3.5">
            <SliderField
              id="mortgage_term_years"
              label="Mortgage Amortization Term"
              value={params.mortgage_term_years}
              min={5}
              max={35}
              step={1}
              displayValue={`${params.mortgage_term_years} yrs`}
              onChange={(v) => onChangeParam('mortgage_term_years', v)}
            />
            <SliderField
              id="closing_costs_pct"
              label="Buyer Closing / Notary Tax"
              value={params.closing_costs_pct}
              min={0}
              max={12}
              step={0.5}
              displayValue={formatPercent(params.closing_costs_pct, 1)}
              onChange={(v) => onChangeParam('closing_costs_pct', v)}
            />
            <SliderField
              id="selling_costs_pct"
              label="Selling Brokerage Fee"
              value={params.selling_costs_pct}
              min={0}
              max={8}
              step={0.5}
              displayValue={formatPercent(params.selling_costs_pct, 1)}
              onChange={(v) => onChangeParam('selling_costs_pct', v)}
            />
            <SliderField
              id="maintenance_pct"
              label="Annual Maintenance"
              value={params.maintenance_pct}
              min={0}
              max={3}
              step={0.1}
              displayValue={formatPercent(params.maintenance_pct, 1)}
              onChange={(v) => onChangeParam('maintenance_pct', v)}
            />
            <SliderField
              id="property_tax_pct"
              label="Annual Property Tax"
              value={params.property_tax_pct}
              min={0}
              max={2.5}
              step={0.05}
              displayValue={formatPercent(params.property_tax_pct, 2)}
              onChange={(v) => onChangeParam('property_tax_pct', v)}
            />
            <SliderField
              id="rent_growth"
              label="Annual Rent Inflation"
              value={params.rent_growth}
              min={0}
              max={6}
              step={0.1}
              displayValue={formatPercent(params.rent_growth, 1)}
              onChange={(v) => onChangeParam('rent_growth', v)}
            />
            <SliderField
              id="etf_cap_gains_tax_pct"
              label="ETF Capital Gains Tax"
              value={params.etf_cap_gains_tax_pct}
              min={0}
              max={35}
              step={1}
              displayValue={formatPercent(params.etf_cap_gains_tax_pct, 0)}
              onChange={(v) => onChangeParam('etf_cap_gains_tax_pct', v)}
            />
            <SliderField
              id="cpi_inflation"
              label="General CPI Inflation"
              value={params.cpi_inflation}
              min={0}
              max={6}
              step={0.1}
              displayValue={formatPercent(params.cpi_inflation, 1)}
              onChange={(v) => onChangeParam('cpi_inflation', v)}
            />
          </div>
        )}
      </div>
    </aside>
  );
}
