'use client';

import Image from 'next/image';
import { useState, useEffect, useCallback } from 'react';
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
} from './lib/calculator';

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

// Chart constants
const CHART = {
  cartao: '#26a69a',
  pix: '#ffb74d',
  parcelado: '#42a5f5',
  grid: '#242b3d',
  tick: '#8b949e',
};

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

  const [valorVista, setValorVista] = useState('');
  const [valorParcelado, setValorParcelado] = useState('');
  const [numParcelas, setNumParcelas] = useState('12');
  const [rewardKey] = useState('c6');

  const [result, setResult] = useState<CalculationResult | null>(null);

  useEffect(() => {
    fetch('/api/rates')
      .then((r) => r.json())
      .then((data) => {
        if (data.cdiAnual) setCdiAnual(data.cdiAnual);
        if (data.usdBrl) setUsdBrl(data.usdBrl);
        setRatesLoaded(true);
      })
      .catch(() => setRatesLoaded(true));
  }, []);

  const handleCalculate = useCallback(() => {
    const vv = parseFloat(valorVista.replace(',', '.'));
    const vp = parseFloat(valorParcelado.replace(',', '.'));
    const np = parseInt(numParcelas, 10);

    if (isNaN(vv) || isNaN(vp) || isNaN(np) || vv <= 0 || vp <= 0 || np < 1) {
      return;
    }

    const input: CalculationInput = {
      valorVista: vv,
      valorParcelado: vp,
      numParcelas: np,
      cdiAnual,
      usdBrl,
      rewardSystemKey: rewardKey,
    };

    setResult(calculate(input));
  }, [valorVista, valorParcelado, numParcelas, cdiAnual, usdBrl, rewardKey]);

  const comparisonData = result
    ? [
        {
          name: 'Cartão',
          custoFinal: result.vistaCartao.custoFinal,
          fill: CHART.cartao,
        },
        {
          name: 'PIX',
          custoFinal: result.vistaPix.custoFinal,
          fill: CHART.pix,
        },
        {
          name: 'Parcelado',
          custoFinal: result.parcelado.custoFinal,
          fill: CHART.parcelado,
        },
      ]
    : [];

  return (
    <div className='flex flex-1 flex-col items-center px-3 py-6 sm:px-6 sm:py-10'>
      {/* Header */}
      <header className='mb-6 sm:mb-8 text-center flex flex-col items-center'>
        <div className='relative w-[240px] h-[60px] sm:w-[320px] sm:h-[80px] lg:w-[400px] lg:h-[100px]'>
          <Image
            src='/app-logo.png'
            alt='À Vista ou A Prazo?'
            fill
            className='object-contain'
            priority
          />
        </div>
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
        />
        <RateBadge
          label='USD/BRL'
          value={fmt(usdBrl)}
          loaded={ratesLoaded}
          color='text-highlight'
        />
        <RateBadge
          label='Pontos'
          value={REWARD_SYSTEMS[rewardKey].name}
          loaded={true}
          color='text-accent-light'
        />
      </div>

      {/* Form */}
      <div className='w-full max-w-lg lg:max-w-2xl bg-card-bg border border-card-border rounded-xl p-4 sm:p-6'>
        <div className='grid grid-cols-2 gap-3 sm:gap-4'>
          <InputField
            id='valor-vista'
            label='Valor à vista (R$)'
            placeholder='1500'
            value={valorVista}
            onChange={setValorVista}
            hint='PIX ou cartão'
          />
          <InputField
            id='valor-parcelado'
            label='Valor parcelado (R$)'
            placeholder='1650'
            value={valorParcelado}
            onChange={setValorParcelado}
            hint='Soma das parcelas'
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
        </div>

        <button
          data-testid='calculator-calculate-submit'
          onClick={handleCalculate}
          className='mt-4 sm:mt-5 w-full py-3 rounded-lg font-semibold text-white bg-accent hover:bg-accent-light transition-colors duration-150 active:scale-[0.98] cursor-pointer text-sm'
        >
          Calcular
        </button>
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
              {result.melhor}
            </p>
          </div>

          {/* Scenario cards — stacked mobile, 3-col desktop */}
          <div className='grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4'>
            <ScenarioCard
              scenario={result.vistaCartao}
              isBest={result.melhor === result.vistaCartao.label}
              accent='teal'
              icon='💳'
            />
            <ScenarioCard
              scenario={result.vistaPix}
              isBest={result.melhor === result.vistaPix.label}
              accent='amber'
              icon='⚡'
            />
            <ScenarioCard
              scenario={result.parcelado}
              isBest={result.melhor === result.parcelado.label}
              accent='blue'
              icon='📅'
            />
          </div>

          {/* Breakeven */}
          {result.breakevens.length > 0 && (
            <div className='bg-card-bg border border-highlight-dim/20 rounded-xl p-4 sm:p-5'>
              <div className='flex items-center gap-2 mb-3'>
                <span className='text-base'>🎯</span>
                <h3 className='text-sm font-bold text-highlight'>
                  Valor para valer a pena
                </h3>
              </div>
              <p className='text-xs text-muted mb-4'>
                Para compensar frente ao{' '}
                <strong className='text-positive-light'>
                  {result.melhor}
                </strong>
                :
              </p>
              <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
                {result.breakevens.map((be) => (
                  <div
                    key={be.label}
                    className='bg-background/60 border border-card-border rounded-lg p-3 sm:p-4'
                  >
                    <div className='flex items-center justify-between mb-2'>
                      <span className='text-xs sm:text-sm font-semibold text-foreground/90'>
                        {be.label}
                      </span>
                      {be.desconto > 0 && (
                        <span className='text-[10px] font-bold px-1.5 py-0.5 rounded bg-negative/15 text-negative'>
                          -{be.descontoPct}%
                        </span>
                      )}
                    </div>
                    <div className='flex items-center gap-2 mb-2'>
                      <span className='text-xs line-through text-muted/60'>
                        {fmt(be.valorAtual)}
                      </span>
                      <span className='text-muted text-xs'>→</span>
                      <span className='text-sm font-bold text-highlight'>
                        {fmt(be.valorBreakeven)}
                      </span>
                    </div>
                    {be.desconto > 0 ? (
                      <p className='text-[11px] text-highlight/80 bg-highlight/5 rounded px-2.5 py-1.5'>
                        💬 &quot;{be.dica}&quot;
                      </p>
                    ) : (
                      <p className='text-[11px] text-positive/80 bg-positive/5 rounded px-2.5 py-1.5'>
                        ✅ Já compensa com o preço atual!
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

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
                    dataKey='vistaCartao'
                    name='Cartão'
                    stroke={CHART.cartao}
                    fill={CHART.cartao + '25'}
                    strokeWidth={2}
                  />
                  <Area
                    type='monotone'
                    dataKey='vistaPix'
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
              {[result.vistaCartao, result.vistaPix, result.parcelado].map(
                (s) => (
                  <div
                    key={s.label}
                    className={`rounded-lg p-3 text-xs ${
                      s.label === result.melhor
                        ? 'bg-positive/8 border border-positive/20'
                        : 'bg-background/40 border border-card-border/50'
                    }`}
                  >
                    <div className='flex items-center justify-between mb-2'>
                      <span className='font-semibold text-sm'>
                        {s.label}
                        {s.label === result.melhor && (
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
                {[result.vistaCartao, result.vistaPix, result.parcelado].map(
                  (s) => (
                    <tr
                      key={s.label}
                      className={`border-b border-card-border/50 ${
                        s.label === result.melhor ? 'bg-positive/5' : ''
                      }`}
                    >
                      <td className='py-3 pr-4 font-medium'>
                        {s.label}
                        {s.label === result.melhor && (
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
              <strong className='text-positive'>Cartão à vista:</strong>{' '}
              Dinheiro rende CDI por 1 mês até a fatura + pontos do{' '}
              {REWARD_SYSTEMS[rewardKey].name}.
            </p>
            <p>
              <strong className='text-highlight'>PIX:</strong> Pagamento
              imediato. Sem rendimento, sem pontos.
            </p>
            <p>
              <strong className='text-accent'>Parcelado:</strong> Dinheiro
              rende CDI enquanto parcelas não são pagas. Também acumula pontos.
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
}: {
  label: string;
  value: string;
  loaded: boolean;
  color: string;
}) {
  return (
    <div className='flex items-center gap-1.5 px-3 py-1.5 bg-card-bg border border-card-border rounded-full text-xs'>
      <span className='text-muted'>{label}</span>
      {loaded ? (
        <span className={`font-semibold ${color}`}>{value}</span>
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

function ScenarioCard({
  scenario,
  isBest,
  accent,
  icon,
}: {
  scenario: {
    label: string;
    custoEfetivo: number;
    rendimentoCDI: number;
    cashbackPontos: number;
    custoFinal: number;
  };
  isBest: boolean;
  accent: 'teal' | 'amber' | 'blue';
  icon: string;
}) {
  const styles = {
    teal: {
      text: 'text-positive-light',
      border: isBest ? 'border-positive/40' : 'border-card-border',
      bg: isBest ? 'bg-positive/5' : 'bg-card-bg',
    },
    amber: {
      text: 'text-highlight',
      border: isBest ? 'border-highlight-dim/40' : 'border-card-border',
      bg: isBest ? 'bg-highlight-dim/5' : 'bg-card-bg',
    },
    blue: {
      text: 'text-accent-light',
      border: isBest ? 'border-accent/40' : 'border-card-border',
      bg: isBest ? 'bg-accent/5' : 'bg-card-bg',
    },
  };

  const c = styles[accent];

  return (
    <div
      className={`${c.bg} border ${c.border} rounded-xl p-3 sm:p-5 transition-all`}
    >
      {/* Mobile: horizontal, Desktop: vertical */}
      <div className='flex items-center justify-between lg:flex-col lg:items-start lg:gap-3'>
        <div className='flex items-center gap-2'>
          <span className='text-base lg:text-xl'>{icon}</span>
          <span className={`text-xs lg:text-sm font-semibold ${c.text}`}>
            {scenario.label}
          </span>
          {isBest && (
            <span className='text-[9px] lg:text-[10px] font-bold px-1.5 py-0.5 rounded bg-positive/15 text-positive uppercase tracking-wider'>
              Melhor
            </span>
          )}
        </div>
        <span className='text-lg lg:text-2xl font-bold'>
          {fmt(scenario.custoFinal)}
        </span>
      </div>

      {/* Details line */}
      <div className='flex gap-3 sm:gap-4 mt-2 text-[11px] text-muted flex-wrap'>
        <span>Bruto: {fmt(scenario.custoEfetivo)}</span>
        {scenario.rendimentoCDI > 0 && (
          <span className='text-positive'>
            CDI: -{fmt(scenario.rendimentoCDI)}
          </span>
        )}
        {scenario.cashbackPontos > 0 && (
          <span className='text-accent'>
            Pts: -{fmt(scenario.cashbackPontos)}
          </span>
        )}
      </div>
    </div>
  );
}
