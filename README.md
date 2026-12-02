# À Vista ou A Prazo? (Upfront or Installments?) 📊💳

A Next.js personal finance calculator that helps you make data-driven decisions on how to pay for purchases. It compares paying **upfront** (via PIX or credit card) versus paying in **installments**, factoring in real-world variables like **CDI yield**, **credit card reward points**, and the **USD/BRL exchange rate**.

## 🎯 Purpose

When buying a high-ticket item, you often face the dilemma: "Should I ask for a discount and pay upfront with PIX, or just put it on my credit card in 12 installments?"

This tool answers that by calculating the **effective final cost** of three scenarios, each entered with its own price:
1. **Upfront (PIX):** You pay the PIX price immediately. No yield, no points.
2. **Upfront (Credit Card):** The card price earns 1 month of CDI yield before the bill arrives, and you earn credit card points.
3. **Installments (Credit Card):** The unpaid installment total keeps earning CDI over the months, and you earn points on the total purchase.

The three are ranked from best to worst. Each losing option shows how much more it costs than the best, split into price, CDI yield and points, plus its **Breakeven** (Valor para valer a pena): the exact price to negotiate for it to match the best option.

## 🚀 Tech Stack

- **Framework:** Next.js 16 (App Router)
- **Styling:** Tailwind CSS v4 (Custom Trading Terminal dark theme)
- **Charts:** Recharts
- **Language:** TypeScript
- **Package Manager:** pnpm

## 🔄 Live Data APIs

The tool fetches live economic data (server-side, to avoid CORS) to ensure accuracy:
- **CDI Rate:** Fetched directly from the Central Bank of Brazil (BCB).
- **USD/BRL Exchange Rate:** Fetched from AwesomeAPI, or from the Central Bank's PTAX rate when AwesomeAPI fails (used for converting BRL spend to USD-based reward points).

## 🛠️ How to Run Locally

First, clone the repository and install the dependencies:

```bash
pnpm install
```

Then, run the development server:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

Run the calculator tests (Node 22.18+):

```bash
pnpm test
```

## ⚙️ Configuration (Reward Systems)

The form's "Pontuação no cartão" field picks the card's reward system: **C6 Bank** or "Sem pontuação" (no points). You can easily add or modify reward systems (like Livelo, Esfera, etc.) by editing the `REWARD_SYSTEMS` constant in `app/lib/calculator.ts`.
