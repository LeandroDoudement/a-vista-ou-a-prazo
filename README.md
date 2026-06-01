# À Vista ou A Prazo? (Upfront or Installments?) 📊💳

A Next.js personal finance calculator that helps you make data-driven decisions on how to pay for purchases. It compares paying **upfront** (via PIX or credit card) versus paying in **installments**, factoring in real-world variables like **CDI yield**, **credit card reward points**, and the **USD/BRL exchange rate**.

## 🎯 Purpose

When buying a high-ticket item, you often face the dilemma: "Should I ask for a discount and pay upfront with PIX, or just put it on my credit card in 12 installments?"

This tool answers that by calculating the **effective final cost** of three scenarios:
1. **Upfront (Credit Card):** Your money earns 1 month of CDI yield before the bill arrives, and you earn credit card points.
2. **Upfront (PIX):** You pay immediately. No yield, no points.
3. **Installments (Credit Card):** Your remaining balance continues to earn CDI over the months, and you earn points on the total purchase.

The calculator also provides a **Breakeven Analysis** (Valor para valer a pena), which gives you the exact target price you should negotiate for to make paying upfront mathematically superior to paying in installments.

## 🚀 Tech Stack

- **Framework:** Next.js 16 (App Router)
- **Styling:** Tailwind CSS v4 (Custom Trading Terminal dark theme)
- **Charts:** Recharts
- **Language:** TypeScript
- **Package Manager:** pnpm

## 🔄 Live Data APIs

The tool fetches live economic data (server-side, to avoid CORS) to ensure accuracy:
- **CDI Rate:** Fetched directly from the Central Bank of Brazil (BCB).
- **USD/BRL Exchange Rate:** Fetched from AwesomeAPI (used for converting BRL spend to USD-based reward points).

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

## ⚙️ Configuration (Reward Systems)

Currently, the points system is modeled after the **C6 Bank** rewards program. You can easily add or modify reward systems (like Livelo, Esfera, etc.) by editing the `REWARD_SYSTEMS` constant in `app/lib/calculator.ts`.
