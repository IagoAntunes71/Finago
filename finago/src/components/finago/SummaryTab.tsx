'use client';

import React from 'react';
import { motion } from 'framer-motion';
import {
    Utensils,
    ShoppingBag,
    Receipt,
    Car,
    Layers,
    Package,
    SlidersHorizontal,
    CalendarClock,
} from 'lucide-react';
import { CategoryType, Transaction } from '@/types/finance';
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

export function SummaryTab({
                               dateInfo,
                               metrics,
                               selectedCategoryFilter,
                               setSelectedCategoryFilter,
                               onSelectTx,
                           }: {
    dateInfo: DateInfo;
    metrics: MetricsType;
    selectedCategoryFilter: CategoryType | null;
    setSelectedCategoryFilter: (cat: CategoryType | null) => void;
    onSelectTx: (tx: Transaction) => void;
}) {
    const filteredExpenses = selectedCategoryFilter
        ? metrics.monthExpenses.filter((t) => t.category === selectedCategoryFilter)
        : metrics.monthExpenses;

    return (
        <motion.div
            key="tab-resumo"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={SPRING_GENTLE}
            className="space-y-4"
        >
            {/* CARD 1: GASTOS POR CATEGORIA */}
            <section className="finago-surface-1 space-y-4 rounded-[26px] p-5">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-base font-bold text-[#F5F7F5]">
                            Gastos por Categoria
                        </h2>
                        <p className="text-xs text-[#9CA8A0]">
                            Distribuição dos gastos de {dateInfo.monthLabel}
                        </p>
                    </div>

                    {selectedCategoryFilter && (
                        <button
                            type="button"
                            onClick={() => setSelectedCategoryFilter(null)}
                            className="rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-[#9CA8A0] hover:text-[#F5F7F5]"
                        >
                            Limpar filtro
                        </button>
                    )}
                </div>

                <div className="finago-surface-2 rounded-2xl p-4">
                    <p className="text-xs font-medium text-[#9CA8A0]">Total gasto no mês</p>
                    <div className="mt-1">
                        <SplitCurrencyTicker value={metrics.totalSpent} size="card" />
                    </div>

                    {metrics.totalSpent > 0 && (
                        <div className="mt-3.5 flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-white/[0.06]">
                            {metrics.categoryBreakdown
                                .filter((item) => item.amount > 0)
                                .map((item) => (
                                    <motion.div
                                        key={item.category}
                                        initial={{ width: 0 }}
                                        animate={{ width: `${item.shareOfSpent}%` }}
                                        transition={{ duration: 0.7, ease: 'easeOut' }}
                                        style={{ backgroundColor: item.hex }}
                                        className="h-full first:rounded-l-full last:rounded-r-full"
                                    />
                                ))}
                        </div>
                    )}
                </div>

                <div className="space-y-2">
                    {metrics.categoryBreakdown.map((item) => {
                        const isSelected = selectedCategoryFilter === item.category;
                        return (
                            <motion.button
                                key={item.category}
                                whileTap={{ scale: 0.98 }}
                                transition={SPRING_SNAPPY}
                                type="button"
                                onClick={() =>
                                    setSelectedCategoryFilter(isSelected ? null : item.category)
                                }
                                className={`flex w-full items-center justify-between rounded-2xl border p-3.5 text-left transition ${
                                    isSelected
                                        ? 'border-[#22C55E]/50 bg-[#22C55E]/[0.08]'
                                        : 'border-white/[0.07] bg-[#1A211D] hover:border-white/15'
                                }`}
                            >
                                <div className="flex items-center gap-3">
                                    <div
                                        className={`flex h-9 w-9 items-center justify-center rounded-xl border ${item.badgeBg} ${item.badgeText} ${item.badgeBorder}`}
                                    >
                                        <CategoryIcon category={item.category} />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-[#F5F7F5]">{item.label}</p>
                                        <p className="font-mono text-[11px] text-[#9CA8A0]">
                                            {item.shareOfSpent.toFixed(0)}% dos gastos
                                        </p>
                                    </div>
                                </div>

                                <span className="font-mono text-sm font-bold tabular-nums text-[#F5F7F5]">
                  {formatBRL(item.amount)}
                </span>
                            </motion.button>
                        );
                    })}
                </div>
            </section>

            {/* CARD 2: ASSINATURAS & GASTOS FIXOS DETECTADOS */}
            <section className="finago-surface-1 space-y-3.5 rounded-[26px] p-5">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="flex items-center gap-2 text-base font-bold text-[#F5F7F5]">
                            <CalendarClock className="h-4 w-4 text-[#A78BFA]" />
                            Assinaturas & Fixos
                        </h3>
                        <p className="text-xs text-[#9CA8A0]">
                            Quanto do seu teto mensal já está reservado para recorrentes
                        </p>
                    </div>
                    <span className="rounded-full border border-[#A78BFA]/30 bg-[#A78BFA]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#A78BFA]">
            {metrics.fixedShareOfBudget.toFixed(0)}% do teto
          </span>
                </div>

                <div className="finago-surface-2 rounded-2xl p-4">
                    <div className="flex items-baseline justify-between gap-2">
                        <div>
                            <p className="text-[11px] font-medium text-[#9CA8A0]">
                                Reservado para fixos/mês
                            </p>
                            <div className="mt-1">
                                <SplitCurrencyTicker value={metrics.totalFixedMonthly} size="compact" />
                            </div>
                        </div>

                        <div className="text-right">
                            <p className="text-[11px] font-medium text-[#9CA8A0]">
                                Livre para variáveis
                            </p>
                            <p className="mt-1 font-mono text-sm font-bold text-[#22C55E]">
                                {formatBRL(metrics.freeAfterFixed, false)}
                            </p>
                        </div>
                    </div>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
                        <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${metrics.fixedShareOfBudget}%` }}
                            transition={{ duration: 0.7, ease: 'easeOut' }}
                            className="h-full rounded-full bg-[#A78BFA]"
                        />
                    </div>
                </div>

                {metrics.recurringSubscriptions.length === 0 ? (
                    <p className="py-2 text-center text-xs text-[#6E7771]">
                        Nenhuma assinatura ou cobrança recorrente identificada ainda.
                    </p>
                ) : (
                    <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-[#1A211D] px-3.5">
                        {metrics.recurringSubscriptions.map((sub) => (
                            <div
                                key={sub.key}
                                onClick={() => onSelectTx(sub.latestTx)}
                                className="flex cursor-pointer items-center justify-between gap-3 py-3 transition-colors hover:bg-white/[0.02]"
                            >
                                <div className="min-w-0">
                                    <p className="truncate text-xs font-bold text-[#F5F7F5]">
                                        {sub.title}
                                    </p>
                                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="rounded border border-[#A78BFA]/25 bg-[#A78BFA]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#A78BFA]">
                      {sub.isConfirmedMultiMonth
                          ? `Recorrente · ${sub.monthsCount} meses`
                          : 'Assinatura'}
                    </span>
                                        <span
                                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                                sub.chargedThisMonth
                                                    ? 'border-[#22C55E]/25 bg-[#22C55E]/10 text-[#22C55E]'
                                                    : 'border-white/[0.08] bg-white/[0.04] text-[#9CA8A0]'
                                            }`}
                                        >
                      {sub.chargedThisMonth ? 'Lançado no mês' : 'Previsto'}
                    </span>
                                    </div>
                                </div>

                                <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-[#F5F7F5]">
                  {formatBRL(sub.estimatedAmount)}
                </span>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {/* CARD 3: EXTRATO FILTRADO */}
            <section className="finago-surface-1 rounded-[26px] p-5">
                <h3 className="text-sm font-bold text-[#F5F7F5]">
                    {selectedCategoryFilter
                        ? `Lançamentos em ${CATEGORY_META[selectedCategoryFilter].label} (${filteredExpenses.length})`
                        : `Todos os gastos do mês (${filteredExpenses.length})`}
                </h3>

                {filteredExpenses.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#6E7771]">
                        Nenhum lançamento nesta categoria.
                    </p>
                ) : (
                    <div className="mt-3 divide-y divide-white/[0.06]">
                        {filteredExpenses.map((tx) => {
                            const catMeta = CATEGORY_META[tx.category] || CATEGORY_META.other;
                            return (
                                <div
                                    key={tx.id}
                                    onClick={() => onSelectTx(tx)}
                                    className="flex cursor-pointer items-center justify-between gap-3 py-3 transition-colors hover:bg-white/[0.02]"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-[#F5F7F5]">
                                            {tx.title}
                                        </p>
                                        <p className="mt-0.5 font-mono text-[11px] text-[#9CA8A0]">
                                            {normalizePaymentMethod(tx.method)} · {catMeta.shortLabel} ·{' '}
                                            {tx.date.split('-').slice(1).reverse().join('/')}
                                        </p>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-sm font-bold tabular-nums text-[#F5F7F5]">
                      -{formatBRL(tx.amount)}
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