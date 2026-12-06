'use client';

import React from 'react';
import { motion } from 'framer-motion';
import {
    ArrowUpRight,
    ArrowDownLeft,
    Scale,
    Utensils,
    ShoppingBag,
    Receipt,
    Car,
    Layers,
    Package,
    SlidersHorizontal,
    AlertTriangle,
} from 'lucide-react';
import { BudgetConfig, CategoryType, Transaction } from '@/types/finance';
import { formatBRL } from '@/utils/parsers';
import {
    CATEGORY_META,
    computeFinanceMetrics,
    DateInfo,
    normalizePaymentMethod,
} from '@/utils/financeHelpers';
import {
    SplitCurrencyTicker,
    SPRING_GENTLE,
    SPRING_SNAPPY,
} from './VisualPrimitives';
import { MonthSelector } from './MonthSelector';

type MetricsType = ReturnType<typeof computeFinanceMetrics>;

function CategoryIcon({ category }: { category: CategoryType }) {
    const cls = 'h-4 w-4';
    switch (category) {
        case 'food':
            return <Utensils className={cls} strokeWidth={1.8} />;
        case 'market':
            return <ShoppingBag className={cls} strokeWidth={1.8} />;
        case 'bills':
            return <Receipt className={cls} strokeWidth={1.8} />;
        case 'transport':
            return <Car className={cls} strokeWidth={1.8} />;
        case 'installments':
            return <Layers className={cls} strokeWidth={1.8} />;
        default:
            return <Package className={cls} strokeWidth={1.8} />;
    }
}

export function HomeTab({
                            config,
                            dateInfo,
                            metrics,
                            syncing,
                            listFilter,
                            setListFilter,
                            onSelectMonth,
                            onOpenLimits,
                            onOpenResumo,
                            onOpenCartoes,
                            onSelectTx,
                        }: {
    config: BudgetConfig;
    dateInfo: DateInfo;
    metrics: MetricsType;
    syncing: boolean;
    listFilter: 'month' | 'today';
    setListFilter: (filter: 'month' | 'today') => void;
    onSelectMonth: (monthPrefix: string) => void;
    onOpenLimits: () => void;
    onOpenResumo: () => void;
    onOpenCartoes: () => void;
    onSelectTx: (tx: Transaction) => void;
    onDeleteTx: (id: string) => void;
}) {
    const displayedTransactions =
        listFilter === 'today' ? metrics.todayExpenses : metrics.monthTransactions;

    const maxSpark = Math.max(...metrics.sparklineValues, 1);
    const sparkPoints = metrics.sparklineValues
        .map((val, idx) => {
            const x = (idx / Math.max(1, metrics.sparklineValues.length - 1)) * 68 + 2;
            const y = 24 - (val / maxSpark) * 20;
            return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');

    const radius = 15;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset =
        circumference - (metrics.invoiceShareOfBudget / 100) * circumference;

    const showCashflow = Boolean(config.showCashflowMetrics);

    return (
        <motion.div
            key="tab-inicio"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={SPRING_GENTLE}
            className="space-y-4"
        >
            <MonthSelector dateInfo={dateInfo} onSelectMonth={onSelectMonth} />

            {metrics.missingBudgetHistory && (
                <div className="flex items-start gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <span>
                        Sem histórico de teto salvo para <strong>{dateInfo.monthLabel} {dateInfo.yearLabel}</strong>. Exibindo o teto atual ({formatBRL(metrics.effectiveBudget, false)}) como referência.
                    </span>
                </div>
            )}

            {/* CARD PRINCIPAL DE ORÇAMENTO DISPONÍVEL */}
            <section className="finago-surface-1 relative overflow-hidden rounded-[26px] p-5">
                <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#9CA8A0]">
            {dateInfo.isFutureMonth
                ? `Previsto em ${dateInfo.monthLabel} ${dateInfo.yearLabel}`
                : `Disponível até ${dateInfo.lastDayLabel}`}
          </span>

                    <div className="flex items-center gap-1.5">
            <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    metrics.isOverPace
                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                        : 'border-[#22C55E]/30 bg-[#22C55E]/10 text-[#22C55E]'
                }`}
            >
              <span
                  className={`h-1.5 w-1.5 rounded-full ${
                      metrics.isOverPace ? 'bg-amber-400' : 'bg-[#22C55E]'
                  }`}
              />
                {dateInfo.isFutureMonth
                    ? 'Projeção'
                    : metrics.isOverPace
                        ? 'Acima do ritmo'
                        : 'No ritmo'}
            </span>

                        <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#9CA8A0]">
              {metrics.activeBanksCount}{' '}
                            {metrics.activeBanksCount === 1 ? 'banco' : 'bancos'}
            </span>
                    </div>
                </div>

                <div className="mt-2.5 flex items-baseline gap-2">
                    <SplitCurrencyTicker value={metrics.remainingBudget} size="hero" />
                    {dateInfo.isFutureMonth && (
                        <span className="rounded-md border border-sky-400/30 bg-sky-400/10 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                            Previsto
                        </span>
                    )}
                </div>

                <p className="mt-2 text-xs text-[#9CA8A0]">
                    Ritmo sugerido de{' '}
                    <strong className="font-mono font-semibold text-[#F5F7F5]">
                        {formatBRL(metrics.dailyAllowance, false)}/dia
                    </strong>{' '}
                    {dateInfo.isCurrentMonth
                        ? `nos próximos ${dateInfo.remainingDays} ${dateInfo.remainingDays === 1 ? 'dia' : 'dias'}`
                        : `em ${dateInfo.lastDayOfMonth} dias`}
                </p>

                {/* Barra de consumo mensal com marcador de ritmo */}
                <div className="relative mt-4">
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                        <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${metrics.progressPercent}%` }}
                            transition={{ duration: 0.7, ease: 'easeOut' }}
                            className={`h-full rounded-full ${
                                metrics.isOverPace
                                    ? 'bg-gradient-to-r from-[#22C55E] via-amber-400 to-amber-500'
                                    : 'bg-gradient-to-r from-[#16A34A] to-[#22C55E]'
                            }`}
                        />
                    </div>

                    {!dateInfo.isFutureMonth && (
                        <div
                            style={{ left: `${metrics.idealPacePercent}%` }}
                            className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#F5F7F5] bg-[#0B0E0C] shadow"
                        />
                    )}
                </div>

                <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] text-[#9CA8A0]">
          <span>
            {dateInfo.isFutureMonth ? 'Previsto:' : 'Gasto:'}{' '}
              <strong className="text-[#F5F7F5]">{formatBRL(metrics.totalSpent)}</strong>
          </span>
                    <button
                        type="button"
                        onClick={onOpenLimits}
                        className="hover:text-[#22C55E] hover:underline"
                    >
                        Teto: {formatBRL(metrics.effectiveBudget, false)}
                    </button>
                </div>
            </section>

            {/* INDICADOR OPCIONAL DE ENTRADAS, SAÍDAS E SALDO DO MÊS */}
            {showCashflow && (
                <section className="finago-surface-1 space-y-3 rounded-[24px] p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-sm font-bold text-[#F5F7F5]">
                                Fluxo de caixa · {dateInfo.monthLabel} {dateInfo.yearLabel}
                            </h2>
                            <p className="text-[11px] text-[#9CA8A0]">
                                Saldo do mês: Entradas menos saídas no período
                            </p>
                        </div>
                        <Scale className="h-4 w-4 text-[#22C55E]" />
                    </div>

                    {!metrics.hasCashflowActivity ? (
                        <div className="rounded-2xl border border-white/[0.06] bg-[#1A211D] p-4 text-center text-xs text-[#6E7771]">
                            Sem lançamentos efetivados em conta corrente neste período.
                        </div>
                    ) : (
                        <div className="grid grid-cols-3 gap-2">
                            <div className="rounded-2xl border border-[#22C55E]/25 bg-[#1A211D] p-3">
                                <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#22C55E]">
                                    <ArrowDownLeft className="h-3 w-3" />
                                    Entradas
                                </span>
                                <p className="mt-1.5 font-mono text-xs font-bold tabular-nums text-[#22C55E]">
                                    +{formatBRL(metrics.cashflowInflow)}
                                </p>
                            </div>

                            <div className="rounded-2xl border border-rose-500/25 bg-[#1A211D] p-3">
                                <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-rose-400">
                                    <ArrowUpRight className="h-3 w-3" />
                                    Saídas
                                </span>
                                <p className="mt-1.5 font-mono text-xs font-bold tabular-nums text-rose-300">
                                    -{formatBRL(metrics.cashflowOutflow)}
                                </p>
                            </div>

                            <div className="rounded-2xl border border-white/[0.09] bg-[#1A211D] p-3">
                                <span className="block text-[10.5px] font-medium text-[#9CA8A0]">
                                    Saldo do mês
                                </span>
                                <p
                                    className={`mt-1.5 font-mono text-xs font-bold tabular-nums ${
                                        metrics.cashflowBalance >= 0 ? 'text-[#22C55E]' : 'text-rose-400'
                                    }`}
                                >
                                    {metrics.cashflowBalance >= 0 ? '+' : '-'}
                                    {formatBRL(Math.abs(metrics.cashflowBalance))}
                                </p>
                            </div>
                        </div>
                    )}
                </section>
            )}

            {/* CARDS SECUNDÁRIOS: GASTO HOJE / NO MÊS & CRÉDITO DO MÊS */}
            <section className="grid grid-cols-2 gap-3">
                <motion.button
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING_SNAPPY}
                    type="button"
                    onClick={onOpenResumo}
                    className="finago-surface-1 flex flex-col justify-between rounded-[22px] p-4 text-left transition hover:border-white/15"
                >
                    <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9CA8A0]">
              <span className="h-2 w-2 rounded-full bg-[#F97316]" />
                {dateInfo.isCurrentMonth ? 'Gasto hoje' : `Gastos de ${dateInfo.monthLabel.slice(0, 3)}`}
            </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#6E7771]" />
                    </div>

                    <div className="mt-2.5">
                        <SplitCurrencyTicker
                            value={dateInfo.isCurrentMonth ? metrics.spentToday : metrics.totalSpent}
                            size="compact"
                        />
                    </div>

                    <div className="mt-3 flex items-end justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#22C55E]">
              Por categoria
            </span>
                        <svg viewBox="0 0 72 28" className="h-6 w-16 overflow-visible">
                            <polyline
                                fill="none"
                                stroke="#F97316"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                points={sparkPoints}
                            />
                            <circle
                                cx="70"
                                cy={
                                    24 -
                                    ((metrics.sparklineValues[metrics.sparklineValues.length - 1] || 0) /
                                        maxSpark) *
                                    20
                                }
                                r="3"
                                fill="#F97316"
                            />
                        </svg>
                    </div>
                </motion.button>

                <motion.button
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING_SNAPPY}
                    type="button"
                    onClick={onOpenCartoes}
                    className="finago-surface-1 flex flex-col justify-between rounded-[22px] p-4 text-left transition hover:border-white/15"
                >
                    <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9CA8A0]">
              <span className="h-2 w-2 rounded-full bg-[#38BDF8]" />
                {dateInfo.isFutureMonth ? 'Crédito previsto' : 'Crédito do mês'}
            </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#6E7771]" />
                    </div>

                    <div className="mt-2.5">
                        <SplitCurrencyTicker value={metrics.currentInvoice} size="compact" />
                    </div>

                    <div className="mt-3 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#38BDF8]">
              Ver {metrics.bankCardsOnly.length}{' '}
                {metrics.bankCardsOnly.length === 1 ? 'fatura' : 'faturas'}
            </span>

                        <svg className="h-9 w-9 -rotate-90" viewBox="0 0 38 38">
                            <circle
                                cx="19"
                                cy="19"
                                r={radius}
                                fill="none"
                                stroke="rgba(255,255,255,0.08)"
                                strokeWidth="3.2"
                            />
                            <circle
                                cx="19"
                                cy="19"
                                r={radius}
                                fill="none"
                                stroke="#38BDF8"
                                strokeWidth="3.2"
                                strokeDasharray={circumference}
                                strokeDashoffset={strokeDashoffset}
                                strokeLinecap="round"
                            />
                        </svg>
                    </div>
                </motion.button>
            </section>

            {/* EXTRATO RECENTE */}
            <section className="finago-surface-1 rounded-[26px] p-5">
                <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#F5F7F5]">
                        {dateInfo.isFutureMonth
                            ? `Previstos de ${dateInfo.monthLabel} ${dateInfo.yearLabel}`
                            : `Gastos de ${dateInfo.monthLabel} ${dateInfo.yearLabel}`}
                    </h2>

                    <div className="flex rounded-full border border-white/[0.08] bg-[#0F1411] p-0.5 text-[11px] font-semibold">
                        <button
                            type="button"
                            onClick={() => setListFilter('month')}
                            className={`rounded-full px-3 py-1 transition ${
                                listFilter === 'month'
                                    ? 'bg-[#22C55E] text-[#0B0E0C]'
                                    : 'text-[#9CA8A0] hover:text-[#F5F7F5]'
                            }`}
                        >
                            Mês
                        </button>
                        <button
                            type="button"
                            onClick={() => setListFilter('today')}
                            className={`rounded-full px-3 py-1 transition ${
                                listFilter === 'today'
                                    ? 'bg-[#22C55E] text-[#0B0E0C]'
                                    : 'text-[#9CA8A0] hover:text-[#F5F7F5]'
                            }`}
                        >
                            Hoje
                        </button>
                    </div>
                </div>

                {syncing && displayedTransactions.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#6E7771]">
                        Sincronizando lançamentos...
                    </p>
                ) : displayedTransactions.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#6E7771]">
                        {dateInfo.isFutureMonth
                            ? 'Nenhum lançamento futuro registrado para este mês.'
                            : 'Nenhum lançamento registrado neste período.'}
                    </p>
                ) : (
                    <div className="mt-3 divide-y divide-white/[0.06]">
                        {displayedTransactions.map((tx) => {
                            const catMeta = CATEGORY_META[tx.category] || CATEGORY_META.other;
                            const methodLabel = normalizePaymentMethod(tx.method);
                            const isQuitacao = tx.kind === 'invoice_payment';
                            const isIncome = tx.kind === 'income';

                            const methodBadgeStyle =
                                methodLabel === 'Crédito'
                                    ? 'border-[#009EE3]/30 bg-[#009EE3]/10 text-[#38BDF8]'
                                    : methodLabel === 'Pix'
                                        ? 'border-[#22C55E]/30 bg-[#22C55E]/10 text-[#22C55E]'
                                        : 'border-sky-500/25 bg-sky-500/10 text-sky-300';

                            return (
                                <div
                                    key={tx.id}
                                    onClick={() => onSelectTx(tx)}
                                    className="flex cursor-pointer items-center justify-between gap-3 py-3.5 transition-colors hover:bg-white/[0.02]"
                                >
                                    <div className="flex min-w-0 items-center gap-3">
                                        <div
                                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${catMeta.badgeBg} ${catMeta.badgeText} ${catMeta.badgeBorder}`}
                                        >
                                            <CategoryIcon category={tx.category} />
                                        </div>

                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold text-[#F5F7F5]">
                                                {tx.title}
                                            </p>

                                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${methodBadgeStyle}`}
                        >
                          {methodLabel}
                        </span>

                                                {tx.isFutureForecast && (
                                                    <span className="rounded-md border border-sky-400/30 bg-sky-400/10 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                            Previsto
                          </span>
                                                )}

                                                {isQuitacao ? (
                                                    <span className="rounded-md border border-[#22C55E]/30 bg-[#22C55E]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#22C55E]">
                            Quitação
                          </span>
                                                ) : isIncome ? (
                                                    <span className="rounded-md border border-[#22C55E]/30 bg-[#22C55E]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#22C55E]">
                            Entrada
                          </span>
                                                ) : (
                                                    <span
                                                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${catMeta.badgeBg} ${catMeta.badgeText} ${catMeta.badgeBorder}`}
                                                    >
                            {catMeta.shortLabel}
                          </span>
                                                )}
                                            </div>

                                            <p className="mt-1 font-mono text-[10.5px] text-[#6E7771]">
                                                {tx.date.split('-').slice(1).reverse().join('/')} · {tx.time}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-2">
                    <span
                        className={`font-mono text-sm font-bold tabular-nums ${
                            isQuitacao || isIncome ? 'text-[#22C55E]' : 'text-[#F5F7F5]'
                        }`}
                    >
                      {isQuitacao || isIncome ? `+${formatBRL(tx.amount)}` : `-${formatBRL(tx.amount)}`}
                    </span>
                                        <SlidersHorizontal className="h-3.5 w-3.5 text-[#6E7771]" />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>
        </motion.div>
    );
}
