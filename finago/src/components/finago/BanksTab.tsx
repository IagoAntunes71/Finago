'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    CheckCircle2,
    ChevronDown,
    CreditCard,
    Eye,
    Pencil,
    RefreshCw,
} from 'lucide-react';
import { formatBRL } from '@/utils/parsers';
import {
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

export function BanksTab({
                             dateInfo,
                             metrics,
                             syncingBanks,
                             expandedCardKey,
                             setExpandedCardKey,
                             onSyncAll,
                             onOpenQuitacao,
                             onSaveManualOpenAmount,
                         }: {
    dateInfo: DateInfo;
    metrics: MetricsType;
    syncingBanks: boolean;
    expandedCardKey: string | null;
    setExpandedCardKey: (key: string | null) => void;
    onSyncAll: () => void;
    onOpenQuitacao: (bankName: string, amount: number) => void;
    onSaveManualOpenAmount: (
        itemId: string,
        accountId: string,
        amount: number | null
    ) => Promise<void>;
}) {
    const [editingCardKey, setEditingCardKey] = useState<string | null>(null);
    const [manualInput, setManualInput] = useState<string>('');
    const [savingManual, setSavingManual] = useState(false);

    const defaultQuitacaoBank =
        metrics.bankCardsOnly.find((b) => b.invoiceAmount > 0)?.bankName ||
        metrics.bankCardsOnly[0]?.bankName ||
        '';
    const defaultQuitacaoAmount =
        metrics.bankCardsOnly.find((b) => b.invoiceAmount > 0)?.invoiceAmount || 0;

    async function handleConfirmManual(
        itemId: string,
        accountId: string
    ) {
        setSavingManual(true);
        try {
            const clean = manualInput.trim().replace(',', '.');
            const parsed = clean === '' ? null : parseFloat(clean);
            await onSaveManualOpenAmount(
                itemId,
                accountId,
                parsed !== null && !isNaN(parsed) && parsed >= 0 ? parsed : null
            );
            setEditingCardKey(null);
        } finally {
            setSavingManual(false);
        }
    }

    return (
        <motion.div
            key="tab-bancos"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={SPRING_GENTLE}
            className="space-y-4"
        >
            {/* CARD CONSOLIDADO DO CRÉDITO DO MÊS */}
            <section className="finago-surface-1 rounded-[26px] p-5">
                <div className="flex items-start justify-between gap-2">
                    <div>
                        <h2 className="text-base font-bold text-[#F5F7F5]">
                            Crédito do Mês Consolidado
                        </h2>
                        <p className="mt-0.5 text-xs text-[#9CA8A0]">
                            Fatura atual nos seus {metrics.bankCardsOnly.length}{' '}
                            {metrics.bankCardsOnly.length === 1 ? 'banco' : 'bancos'} (sem parcelas futuras)
                        </p>
                    </div>

                    <span className="shrink-0 rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#38BDF8]">
            {metrics.bankCardsOnly.length}{' '}
                        {metrics.bankCardsOnly.length === 1 ? 'fatura' : 'faturas'}
          </span>
                </div>

                <div className="mt-4">
                    <p className="text-xs font-medium text-[#9CA8A0]">
                        Total das faturas de {dateInfo.monthLabel}
                    </p>
                    <div className="mt-1">
                        <SplitCurrencyTicker value={metrics.currentInvoice} size="hero" />
                        {metrics.bankCardsOnly.some((card) => card.invoiceUnavailable) && (
                            <p className="text-xs opacity-70">Total parcial · aguardando dados</p>
                        )}
                    </div>
                </div>

                {/* Barra proporcional por banco */}
                {metrics.currentInvoice > 0 && metrics.bankCardsOnly.length > 0 && (
                    <div className="mt-3.5 space-y-2">
                        <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-white/[0.06]">
                            {metrics.bankCardsOnly
                                .filter((b) => b.invoiceAmount > 0)
                                .map((b) => {
                                    const pct = (b.invoiceAmount / metrics.currentInvoice) * 100;
                                    return (
                                        <div
                                            key={b.cardKey}
                                            style={{ width: `${pct}%`, backgroundColor: b.color }}
                                            className="h-full first:rounded-l-full last:rounded-r-full"
                                        />
                                    );
                                })}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#9CA8A0]">
                            {metrics.bankCardsOnly.map((b) => {
                                const pct =
                                    metrics.currentInvoice > 0
                                        ? Math.round((b.invoiceAmount / metrics.currentInvoice) * 100)
                                        : 0;
                                return (
                                    <span key={b.cardKey} className="inline-flex items-center gap-1.5">
                    <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: b.color }}
                    />
                                        {b.bankName} ({pct}%)
                  </span>
                                );
                            })}
                        </div>
                    </div>
                )}

                <motion.button
                    whileTap={{ scale: 0.98 }}
                    transition={SPRING_SNAPPY}
                    type="button"
                    onClick={() => onOpenQuitacao(defaultQuitacaoBank, defaultQuitacaoAmount)}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#22C55E] py-3.5 text-sm font-bold text-[#0B0E0C] shadow-[0_10px_28px_-6px_rgba(34,197,94,0.45)] transition hover:bg-[#16A34A]"
                >
                    <CheckCircle2 className="h-4 w-4" strokeWidth={2.2} />
                    Registrar quitação de fatura
                </motion.button>
            </section>

            {/* LISTA DE FATURA POR BANCO */}
            <section className="space-y-3">
                <div className="flex items-center justify-between gap-2 px-1">
                    <div>
                        <h3 className="text-base font-bold text-[#F5F7F5]">Fatura por Banco</h3>
                        <p className="text-xs text-[#9CA8A0]">
                            Toque em um card para expandir as compras ou quitações.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onSyncAll}
                        disabled={syncingBanks}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#131815] px-3 py-1.5 text-xs font-semibold text-[#F5F7F5] transition hover:border-[#22C55E]/40 hover:text-[#22C55E] disabled:opacity-60"
                    >
                        <RefreshCw className={`h-3.5 w-3.5 ${syncingBanks ? 'animate-spin text-[#22C55E]' : ''}`} />
                        Sincronizar
                    </button>
                </div>

                {metrics.bankInvoices.length === 0 ? (
                    <div className="finago-surface-1 rounded-[24px] p-6 text-center text-xs text-[#6E7771]">
                        Nenhum cartão conectado. Conecte seu banco na aba Perfil.
                    </div>
                ) : (
                    metrics.bankInvoices.map((card) => {
                        const isExpanded = expandedCardKey === card.cardKey;
                        const isEditingManual = editingCardKey === card.cardKey;
                        const limitUsagePct =
                            card.creditLimit && card.creditLimit > 0
                                ? Math.min(100, Math.round((card.invoiceAmount / card.creditLimit) * 100))
                                : null;

                        return (
                            <div
                                key={card.cardKey}
                                style={{
                                    borderColor: card.isQuitacaoCard
                                        ? 'rgba(34,197,94,0.35)'
                                        : `${card.color}40`,
                                }}
                                className="finago-surface-1 overflow-hidden rounded-[24px] border p-4 transition"
                            >
                                <div
                                    onClick={() =>
                                        setExpandedCardKey(isExpanded ? null : card.cardKey)
                                    }
                                    className="flex cursor-pointer items-start justify-between gap-3"
                                >
                                    <div className="flex min-w-0 items-center gap-3">
                                        <div
                                            style={{
                                                backgroundColor: `${card.color}22`,
                                                color: card.color,
                                                borderColor: `${card.color}40`,
                                            }}
                                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border"
                                        >
                                            {card.isQuitacaoCard ? (
                                                <CheckCircle2 className="h-5 w-5" />
                                            ) : card.bankName.toLowerCase() === 'nubank' ? (
                                                <span className="font-sans text-lg font-extrabold tracking-tighter">
                          nu
                        </span>
                                            ) : (
                                                <Eye className="h-5 w-5" />
                                            )}
                                        </div>

                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <h4 className="truncate text-base font-bold text-[#F5F7F5]">
                                                    {card.bankName}
                                                </h4>

                                                {card.isQuitacaoCard ? (
                                                    <span className="rounded-md border border-[#22C55E]/30 bg-[#22C55E]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#22C55E]">
                            Separado
                          </span>
                                                ) : (
                                                    card.viaAggregator && (
                                                        <span className="rounded-md border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-[#9CA8A0]">
                              {card.viaAggregator}
                            </span>
                                                    )
                                                )}
                                            </div>

                                            <p className="mt-0.5 text-xs text-[#9CA8A0]">
                                                {card.isQuitacaoCard
                                                    ? `${card.cardTransactions.length} ${
                                                        card.cardTransactions.length === 1
                                                            ? 'pagamento registrado'
                                                            : 'pagamentos registrados'
                                                    }`
                                                    : card.isClosedBillPaid
                                                        ? `Fatura atual em aberto${
                                                            card.dueDate !== 'Em aberto' ? ` · Vence ${card.dueDate}` : ''
                                                        }`
                                                        : `Fatura do mês · ${
                                                            card.dueDate === 'Em aberto'
                                                                ? 'Em aberto'
                                                                : `Vence ${card.dueDate}`
                                                        }`}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-2">
                                        <div className="text-right">
                                            {card.invoiceUnavailable ? (
                                                <span className="text-xs">Aguardando dados</span>
                                            ) : (
                                                <>
                                                    <SplitCurrencyTicker value={card.invoiceAmount} size="compact" />
                                                    {card.invoiceEstimated && <span className="block text-xs opacity-70">Estimativa</span>}
                                                </>
                                            )}
                                            {limitUsagePct !== null && (
                                                <p className="mt-0.5 font-mono text-[10.5px] text-[#9CA8A0]">
                                                    {limitUsagePct}% do limite
                                                </p>
                                            )}
                                        </div>
                                        <ChevronDown
                                            className={`h-4 w-4 text-[#6E7771] transition-transform ${
                                                isExpanded ? 'rotate-180' : ''
                                            }`}
                                        />
                                    </div>
                                </div>

                                {/* Barra de limite do cartão */}
                                {!card.isQuitacaoCard && card.creditLimit !== null && (
                                    <div className="mt-3.5">
                                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                                            <div
                                                style={{
                                                    width: `${limitUsagePct ?? 0}%`,
                                                    backgroundColor: card.color,
                                                }}
                                                className="h-full rounded-full transition-all duration-500"
                                            />
                                        </div>

                                        <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-[#9CA8A0]">
                                            <span>Limite: {formatBRL(card.creditLimit, false)}</span>
                                            {card.availableLimit !== null && (
                                                <span>Disp.: {formatBRL(card.availableLimit, false)}</span>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Lista expansível de compras ou quitações */}
                                <AnimatePresence>
                                    {isExpanded && (
                                        <motion.div
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{ height: 'auto', opacity: 1 }}
                                            exit={{ height: 0, opacity: 0 }}
                                            transition={SPRING_SNAPPY}
                                            className="overflow-hidden"
                                        >
                                            <div className="mt-3.5 border-t border-white/[0.07] pt-3">
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#9CA8A0]">
                            {card.isQuitacaoCard
                                ? `Pagamentos de fatura (${card.cardTransactions.length})`
                                : `Lançamentos na fatura (${card.cardTransactions.length})`}
                          </span>

                                                    {!card.isQuitacaoCard && (
                                                        <div className="flex items-center gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    if (isEditingManual) {
                                                                        setEditingCardKey(null);
                                                                    } else {
                                                                        setEditingCardKey(card.cardKey);
                                                                        setManualInput(
                                                                            card.invoiceAmount > 0
                                                                                ? card.invoiceAmount.toFixed(2).replace('.', ',')
                                                                                : ''
                                                                        );
                                                                    }
                                                                }}
                                                                className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-[#9CA8A0] hover:text-[#F5F7F5]"
                                                            >
                                                                <Pencil className="h-3 w-3" />
                                                                Ajustar
                                                            </button>

                                                            {card.invoiceAmount > 0 && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        onOpenQuitacao(card.bankName, card.invoiceAmount)
                                                                    }
                                                                    className="inline-flex items-center gap-1 rounded-lg border border-[#22C55E]/30 bg-[#22C55E]/10 px-2.5 py-1 text-[11px] font-semibold text-[#22C55E]"
                                                                >
                                                                    <CreditCard className="h-3 w-3" />
                                                                    Quitar fatura
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>

                                                {isEditingManual && !card.isQuitacaoCard && (
                                                    <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0F1411] p-2">
                                                        <input
                                                            type="text"
                                                            inputMode="decimal"
                                                            value={manualInput}
                                                            onChange={(e) => setManualInput(e.target.value)}
                                                            placeholder="Valor da fatura (deixe vazio p/ automático)"
                                                            className="w-full rounded-lg border border-white/[0.1] bg-[#1A211D] px-2.5 py-1.5 font-mono text-xs text-[#F5F7F5] outline-none focus:border-[#22C55E]"
                                                        />
                                                        <button
                                                            type="button"
                                                            disabled={savingManual}
                                                            onClick={() =>
                                                                handleConfirmManual(card.itemId, card.accountId)
                                                            }
                                                            className="shrink-0 rounded-lg bg-[#22C55E] px-3 py-1.5 text-xs font-bold text-[#0B0E0C]"
                                                        >
                                                            Salvar
                                                        </button>
                                                    </div>
                                                )}

                                                {card.cardTransactions.length === 0 ? (
                                                    <p className="py-3 text-center text-xs text-[#6E7771]">
                                                        {card.isClosedBillPaid
                                                            ? 'Aguardando o banco liberar os lançamentos da nova fatura no Open Finance.'
                                                            : 'Nenhum lançamento detalhado neste ciclo.'}
                                                    </p>
                                                ) : (
                                                    <div className="mt-2 divide-y divide-white/[0.05]">
                                                        {card.cardTransactions.map((tx) => (
                                                            <div
                                                                key={tx.id}
                                                                className="flex items-center justify-between gap-2 py-2.5"
                                                            >
                                                                <div className="min-w-0">
                                                                    <p className="truncate text-xs font-semibold text-[#F5F7F5]">
                                                                        {tx.title}
                                                                    </p>
                                                                    <p className="mt-0.5 font-mono text-[10.5px] text-[#9CA8A0]">
                                                                        {tx.date.split('-').slice(1).reverse().join('/')} ·{' '}
                                                                        {card.isQuitacaoCard
                                                                            ? `Quitação (${tx.bankName || 'Fatura'})`
                                                                            : normalizePaymentMethod(tx.method)}
                                                                    </p>
                                                                </div>
                                                                <span
                                                                    className={`shrink-0 font-mono text-xs font-bold tabular-nums ${
                                                                        card.isQuitacaoCard
                                                                            ? 'text-[#22C55E]'
                                                                            : 'text-[#F5F7F5]'
                                                                    }`}
                                                                >
                                  {card.isQuitacaoCard
                                      ? `+${formatBRL(tx.amount)}`
                                      : `-${formatBRL(tx.amount)}`}
                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        );
                    })
                )}
            </section>
        </motion.div>
    );
}