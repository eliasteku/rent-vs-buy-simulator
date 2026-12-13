import { describe, expect, it } from 'vitest';
import {
  formatBreakeven,
  formatCompactEuro,
  formatEuro,
  formatPercent,
} from '../utils/formatters';

describe('formatEuro', () => {
  it('formats positive and negative EUR amounts cleanly', () => {
    expect(formatEuro(320000)).toBe('€320,000');
    expect(formatEuro(-14500)).toBe('-€14,500');
    expect(formatEuro(1250.45, { decimals: 2 })).toBe('€1,250.45');
  });

  it('supports explicit plus sign when signed is true', () => {
    expect(formatEuro(42100, { signed: true })).toBe('+€42,100');
    expect(formatEuro(-42100, { signed: true })).toBe('-€42,100');
    expect(formatEuro(0, { signed: true })).toBe('€0');
  });

  it('handles nullish and NaN gracefully', () => {
    expect(formatEuro(null)).toBe('—');
    expect(formatEuro(undefined)).toBe('—');
    expect(formatEuro(Number.NaN)).toBe('—');
  });
});

describe('formatCompactEuro', () => {
  it('formats thousands and millions with compact suffixes', () => {
    expect(formatCompactEuro(320000)).toBe('€320k');
    expect(formatCompactEuro(1250000)).toBe('€1.25M');
    expect(formatCompactEuro(-45000, { signed: true })).toBe('-€45k');
    expect(formatCompactEuro(45000, { signed: true })).toBe('+€45k');
    expect(formatCompactEuro(750)).toBe('€750');
  });
});

describe('formatPercent and formatBreakeven', () => {
  it('formats percentages with configurable precision and signs', () => {
    expect(formatPercent(3.5, 1)).toBe('3.5%');
    expect(formatPercent(3.5, 2)).toBe('3.50%');
    expect(formatPercent(-1.25, 2, { signed: true })).toBe('-1.25%');
    expect(formatPercent(2.5, 1, { signed: true })).toBe('+2.5%');
  });

  it('formats breakeven years and never-breakeven fallback', () => {
    expect(formatBreakeven(8.42, 15)).toBe('8.4 yrs');
    expect(formatBreakeven(null, 15)).toBe('Never (>15y)');
  });
});
