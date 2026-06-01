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
├── api/rates/route.ts    # Server-side API: fetches CDI + USD/BRL
├── lib/calculator.ts     # Pure calculation logic (no React)
├── page.tsx              # Client component: form + results UI
├── layout.tsx            # Root layout (pt-BR, SEO metadata)
└── globals.css           # Dark theme tokens (Tailwind CSS 4)
```

- **No database.** Everything is computed client-side from user inputs + live rates.
- **API route** (`/api/rates`) fetches CDI and USD/BRL on the server to avoid CORS issues.

---

## Business Rules

### Three Payment Scenarios

The calculator compares three scenarios and determines which has the lowest **effective cost** (custo final):

#### 1. Upfront — Credit Card (`À Vista Cartão`)

- You buy now on your credit card.
- The money stays invested earning CDI for **1 month** (until the statement closes).
- You earn **reward points** on the purchase.
- **Effective cost** = `price - 1_month_CDI_yield - cashback_from_points`

#### 2. Upfront — PIX (`À Vista PIX`)

- You pay immediately via PIX (instant bank transfer).
- **No yield** (money leaves your account instantly).
- **No reward points** (PIX doesn't earn card points).
- **Effective cost** = `price` (no deductions)

#### 3. Installments — Credit Card (`Parcelado`)

- You pay in N monthly installments on your credit card.
- The money you haven't yet paid **stays invested earning CDI**.
- Each month, the CDI yield decreases as the balance shrinks.
- You earn **reward points** on the total installment amount.
- **Effective cost** = `total_installment_price - accumulated_CDI_yield - cashback_from_points`

### CDI Yield Calculation

- **Source:** Annual CDI rate (fetched from Banco Central, series 12).
- **Conversion:** `monthlyRate = (1 + annualRate/100)^(1/12) - 1`
- For **credit card upfront**: yield = `price × monthlyRate` (1 month).
- For **installments**: iterative month-by-month. Each month, the remaining balance earns CDI, then a payment is subtracted.

### Reward Points System (Configurable)

Currently configured for **C6 Bank**. Defined in `REWARD_SYSTEMS` in `calculator.ts`:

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

For each scenario that is **NOT** the winner, the tool calculates what price would make it match the winner's effective cost:

- **PIX breakeven:** `breakevenPrice = winnerCost` (direct — PIX cost equals price)
- **Credit card breakeven:** `breakevenPrice = winnerCost / (1 - monthlyRate - cashbackRatePerBRL)` (analytical formula)
- **Installments breakeven:** Binary search for the installment total that yields `effectiveCost = winnerCost` (iterative, 100 iterations)

This gives the user an exact number to use when negotiating discounts.

---

## External APIs

### 1. CDI Rate — Banco Central do Brasil (BCB)

- **Endpoint:** `https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados/ultimos/1?formato=json`
- **Returns:** Daily CDI rate (e.g., `0.0530`)
- **Conversion:** `annualRate = ((1 + dailyRate/100)^252 - 1) × 100`
- **Cache:** 1 hour (`revalidate: 3600`)
- **Fallback:** 14.15% annual if API fails

### 2. USD/BRL Exchange Rate — AwesomeAPI

- **Endpoint:** `https://economia.awesomeapi.com.br/json/last/USD-BRL`
- **Returns:** Current bid price for USD-BRL
- **Cache:** 5 minutes (`revalidate: 300`)
- **Fallback:** R$5.00 if API fails

Both APIs are **free, no-auth, public**.

---

## Key Files

| File                     | Purpose                                                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `app/lib/calculator.ts`  | Pure business logic. All financial calculations, reward systems, breakeven analysis. **No React dependencies.**     |
| `app/page.tsx`           | Client component with form inputs, result cards, charts (Recharts), breakeven section, and detail table.            |
| `app/api/rates/route.ts` | Server-side API route. Fetches CDI from BCB and USD/BRL from AwesomeAPI. Returns JSON with fallbacks.               |
| `app/globals.css`        | Dark theme. Custom CSS variables for card-bg, card-border, accent colors, etc. Uses Tailwind CSS 4 `@theme inline`. |
| `app/layout.tsx`         | Root layout. Geist font, pt-BR lang, SEO metadata.                                                                  |

---

## UI Structure

1. **Header** — Title with gradient, subtitle
2. **Rate badges** — Live CDI, USD/BRL, active reward system
3. **Input form** — Upfront price, installment total, number of installments, CDI override
4. **Winner banner** — Green highlight showing the best option
5. **Scenario cards** — 3 cards comparing cost breakdown (gross cost, CDI yield, cashback, final cost)
6. **Breakeven section** — "Valor para valer a pena" with negotiation-ready prices and discount percentages
7. **Charts** — Bar chart (cost comparison) + Area chart (balance over time)
8. **Detail table** — Full breakdown with all numbers
9. **Explanation** — How each scenario works

---

## Conventions

- **Language:** UI text is in **Portuguese (pt-BR)**. Code comments can be in Portuguese or English.
- **Currency formatting:** Always use `toLocaleString("pt-BR", { style: "currency", currency: "BRL" })`.
- **Dark mode only** — No light mode toggle. The app is dark-themed by default.
- **Mobile-first** — All layouts use responsive Tailwind classes (sm:, lg: breakpoints).
- **No external state management** — React `useState` only. No Redux, Zustand, etc.
