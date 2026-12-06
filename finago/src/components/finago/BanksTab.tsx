'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, RefreshCw, ChevronDown, Pencil } from 'lucide-react';
import { formatBRL } from '@/utils/parsers';
import {
    CATEGORY_META,
    computeFinanceMetrics,
    DateInfo,
    normalizeBankDisplayName,
} from '@/utils/financeHelpers';
import {
    BankBrandIcon,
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
    onSaveManualOpenAmount: (itemId: string, accountId: string, amount: number | null) => void;
}) {
    const { bankCardsOnly, bankInvoices } = metrics;
    const [editingOpenCardKey, setEditingOpenCardKey] = useState<string | null>(null);
    const [manualValueInput, setManualValueInput] = useState('');

    const barSegments = bankCardsOnly.filter((b) => b.invoiceAmount > 0);
    const barSegmentsTotal = barSegments.reduce((s, b) => s + b.invoiceAmount, 0);

    return (
        <motion.div
            key="tab-cartoes"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={SPRING_GENTLE}
            className="space-y-4"
        >
            {/* CARD 1: CRÉDITO DO MÊS CONSOLIDADO */}
            <section className="finago-surface-1 space-y-4 rounded-[24px] p-5">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-base font-bold text-[#F5F7F5]">
                            Crédito do Mês Consolidado
                        </h2>
                        <p className="text-[11px] text-[#9CA8A0]">
                            Fatura atual nos seus {metrics.activeBanksCount}{' '}
                            {metrics.activeBanksCount === 1 ? 'banco' : 'bancos'} (sem parcelas futuras)
                        </p>
                    </div>
                    <span className="rounded-full border border-[#009EE3]/30 bg-[#009EE3]/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#38BDF8]">
            {bankCardsOnly.length}{' '}
                        {bankCardsOnly.length === 1 ? 'fatura' : 'faturas'}
          </span>
                </div>

                <div className="finago-surface-2 rounded-2xl p-4">
                    <p className="text-xs font-medium text-[#9CA8A0]">
                        Total das faturas de {dateInfo.monthLabel}
                    </p>
                    <div className="mt-1.5">
                        <SplitCurrencyTicker value={metrics.currentInvoice} size="card" />
                    </div>

                    {barSegmentsTotal > 0 && barSegments.length > 0 && (
                        <div className="mt-4">
                            <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-white/[0.06]">
                                {barSegments.map((bank) => {
                                    const pct = (bank.invoiceAmount / barSegmentsTotal) * 100;
                                    return (
                                        <motion.div
                                            key={bank.cardKey}
                                            initial={{ width: 0 }}
                                            animate={{ width: `${pct}%` }}
                                            transition={{ duration: 0.7, ease: 'easeOut' }}
                                            style={{ backgroundColor: bank.color }}
                                            className="h-full first:rounded-l-full last:rounded-r-full"
                                        />
                                    );
                                })}
                            </div>

                            <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1">
                                {bankCardsOnly.map((bank) => {
                                    const pct =
                                        barSegmentsTotal > 0
                                            ? Math.round((bank.invoiceAmount / barSegmentsTotal) * 100)
                                            : 0;
                                    return (
                                        <div
                                            key={bank.cardKey}
                                            className="flex items-center gap-1.5 text-[11px] text-[#9CA8A0]"
                                        >
                      <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: bank.color }}
                      />
                                            <span>{bank.bankName}</span>
                                            <span className="font-mono text-[#6E7771]">({pct}%)</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>

                <motion.button
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING_SNAPPY}
                    onClick={() => {
                        const firstBankWithBalance =
                            bankCardsOnly.find((b) => b.invoiceAmount > 0) || bankCardsOnly[0];
                        onOpenQuitacao(
                            firstBankWithBalance?.bankName || '',
                            firstBankWithBalance?.invoiceAmount ?? metrics.currentInvoice
                        );
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#22C55E] py-3.5 text-sm font-bold text-[#0B0E0C] shadow-[0_8px_24px_-6px_rgba(34,197,94,0.45)] transition hover:bg-[#16A34A]"
                >
                    <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                    Registrar quitação de fatura
                </motion.button>
            </section>

            {/* CARD 2: FATURA POR BANCO & QUITAÇÃO */}
            <section className="finago-surface-1 space-y-3 rounded-[24px] p-5">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-base font-bold text-[#F5F7F5]">Fatura por Banco</h3>
                        <p className="text-xs text-[#9CA8A0]">
                            Toque em um card para expandir as compras ou quitações.
                        </p>
                    </div>

                    <motion.button
                        whileTap={{ scale: 0.93 }}
                        onClick={onSyncAll}
                        disabled={syncingBanks}
                        className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-[#9CA8A0] transition-colors hover:border-[#22C55E]/40 hover:text-[#22C55E] disabled:opacity-50"
                    >
                        <RefreshCw
                            className={`h-3 w-3 ${syncingBanks ? 'animate-spin text-[#22C55E]' : ''}`}
                        />
                        Sincronizar
                    </motion.button>
                </div>

                {bankInvoices.length === 0 ? (
                    <div className="rounded-2xl border border-white/[0.06] bg-[#1A211D]/60 p-4 text-center">
                        <p className="text-xs text-[#9CA8A0]">
                            Nenhuma fatura encontrada ainda. Gerencie seus bancos no Perfil.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-2.5">
                        {bankInvoices.map((bank, idx) => {
                            const isExpanded = expandedCardKey === bank.cardKey;
                            const isEditingThisCard = editingOpenCardKey === bank.cardKey;
                            const monthPercentOfLimit =
                                !bank.isQuitacaoCard && bank.creditLimit && bank.creditLimit > 0
                                    ? Math.min(100, (bank.invoiceAmount / bank.creditLimit) * 100)
                                    : null;

                            const isNubank = bank.bankName.toLowerCase() === 'nubank';
                            const isMercadoPago = bank.bankName.toLowerCase() === 'mercado pago';
                            const isQuitacao = Boolean(bank.isQuitacaoCard);
                            const isOpenStatement = !isQuitacao && bank.dueDate === 'Em aberto';

                            return (
                                <motion.div
                                    key={bank.cardKey}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ ...SPRING_SNAPPY, delay: idx * 0.05 }}
                                    className={`overflow-hidden rounded-2xl border bg-[#1A211D] ${
                                        isNubank
                                            ? 'border-[#820AD1]/45'
                                            : isMercadoPago
                                                ? 'border-[#009EE3]/45'
                                                : isQuitacao
                                                    ? 'border-[#22C55E]/35'
                                                    : 'border-white/[0.08]'
                                    }`}
                                >
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setExpandedCardKey(isExpanded ? null : bank.cardKey)
                                        }
                                        className="flex w-full items-center justify-between p-4 text-left transition-colors hover:bg-white/[0.02]"
                                    >
                                        <div className="flex min-w-0 items-center gap-3 pr-3">
                                            <BankBrandIcon bankName={bank.bankName} size="md" />

                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <p className="truncate text-sm font-bold text-[#F5F7F5]">
                                                        {bank.bankName}
                                                    </p>
                                                    {bank.viaAggregator && (
                                                        <span className="rounded border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-[#9CA8A0]">
                              {bank.viaAggregator}
                            </span>
                                                    )}
                                                    {isQuitacao && (
                                                        <span className="rounded border border-[#22C55E]/30 bg-[#22C55E]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#22C55E]">
                              Separado
                            </span>
                                                    )}
                                                </div>

                                                <p className="mt-0.5 font-mono text-[11px] text-[#9CA8A0]">
                                                    {isQuitacao
                                                        ? `${bank.cardTransactions.length} ${
                                                            bank.cardTransactions.length === 1
                                                                ? 'pagamento registrado'
                                                                : 'pagamentos registrados'
                                                        }`
                                                        : isOpenStatement
                                                            ? `Fatura do mês · Em aberto${
                                                                bank.closeDate ? ` · Fecha ${bank.closeDate}` : ''
                                                            }`
                                                            : `Fatura do mês · Vence ${bank.dueDate}`}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-2.5">
                                            <div className="text-right">
                                                <SplitCurrencyTicker value={bank.invoiceAmount} size="compact" />
                                                {monthPercentOfLimit !== null && (
                                                    <p className="mt-1 font-mono text-[10px] text-[#6E7771]">
                                                        {monthPercentOfLimit.toFixed(0)}% do limite
                                                    </p>
                                                )}
                                            </div>
                                            <motion.div
                                                animate={{ rotate: isExpanded ? 180 : 0 }}
                                                transition={SPRING_SNAPPY}
                                            >
                                                <ChevronDown className="h-4 w-4 text-[#9CA8A0]" />
                                            </motion.div>
                                        </div>
                                    </button>

                                    {monthPercentOfLimit !== null && (
                                        <div className="px-4 pb-3">
                                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                                                <motion.div
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${monthPercentOfLimit}%` }}
                                                    transition={{ duration: 0.7, ease: 'easeOut' }}
                                                    style={{ backgroundColor: bank.color }}
                                                    className="h-full rounded-full"
                                                />
                                            </div>
                                            <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-[#6E7771]">
                        <span>
                          Limite:{' '}
                            {bank.creditLimit ? formatBRL(bank.creditLimit, false) : '--'}
                        </span>
                                                {bank.availableLimit !== null && (
                                                    <span>Disp.: {formatBRL(bank.availableLimit, false)}</span>
                                                )}
                                            </div>

                                            {isOpenStatement && !isEditingThisCard && (
                                                <div className="mt-2 flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5">
                          <span className="text-[10.5px] text-[#9CA8A0]">
                            {bank.invoiceAmount === 0
                                ? 'Banco ainda não enviou os itens antes do fechamento'
                                : bank.isManualOpenValue
                                    ? 'Total até hoje informado por você'
                                    : 'Ciclo em aberto sincronizado'}
                          </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setEditingOpenCardKey(bank.cardKey);
                                                            setManualValueInput(
                                                                bank.invoiceAmount > 0
                                                                    ? bank.invoiceAmount.toFixed(2).replace('.', ',')
                                                                    : ''
                                                            );
                                                        }}
                                                        className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-semibold text-[#38BDF8] hover:underline"
                                                    >
                                                        <Pencil className="h-2.5 w-2.5" />
                                                        {bank.invoiceAmount === 0 ? 'Informar valor' : 'Ajustar'}
                                                    </button>
                                                </div>
                                            )}

                                            {isEditingThisCard && (
                                                <form
                                                    onSubmit={(e) => {
                                                        e.preventDefault();
                                                        const parsed = parseFloat(manualValueInput.replace(',', '.'));
                                                        onSaveManualOpenAmount(
                                                            bank.itemId,
                                                            bank.accountId,
                                                            !isNaN(parsed) && parsed > 0 ? parsed : null
                                                        );
                                                        setEditingOpenCardKey(null);
                                                    }}
                                                    className="mt-2 flex items-center gap-2 rounded-xl border border-[#009EE3]/40 bg-[#131815] p-2"
                                                >
                                                    <input
                                                        type="text"
                                                        inputMode="decimal"
                                                        placeholder="Ex: 382,63"
                                                        value={manualValueInput}
                                                        onChange={(e) => setManualValueInput(e.target.value)}
                                                        className="w-full rounded-lg border border-white/[0.08] bg-[#1A211D] px-2.5 py-1.5 font-mono text-xs text-[#F5F7F5] outline-none focus:border-[#009EE3]"
                                                        autoFocus
                                                    />
                                                    <button
                                                        type="submit"
                                                        className="shrink-0 rounded-lg bg-[#009EE3] px-3 py-1.5 text-xs font-bold text-[#051B24]"
                                                    >
                                                        Salvar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditingOpenCardKey(null)}
                                                        className="shrink-0 rounded-lg px-2 py-1.5 text-xs text-[#9CA8A0]"
                                                    >
                                                        Cancelar
                                                    </button>
                                                </form>
                                            )}
                                        </div>
                                    )}

                                    <AnimatePresence>
                                        {isExpanded && (
                                            <motion.div
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: 'auto', opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                transition={SPRING_SNAPPY}
                                                className="border-t border-white/[0.06] bg-[#131815]/80 px-4 py-3"
                                            >
                                                <div className="mb-2 flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-[#9CA8A0]">
                            {isQuitacao
                                ? `Pagamentos de fatura (${bank.cardTransactions.length})`
                                : `Compras no mês (${bank.cardTransactions.length})`}
                          </span>
                                                    {!isQuitacao && (
                                                        <button
                                                            type="button"
                                                            onClick={() => onOpenQuitacao(bank.bankName, bank.invoiceAmount)}
                                                            className="text-[11px] font-semibold text-[#22C55E] hover:underline"
                                                        >
                                                            Quitar este banco →
                                                        </button>
                                                    )}
                                                </div>

                                                {bank.cardTransactions.length === 0 ? (
                                                    <p className="py-2 text-xs text-[#6E7771]">
                                                        Nenhum lançamento detalhado neste ciclo.
                                                    </p>
                                                ) : (
                                                    <div className="divide-y divide-white/[0.05]">
                                                        {bank.cardTransactions.map((tx) => (
                                                            <div
                                                                key={tx.id}
                                                                className="flex items-center justify-between py-2 text-xs"
                                                            >
                                                                <div className="min-w-0 pr-2">
                                                                    <p className="truncate font-medium text-[#F5F7F5]">
                                                                        {tx.title}
                                                                    </p>
                                                                    <p className="font-mono text-[10px] text-[#6E7771]">
                                                                        {tx.date.split('-').slice(1).reverse().join('/')} ·{' '}
                                                                        {tx.kind === 'invoice_payment'
                                                                            ? tx.bankName
                                                                                ? `Quitação (${normalizeBankDisplayName(tx.bankName)})`
                                                                                : 'Quitação'
                                                                            : CATEGORY_META[tx.category]?.shortLabel || 'Outros'}
                                                                    </p>
                                                                </div>
                                                                <span
                                                                    className={`shrink-0 font-mono font-semibold tabular-nums ${
                                                                        tx.kind === 'invoice_payment'
                                                                            ? 'text-[#22C55E]'
                                                                            : 'text-[#F5F7F5]'
                                                                    }`}
                                                                >
                                  {tx.kind === 'invoice_payment'
                                      ? `+${formatBRL(tx.amount)}`
                                      : formatBRL(tx.amount)}
                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </motion.div>
                            );
                        })}
                    </div>
                )}
            </section>
        </motion.div>
    );
}