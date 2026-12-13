# Smart Rent-vs-Buy & Housing Affordability Simulator

An institutional-grade full-stack quantitative housing research application comparing homeownership against renting and investing in global equity ETFs. Built with a vectorized Python **FastAPI + NumPy/SciPy** analytical engine and a **React 18 + Tailwind CSS + Recharts** editorial frontend.

---

## Dashboard Preview

| Editorial Light Theme | Charcoal Dark Theme |
| :---: | :---: |
| ![Smart Rent-vs-Buy Simulator — Light Theme](docs/light-theme.png) | ![Smart Rent-vs-Buy Simulator — Dark Theme](docs/dark-theme.png) |

---

## Key Capabilities

- **Live Euro-Area Macro Benchmarks (`app/data/benchmarks.py`)**: Queries public ECB Data Portal (MIR Euro-area mortgage rates) and Eurostat (`prc_hpi_q` House Price Index) endpoints with a 24-hour local JSON cache and deterministic fallback assumptions (`3.5%` mortgage rate, `2.5%` home appreciation, `2.2%` rent inflation, `7.0%` global equity ETF return, `2.0%` CPI inflation).
- **Vectorized Deterministic Amortization Engine (`app/engine/amortization.py`)**: Month-by-month fixed-rate mortgage schedule, upfront closing/notary taxes, ongoing maintenance & property taxes, selling brokerage fees, and symmetric ETF reinvestment of down payment + monthly cash-flow differentials (with optional capital gains tax). Supports both **Nominal** and **Real (CPI-deflated)** series.
- **Cholesky-Correlated Monte Carlo Engine (`app/engine/monte_carlo.py`)**: Runs `N = 1,000` joint stochastic monthly simulations up to 30 years across home appreciation (`σ = 5.5%`), rent growth (`σ = 2.5%`), and equity ETF returns (`σ = 16.0%`), returning `p10 / p25 / p50 / p75 / p90` wealth trajectories and `prob_buy_wins`.
- **Sensitivity Tornado & Affordability (`app/engine/sensitivity.py`)**: One-at-a-time `±1.0 pp` sensitivity analysis across Mortgage Rate, Home Appreciation, ETF Return, and Rent Growth, plus **Implied Poterba User Cost** and **Monthly Housing Burden** ratios.
- **Editorial Financial UI (`frontend/`)**: Warm-paper Light (`#FAF9F6`) & Charcoal Dark (`#0F1115`) themes, `tabular-nums` alignment, Monte Carlo fan charts (`WealthFanChart.jsx`), unrecoverable cost breakdowns (`UnrecoverableCostChart.jsx`), tornado bars (`TornadoChart.jsx`), expandable annual ledger (`YearLedgerTable.jsx`), and quantitative methodology modal (`MethodologyModal.jsx`).

---

## Project Structure

```text
rent-vs-buy-simulator/
├── backend/
│   ├── app/
│   │   ├── data/
│   │   │   └── benchmarks.py       # ECB/Eurostat fetcher + 24h JSON cache + fallback
│   │   ├── engine/
│   │   │   ├── amortization.py     # Deterministic monthly engine, Poterba, breakeven
│   │   │   ├── monte_carlo.py      # N=1,000 Cholesky-correlated stochastic engine
│   │   │   └── sensitivity.py      # +/- 1 pp one-at-a-time Tornado analysis
│   │   ├── main.py                 # FastAPI app, CORS, presets, REST endpoints
│   │   └── models.py               # Pydantic v2 request/response schemas
│   ├── tests/
│   │   ├── test_amortization.py
│   │   ├── test_api.py
│   │   ├── test_monte_carlo.py
│   │   └── test_sensitivity_and_benchmarks.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── __tests__/
│   │   │   ├── formatters.test.js
│   │   │   └── theme.test.js
│   │   ├── api/
│   │   │   └── client.js
│   │   ├── components/
│   │   │   ├── ControlPanel.jsx
│   │   │   ├── HeaderBar.jsx
│   │   │   ├── KpiCards.jsx
│   │   │   ├── MethodologyModal.jsx
│   │   │   ├── TornadoChart.jsx
│   │   │   ├── UnrecoverableCostChart.jsx
│   │   │   ├── WealthFanChart.jsx
│   │   │   └── YearLedgerTable.jsx
│   │   ├── utils/
│   │   │   ├── formatters.js
│   │   │   └── theme.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
└── README.md
```

---

## Mathematical Equations

### 1. Fixed-Rate Mortgage Annuity & Balance
For loan principal $L = P(1 - d)$, monthly interest rate $r_m = r_{\text{annual}} / 12$, and term $N = 12 \cdot T_{\text{term}}$:

$$\text{PMT} = \begin{cases} \dfrac{L}{N}, & r_m = 0 \\ L \cdot \dfrac{r_m (1 + r_m)^N}{(1 + r_m)^N - 1}, & r_m > 0 \end{cases}$$

Remaining mortgage balance at month $m \le N$:

$$B_m = L \cdot \dfrac{(1 + r_m)^N - (1 + r_m)^m}{(1 + r_m)^N - 1}$$

### 2. Buy vs. Rent Wealth & Cash-Flow Parity
- **Monthly Owner Outflow**: $O_m^{\text{buy}} = \text{PMT}_m + V_{m-1}\left(\frac{\tau_{\text{prop}} + m_{\text{maint}}}{12}\right)$
- **Symmetric ETF Cash-Flow Reinvestment**:
  - Renter starts with $W_0^{\text{rent}} = P \cdot (d + c_{\text{close}})$ and contributes $\max(0, O_m^{\text{buy}} - R_m)$ each month.
  - Buyer contributes $\max(0, R_m - O_m^{\text{buy}})$ into a side ETF portfolio.
  - At horizon $M = 12H$, ETF gains above cost basis are taxed at $\tau_{\text{cap}}$, and Buy net equity deducts selling brokerage fees $c_{\text{sell}} V_M$:

$$W_M^{\text{buy}} = V_M (1 - c_{\text{sell}}) - B_M + \text{ETF}_M^{\text{buyer, after-tax}}, \qquad W_M^{\text{rent}} = \text{ETF}_M^{\text{renter, after-tax}}$$

### 3. Implied Poterba User Cost of Housing
Annualized economic cost of homeownership as a share of property value:

$$u = \left[\text{LTV} \cdot r_{\text{mortgage}} + (1 - \text{LTV}) \cdot r_{\text{etf}}\right] + \tau_{\text{prop}} + m_{\text{maint}} + \frac{c_{\text{close}} + c_{\text{sell}}}{H} - g_{\text{home}}$$

### 4. Real (CPI-Adjusted) Deflation
Every nominal stock at month $m$ is deflated by cumulative CPI inflation:

$$W_m^{\text{real}} = \frac{W_m^{\text{nominal}}}{(1 + \pi_m)^m}, \qquad \pi_m = (1 + \pi_{\text{annual}})^{1/12} - 1$$

### 5. Correlated Stochastic Monte Carlo
Monthly log-growth factors follow correlated geometric Brownian motion via Cholesky decomposition $L L^\top = \mathbf{R}$ across `[Home Appreciation, Rent Growth, Equity ETF]`:

$$\mathbf{R} = \begin{pmatrix} 1.00 & 0.35 & 0.25 \\ 0.35 & 1.00 & 0.15 \\ 0.25 & 0.15 & 1.00 \end{pmatrix}, \qquad \boldsymbol{\sigma} = (5.5\%, 2.5\%, 16.0\%)^\top$$

$$\Delta \ln S_t = \left(\ln(1 + \boldsymbol{\mu}) - \frac{1}{2}\boldsymbol{\sigma}^2\right)\Delta t + \boldsymbol{\sigma}\sqrt{\Delta t} \cdot (L \mathbf{z}_t), \quad \mathbf{z}_t \sim \mathcal{N}(\mathbf{0}, \mathbf{I}_3)$$

---

## Setup & Local Development

### Prerequisites
- Python 3.11+ (`uv` recommended)
- Node.js 20+ & npm

### 1. Backend Setup
```bash
uv venv backend/.venv
uv pip install --python backend/.venv/bin/python -r backend/requirements.txt

# Run backend API (port 8000)
cd backend
.venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Frontend Setup
```bash
cd frontend
npm install

# Run Vite dev server (port 5173, proxies /api -> 127.0.0.1:8000)
npm run dev
```

### 3. Running Tests & Production Build
```bash
# Backend pytest suite
cd backend && .venv/bin/pytest -v

# Frontend Vitest suite + production bundle
cd frontend && npm test && npm run build
```

---

## REST API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health and version check |
| `GET` | `/api/benchmarks?refresh=false` | Latest Euro-area ECB MIR & Eurostat HPI rates (24h cached + deterministic fallback) |
| `GET` | `/api/presets` | Curated presets (`Italian Regional City`, `European Metro`, `First-Time Buyer Starter`) |
| `POST` | `/api/simulate` | Runs deterministic amortization, `N=1,000` Monte Carlo, Poterba user cost, and `±1 pp` sensitivity tornado |

### Example `POST /api/simulate` Request
```json
{
  "purchase_price": 280000,
  "down_payment_pct": 20,
  "closing_costs_pct": 4.5,
  "selling_costs_pct": 3.0,
  "mortgage_rate": 3.4,
  "mortgage_term_years": 25,
  "maintenance_pct": 1.0,
  "property_tax_pct": 0.4,
  "monthly_rent": 1050,
  "rent_growth": 2.2,
  "home_appreciation": 2.3,
  "etf_return": 7.0,
  "etf_cap_gains_tax_pct": 26.0,
  "cpi_inflation": 2.0,
  "horizon_years": 15,
  "net_monthly_income": 3300,
  "real_terms": false
}
```
