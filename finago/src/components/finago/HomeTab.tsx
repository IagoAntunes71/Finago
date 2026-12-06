'use client';

import React from 'react';
import { motion } from 'framer-motion';
import {
    ArrowUpRight,
    Utensils,
    ShoppingBag,
    Receipt,
    Car,
    Layers,
    Package,
    SlidersHorizontal,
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

    return (
        <motion.div
            key="tab-inicio"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={SPRING_GENTLE}
            className="space-y-4"
        >
            {/* CARD PRINCIPAL DE ORÇAMENTO DISPONÍVEL */}
            <section className="finago-surface-1 relative overflow-hidden rounded-[26px] p-5">
                <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#9CA8A0]">
            Disponível até {dateInfo.lastDayLabel}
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
                {metrics.isOverPace ? 'Acima do ritmo' : 'No ritmo'}
            </span>

                        <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#9CA8A0]">
              {metrics.activeBanksCount}{' '}
                            {metrics.activeBanksCount === 1 ? 'banco' : 'bancos'}
            </span>
                    </div>
                </div>

                <div className="mt-2.5">
                    <SplitCurrencyTicker value={metrics.remainingBudget} size="hero" />
                </div>

                <p className="mt-2 text-xs text-[#9CA8A0]">
                    Ritmo sugerido de{' '}
                    <strong className="font-mono font-semibold text-[#F5F7F5]">
                        {formatBRL(metrics.dailyAllowance, false)}/dia
                    </strong>{' '}
                    nos próximos {dateInfo.remainingDays}{' '}
                    {dateInfo.remainingDays === 1 ? 'dia' : 'dias'}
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

                    <div
                        style={{ left: `${metrics.idealPacePercent}%` }}
                        className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#F5F7F5] bg-[#0B0E0C] shadow"
                    />
                </div>

                <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] text-[#9CA8A0]">
          <span>
            Gasto:{' '}
              <strong className="text-[#F5F7F5]">{formatBRL(metrics.totalSpent)}</strong>
          </span>
                    <button
                        type="button"
                        onClick={onOpenLimits}
                        className="hover:text-[#22C55E] hover:underline"
                    >
                        Teto: {formatBRL(config.monthlyBudget, false)}
                    </button>
                </div>
            </section>

            {/* CARDS SECUNDÁRIOS: GASTO HOJE & CRÉDITO DO MÊS */}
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
              Gasto hoje
            </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#6E7771]" />
                    </div>

                    <div className="mt-2.5">
                        <SplitCurrencyTicker value={metrics.spentToday} size="compact" />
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
              Crédito do mês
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
                        Gastos de {dateInfo.monthLabel}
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
                        Nenhum gasto registrado neste período.
                    </p>
                ) : (
                    <div className="mt-3 divide-y divide-white/[0.06]">
                        {displayedTransactions.map((tx) => {
                            const catMeta = CATEGORY_META[tx.category] || CATEGORY_META.other;
                            const methodLabel = normalizePaymentMethod(tx.method);
                            const isQuitacao = tx.kind === 'invoice_payment';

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

                                                {isQuitacao ? (
                                                    <span className="rounded-md border border-[#22C55E]/30 bg-[#22C55E]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#22C55E]">
                            Quitação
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
                            isQuitacao ? 'text-[#22C55E]' : 'text-[#F5F7F5]'
                        }`}
                    >
                      {isQuitacao ? `+${formatBRL(tx.amount)}` : `-${formatBRL(tx.amount)}`}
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