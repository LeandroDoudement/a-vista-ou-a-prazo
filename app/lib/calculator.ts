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
  // Cartão sem programa de pontos: nenhum cashback nas compras
  none: {
    name: "Sem pontuação",
    pointsPerDollar: 0,
    cashbackBRL: 0,
    pointsPerCashbackUnit: 1,
  },
};

// ---- Cálculos ----

export type ScenarioKey = "pix" | "cartao" | "parcelado";

export interface CalculationInput {
  /** Preço à vista pagando no PIX */
  valorPix: number;
  /** Preço à vista no cartão de crédito (1x) */
  valorCartao: number;
  /** Soma de todas as parcelas no cartão */
  valorParcelado: number;
  numParcelas: number;
  cdiAnual: number; // % anual
  usdBrl: number;
  rewardSystemKey: string;
}

export interface ScenarioResult {
  key: ScenarioKey;
  label: string;
  custoEfetivo: number; // preço bruto pago
  rendimentoCDI: number;
  cashbackPontos: number;
  custoFinal: number; // custoEfetivo - rendimentoCDI - cashbackPontos
}

export interface BreakevenInfo {
  valorAtual: number;
  /** Preço que faria a opção empatar com a melhor */
  valorBreakeven: number;
  desconto: number;
  descontoPct: number;
  dica: string;
}

export interface RankedScenario extends ScenarioResult {
  /** 1 = melhor opção */
  posicao: number;
  /** Quanto custa a mais que a melhor opção */
  diferenca: number;
  diferencaPct: number;
  // Decomposição da diferença, sempre em relação à melhor opção:
  // diferenca = deltaPreco - deltaCDI - deltaPontos
  deltaPreco: number;
  deltaCDI: number;
  deltaPontos: number;
  /** null para a melhor opção */
  breakeven: BreakevenInfo | null;
}

export interface CalculationResult {
  /** Pontuação do cartão usada no cálculo */
  rewardSystem: RewardSystem;
  /** Opções ordenadas do menor para o maior custo final */
  ranking: RankedScenario[];
  /** Valor ainda não pago em cada opção, mês a mês */
  chartData: ({ mes: string } & Record<ScenarioKey, number>)[];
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
 * Rendimento CDI acumulado no parcelado. A cada mês rende o valor que ainda
 * falta pagar: 1500 em 15x rende sobre 1500 no mês 1, 1400 no mês 2, e assim
 * por diante. O rendimento de um mês não entra no saldo do mês seguinte.
 */
function rendimentoParcelado(valorParcelado: number, N: number, taxaMensal: number): number {
  const valorParcela = valorParcelado / N;
  let rendimento = 0;
  for (let k = 1; k <= N; k++) {
    const aindaNaoPago = valorParcelado - (k - 1) * valorParcela;
    rendimento += aindaNaoPago * taxaMensal;
  }
  return rendimento;
}

function buildScenario(
  key: ScenarioKey,
  label: string,
  preco: number,
  rendimento: number,
  cashback: number
): ScenarioResult {
  const rendimentoCDI = round(rendimento);
  const cashbackPontos = round(cashback);
  return {
    key,
    label,
    custoEfetivo: preco,
    rendimentoCDI,
    cashbackPontos,
    // A partir dos valores já arredondados, para a conta exibida fechar no centavo
    custoFinal: round(preco - rendimentoCDI - cashbackPontos),
  };
}

export function calculate(input: CalculationInput): CalculationResult {
  const system = REWARD_SYSTEMS[input.rewardSystemKey] || REWARD_SYSTEMS.c6;
  const taxaMensal = cdiMensal(input.cdiAnual);
  const cbRate = cashbackRatePerBRL(input.usdBrl, system);
  const N = input.numParcelas;
  const valorParcela = input.valorParcelado / N;

  // ── 1. À vista no PIX ──
  // Paga na hora: sem rendimento, sem pontos
  const vistaPix = buildScenario("pix", "À Vista (PIX)", input.valorPix, 0, 0);

  // ── 2. À vista no cartão ──
  // O preço do cartão fica rendendo 1 mês (até a fatura chegar)
  const vistaCartao = buildScenario(
    "cartao",
    "À Vista (Cartão)",
    input.valorCartao,
    input.valorCartao * taxaMensal,
    calcCashback(input.valorCartao, input.usdBrl, system)
  );

  // ── 3. Parcelado ──
  // A cada mês rende o valor que ainda falta pagar
  const parcelado = buildScenario(
    "parcelado",
    `Parcelado (${N}x)`,
    input.valorParcelado,
    rendimentoParcelado(input.valorParcelado, N, taxaMensal),
    calcCashback(input.valorParcelado, input.usdBrl, system)
  );

  // ── Ranking: menor custo final primeiro ──
  // sort é estável: em caso de empate vale a ordem PIX, cartão, parcelado
  const ordenados = [vistaPix, vistaCartao, parcelado].sort(
    (a, b) => a.custoFinal - b.custoFinal
  );
  const melhor = ordenados[0];
  const target = melhor.custoFinal;

  // ── Breakeven: que preço faria cada opção empatar com a melhor? ──
  // O custo final de cada opção é proporcional ao seu preço, então basta
  // dividir o custo da melhor pelo custo final de cada R$ 1,00 da opção.
  const custoPorReal: Record<ScenarioKey, number> = {
    pix: 1,
    cartao: 1 - taxaMensal - cbRate,
    parcelado: 1 - rendimentoParcelado(1, N, taxaMensal) - cbRate,
  };

  const dica = (key: ScenarioKey, be: number): string => {
    if (key === "pix") return `Peça desconto para ${fmtBRL(be)} no PIX`;
    if (key === "cartao") return `Peça desconto para ${fmtBRL(be)} no cartão à vista`;
    return `O parcelado precisaria somar no máximo ${fmtBRL(be)} (${N}x de ${fmtBRL(be / N)})`;
  };

  const breakevenDe = (s: ScenarioResult): BreakevenInfo => {
    const fator = custoPorReal[s.key];
    const be = fator > 0 ? round(target / fator) : s.custoEfetivo;
    const desc = round(s.custoEfetivo - be);
    return {
      valorAtual: s.custoEfetivo,
      valorBreakeven: be,
      desconto: desc,
      descontoPct: round((desc / s.custoEfetivo) * 100),
      dica: dica(s.key, be),
    };
  };

  const ranking: RankedScenario[] = ordenados.map((s, i) => {
    const diferenca = round(s.custoFinal - melhor.custoFinal);
    return {
      ...s,
      posicao: i + 1,
      diferenca,
      diferencaPct: target > 0 ? round((diferenca / target) * 100) : 0,
      deltaPreco: round(s.custoEfetivo - melhor.custoEfetivo),
      deltaCDI: round(s.rendimentoCDI - melhor.rendimentoCDI),
      deltaPontos: round(s.cashbackPontos - melhor.cashbackPontos),
      breakeven: i === 0 ? null : breakevenDe(s),
    };
  });

  // ── Chart data: valor ainda não pago (que está rendendo) em cada mês ──
  // PIX: já pagou, zero desde o início
  // Cartão: paga tudo no mês 1
  // Parcelado: sai uma parcela por mês
  const chartData: CalculationResult["chartData"] = [];

  for (let m = 0; m <= N; m++) {
    chartData.push({
      mes: `Mês ${m}`,
      pix: 0,
      cartao: m === 0 ? round(input.valorCartao) : 0,
      parcelado: round(Math.max(0, input.valorParcelado - m * valorParcela)),
    });
  }

  return { rewardSystem: system, ranking, chartData };
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

function fmtBRL(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
