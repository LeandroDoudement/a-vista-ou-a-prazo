import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate } from "./calculator.ts";

// CDI anual equivalente a 1% ao mês. Com dólar a R$ 5,00, o C6 devolve 1% em pontos.
const CDI_1PCT_AO_MES = 12.682503013196972;

// PIX com desconto, cartão no preço cheio, parcelado com juros.
const comDescontoNoPix = {
  valorPix: 950,
  valorCartao: 1000,
  valorParcelado: 1200,
  numParcelas: 2,
  cdiAnual: CDI_1PCT_AO_MES,
  usdBrl: 5,
  rewardSystemKey: "c6",
};

// Mesmo preço nas três formas de pagamento.
const mesmoPreco = { ...comDescontoNoPix, valorPix: 1000, valorParcelado: 1000 };

const cenario = (input, key) => calculate(input).ranking.find((s) => s.key === key);

test("PIX custa o próprio preço, sem rendimento e sem pontos", () => {
  const pix = cenario(comDescontoNoPix, "pix");

  assert.equal(pix.custoEfetivo, 950);
  assert.equal(pix.rendimentoCDI, 0);
  assert.equal(pix.cashbackPontos, 0);
  assert.equal(pix.custoFinal, 950);
});

test("cartão à vista rende 1 mês de CDI e pontos sobre o preço do cartão, não o do PIX", () => {
  const cartao = cenario(comDescontoNoPix, "cartao");

  assert.equal(cartao.custoEfetivo, 1000);
  assert.equal(cartao.rendimentoCDI, 10); // 1000 × 1%
  assert.equal(cartao.cashbackPontos, 10); // 1000 × 1%
  assert.equal(cartao.custoFinal, 980);
});

test("parcelado rende a cada mês sobre o valor que ainda falta pagar", () => {
  // 1500 em 15x de 100: rende sobre 1500 no mês 1, 1400 no mês 2, ..., 100 no mês 15.
  // 1% × (1500 + 1400 + ... + 100) = 1% × 12000
  const parcelado = cenario(
    { ...comDescontoNoPix, valorParcelado: 1500, numParcelas: 15 },
    "parcelado",
  );

  assert.equal(parcelado.rendimentoCDI, 120);
});

test("rendimento de um mês não entra no saldo que rende no mês seguinte", () => {
  const parcelado = cenario(comDescontoNoPix, "parcelado");

  // Mês 1: 1200 rende 12,00. Mês 2: 600 rende 6,00 (e não 612 rendendo 6,12).
  assert.equal(parcelado.custoEfetivo, 1200);
  assert.equal(parcelado.rendimentoCDI, 18);
  assert.equal(parcelado.cashbackPontos, 12);
  assert.equal(parcelado.custoFinal, 1170);
});

test("ranking vai do menor para o maior custo final", () => {
  const posicoes = (input) =>
    calculate(input).ranking.map((s) => [s.posicao, s.key]);

  assert.deepEqual(posicoes(comDescontoNoPix), [
    [1, "pix"],
    [2, "cartao"],
    [3, "parcelado"],
  ]);
  // Sem desconto no PIX e sem juros: parcelado 975,00 < cartão 980,00 < PIX 1000,00
  assert.deepEqual(posicoes(mesmoPreco), [
    [1, "parcelado"],
    [2, "cartao"],
    [3, "pix"],
  ]);
});

test("cada posição informa quanto custa a mais que a melhor, em R$ e em %", () => {
  const ranking = calculate(comDescontoNoPix).ranking;

  assert.deepEqual(
    ranking.map((s) => s.diferenca),
    [0, 30, 220],
  );
  assert.deepEqual(
    ranking.map((s) => s.diferencaPct),
    [0, 3.16, 23.16], // 30 / 950 e 220 / 950
  );
});

test("a diferença para a melhor é decomposta em preço, CDI e pontos", () => {
  const cartao = cenario(comDescontoNoPix, "cartao");
  const parcelado = cenario(comDescontoNoPix, "parcelado");

  // 50 a mais no preço − 10 de CDI − 10 de pontos = 30 a mais no custo final
  assert.equal(cartao.deltaPreco, 50);
  assert.equal(cartao.deltaCDI, 10);
  assert.equal(cartao.deltaPontos, 10);
  // 250 a mais no preço − 18 de CDI − 12 de pontos = 220
  assert.equal(parcelado.deltaPreco, 250);
  assert.equal(parcelado.deltaCDI, 18);
  assert.equal(parcelado.deltaPontos, 12);
});

test("breakeven é o preço que faz a opção empatar com a melhor", () => {
  const cartao = cenario(comDescontoNoPix, "cartao").breakeven;
  const parcelado = cenario(comDescontoNoPix, "parcelado").breakeven;

  // Cartão: 950 ÷ (1 − 1% CDI − 1% pontos)
  assert.equal(cartao.valorAtual, 1000);
  assert.equal(cartao.valorBreakeven, 969.39);
  assert.equal(cartao.desconto, 30.61);
  assert.equal(cartao.descontoPct, 3.06);
  // Parcelado 2x: cada real custa 1 − 0,015 de CDI − 0,01 de pontos = 0,975
  assert.equal(parcelado.valorAtual, 1200);
  assert.equal(parcelado.valorBreakeven, 974.36);
  assert.equal(parcelado.desconto, 225.64);
});

test("breakeven do PIX é o custo final da melhor opção", () => {
  const pix = cenario(mesmoPreco, "pix").breakeven;

  assert.equal(pix.valorAtual, 1000);
  assert.equal(pix.valorBreakeven, 975);
  assert.equal(pix.desconto, 25);
  assert.equal(pix.descontoPct, 2.5);
});

test("a melhor opção não tem breakeven", () => {
  assert.equal(calculate(comDescontoNoPix).ranking[0].breakeven, null);
});

test("gráfico mostra o valor ainda não pago de cada opção, mês a mês", () => {
  assert.deepEqual(calculate(comDescontoNoPix).chartData, [
    { mes: "Mês 0", pix: 0, cartao: 1000, parcelado: 1200 },
    { mes: "Mês 1", pix: 0, cartao: 0, parcelado: 600 },
    { mes: "Mês 2", pix: 0, cartao: 0, parcelado: 0 },
  ]);
});

// ── Pontuação no cartão ──

test("sem pontuação: cartão e parcelado não abatem pontos", () => {
  const semPontos = { ...comDescontoNoPix, rewardSystemKey: "none" };
  const cartao = cenario(semPontos, "cartao");
  const parcelado = cenario(semPontos, "parcelado");

  assert.equal(cartao.cashbackPontos, 0);
  assert.equal(cartao.custoFinal, 990); // 1000 − 10 de CDI
  assert.equal(parcelado.cashbackPontos, 0);
  assert.equal(parcelado.custoFinal, 1182); // 1200 − 18 de CDI
});

test("sem pontuação: breakeven do cartão considera só o CDI", () => {
  const cartao = cenario(
    { ...comDescontoNoPix, rewardSystemKey: "none" },
    "cartao",
  ).breakeven;

  assert.equal(cartao.valorBreakeven, 959.6); // 950 ÷ (1 − 1% de CDI)
});

// ── Diagnóstico: qual meio é melhor ──
// CDI de 1% ao mês; C6 devolve 1% em pontos (dólar a R$ 5,00).
// 10x sem juros de 1000 rende 1% × (1000 + 900 + ... + 100) = 55,00.
const diagnosticos = [
  {
    caso: "PIX com 10% de desconto ganha de tudo",
    input: { valorPix: 900, valorCartao: 1000, valorParcelado: 1000, numParcelas: 10, rewardSystemKey: "c6" },
    ranking: [["pix", 900], ["parcelado", 935], ["cartao", 980]],
  },
  {
    caso: "PIX com 5% de desconto perde para 10x sem juros",
    input: { valorPix: 950, valorCartao: 1000, valorParcelado: 1000, numParcelas: 10, rewardSystemKey: "c6" },
    ranking: [["parcelado", 935], ["pix", 950], ["cartao", 980]],
  },
  {
    caso: "PIX com 6% de desconto: com C6, 10x sem juros ainda ganha",
    input: { valorPix: 940, valorCartao: 1000, valorParcelado: 1000, numParcelas: 10, rewardSystemKey: "c6" },
    ranking: [["parcelado", 935], ["pix", 940], ["cartao", 980]],
  },
  {
    caso: "PIX com 6% de desconto: sem pontuação, o PIX passa a ganhar",
    input: { valorPix: 940, valorCartao: 1000, valorParcelado: 1000, numParcelas: 10, rewardSystemKey: "none" },
    ranking: [["pix", 940], ["parcelado", 945], ["cartao", 990]],
  },
  {
    caso: "parcelado com 20% de juros perde para o cartão à vista",
    input: { valorPix: 1000, valorCartao: 1000, valorParcelado: 1200, numParcelas: 10, rewardSystemKey: "c6" },
    ranking: [["cartao", 980], ["pix", 1000], ["parcelado", 1122]],
  },
  {
    caso: "sem desconto e sem pontuação, o cartão à vista ganha do PIX pelo mês de CDI",
    input: { valorPix: 1000, valorCartao: 1000, valorParcelado: 1200, numParcelas: 10, rewardSystemKey: "none" },
    ranking: [["cartao", 990], ["pix", 1000], ["parcelado", 1134]],
  },
  {
    caso: "com CDI zero e sem pontuação, ganha o menor preço",
    input: { valorPix: 990, valorCartao: 1000, valorParcelado: 980, numParcelas: 10, cdiAnual: 0, rewardSystemKey: "none" },
    ranking: [["parcelado", 980], ["pix", 990], ["cartao", 1000]],
  },
];

for (const { caso, input, ranking } of diagnosticos) {
  test(`diagnóstico: ${caso}`, () => {
    const resultado = calculate({ cdiAnual: CDI_1PCT_AO_MES, usdBrl: 5, ...input });

    assert.deepEqual(
      resultado.ranking.map((s) => [s.key, s.custoFinal]),
      ranking,
    );
  });
}

test("diagnóstico: parcelado em 1x empata com o cartão à vista", () => {
  const ranking = calculate({
    ...comDescontoNoPix,
    valorPix: 1000,
    valorParcelado: 1000,
    numParcelas: 1,
  }).ranking;

  assert.deepEqual(
    ranking.map((s) => [s.posicao, s.key, s.custoFinal, s.diferenca]),
    [
      [1, "cartao", 980, 0],
      [2, "parcelado", 980, 0],
      [3, "pix", 1000, 20],
    ],
  );
});

test("diagnóstico: conseguindo o valor para valer a pena, a opção empata com a melhor", () => {
  const input = { ...comDescontoNoPix, valorPix: 940, valorParcelado: 1000, numParcelas: 10 };
  const antes = calculate(input).ranking;
  const melhor = antes[0];
  assert.equal(melhor.key, "parcelado");

  const depois = calculate({
    ...input,
    valorPix: antes.find((s) => s.key === "pix").breakeven.valorBreakeven,
    valorCartao: antes.find((s) => s.key === "cartao").breakeven.valorBreakeven,
  }).ranking;

  for (const s of depois) {
    assert.ok(
      Math.abs(s.custoFinal - melhor.custoFinal) <= 0.01,
      `${s.key} ficou em ${s.custoFinal}, esperado ${melhor.custoFinal}`,
    );
  }
});
