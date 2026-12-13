/**
 * Institutional financial number formatters with consistent EUR & percentage precision.
 */

export function formatEuro(value, { decimals = 0, signed = false } = {}) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  const num = Number(value);
  const absFormatted = new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(num));

  if (num < 0) {
    return `-${absFormatted}`;
  }
  if (signed && num > 0) {
    return `+${absFormatted}`;
  }
  return absFormatted;
}

export function formatCompactEuro(value, { signed = false } = {}) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  const num = Number(value);
  const abs = Math.abs(num);
  let body;

  if (abs >= 1_000_000) {
    body = `€${(abs / 1_000_000).toFixed(2)}M`;
  } else if (abs >= 1_000) {
    body = `€${Math.round(abs / 1_000)}k`;
  } else {
    body = `€${Math.round(abs)}`;
  }

  if (num < 0) {
    return `-${body}`;
  }
  if (signed && num > 0) {
    return `+${body}`;
  }
  return body;
}

export function formatPercent(value, decimals = 1, { signed = false } = {}) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  const num = Number(value);
  const formatted = `${Math.abs(num).toFixed(decimals)}%`;
  if (num < 0) {
    return `-${formatted}`;
  }
  if (signed && num > 0) {
    return `+${formatted}`;
  }
  return formatted;
}

export function formatBreakeven(breakevenYear, horizonYears) {
  if (breakevenYear === null || breakevenYear === undefined) {
    return `Never (>${horizonYears}y)`;
  }
  return `${Number(breakevenYear).toFixed(1)} yrs`;
}
