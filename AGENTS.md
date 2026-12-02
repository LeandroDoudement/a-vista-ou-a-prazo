<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

---

# À Vista ou A Prazo — Payment Comparison Calculator

## Project Purpose

A personal finance tool that helps decide whether it's better to pay **upfront** (PIX or credit card) or in **installments** (credit card), factoring in CDI yield, credit card reward points, and USD/BRL exchange rate.

The primary use case is **negotiation**: if installments are the best option, the tool tells you exactly what discount to ask for to make paying upfront worth it.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router) with Tailwind CSS 4
- **Charts:** Recharts
- **Package manager:** pnpm
- **Language:** TypeScript
- **UI language:** Portuguese (pt-BR)

---

## Architecture

```
app/
├── api/rates/route.ts    # Server-side API: returns CDI + USD/BRL
├── lib/calculator.ts     # Pure calculation logic (no React)
├── lib/rates.ts          # Fetches CDI + USD/BRL from the public sources
├── lib/*.test.mjs        # Unit tests for calculator.ts and rates.ts
├── page.tsx              # Client component: form + results UI
├── layout.tsx            # Root layout (pt-BR, SEO metadata)
└── globals.css           # Dark theme tokens (Tailwind CSS 4)
```

- **No database.** Everything is computed client-side from user inputs + live rates.
- **API route** (`/api/rates`) fetches CDI and USD/BRL on the server to avoid CORS issues.

---

## Business Rules

### Three Payment Scenarios

The calculator compares three scenarios and ranks them by **effective cost** (custo final), lowest first. Each scenario has its own price input and is costed only from that price, because stores usually discount PIX and charge more for installments.

| Scenario                                 | Price input                                  | CDI yield                                             | Reward points       | Effective cost                      |
| ---------------------------------------- | -------------------------------------------- | ----------------------------------------------------- | ------------------- | ----------------------------------- |
| Upfront — PIX (`À Vista PIX`)            | `valorPix`                                   | None: the money leaves instantly                      | None                | `valorPix`                          |
| Upfront — Credit Card (`À Vista Cartão`) | `valorCartao`                                | 1 month on `valorCartao`, until the statement is paid | On `valorCartao`    | `valorCartao - yield - cashback`    |
| Installments — Credit Card (`Parcelado`) | `valorParcelado` (sum of the N installments) | Month by month on the unpaid total                    | On `valorParcelado` | `valorParcelado - yield - cashback` |

### CDI Yield Calculation

- **Source:** Annual CDI rate (fetched from Banco Central, series 12).
- **Conversion:** `monthlyRate = (1 + annualRate/100)^(1/12) - 1`
- **Credit card upfront:** `yield = valorCartao × monthlyRate`.
- **Installments:** each month the unpaid amount earns `unpaid × monthlyRate`, then one installment (`valorParcelado / N`) is paid. R$1500 in 15x earns on 1500 in month 1, 1400 in month 2, down to 100 in month 15. Earnings are not added to the amount that earns the next month. The yield is the sum of the monthly earnings.

### Ranking

`calculate()` returns `ranking`: the three scenarios sorted by effective cost, ties kept in the order PIX, card, installments. Each entry carries:

- `posicao` (1 = best), `diferenca` and `diferencaPct`: the extra cost over the best scenario, in BRL and as a percentage of the best cost.
- `deltaPreco`, `deltaCDI`, `deltaPontos`: the entry's price, yield and cashback minus the best scenario's, so `diferenca = deltaPreco - deltaCDI - deltaPontos`. The UI shows them as the reason for the position.
- `breakeven`: the result of the Breakeven Analysis below, `null` for the best scenario.

### Reward Points System (Configurable)

The user picks the card's reward system in the form field "Pontuação no cartão". The options are the entries of `REWARD_SYSTEMS` in `calculator.ts`: `c6` (C6 Bank, the default) and `none` ("Sem pontuação", no cashback on card purchases). C6 Bank values:

| Parameter               | C6 Bank Value | Meaning                        |
| ----------------------- | ------------- | ------------------------------ |
| `pointsPerDollar`       | 2.5           | Points earned per USD spent    |
| `cashbackBRL`           | R$0.05        | BRL value of each points batch |
| `pointsPerCashbackUnit` | 2.5           | Points per cashback batch      |

**Cashback formula:**

1. Convert BRL spend to USD: `spendUSD = spendBRL / usdBrlRate`
2. Calculate points: `points = spendUSD × pointsPerDollar`
3. Calculate cashback: `cashback = (points / pointsPerCashbackUnit) × cashbackBRL`

To add a new card/bank reward system, add a new entry to the `REWARD_SYSTEMS` object.

### Breakeven Analysis ("Valor para valer a pena")

For each scenario that is **NOT** the winner, the tool calculates what price would make it match the winner's effective cost. A scenario's cost is proportional to its own price, so `breakevenPrice = winnerCost / costPerBRL`:

- **PIX:** `costPerBRL = 1`
- **Credit card:** `costPerBRL = 1 - monthlyRate - cashbackRatePerBRL`
- **Installments:** `costPerBRL = 1 - installmentYieldPerBRL - cashbackRatePerBRL`, where `installmentYieldPerBRL` is the installment yield simulated for a total of R$1

This gives the user an exact number to use when negotiating discounts.

---

## External APIs

`getRates()` in `app/lib/rates.ts` fetches both rates on every request, with `cache: "no-store"` and a 5 s timeout per call. Nothing is cached: Next's fetch cache stores only 200 responses and keeps serving the last one once a source starts failing, which froze USD/BRL in production. Each rate reports its source (`cdiFonte`, `usdFonte`) and the day it refers to (`cdiData`, `usdData`). A failing source is logged with `console.error` and does not affect the other rate.

### 1. CDI Rate — Banco Central do Brasil (BCB)

- **Endpoint:** `https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados/ultimos/1?formato=json`
- **Returns:** Daily CDI rate (e.g., `0.0530`)
- **Conversion:** `annualRate = ((1 + dailyRate/100)^252 - 1) × 100`
- **Fallback:** 14.15% annual, reported as `cdiFonte: "padrao"`

### 2. USD/BRL Exchange Rate — AwesomeAPI, then BCB PTAX

- **Primary:** `https://economia.awesomeapi.com.br/json/last/USD-BRL`, current bid price (`usdFonte: "awesomeapi"`)
- **Secondary:** BCB series 1 (daily PTAX sell rate), same endpoint shape as the CDI (`usdFonte: "bcb-ptax"`). Used when AwesomeAPI fails, as it did from Vercel in December 2026.
- **Fallback:** R$5.00, reported as `usdFonte: "padrao"`

All sources are **free, no-auth, public**.

---

## Key Files

| File                     | Purpose                                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `app/lib/calculator.ts`  | Pure business logic. All financial calculations, reward systems, ranking, breakeven analysis. **No React dependencies.** |
| `app/lib/rates.ts`       | Fetches CDI and USD/BRL with the source chain and fallbacks above. **No Next.js dependencies.**                          |
| `app/lib/*.test.mjs`     | Unit tests for `calculator.ts` and `rates.ts` (`node:test`). Run with `pnpm test`.                                       |
| `app/page.tsx`           | Client component with form inputs, winner banner, ranking list, charts (Recharts), and detail table.                     |
| `app/api/rates/route.ts` | Server-side API route. Returns `getRates()` as JSON, always at request time (`force-dynamic`).                           |
| `app/globals.css`        | Dark theme. Custom CSS variables for card-bg, card-border, accent colors, etc. Uses Tailwind CSS 4 `@theme inline`.      |
| `app/layout.tsx`         | Root layout. Geist font, pt-BR lang, SEO metadata.                                                                       |

---

## UI Structure

1. **Header** — Plain text title (solid color, no gradient), subtitle
2. **Rate badges** — Live CDI and USD/BRL, and a line with the day and source of each rate. A rate that fell back to its default value gets a warning badge
3. **Input form** — PIX price, card upfront price, installment total, number of installments, CDI override, card reward system
4. **Winner banner** — Green highlight showing the best option, its final cost and the gap to the 2nd
5. **Ranking** — The three options from best to worst, each with final cost, cost breakdown and gap to the best (BRL, % and a bar). Non-winners also show the reason (price, CDI and points deltas) and "Valor para valer a pena": the negotiation-ready price and discount percentage
6. **Charts** — Bar chart (cost comparison, in ranking order) + Area chart (balance over time)
7. **Detail table** — Full breakdown with all numbers, in ranking order
8. **Explanation** — How each scenario and the ranking work

---

## Conventions

- **Language:** UI text is in **Portuguese (pt-BR)**. Code comments can be in Portuguese or English.
- **Currency formatting:** Always use `toLocaleString("pt-BR", { style: "currency", currency: "BRL" })`.
- **Dark mode only** — No light mode toggle. The app is dark-themed by default.
- **Mobile-first** — All layouts use responsive Tailwind classes (sm:, lg: breakpoints).
- **No external state management** — React `useState` only. No Redux, Zustand, etc.
- **Tests** — `pnpm test` runs `app/**/*.test.mjs` with Node's built-in runner, importing the `.ts` source directly (needs Node 22.18+).
