// ---- Reward Systems (configurável) ----

export interface RewardSystem {
  name: string;
  /** Pontos acumulados por dólar gasto */
  pointsPerDollar: number;
  /** Valor em BRL de cada lote de pontos */
  cashbackBRL: number;
  /** Quantos pontos formam um "lote" para o cashback */
  pointsPerCashbackUnit: number;
}

export const REWARD_SYSTEMS: Record<string, RewardSystem> = {
  c6: {
    name: "C6 Bank",
    pointsPerDollar: 2.5,
    cashbackBRL: 0.05,
    pointsPerCashbackUnit: 2.5,
  },
};

// ---- Cálculos ----

export interface CalculationInput {
  valorVista: number;
  valorParcelado: number;
  numParcelas: number;
  cdiAnual: number; // % anual
  usdBrl: number;
  rewardSystemKey: string;
}

export interface ScenarioResult {
  label: string;
  custoEfetivo: number;
  rendimentoCDI: number;
  cashbackPontos: number;
  custoFinal: number; // custoEfetivo - rendimentoCDI - cashbackPontos
}

export interface BreakevenInfo {
  label: string;
  valorAtual: number;
  valorBreakeven: number;
  desconto: number;
  descontoPct: number;
  dica: string;
}

export interface CalculationResult {
  vistaCartao: ScenarioResult;
  vistaPix: ScenarioResult;
  parcelado: ScenarioResult;
  melhor: string;
  breakevens: BreakevenInfo[];
  chartData: { mes: string; vistaCartao: number; vistaPix: number; parcelado: number }[];
}

/**
 * Taxa CDI mensal a partir da anual
 */
function cdiMensal(cdiAnual: number): number {
  return Math.pow(1 + cdiAnual / 100, 1 / 12) - 1;
}

/**
 * Calcula cashback em BRL para um gasto em BRL
 */
function calcCashback(gastoBRL: number, usdBrl: number, system: RewardSystem): number {
  const gastoUSD = gastoBRL / usdBrl;
  const pontos = gastoUSD * system.pointsPerDollar;
  const lotes = pontos / system.pointsPerCashbackUnit;
  return lotes * system.cashbackBRL;
}

/**
 * Taxa de cashback por BRL gasto (linear)
 */
function cashbackRatePerBRL(usdBrl: number, system: RewardSystem): number {
  return (system.pointsPerDollar / usdBrl) * (system.cashbackBRL / system.pointsPerCashbackUnit);
}

/**
 * Calcula o custo final do parcelado para um dado valorParcelado,
 * mantendo valorVista (capital) e N fixos.
 */
function custoFinalParcelado(
  valorVista: number,
  valorParcelado: number,
  N: number,
  taxaMensal: number,
  usdBrl: number,
  system: RewardSystem
): number {
  const valorParcela = valorParcelado / N;
  let rendimento = 0;
  let saldo = valorVista;
  for (let k = 1; k <= N; k++) {
    const r = saldo * taxaMensal;
    rendimento += r;
    saldo = saldo + r - valorParcela;
    if (saldo < 0) saldo = 0;
  }
  const cb = calcCashback(valorParcelado, usdBrl, system);
  return valorParcelado - rendimento - cb;
}

export function calculate(input: CalculationInput): CalculationResult {
  const system = REWARD_SYSTEMS[input.rewardSystemKey] || REWARD_SYSTEMS.c6;
  const taxaMensal = cdiMensal(input.cdiAnual);
  const N = input.numParcelas;
  const valorParcela = input.valorParcelado / N;

  // ── 1. À vista no cartão ──
  // Dinheiro fica rendendo 1 mês (até a fatura chegar)
  const rendimento1Mes = input.valorVista * taxaMensal;
  const cashbackCartaoVista = calcCashback(input.valorVista, input.usdBrl, system);
  const custoCartaoVista = input.valorVista - rendimento1Mes - cashbackCartaoVista;

  // ── 2. À vista no PIX ──
  // Paga na hora, sem rendimento, sem pontos
  const custoPix = input.valorVista;

  // ── 3. Parcelado ──
  // Dinheiro rende enquanto ainda não foi pago
  // Mês 0: tem valorVista no bolso
  // Mês 1: paga 1a parcela, rende sobre (valorVista)
  // Mês 2: paga 2a parcela, rende sobre (valorVista - 1*parcela)
  // ...
  // Mês k: paga k-ésima parcela, rende sobre (valorVista - (k-1)*parcela)
  let rendimentoParcelado = 0;
  let saldoAtual = input.valorVista; // dinheiro que ainda está rendendo

  for (let k = 1; k <= N; k++) {
    // No início do mês k, o saldo rende
    const rendMes = saldoAtual * taxaMensal;
    rendimentoParcelado += rendMes;
    // Ao final do mês k, paga a parcela
    saldoAtual = saldoAtual + rendMes - valorParcela;
    if (saldoAtual < 0) saldoAtual = 0;
  }

  const cashbackParcelado = calcCashback(input.valorParcelado, input.usdBrl, system);
  const custoParcelado = input.valorParcelado - rendimentoParcelado - cashbackParcelado;

  // ── Chart data: saldo ao longo dos meses ──
  const chartData: CalculationResult["chartData"] = [];

  // Vista Cartão: paga tudo mês 1, mas rende 1 mês
  // Vista PIX: paga tudo mês 0
  // Parcelado: paga parcela por mês

  let saldoCartao = input.valorVista; // tem o dinheiro no mês 0
  let saldoPix = 0; // já pagou
  let saldoParc = input.valorVista; // tem o dinheiro

  chartData.push({
    mes: "Mês 0",
    vistaCartao: round(saldoCartao),
    vistaPix: round(saldoPix),
    parcelado: round(saldoParc),
  });

  for (let m = 1; m <= N; m++) {
    // Cartão: mês 1 paga tudo, depois saldo = 0
    if (m === 1) {
      saldoCartao = saldoCartao * (1 + taxaMensal) - input.valorVista;
    } else {
      saldoCartao = saldoCartao * (1 + taxaMensal);
    }
    if (saldoCartao < 0) saldoCartao = 0;

    // PIX: já pagou
    saldoPix = 0;

    // Parcelado
    saldoParc = saldoParc * (1 + taxaMensal) - valorParcela;
    if (saldoParc < 0) saldoParc = 0;

    chartData.push({
      mes: `Mês ${m}`,
      vistaCartao: round(saldoCartao),
      vistaPix: round(saldoPix),
      parcelado: round(saldoParc),
    });
  }

  // ── Resultados ──
  const vistaCartao: ScenarioResult = {
    label: "À Vista (Cartão)",
    custoEfetivo: input.valorVista,
    rendimentoCDI: round(rendimento1Mes),
    cashbackPontos: round(cashbackCartaoVista),
    custoFinal: round(custoCartaoVista),
  };

  const vistaPix: ScenarioResult = {
    label: "À Vista (PIX)",
    custoEfetivo: input.valorVista,
    rendimentoCDI: 0,
    cashbackPontos: 0,
    custoFinal: round(custoPix),
  };

  const parcelado: ScenarioResult = {
    label: `Parcelado (${N}x)`,
    custoEfetivo: input.valorParcelado,
    rendimentoCDI: round(rendimentoParcelado),
    cashbackPontos: round(cashbackParcelado),
    custoFinal: round(custoParcelado),
  };

  const scenarios = [vistaCartao, vistaPix, parcelado];
  const melhorScenario = scenarios.reduce((a, b) =>
    a.custoFinal < b.custoFinal ? a : b
  );

  // ── Breakeven: para cada cenário que NÃO é o melhor, qual valor precisaria ter? ──
  const target = melhorScenario.custoFinal;
  const breakevens: BreakevenInfo[] = [];
  const cbRate = cashbackRatePerBRL(input.usdBrl, system);

  // PIX breakeven: custoFinal = valorVista, então valorVista = target
  if (vistaPix.label !== melhorScenario.label) {
    const be = round(target);
    const desc = round(input.valorVista - be);
    breakevens.push({
      label: "À Vista (PIX)",
      valorAtual: input.valorVista,
      valorBreakeven: be,
      desconto: desc,
      descontoPct: round((desc / input.valorVista) * 100),
      dica: `Peça desconto para ${fmtBRL(be)} no PIX`,
    });
  }

  // Cartão breakeven: V * (1 - taxaMensal - cbRate) = target
  if (vistaCartao.label !== melhorScenario.label) {
    const divisor = 1 - taxaMensal - cbRate;
    const be = divisor > 0 ? round(target / divisor) : input.valorVista;
    const desc = round(input.valorVista - be);
    breakevens.push({
      label: "À Vista (Cartão)",
      valorAtual: input.valorVista,
      valorBreakeven: be,
      desconto: desc,
      descontoPct: round((desc / input.valorVista) * 100),
      dica: `Peça desconto para ${fmtBRL(be)} no cartão à vista`,
    });
  }

  // Parcelado breakeven: busca binária pelo valorParcelado que iguala o target
  if (parcelado.label !== melhorScenario.label) {
    let lo = 0;
    let hi = input.valorParcelado * 3;
    for (let i = 0; i < 100; i++) {
      const mid = (lo + hi) / 2;
      const cf = custoFinalParcelado(input.valorVista, mid, N, taxaMensal, input.usdBrl, system);
      if (cf < target) lo = mid;
      else hi = mid;
    }
    const be = round((lo + hi) / 2);
    const desc = round(input.valorParcelado - be);
    breakevens.push({
      label: `Parcelado (${N}x)`,
      valorAtual: input.valorParcelado,
      valorBreakeven: be,
      desconto: desc,
      descontoPct: round((desc / input.valorParcelado) * 100),
      dica: `O parcelado precisaria ser no máximo ${fmtBRL(be)}`,
    });
  }

  return {
    vistaCartao,
    vistaPix,
    parcelado,
    melhor: melhorScenario.label,
    breakevens,
    chartData,
  };
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

function fmtBRL(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
