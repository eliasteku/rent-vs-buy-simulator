/**
 * API client communicating with the FastAPI backend via Vite proxy (/api).
 */

async function requestJson(url, options = {}) {
  const resp = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`API ${resp.status}: ${text || resp.statusText}`);
  }
  return resp.json();
}

export function fetchBenchmarks(refresh = false) {
  return requestJson(`/api/benchmarks${refresh ? '?refresh=true' : ''}`);
}

export function fetchPresets() {
  return requestJson('/api/presets');
}

export function runSimulation(params) {
  return requestJson('/api/simulate', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}
