// Busca CDI e USD/BRL nas fontes públicas. Sem dependência do Next, para poder ser testado.

export type CdiFonte = "bcb" | "padrao";
export type UsdFonte = "awesomeapi" | "bcb-ptax" | "padrao";

export interface Rates {
  cdiAnual: number; // % anual
  cdiFonte: CdiFonte;
  /** Dia a que a taxa se refere (dd/mm/aaaa). null quando é o valor padrão */
  cdiData: string | null;
  usdBrl: number;
  usdFonte: UsdFonte;
  /** Dia a que a cotação se refere (dd/mm/aaaa). null quando é o valor padrão */
  usdData: string | null;
  fetchedAt: string;
}

/** Usados só quando nenhuma fonte responde */
export const CDI_PADRAO = 14.15;
export const USD_PADRAO = 5.0;

const SERIE_CDI_DIARIO = 12;
const SERIE_PTAX_VENDA = 1;
const TIMEOUT_MS = 5000;

const urlBCB = (serie: number) =>
  `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${serie}/dados/ultimos/1?formato=json`;
const URL_AWESOME_USD = "https://economia.awesomeapi.com.br/json/last/USD-BRL";

type Fetch = typeof fetch;
type Cotacao = { valor: number; data: string | null };

async function getJson(fetchFn: Fetch, url: string): Promise<unknown> {
  // no-store: o cache de fetch do Next só grava respostas 200 e continua servindo
  // a última quando a fonte passa a falhar, o que congela a cotação sem aviso.
  const res = await fetchFn(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function numeroPositivo(texto: string | undefined): number {
  const n = parseFloat(texto ?? "");
  if (!Number.isFinite(n) || n <= 0) throw new Error("resposta sem valor");
  return n;
}

async function ultimoValorBCB(fetchFn: Fetch, serie: number): Promise<Cotacao> {
  const dados = (await getJson(fetchFn, urlBCB(serie))) as
    | { data?: string; valor?: string }[]
    | undefined;
  const ultimo = Array.isArray(dados) ? dados[dados.length - 1] : undefined;
  return { valor: numeroPositivo(ultimo?.valor), data: ultimo?.data ?? null };
}

async function usdAwesomeApi(fetchFn: Fetch): Promise<Cotacao> {
  const dados = (await getJson(fetchFn, URL_AWESOME_USD)) as
    | { USDBRL?: { bid?: string; create_date?: string } }
    | undefined;
  const valor = numeroPositivo(dados?.USDBRL?.bid);
  // create_date vem como "aaaa-mm-dd hh:mm:ss"
  const [ano, mes, dia] = (dados?.USDBRL?.create_date ?? "").slice(0, 10).split("-");
  return { valor, data: dia ? `${dia}/${mes}/${ano}` : null };
}

async function buscarCdi(
  fetchFn: Fetch
): Promise<Pick<Rates, "cdiAnual" | "cdiFonte" | "cdiData">> {
  try {
    const { valor, data } = await ultimoValorBCB(fetchFn, SERIE_CDI_DIARIO);
    const anual = (Math.pow(1 + valor / 100, 252) - 1) * 100;
    return { cdiAnual: round(anual), cdiFonte: "bcb", cdiData: data };
  } catch (e) {
    console.error("[rates] CDI (BCB) falhou:", e);
    return { cdiAnual: CDI_PADRAO, cdiFonte: "padrao", cdiData: null };
  }
}

async function buscarUsd(
  fetchFn: Fetch
): Promise<Pick<Rates, "usdBrl" | "usdFonte" | "usdData">> {
  try {
    const { valor, data } = await usdAwesomeApi(fetchFn);
    return { usdBrl: round(valor), usdFonte: "awesomeapi", usdData: data };
  } catch (e) {
    console.error("[rates] USD/BRL (AwesomeAPI) falhou:", e);
  }
  try {
    const { valor, data } = await ultimoValorBCB(fetchFn, SERIE_PTAX_VENDA);
    return { usdBrl: round(valor), usdFonte: "bcb-ptax", usdData: data };
  } catch (e) {
    console.error("[rates] USD/BRL (PTAX do BCB) falhou:", e);
  }
  return { usdBrl: USD_PADRAO, usdFonte: "padrao", usdData: null };
}

/**
 * CDI anual e USD/BRL do momento. Cada taxa informa de onde veio, e uma fonte
 * fora do ar não afeta a outra taxa.
 */
export async function getRates(fetchFn: Fetch = fetch): Promise<Rates> {
  const [cdi, usd] = await Promise.all([buscarCdi(fetchFn), buscarUsd(fetchFn)]);
  return { ...cdi, ...usd, fetchedAt: new Date().toISOString() };
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
