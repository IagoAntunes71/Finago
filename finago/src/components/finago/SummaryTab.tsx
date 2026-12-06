'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CategoryType, Transaction } from '@/types/finance';
import { formatBRL } from '@/utils/parsers';
import {
    CATEGORY_META,
    computeFinanceMetrics,
    DateInfo,
    normalizeBankDisplayName,
} from '@/utils/financeHelpers';
import {
    AnimatedNumber,
    CategoryBadgeIcon,
    SPRING_GENTLE,
    SPRING_SNAPPY,
} from './VisualPrimitives';

type MetricsType = ReturnType<typeof computeFinanceMetrics>;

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
    const filteredCategoryTransactions = selectedCategoryFilter
        ? metrics.monthExpenses.filter(
            (t) => (CATEGORY_META[t.category] ? t.category : 'other') === selectedCategoryFilter
        )
        : [];

    return (
        <motion.div
            key="tab-resumo"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={SPRING_GENTLE}
            className="space-y-4"
        >
            <section className="finago-surface-1 rounded-[24px] p-5">
                <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#F5F7F5]">
                        Resumo de {dateInfo.monthLabel}
                    </h2>
                    <span className="rounded-full border border-[#22C55E]/25 bg-[#22C55E]/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#22C55E]">
            <AnimatedNumber value={metrics.progressPercent} decimals={0} suffix="% do teto" />
          </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="finago-surface-2 rounded-2xl p-3.5">
                        <p className="text-[11px] font-medium text-[#9CA8A0]">
                            Total gasto ({metrics.activeBanksCount}{' '}
                            {metrics.activeBanksCount === 1 ? 'banco' : 'bancos'})
                        </p>
                        <p className="mt-1 font-mono text-lg font-bold text-[#F5F7F5]">
                            <AnimatedNumber value={metrics.totalSpent} decimals={2} prefix="R$ " />
                        </p>
                    </div>

                    <div className="finago-surface-2 rounded-2xl p-3.5">
                        <p className="text-[11px] font-medium text-[#9CA8A0]">Ainda disponível</p>
                        <p
                            className={`mt-1 font-mono text-lg font-bold ${
                                metrics.remainingBudget >= 0 ? 'text-[#22C55E]' : 'text-rose-400'
                            }`}
                        >
                            <AnimatedNumber value={metrics.remainingBudget} decimals={2} prefix="R$ " />
                        </p>
                    </div>
                </div>
            </section>

            <section className="finago-surface-1 rounded-[24px] p-5">
                <div className="mb-1 flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#F5F7F5]">Onde você gastou mais</h3>
                    {selectedCategoryFilter && (
                        <motion.button
                            whileTap={{ scale: 0.94 }}
                            onClick={() => setSelectedCategoryFilter(null)}
                            className="rounded-full border border-[#22C55E]/30 bg-[#22C55E]/10 px-2.5 py-0.5 text-xs font-semibold text-[#22C55E]"
                        >
                            Limpar filtro
                        </motion.button>
                    )}
                </div>
                <p className="mb-4 text-xs text-[#9CA8A0]">
                    Toque em uma categoria para inspecionar cada compra.
                </p>

                <div className="space-y-3">
                    {metrics.categoryBreakdown.map((item, idx) => {
                        const isSelected = selectedCategoryFilter === item.category;
                        return (
                            <motion.div
                                key={item.category}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ ...SPRING_SNAPPY, delay: idx * 0.04 }}
                                whileTap={{ scale: 0.98 }}
                                onClick={() =>
                                    setSelectedCategoryFilter(isSelected ? null : item.category)
                                }
                                className="relative cursor-pointer rounded-2xl border border-white/[0.06] bg-[#1A211D]/60 p-3.5 transition-colors hover:border-white/[0.12]"
                            >
                                {isSelected && (
                                    <motion.div
                                        layoutId="activeCategoryHighlight"
                                        transition={SPRING_SNAPPY}
                                        className="pointer-events-none absolute inset-0 rounded-2xl border border-[#22C55E]/60 bg-[#22C55E]/[0.06]"
                                    />
                                )}

                                <div className="relative z-10 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <CategoryBadgeIcon category={item.category} />
                                        <div>
                                            <p className="text-sm font-semibold text-[#F5F7F5]">{item.label}</p>
                                            <p className="font-mono text-[11px] text-[#9CA8A0]">
                                                {item.shareOfSpent.toFixed(0)}% dos seus gastos
                                            </p>
                                        </div>
                                    </div>

                                    <p className="font-mono text-sm font-bold tabular-nums text-[#F5F7F5]">
                                        {formatBRL(item.amount)}
                                    </p>
                                </div>

                                <div className="relative z-10 mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                                    <motion.div
                                        className="h-full rounded-full"
                                        style={{ backgroundColor: item.hex }}
                                        initial={{ width: '0%' }}
                                        animate={{ width: `${Math.min(100, item.shareOfSpent)}%` }}
                                        transition={{ duration: 0.75, ease: 'easeOut', delay: idx * 0.05 }}
                                    />
                                </div>
                            </motion.div>
                        );
                    })}
                </div>
            </section>

            <AnimatePresence>
                {selectedCategoryFilter && (
                    <motion.section
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                        transition={SPRING_SNAPPY}
                        className="finago-surface-1 rounded-[24px] p-5"
                    >
                        <h3 className="mb-3 text-sm font-bold text-[#F5F7F5]">
                            Lançamentos em {CATEGORY_META[selectedCategoryFilter].label}
                        </h3>

                        {filteredCategoryTransactions.length === 0 ? (
                            <p className="text-xs text-[#6E7771]">
                                Nenhum gasto nesta categoria neste mês.
                            </p>
                        ) : (
                            <div className="divide-y divide-white/[0.05]">
                                {filteredCategoryTransactions.map((tx) => {
                                    const txBank = normalizeBankDisplayName(tx.bankName);
                                    return (
                                        <div
                                            key={tx.id}
                                            onClick={() => onSelectTx(tx)}
                                            className="flex cursor-pointer items-center justify-between py-2.5 transition-colors hover:bg-white/[0.02]"
                                        >
                                            <div className="min-w-0 pr-3">
                                                <p className="truncate text-xs font-semibold text-[#F5F7F5]">
                                                    {tx.title}
                                                </p>
                                                <p className="font-mono text-[11px] text-[#9CA8A0]">
                                                    {txBank ? `${txBank} · ` : ''}
                                                    {tx.method} · {tx.date.split('-').slice(1).reverse().join('/')}
                                                </p>
                                            </div>
                                            <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-[#F5F7F5]">
                        {formatBRL(tx.amount)}
                      </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </motion.section>
                )}
            </AnimatePresence>
        </motion.div>
    );
}