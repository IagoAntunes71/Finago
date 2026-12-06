'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { BudgetConfig, Transaction } from '@/types/finance';
import { formatBRL } from '@/utils/parsers';
import { computeFinanceMetrics, DateInfo } from '@/utils/financeHelpers';
import {
    AnimatedNumber,
    DailySparkline,
    InvoiceProgressRing,
    SplitCurrencyTicker,
    SPRING_GENTLE,
    SPRING_SNAPPY,
} from './VisualPrimitives';
import { SwipeableTransactionRow } from './TransactionRow';

type MetricsType = ReturnType<typeof computeFinanceMetrics>;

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
                            onDeleteTx,
                        }: {
    config: BudgetConfig;
    dateInfo: DateInfo;
    metrics: MetricsType;
    syncing: boolean;
    listFilter: 'month' | 'today';
    setListFilter: (mode: 'month' | 'today') => void;
    onOpenLimits: () => void;
    onOpenResumo: () => void;
    onOpenCartoes: () => void;
    onSelectTx: (tx: Transaction) => void;
    onDeleteTx: (id: string) => void;
}) {
    const displayedList =
        listFilter === 'today'
            ? metrics.monthTransactions.filter((t) => t.date === dateInfo.todayISO)
            : metrics.monthTransactions;

    return (
        <motion.div
            key="tab-inicio"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={SPRING_GENTLE}
        >
            <section className="finago-hero-card relative mb-4 overflow-hidden rounded-[26px] p-5">
                {syncing && (
                    <div className="animate-finago-shimmer pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.03] to-transparent" />
                )}

                <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[#9CA8A0]">
                        Disponível até{' '}
                        <span className="font-mono text-[#F5F7F5]">{dateInfo.lastDayLabel}</span>
                    </p>

                    <div className="flex items-center gap-1.5">
            <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    metrics.remainingBudget < 0
                        ? 'border-rose-500/30 bg-rose-500/12 text-rose-400'
                        : metrics.isOverPace
                            ? 'border-amber-500/30 bg-amber-500/12 text-amber-300'
                            : 'border-[#22C55E]/25 bg-[#22C55E]/10 text-[#22C55E]'
                }`}
            >
              <span
                  className={`h-1.5 w-1.5 rounded-full ${
                      metrics.remainingBudget < 0
                          ? 'bg-rose-400'
                          : metrics.isOverPace
                              ? 'bg-amber-400'
                              : 'bg-[#22C55E]'
                  }`}
              />
                {metrics.remainingBudget < 0
                    ? 'Limite excedido'
                    : metrics.isOverPace
                        ? 'Acima do ritmo'
                        : 'Ritmo saudável'}
            </span>

                        <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] font-medium text-[#9CA8A0]">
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
                        <AnimatedNumber value={metrics.dailyAllowance} decimals={0} prefix="R$ " />
                        /dia
                    </strong>{' '}
                    nos próximos {dateInfo.remainingDays}{' '}
                    {dateInfo.remainingDays === 1 ? 'dia' : 'dias'}
                </p>

                <div className="relative mt-5">
                    <div className="relative h-2.5 w-full overflow-visible rounded-full bg-white/[0.07]">
                        <motion.div
                            className={`relative h-full rounded-full ${
                                metrics.progressPercent >= 95
                                    ? 'bg-gradient-to-r from-rose-500 to-rose-400'
                                    : metrics.isOverPace
                                        ? 'bg-gradient-to-r from-amber-500 to-amber-300'
                                        : 'bg-gradient-to-r from-[#16A34A] to-[#22C55E]'
                            }`}
                            initial={{ width: '0%' }}
                            animate={{ width: `${metrics.progressPercent}%` }}
                            transition={{ duration: 0.85, ease: 'easeOut' }}
                        >
              <span
                  className={`absolute -right-1 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-[#131815] ${
                      metrics.progressPercent >= 95
                          ? 'bg-rose-300 shadow-[0_0_10px_#FB7185]'
                          : metrics.isOverPace
                              ? 'bg-amber-200 shadow-[0_0_10px_#FCD34D]'
                              : 'bg-emerald-200 shadow-[0_0_10px_#22C55E]'
                  }`}
              />
                        </motion.div>

                        <div
                            style={{ left: `${metrics.idealPacePercent}%` }}
                            className="pointer-events-none absolute -top-1.5 h-5 w-[1.5px] -translate-x-1/2 bg-white/45"
                            title="Ritmo ideal até hoje"
                        />
                    </div>

                    <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] text-[#9CA8A0]">
            <span>
              Gasto:{' '}
                <strong className="font-semibold text-[#F5F7F5]">
                <AnimatedNumber value={metrics.totalSpent} decimals={2} prefix="R$ " />
              </strong>
            </span>
                        <button
                            onClick={onOpenLimits}
                            className="inline-flex items-center gap-1 text-[#9CA8A0] transition-colors hover:text-[#22C55E]"
                        >
                            Teto:{' '}
                            <span className="text-[#F5F7F5]">
                {formatBRL(config.monthlyBudget, false)}
              </span>
                        </button>
                    </div>
                </div>
            </section>

            <section className="mb-6 grid grid-cols-2 gap-3">
                <motion.div
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING_SNAPPY}
                    onClick={onOpenResumo}
                    className="finago-surface-1 group cursor-pointer rounded-[22px] p-4 transition-colors hover:border-white/[0.13]"
                >
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-[#9CA8A0]">
                            <span className="h-2 w-2 rounded-full bg-orange-400 shadow-[0_0_8px_#FB923C]" />
                            Gasto hoje
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#6E7771] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F5F7F5]" />
                    </div>

                    <div className="mt-2">
                        <SplitCurrencyTicker value={metrics.spentToday} size="bento" />
                    </div>

                    <div className="mt-2.5 flex items-center justify-between">
                        <span className="text-[11px] font-medium text-[#22C55E]">Por categoria</span>
                        <DailySparkline values={metrics.sparklineValues} />
                    </div>
                </motion.div>

                <motion.div
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING_SNAPPY}
                    onClick={onOpenCartoes}
                    className="finago-surface-1 group cursor-pointer rounded-[22px] p-4 transition-colors hover:border-white/[0.13]"
                >
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-[#9CA8A0]">
                            <span className="h-2 w-2 rounded-full bg-[#009EE3] shadow-[0_0_8px_#009EE3]" />
                            Crédito do mês
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#6E7771] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F5F7F5]" />
                    </div>

                    <div className="mt-2">
                        <SplitCurrencyTicker value={metrics.currentInvoice} size="bento" />
                    </div>

                    <div className="mt-2.5 flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#009EE3]">
              {metrics.bankCardsOnly.length > 0
                  ? `Ver ${metrics.bankCardsOnly.length} ${
                      metrics.bankCardsOnly.length === 1 ? 'fatura' : 'faturas'
                  }`
                  : `Vence ${config.invoiceDueDate}`}
            </span>
                        <InvoiceProgressRing percent={metrics.invoiceShareOfBudget} />
                    </div>
                </motion.div>
            </section>

            <section>
                <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-[15px] font-bold tracking-tight text-[#F5F7F5]">
                        {listFilter === 'month' ? `Gastos de ${dateInfo.monthLabel}` : 'Gastos de hoje'}
                    </h2>

                    <div className="relative flex items-center rounded-full border border-white/[0.08] bg-[#131815] p-0.5">
                        {(['month', 'today'] as const).map((mode) => {
                            const active = listFilter === mode;
                            return (
                                <button
                                    key={mode}
                                    onClick={() => setListFilter(mode)}
                                    className={`relative z-10 px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                        active ? 'text-[#0B0E0C]' : 'text-[#9CA8A0] hover:text-[#F5F7F5]'
                                    }`}
                                >
                                    {active && (
                                        <motion.span
                                            layoutId="homeFilterPill"
                                            transition={SPRING_SNAPPY}
                                            className="absolute inset-0 -z-10 rounded-full bg-[#22C55E]"
                                        />
                                    )}
                                    {mode === 'month' ? 'Mês' : 'Hoje'}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="finago-surface-1 rounded-[24px] px-4">
                    {displayedList.length === 0 ? (
                        <div className="py-9 text-center">
                            <p className="text-sm font-medium text-[#9CA8A0]">
                                {syncing
                                    ? 'Sincronizando lançamentos...'
                                    : listFilter === 'today'
                                        ? 'Nenhum gasto registrado hoje.'
                                        : 'Nenhum lançamento encontrado neste mês.'}
                            </p>
                            <p className="mt-1 text-xs text-[#6E7771]">
                                Toque no botão + para anotar ou conecte seu banco no Perfil.
                            </p>
                        </div>
                    ) : (
                        <AnimatePresence initial={false}>
                            {displayedList.map((tx, idx) => (
                                <SwipeableTransactionRow
                                    key={tx.id}
                                    tx={tx}
                                    index={idx}
                                    onSelect={onSelectTx}
                                    onDelete={onDeleteTx}
                                />
                            ))}
                        </AnimatePresence>
                    )}
                </div>
            </section>
        </motion.div>
    );
}