'use client';

import React, { useState } from 'react';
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
    Pencil,
    Trash2,
    Copy,
    AlertTriangle,
} from 'lucide-react';
import { CategorySubbudget, CategoryType, Transaction } from '@/types/finance';
import { formatBRL } from '@/utils/parsers';
import {
    CATEGORY_META,
    computeFinanceMetrics,
    DateInfo,
    getPreviousMonthPrefix,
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

export function SummaryTab({
                               dateInfo,
                               metrics,
                               subbudgets,
                               selectedCategoryFilter,
                               setSelectedCategoryFilter,
                               onSelectMonth,
                               onSelectTx,
                               onSaveSubbudget,
                               onDeleteSubbudget,
                               onCopyPreviousSubbudgets,
                           }: {
    dateInfo: DateInfo;
    metrics: MetricsType;
    subbudgets: CategorySubbudget[];
    selectedCategoryFilter: CategoryType | null;
    setSelectedCategoryFilter: (cat: CategoryType | null) => void;
    onSelectMonth: (monthPrefix: string) => void;
    onSelectTx: (tx: Transaction) => void;
    onSaveSubbudget: (category: CategoryType, limitAmount: number) => Promise<void>;
    onDeleteSubbudget: (category: CategoryType) => Promise<void>;
    onCopyPreviousSubbudgets: () => Promise<void>;
}) {
    const [editingCategory, setEditingCategory] = useState<CategoryType | null>(null);
    const [limitInput, setLimitInput] = useState('');
    const [formError, setFormError] = useState<string | null>(null);
    const [savingSub, setSavingSub] = useState(false);

    const targetMonth = dateInfo.monthPrefix || dateInfo.currentMonthPrefix;
    const prevMonthPrefix = getPreviousMonthPrefix(targetMonth);
    const hasPrevSubbudgets = subbudgets.some(
        (s) => s.competencia === prevMonthPrefix && Number(s.limitAmount) > 0
    );

    const filteredExpenses = selectedCategoryFilter
        ? metrics.monthExpenses.filter((t) => t.category === selectedCategoryFilter)
        : metrics.monthExpenses;

    function openSubbudgetEditor(cat: CategoryType, currentLimit: number | null) {
        setEditingCategory(cat);
        setLimitInput(currentLimit !== null ? String(currentLimit).replace('.', ',') : '');
        setFormError(null);
    }

    async function handleConfirmSubbudget(e: React.FormEvent, cat: CategoryType) {
        e.preventDefault();
        setFormError(null);
        const normalized = limitInput.trim().replace(',', '.');
        const parsed = parseFloat(normalized);
        if (!Number.isFinite(parsed) || parsed <= 0) {
            setFormError('Digite um valor maior que zero.');
            return;
        }
        setSavingSub(true);
        try {
            await onSaveSubbudget(cat, parsed);
            setEditingCategory(null);
            setLimitInput('');
        } finally {
            setSavingSub(false);
        }
    }

    return (
        <motion.div
            key="tab-resumo"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={SPRING_GENTLE}
            className="space-y-4"
        >
            <MonthSelector dateInfo={dateInfo} onSelectMonth={onSelectMonth} />

            {/* CARD 1: GASTOS POR CATEGORIA & SUBTETOS */}
            <section className="finago-surface-1 space-y-4 rounded-[26px] p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                        <h2 className="text-base font-bold text-[#F5F7F5]">
                            Gastos & Subtetos por Categoria
                        </h2>
                        <p className="text-xs text-[#9CA8A0]">
                            Competência {dateInfo.monthLabel} {dateInfo.yearLabel} · toque para filtrar
                        </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                        {hasPrevSubbudgets && (
                            <button
                                type="button"
                                onClick={onCopyPreviousSubbudgets}
                                className="inline-flex items-center gap-1 rounded-full border border-[#22C55E]/30 bg-[#22C55E]/10 px-2.5 py-1 text-[11px] font-semibold text-[#22C55E] transition hover:bg-[#22C55E]/20"
                            >
                                <Copy className="h-3 w-3" />
                                Copiar mês anterior
                            </button>
                        )}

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

                <div className="space-y-2.5">
                    {metrics.categoryBreakdown.map((item) => {
                        const isSelected = selectedCategoryFilter === item.category;
                        const isEditing = editingCategory === item.category;
                        const hasLimit = item.subbudgetLimit !== null && item.subbudgetLimit > 0;
                        const isExceeded = Boolean(item.subbudgetExceeded);

                        return (
                            <div
                                key={item.category}
                                className={`rounded-2xl border p-3.5 transition ${
                                    isExceeded
                                        ? 'border-rose-500/45 bg-rose-950/20'
                                        : isSelected
                                            ? 'border-[#22C55E]/50 bg-[#22C55E]/[0.08]'
                                            : 'border-white/[0.07] bg-[#1A211D]'
                                }`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <motion.button
                                        whileTap={{ scale: 0.98 }}
                                        transition={SPRING_SNAPPY}
                                        type="button"
                                        onClick={() =>
                                            setSelectedCategoryFilter(isSelected ? null : item.category)
                                        }
                                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                                    >
                                        <div
                                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${item.badgeBg} ${item.badgeText} ${item.badgeBorder}`}
                                        >
                                            <CategoryIcon category={item.category} />
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <p className="truncate text-sm font-bold text-[#F5F7F5]">
                                                    {item.label}
                                                </p>
                                                {isExceeded && (
                                                    <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-300">
                                                        <AlertTriangle className="h-2.5 w-2.5" />
                                                        {item.subbudgetRawPct.toFixed(0)}% · Acima do subteto
                                                    </span>
                                                )}
                                            </div>
                                            <p className="font-mono text-[11px] text-[#9CA8A0]">
                                                {item.shareOfSpent.toFixed(0)}% dos gastos
                                                {hasLimit
                                                    ? ` · Subteto: ${formatBRL(item.subbudgetLimit!, false)}`
                                                    : ' · Sem subteto'}
                                            </p>
                                        </div>
                                    </motion.button>

                                    <div className="flex shrink-0 items-center gap-1.5">
                                        <span className="font-mono text-sm font-bold tabular-nums text-[#F5F7F5]">
                                            {formatBRL(item.amount)}
                                        </span>

                                        <button
                                            type="button"
                                            onClick={() => openSubbudgetEditor(item.category, item.subbudgetLimit)}
                                            className="rounded-lg border border-white/[0.08] bg-white/[0.04] p-1.5 text-[#9CA8A0] transition hover:border-[#22C55E]/40 hover:text-[#22C55E]"
                                            aria-label={hasLimit ? 'Editar subteto' : 'Definir subteto'}
                                            title={hasLimit ? 'Editar subteto' : 'Definir subteto'}
                                        >
                                            <Pencil className="h-3.5 w-3.5" />
                                        </button>

                                        {hasLimit && (
                                            <button
                                                type="button"
                                                onClick={() => onDeleteSubbudget(item.category)}
                                                className="rounded-lg border border-white/[0.08] bg-white/[0.04] p-1.5 text-[#6E7771] transition hover:border-rose-500/40 hover:text-rose-400"
                                                aria-label="Remover subteto"
                                                title="Remover subteto"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {hasLimit && (
                                    <div className="mt-3 space-y-1.5">
                                        <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                                            <div
                                                style={{ width: `${item.subbudgetProgressPct}%` }}
                                                className={`h-full rounded-full transition-all duration-500 ${
                                                    isExceeded
                                                        ? 'bg-rose-500'
                                                        : 'bg-[#22C55E]'
                                                }`}
                                            />
                                        </div>

                                        <div className="flex items-center justify-between font-mono text-[10.5px]">
                                            <span className="text-[#9CA8A0]">
                                                Gasto: {formatBRL(item.amount)} / {formatBRL(item.subbudgetLimit!)}
                                            </span>
                                            {isExceeded ? (
                                                <span className="font-bold text-rose-400">
                                                    Excedido em {formatBRL(Math.abs(item.subbudgetRemaining!))}
                                                </span>
                                            ) : (
                                                <span className="font-semibold text-[#22C55E]">
                                                    Resta {formatBRL(Math.max(0, item.subbudgetRemaining!))}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {isEditing && (
                                    <form
                                        onSubmit={(e) => handleConfirmSubbudget(e, item.category)}
                                        className="mt-3 space-y-2 rounded-xl border border-white/[0.08] bg-[#131815] p-2.5"
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="text-[11px] font-semibold text-[#9CA8A0]">
                                                Subteto de {item.label} ({dateInfo.monthLabel} {dateInfo.yearLabel})
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditingCategory(null);
                                                    setFormError(null);
                                                }}
                                                className="text-[11px] text-[#6E7771] hover:text-[#F5F7F5]"
                                            >
                                                Cancelar
                                            </button>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                value={limitInput}
                                                onChange={(e) => setLimitInput(e.target.value)}
                                                placeholder="Ex: 400,00"
                                                className="w-full rounded-xl border border-white/[0.1] bg-[#1A211D] px-3 py-2 font-mono text-xs text-[#F5F7F5] outline-none focus:border-[#22C55E]"
                                            />
                                            <button
                                                type="submit"
                                                disabled={savingSub}
                                                className="shrink-0 rounded-xl bg-[#22C55E] px-3.5 py-2 text-xs font-bold text-[#0B0E0C] transition hover:bg-[#16A34A] disabled:opacity-60"
                                            >
                                                {savingSub ? 'Salvando...' : 'Salvar'}
                                            </button>
                                        </div>

                                        {formError && (
                                            <p className="text-[11px] font-medium text-rose-400">{formError}</p>
                                        )}
                                    </form>
                                )}
                            </div>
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
                            Quanto do teto mensal já está reservado para recorrentes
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
                        Nenhuma assinatura ou cobrança recorrente identificada neste mês.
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
                        : `Todos os gastos de ${dateInfo.monthLabel} ${dateInfo.yearLabel} (${filteredExpenses.length})`}
                </h3>

                {filteredExpenses.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#6E7771]">
                        Nenhum lançamento neste período ou categoria.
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
