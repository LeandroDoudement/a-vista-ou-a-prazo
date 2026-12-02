'use client';

import { useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
} from 'recharts';
import {
  calculate,
  REWARD_SYSTEMS,
  type CalculationInput,
  type CalculationResult,
  type RankedScenario,
  type ScenarioKey,
} from './lib/calculator';
import type { Rates } from './lib/rates';

// ── Helpers ──

function fmt(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function pct(v: number): string {
  return (
    v.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + '%'
  );
}

/** Valor com sinal: positivo encarece a opção, negativo abate do custo */
function fmtSinal(v: number): string {
  if (v > 0) return `+ ${fmt(v)}`;
  if (v < 0) return `− ${fmt(-v)}`;
  return '—';
}

function parseValor(s: string): number {
  return parseFloat(s.replace(',', '.'));
}

function porSinal<T>(v: number, positivo: T, negativo: T, zero: T): T {
  if (v > 0) return positivo;
  if (v < 0) return negativo;
  return zero;
}

// Chart constants
const CHART = {
  cartao: '#26a69a',
  pix: '#ffb74d',
  parcelado: '#42a5f5',
  grid: '#242b3d',
  tick: '#8b949e',
};

// Identidade de cada opção na interface
const SCENARIO: Record<
  ScenarioKey,
  { icon: string; grafico: string; curto: string; text: string }
> = {
  pix: { icon: '⚡', grafico: 'PIX', curto: 'PIX', text: 'text-highlight' },
  cartao: {
    icon: '💳',
    grafico: 'Cartão',
    curto: 'cartão à vista',
    text: 'text-positive-light',
  },
  parcelado: {
    icon: '📅',
    grafico: 'Parcelado',
    curto: 'parcelado',
    text: 'text-accent-light',
  },
};

// De onde veio cada taxa e a que dia ela se refere
type OrigemTaxas = Pick<Rates, 'cdiFonte' | 'cdiData' | 'usdFonte' | 'usdData'>;

const SEM_FONTE: OrigemTaxas = {
  cdiFonte: 'padrao',
  cdiData: null,
  usdFonte: 'padrao',
  usdData: null,
};

const NOME_FONTE: Record<Rates['cdiFonte'] | Rates['usdFonte'], string> = {
  bcb: 'BCB',
  awesomeapi: 'AwesomeAPI',
  'bcb-ptax': 'PTAX do BCB',
  padrao: 'valor padrão',
};

function descreverTaxa(
  nome: string,
  fonte: keyof typeof NOME_FONTE,
  data: string | null,
): string {
  if (fonte === 'padrao') return `${nome}: valor padrão, fonte indisponível`;
  return data
    ? `${nome} de ${data} (${NOME_FONTE[fonte]})`
    : `${nome} via ${NOME_FONTE[fonte]}`;
}

const TT_STYLE = {
  background: '#171c28',
  border: '1px solid #242b3d',
  borderRadius: '6px',
  color: '#e6edf3',
  fontSize: '12px',
};

// ── Main Component ──

export default function Home() {
  const [cdiAnual, setCdiAnual] = useState<number>(14.15);
  const [usdBrl, setUsdBrl] = useState<number>(5.0);
  const [ratesLoaded, setRatesLoaded] = useState(false);
  const [origem, setOrigem] = useState<OrigemTaxas | null>(null);

  const [valorPix, setValorPix] = useState('');
  const [valorCartao, setValorCartao] = useState('');
  const [valorParcelado, setValorParcelado] = useState('');
  const [numParcelas, setNumParcelas] = useState('12');
  const [rewardKey, setRewardKey] = useState('c6');

  const [result, setResult] = useState<CalculationResult | null>(null);

  useEffect(() => {
    fetch('/api/rates')
      .then((r) => r.json())
      .then((data: Rates) => {
        if (data.cdiAnual) setCdiAnual(data.cdiAnual);
        if (data.usdBrl) setUsdBrl(data.usdBrl);
        setOrigem(data);
        setRatesLoaded(true);
      })
      .catch(() => {
        setOrigem(SEM_FONTE);
        setRatesLoaded(true);
      });
  }, []);

  const vPix = parseValor(valorPix);
  const vCartao = parseValor(valorCartao);
  const vParcelado = parseValor(valorParcelado);
  const nParcelas = parseInt(numParcelas, 10);
  const podeCalcular =
    vPix > 0 && vCartao > 0 && vParcelado > 0 && nParcelas >= 1;

  let hintPix = 'Preço com desconto do PIX';
  if (vPix > 0 && vCartao > 0) {
    hintPix = porSinal(
      vCartao - vPix,
      `${pct((1 - vPix / vCartao) * 100)} de desconto vs. cartão`,
      `${pct((vPix / vCartao - 1) * 100)} acima do cartão`,
      'Mesmo preço do cartão',
    );
  }
  const hintParcelado =
    vParcelado > 0 && nParcelas >= 1
      ? `${nParcelas}x de ${fmt(vParcelado / nParcelas)}`
      : 'Soma das parcelas';

  const handleCalculate = () => {
    if (!podeCalcular) return;

    const input: CalculationInput = {
      valorPix: vPix,
      valorCartao: vCartao,
      valorParcelado: vParcelado,
      numParcelas: nParcelas,
      cdiAnual,
      usdBrl,
      rewardSystemKey: rewardKey,
    };

    setResult(calculate(input));
  };

  const ranking = result?.ranking ?? [];
  const [melhor, segundo] = ranking;
  const maiorDiferenca = ranking.length
    ? ranking[ranking.length - 1].diferenca
    : 0;

  const pontua = (result?.rewardSystem.pointsPerDollar ?? 0) > 0;

  const comparisonData = ranking.map((s) => ({
    name: SCENARIO[s.key].grafico,
    custoFinal: s.custoFinal,
    fill: CHART[s.key],
  }));

  return (
    <div className='flex flex-1 flex-col items-center px-3 py-6 sm:px-6 sm:py-10'>
      {/* Header */}
      <header className='mb-6 sm:mb-8 text-center flex flex-col items-center'>
        <h1 className='text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground'>
          À Vista ou A Prazo?
        </h1>
        <p className='mt-1.5 text-muted text-xs sm:text-sm'>
          Calculadora de comparação de pagamento • CDI, pontos e câmbio
        </p>
      </header>

      {/* Rates Banner */}
      <div className='w-full max-w-lg lg:max-w-2xl mb-5 sm:mb-6 flex flex-wrap gap-2 sm:gap-3 justify-center'>
        <RateBadge
          label='CDI'
          value={pct(cdiAnual)}
          loaded={ratesLoaded}
          color='text-positive-light'
          aviso={origem?.cdiFonte === 'padrao'}
        />
        <RateBadge
          label='USD/BRL'
          value={fmt(usdBrl)}
          loaded={ratesLoaded}
          color='text-highlight'
          aviso={origem?.usdFonte === 'padrao'}
        />
        {origem && (
          <p className='w-full text-center text-[10px] text-muted/70'>
            {descreverTaxa('CDI', origem.cdiFonte, origem.cdiData)} ·{' '}
            {descreverTaxa('Dólar', origem.usdFonte, origem.usdData)}
          </p>
        )}
      </div>

      {/* Form */}
      <div className='w-full max-w-lg lg:max-w-2xl bg-card-bg border border-card-border rounded-xl p-4 sm:p-6'>
        <div className='grid grid-cols-2 gap-3 sm:gap-4'>
          <InputField
            id='valor-pix'
            label='À vista no PIX'
            placeholder='1425'
            value={valorPix}
            onChange={setValorPix}
            hint={hintPix}
          />
          <InputField
            id='valor-cartao'
            label='À vista no cartão'
            placeholder='1500'
            value={valorCartao}
            onChange={setValorCartao}
            hint='1x, pago na próxima fatura'
          />
          <InputField
            id='valor-parcelado'
            label='Total parcelado'
            placeholder='1650'
            value={valorParcelado}
            onChange={setValorParcelado}
            hint={hintParcelado}
          />
          <InputField
            id='num-parcelas'
            label='Nº de parcelas'
            placeholder='12'
            value={numParcelas}
            onChange={setNumParcelas}
          />
          <InputField
            id='cdi-anual'
            label='CDI anual (%)'
            placeholder='14.15'
            value={String(cdiAnual)}
            onChange={(v) => setCdiAnual(parseFloat(v.replace(',', '.')) || 0)}
            hint='Dados do BCB'
          />
          <SelectField
            id='pontuacao-cartao'
            label='Pontuação no cartão'
            value={rewardKey}
            onChange={setRewardKey}
            options={Object.entries(REWARD_SYSTEMS).map(([value, system]) => ({
              value,
              label: system.name,
            }))}
          />
        </div>

        <button
          data-testid='calculator-calculate-submit'
          onClick={handleCalculate}
          disabled={!podeCalcular}
          className='mt-4 sm:mt-5 w-full py-3 rounded-lg font-semibold text-white bg-accent hover:bg-accent-light transition-colors duration-150 active:scale-[0.98] cursor-pointer text-sm disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-accent disabled:active:scale-100'
        >
          Calcular
        </button>
        {!podeCalcular && (
          <p className='mt-2 text-center text-[11px] text-muted/70'>
            Preencha os três valores e o nº de parcelas para comparar.
          </p>
        )}
      </div>

      {/* Results */}
      {result && (
        <div className='w-full max-w-lg lg:max-w-5xl mt-6 sm:mt-8 space-y-4 sm:space-y-6'>
          {/* Winner */}
          <div className='text-center p-3 sm:p-4 rounded-lg bg-positive/8 border border-positive/25'>
            <p className='text-muted text-[11px] sm:text-xs uppercase tracking-wider mb-0.5'>
              Melhor opção
            </p>
            <p className='text-lg sm:text-xl font-bold text-positive-light'>
              {melhor.label}
            </p>
            <p className='mt-1 text-xs text-muted'>
              Custo final de{' '}
              <strong className='text-foreground'>
                {fmt(melhor.custoFinal)}
              </strong>
              {segundo.diferenca > 0
                ? ` · ${fmt(segundo.diferenca)} a menos que a 2ª opção`
                : ' · empatada com a 2ª opção'}
            </p>
          </div>

          {/* Ranking — da melhor para a pior, com o porquê de cada posição */}
          <div>
            <div className='mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5'>
              <h3 className='text-sm font-bold'>Ranking das opções</h3>
              <span className='text-[11px] text-muted'>
                Custo final = preço − CDI − pontos
              </span>
            </div>
            <ol className='space-y-3 sm:space-y-4'>
              {ranking.map((item) => (
                <RankingItem
                  key={item.key}
                  item={item}
                  melhor={melhor}
                  maiorDiferenca={maiorDiferenca}
                />
              ))}
            </ol>
          </div>

          {/* Charts — stacked mobile, 2-col desktop */}
          <div className='grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6'>
            <div className='bg-card-bg border border-card-border rounded-xl p-3 sm:p-5'>
              <h3 className='text-xs font-semibold text-muted mb-3 sm:mb-4'>
                Custo Final Efetivo
              </h3>
              <ResponsiveContainer width='100%' height={220}>
                <BarChart data={comparisonData} barSize={36}>
                  <CartesianGrid
                    strokeDasharray='3 3'
                    stroke={CHART.grid}
                  />
                  <XAxis
                    dataKey='name'
                    tick={{ fill: CHART.tick, fontSize: 11 }}
                    axisLine={{ stroke: CHART.grid }}
                  />
                  <YAxis
                    tick={{ fill: CHART.tick, fontSize: 11 }}
                    axisLine={{ stroke: CHART.grid }}
                    tickFormatter={(v) => `R$${v}`}
                    width={65}
                  />
                  <Tooltip
                    contentStyle={TT_STYLE}
                    formatter={(value) => [fmt(Number(value)), 'Custo Final']}
                  />
                  <Bar dataKey='custoFinal' radius={[4, 4, 0, 0]}>
                    {comparisonData.map((entry, i) => (
                      <rect key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className='bg-card-bg border border-card-border rounded-xl p-3 sm:p-5'>
              <h3 className='text-xs font-semibold text-muted mb-3 sm:mb-4'>
                Saldo ao Longo do Tempo
              </h3>
              <ResponsiveContainer width='100%' height={220}>
                <AreaChart data={result.chartData}>
                  <CartesianGrid
                    strokeDasharray='3 3'
                    stroke={CHART.grid}
                  />
                  <XAxis
                    dataKey='mes'
                    tick={{ fill: CHART.tick, fontSize: 11 }}
                    axisLine={{ stroke: CHART.grid }}
                  />
                  <YAxis
                    tick={{ fill: CHART.tick, fontSize: 11 }}
                    axisLine={{ stroke: CHART.grid }}
                    tickFormatter={(v) => `R$${v}`}
                    width={65}
                  />
                  <Tooltip
                    contentStyle={TT_STYLE}
                    formatter={(value) => fmt(Number(value))}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '11px', color: CHART.tick }}
                  />
                  <Area
                    type='monotone'
                    dataKey='parcelado'
                    name='Parcelado'
                    stroke={CHART.parcelado}
                    fill={CHART.parcelado + '25'}
                    strokeWidth={2}
                  />
                  <Area
                    type='monotone'
                    dataKey='cartao'
                    name='Cartão'
                    stroke={CHART.cartao}
                    fill={CHART.cartao + '25'}
                    strokeWidth={2}
                  />
                  <Area
                    type='monotone'
                    dataKey='pix'
                    name='PIX'
                    stroke={CHART.pix}
                    fill={CHART.pix + '25'}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Detail — card layout on mobile, table on desktop */}
          <div className='bg-card-bg border border-card-border rounded-xl p-3 sm:p-5'>
            <h3 className='text-xs font-semibold text-muted mb-3 sm:mb-4'>
              Detalhamento
            </h3>

            {/* Mobile: card layout */}
            <div className='lg:hidden space-y-2'>
              {ranking.map(
                (s) => (
                  <div
                    key={s.key}
                    className={`rounded-lg p-3 text-xs ${
                      s.posicao === 1
                        ? 'bg-positive/8 border border-positive/20'
                        : 'bg-background/40 border border-card-border/50'
                    }`}
                  >
                    <div className='flex items-center justify-between mb-2'>
                      <span className='font-semibold text-sm'>
                        {s.posicao}º · {s.label}
                        {s.posicao === 1 && (
                          <span className='ml-1.5 text-[10px] text-positive'>
                            ✓
                          </span>
                        )}
                      </span>
                      <span className='font-bold text-sm'>
                        {fmt(s.custoFinal)}
                      </span>
                    </div>
                    <div className='grid grid-cols-3 gap-2 text-muted'>
                      <div>
                        <p className='text-[10px] uppercase tracking-wider mb-0.5'>
                          Bruto
                        </p>
                        <p className='text-foreground/80'>
                          {fmt(s.custoEfetivo)}
                        </p>
                      </div>
                      <div>
                        <p className='text-[10px] uppercase tracking-wider mb-0.5'>
                          CDI
                        </p>
                        <p className='text-positive'>
                          {s.rendimentoCDI > 0
                            ? `- ${fmt(s.rendimentoCDI)}`
                            : '—'}
                        </p>
                      </div>
                      <div>
                        <p className='text-[10px] uppercase tracking-wider mb-0.5'>
                          Pontos
                        </p>
                        <p className='text-accent'>
                          {s.cashbackPontos > 0
                            ? `- ${fmt(s.cashbackPontos)}`
                            : '—'}
                        </p>
                      </div>
                    </div>
                  </div>
                ),
              )}
            </div>

            {/* Desktop: table layout */}
            <table className='hidden lg:table w-full text-sm'>
              <thead>
                <tr className='text-muted text-left border-b border-card-border'>
                  <th className='pb-3 pr-4'>Cenário</th>
                  <th className='pb-3 pr-4 text-right'>Custo Bruto</th>
                  <th className='pb-3 pr-4 text-right'>Rendimento CDI</th>
                  <th className='pb-3 pr-4 text-right'>Cashback Pontos</th>
                  <th className='pb-3 text-right font-bold'>Custo Final</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map(
                  (s) => (
                    <tr
                      key={s.key}
                      className={`border-b border-card-border/50 ${
                        s.posicao === 1 ? 'bg-positive/5' : ''
                      }`}
                    >
                      <td className='py-3 pr-4 font-medium'>
                        {s.posicao}º · {s.label}
                        {s.posicao === 1 && (
                          <span className='ml-2 text-xs text-positive'>
                            ✓ Melhor
                          </span>
                        )}
                      </td>
                      <td className='py-3 pr-4 text-right'>
                        {fmt(s.custoEfetivo)}
                      </td>
                      <td className='py-3 pr-4 text-right text-positive'>
                        {s.rendimentoCDI > 0
                          ? `- ${fmt(s.rendimentoCDI)}`
                          : '—'}
                      </td>
                      <td className='py-3 pr-4 text-right text-accent'>
                        {s.cashbackPontos > 0
                          ? `- ${fmt(s.cashbackPontos)}`
                          : '—'}
                      </td>
                      <td className='py-3 text-right font-bold'>
                        {fmt(s.custoFinal)}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>

          {/* Explanation */}
          <div className='bg-card-bg border border-card-border rounded-xl p-3 sm:p-5 text-xs text-muted space-y-2'>
            <h3 className='font-semibold text-foreground text-sm mb-2'>
              Como funciona?
            </h3>
            <p>
              <strong className='text-highlight'>PIX:</strong> Pagamento
              imediato pelo preço do PIX. Sem rendimento, sem pontos.
            </p>
            <p>
              <strong className='text-positive'>Cartão à vista:</strong> O
              preço do cartão rende CDI por 1 mês, até a fatura
              {pontua
                ? `, e acumula pontos do ${result.rewardSystem.name}.`
                : '. Sem pontuação no cartão.'}
            </p>
            <p>
              <strong className='text-accent'>Parcelado:</strong> A cada mês
              rende CDI o valor que ainda falta pagar. Em 15x de R$ 100, rende
              sobre R$ 1.500 no 1º mês, R$ 1.400 no 2º, e assim por diante.
              {pontua && ' Também acumula pontos.'}
            </p>
            <p>
              <strong className='text-foreground'>Ranking:</strong> As opções
              são ordenadas pelo custo final (preço − rendimento CDI −
              pontos). A diferença para a melhor é aberta nesses três fatores,
              e o valor para valer a pena é o preço que faria a opção empatar
              com ela.
            </p>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className='mt-8 sm:mt-12 text-center text-[10px] text-muted/50'>
        <p>Taxas via BCB e AwesomeAPI</p>
      </footer>
    </div>
  );
}

// ── Sub-components ──

function RateBadge({
  label,
  value,
  loaded,
  color,
  aviso = false,
}: {
  label: string;
  value: string;
  loaded: boolean;
  color: string;
  /** A fonte não respondeu e o valor exibido é o padrão */
  aviso?: boolean;
}) {
  return (
    <div
      title={aviso ? 'Valor padrão: a fonte não respondeu' : undefined}
      className={`flex items-center gap-1.5 px-3 py-1.5 bg-card-bg border rounded-full text-xs ${
        aviso ? 'border-negative/50' : 'border-card-border'
      }`}
    >
      <span className='text-muted'>{label}</span>
      {loaded ? (
        <span
          className={`font-semibold ${aviso ? 'text-negative' : color}`}
        >
          {aviso && '⚠ '}
          {value}
        </span>
      ) : (
        <span className='w-12 h-3 bg-card-border rounded animate-pulse' />
      )}
    </div>
  );
}

function InputField({
  id,
  label,
  placeholder,
  value,
  onChange,
  hint,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
}) {
  return (
    <div className='flex flex-col gap-1'>
      <label
        htmlFor={id}
        className='text-[11px] font-medium text-muted uppercase tracking-wider'
      >
        {label}
      </label>
      <input
        id={id}
        data-testid={`calculator-${id}-input`}
        type='text'
        inputMode='decimal'
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className='w-full px-3 py-2.5 bg-background border border-card-border rounded-lg text-foreground text-sm placeholder:text-muted/40 focus:outline-none focus:ring-1 focus:ring-accent/40 focus:border-accent/60 transition-all'
      />
      {hint && <span className='text-[10px] text-muted/60'>{hint}</span>}
    </div>
  );
}

function SelectField({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className='flex flex-col gap-1'>
      <label
        htmlFor={id}
        className='text-[11px] font-medium text-muted uppercase tracking-wider'
      >
        {label}
      </label>
      <select
        id={id}
        data-testid={`calculator-${id}-select`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className='w-full px-3 py-2.5 bg-background border border-card-border rounded-lg text-foreground text-sm [color-scheme:dark] focus:outline-none focus:ring-1 focus:ring-accent/40 focus:border-accent/60 transition-all cursor-pointer'
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function RankingItem({
  item,
  melhor,
  maiorDiferenca,
}: {
  item: RankedScenario;
  melhor: RankedScenario;
  maiorDiferenca: number;
}) {
  const visual = SCENARIO[item.key];
  const isBest = item.posicao === 1;
  const be = item.breakeven;

  // Quanto cada fator encarece (+) ou abate (−) em relação à melhor opção
  const fatores = [
    {
      label: porSinal(
        item.deltaPreco,
        'Preço mais alto',
        'Preço mais baixo',
        'Mesmo preço',
      ),
      valor: item.deltaPreco,
    },
    {
      label: porSinal(
        item.deltaCDI,
        'Rende mais CDI',
        'Rende menos CDI',
        'Mesmo rendimento de CDI',
      ),
      valor: -item.deltaCDI,
    },
    {
      label: porSinal(
        item.deltaPontos,
        'Ganha mais pontos',
        'Ganha menos pontos',
        'Mesmos pontos',
      ),
      valor: -item.deltaPontos,
    },
  ];

  return (
    <li
      data-testid={`ranking-${item.key}`}
      className={`rounded-xl border p-3 sm:p-5 ${
        isBest
          ? 'bg-positive/5 border-positive/40'
          : 'bg-card-bg border-card-border'
      }`}
    >
      <div className='flex items-start gap-3'>
        <span
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
            isBest
              ? 'bg-positive/20 text-positive-light'
              : 'bg-card-border text-muted'
          }`}
        >
          {item.posicao}º
        </span>

        <div className='min-w-0 flex-1'>
          <div className='flex flex-wrap items-baseline justify-between gap-x-3'>
            <span className='flex items-center gap-2'>
              <span className='text-base lg:text-lg'>{visual.icon}</span>
              <span className={`text-sm font-semibold ${visual.text}`}>
                {item.label}
              </span>
            </span>
            <span className='text-lg lg:text-2xl font-bold tabular-nums'>
              {fmt(item.custoFinal)}
            </span>
          </div>

          {/* Distância para a melhor opção */}
          {isBest ? (
            <p className='mt-0.5 text-xs font-medium text-positive'>
              Menor custo final
            </p>
          ) : item.diferenca > 0 ? (
            <>
              <p className='mt-0.5 text-xs font-medium text-negative'>
                + {fmt(item.diferenca)} (+{pct(item.diferencaPct)}) vs. a
                melhor
              </p>
              <div
                role='img'
                aria-label={`Distância para a melhor opção: ${fmt(item.diferenca)}`}
                className='mt-2 h-1.5 rounded-full bg-background/70'
              >
                <div
                  className='h-full rounded-full bg-negative/70'
                  style={{
                    width: `${(item.diferenca / maiorDiferenca) * 100}%`,
                  }}
                />
              </div>
            </>
          ) : (
            <p className='mt-0.5 text-xs font-medium text-muted'>
              Empate com a melhor opção
            </p>
          )}

          {/* Composição do custo */}
          <div className='mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted'>
            <span>Preço: {fmt(item.custoEfetivo)}</span>
            {item.rendimentoCDI > 0 ? (
              <span className='text-positive'>
                CDI: − {fmt(item.rendimentoCDI)}
              </span>
            ) : (
              <span>Sem rendimento</span>
            )}
            {item.cashbackPontos > 0 ? (
              <span className='text-accent'>
                Pontos: − {fmt(item.cashbackPontos)}
              </span>
            ) : (
              <span>Sem pontos</span>
            )}
          </div>
        </div>
      </div>

      {be && (
        <div className='mt-3 grid grid-cols-1 lg:grid-cols-2 gap-3'>
          {/* Por que está nesta posição */}
          <div className='rounded-lg border border-card-border bg-background/60 p-3'>
            <p className='mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted'>
              {item.diferenca > 0 ? 'Por que perde para o' : 'Comparado com o'}{' '}
              {SCENARIO[melhor.key].curto}
            </p>
            <dl className='space-y-1 text-xs'>
              {fatores.map((f) => (
                <div
                  key={f.label}
                  className='flex items-baseline justify-between gap-3'
                >
                  <dt className='text-foreground/80'>{f.label}</dt>
                  <dd
                    className={`tabular-nums ${porSinal(
                      f.valor,
                      'text-negative',
                      'text-positive',
                      'text-muted',
                    )}`}
                  >
                    {fmtSinal(f.valor)}
                  </dd>
                </div>
              ))}
              <div className='flex items-baseline justify-between gap-3 border-t border-card-border pt-1.5 font-semibold'>
                <dt>Custa a mais no final</dt>
                <dd
                  className={`tabular-nums ${
                    item.diferenca > 0 ? 'text-negative' : 'text-muted'
                  }`}
                >
                  {fmtSinal(item.diferenca)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Valor para valer a pena */}
          <div className='rounded-lg border border-highlight-dim/20 bg-background/60 p-3'>
            <div className='mb-2 flex items-center justify-between gap-2'>
              <p className='text-[11px] font-semibold uppercase tracking-wider text-highlight'>
                🎯 Valor para valer a pena
              </p>
              {be.desconto > 0 && (
                <span className='text-[10px] font-bold px-1.5 py-0.5 rounded bg-negative/15 text-negative'>
                  -{pct(be.descontoPct)}
                </span>
              )}
            </div>
            {be.desconto > 0 ? (
              <>
                <div className='flex items-center gap-2 mb-2'>
                  <span className='text-xs line-through text-muted/60'>
                    {fmt(be.valorAtual)}
                  </span>
                  <span className='text-muted text-xs'>→</span>
                  <span className='text-sm font-bold text-highlight'>
                    {fmt(be.valorBreakeven)}
                  </span>
                </div>
                <p className='text-[11px] text-highlight/80 bg-highlight/5 rounded px-2.5 py-1.5'>
                  💬 &quot;{be.dica}&quot;
                </p>
              </>
            ) : (
              <p className='text-[11px] text-positive/80 bg-positive/5 rounded px-2.5 py-1.5'>
                ✅ Já empata com a melhor opção no preço atual
              </p>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
