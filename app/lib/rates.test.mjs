import { test } from "node:test";
import assert from "node:assert/strict";
import { getRates } from "./rates.ts";

const CDI_URL = "bcdata.sgs.12/";
const PTAX_URL = "bcdata.sgs.1/";
const AWESOME_URL = "awesomeapi";

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

// Respostas reais de 01/12/2026
const cdiOk = () => json([{ data: "30/11/2026", valor: "0.050788" }]);
const ptaxOk = () => json([{ data: "01/12/2026", valor: "5.5686" }]);
const awesomeOk = () =>
  json({ USDBRL: { bid: "5.5922", create_date: "2026-12-01 20:48:31" } });

/**
 * fetch falso: cada fonte responde com o handler dado. Fonte sem handler
 * quebra o teste, para nenhuma chamada passar despercebida.
 */
function fontes({ cdi, ptax, awesome }) {
  const chamadas = [];
  const fetchFn = async (url, init) => {
    chamadas.push({ url, init });
    const handler = url.includes(AWESOME_URL)
      ? awesome
      : url.includes(CDI_URL)
        ? cdi
        : url.includes(PTAX_URL)
          ? ptax
          : undefined;
    if (!handler) throw new Error(`chamada inesperada: ${url}`);
    return handler();
  };
  return { fetchFn, chamadas };
}

const foraDoAr = () => {
  throw new TypeError("fetch failed");
};

// As falhas são registradas com console.error; silencia para a saída do teste ficar limpa.
const semLog = (t) => t.mock.method(console, "error", () => {});

test("com as fontes no ar: CDI do BCB anualizado e dólar da AwesomeAPI", async () => {
  const { fetchFn } = fontes({ cdi: cdiOk, awesome: awesomeOk });

  const taxas = await getRates(fetchFn);

  assert.equal(taxas.cdiAnual, 13.65); // (1 + 0,050788%)^252 − 1
  assert.equal(taxas.cdiFonte, "bcb");
  assert.equal(taxas.cdiData, "30/11/2026");
  assert.equal(taxas.usdBrl, 5.59);
  assert.equal(taxas.usdFonte, "awesomeapi");
  assert.equal(taxas.usdData, "01/12/2026");
});

test("AwesomeAPI respondendo erro: dólar vem da PTAX do BCB, não do valor fixo", async (t) => {
  semLog(t);
  const { fetchFn } = fontes({
    cdi: cdiOk,
    ptax: ptaxOk,
    awesome: () => json({ status: 429, code: "QuotaExceeded" }, 429),
  });

  const taxas = await getRates(fetchFn);

  assert.equal(taxas.usdBrl, 5.57);
  assert.equal(taxas.usdFonte, "bcb-ptax");
  assert.equal(taxas.usdData, "01/12/2026");
});

test("AwesomeAPI fora do ar: dólar vem da PTAX do BCB", async (t) => {
  semLog(t);
  const { fetchFn } = fontes({ cdi: cdiOk, ptax: ptaxOk, awesome: foraDoAr });

  const taxas = await getRates(fetchFn);

  assert.equal(taxas.usdBrl, 5.57);
  assert.equal(taxas.usdFonte, "bcb-ptax");
});

test("resposta 200 sem cotação conta como falha da fonte", async (t) => {
  semLog(t);
  const { fetchFn } = fontes({
    cdi: () => json([]),
    ptax: ptaxOk,
    awesome: () => json({ status: 429, message: "Quota exceeded" }),
  });

  const taxas = await getRates(fetchFn);

  assert.equal(taxas.cdiFonte, "padrao");
  assert.equal(taxas.usdFonte, "bcb-ptax");
});

test("sem nenhuma fonte de dólar: valor padrão vem sinalizado e o CDI continua real", async (t) => {
  semLog(t);
  const { fetchFn } = fontes({ cdi: cdiOk, ptax: foraDoAr, awesome: foraDoAr });

  const taxas = await getRates(fetchFn);

  assert.equal(taxas.usdBrl, 5);
  assert.equal(taxas.usdFonte, "padrao");
  assert.equal(taxas.usdData, null);
  assert.equal(taxas.cdiAnual, 13.65);
  assert.equal(taxas.cdiFonte, "bcb");
});

test("BCB fora do ar no CDI: valor padrão sinalizado, sem derrubar o dólar", async (t) => {
  semLog(t);
  const { fetchFn } = fontes({ cdi: foraDoAr, awesome: awesomeOk });

  const taxas = await getRates(fetchFn);

  assert.equal(taxas.cdiAnual, 14.15);
  assert.equal(taxas.cdiFonte, "padrao");
  assert.equal(taxas.cdiData, null);
  assert.equal(taxas.usdBrl, 5.59);
  assert.equal(taxas.usdFonte, "awesomeapi");
});

test("toda consulta é feita sem cache, para não servir cotação antiga", async () => {
  const { fetchFn, chamadas } = fontes({ cdi: cdiOk, awesome: awesomeOk });

  await getRates(fetchFn);

  assert.equal(chamadas.length, 2);
  for (const { url, init } of chamadas) {
    assert.equal(init?.cache, "no-store", url);
  }
});
