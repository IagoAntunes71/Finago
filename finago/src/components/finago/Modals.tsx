'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Sparkles, Trash2, Upload, Repeat } from 'lucide-react';
import {
    CategoryRule,
    CategoryType,
    PaymentMethod,
    Transaction,
    TransactionKind,
} from '@/types/finance';
import { formatBRL } from '@/utils/parsers';
import {
    CATEGORY_META,
    extractRuleKeyword,
    hasInstallmentPattern,
    matchUserCategoryRule,
    normalizePaymentMethod,
} from '@/utils/financeHelpers';
import { SPRING_SNAPPY } from './VisualPrimitives';

const PAYMENT_METHODS: PaymentMethod[] = ['Crédito', 'Pix', 'Débito', 'Dinheiro'];

const CATEGORY_ORDER: CategoryType[] = [
    'food',
    'market',
    'bills',
    'transport',
    'installments',
    'other',
];

export function AddTransactionModal({
                                        isOpen,
                                        onClose,
                                        onSubmit,
                                        onFileImport,
                                        selectableBankNames,
                                        categoryRules = [],
                                        kind,
                                        setKind,
                                        selectedBankLabel,
                                        setSelectedBankLabel,
                                        title,
                                        setTitle,
                                        amountInput,
                                        setAmountInput,
                                        method,
                                        setMethod,
                                        category,
                                        setCategory,
                                    }: {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (e: React.FormEvent) => void;
    onFileImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
    selectableBankNames: string[];
    categoryRules?: CategoryRule[];
    kind: TransactionKind;
    setKind: (k: TransactionKind) => void;
    selectedBankLabel: string;
    setSelectedBankLabel: (b: string) => void;
    title: string;
    setTitle: (t: string) => void;
    amountInput: string;
    setAmountInput: (v: string) => void;
    method: PaymentMethod;
    setMethod: (m: PaymentMethod) => void;
    category: CategoryType;
    setCategory: (c: CategoryType) => void;
}) {
    const fileRef = useRef<HTMLInputElement | null>(null);

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
                    <motion.div
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={SPRING_SNAPPY}
                        className="w-full max-w-md rounded-t-[30px] border-t border-white/[0.1] bg-[#131815] px-5 pb-8 pt-3 text-[#F5F7F5] shadow-2xl"
                    >
                        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15" />

                        <div className="flex items-center justify-between">
                            <h2 className="text-lg font-bold">Novo Lançamento</h2>
                            <button
                                type="button"
                                onClick={onClose}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-[#9CA8A0] hover:text-[#F5F7F5]"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="mt-4 grid grid-cols-2 rounded-2xl border border-white/[0.08] bg-[#0F1411] p-1 text-xs font-bold">
                            <button
                                type="button"
                                onClick={() => setKind('expense')}
                                className={`rounded-xl py-2 transition ${
                                    kind === 'expense'
                                        ? 'bg-[#22C55E] text-[#0B0E0C]'
                                        : 'text-[#9CA8A0] hover:text-[#F5F7F5]'
                                }`}
                            >
                                Despesa
                            </button>
                            <button
                                type="button"
                                onClick={() => setKind('invoice_payment')}
                                className={`rounded-xl py-2 transition ${
                                    kind === 'invoice_payment'
                                        ? 'bg-[#22C55E] text-[#0B0E0C]'
                                        : 'text-[#9CA8A0] hover:text-[#F5F7F5]'
                                }`}
                            >
                                Quitação de fatura
                            </button>
                        </div>

                        <form onSubmit={onSubmit} className="mt-4 space-y-3.5">
                            <div>
                                <label className="block text-[11px] font-semibold text-[#9CA8A0]">
                                    Descrição
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={title}
                                    onChange={(e) => {
                                        const nextTitle = e.target.value;
                                        setTitle(nextTitle);
                                        const learned = matchUserCategoryRule(nextTitle, categoryRules);
                                        if (learned) {
                                            setCategory(learned);
                                        } else if (hasInstallmentPattern(nextTitle)) {
                                            setCategory('installments');
                                        }
                                    }}
                                    placeholder="Ex: Zp *Olx Danilo 4/10 ou Mercado"
                                    className="mt-1 w-full rounded-2xl border border-white/[0.09] bg-[#1A211D] px-3.5 py-3 text-sm text-[#F5F7F5] placeholder-[#6E7771] outline-none focus:border-[#22C55E]"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-semibold text-[#9CA8A0]">
                                    Valor (R$)
                                </label>
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    required
                                    value={amountInput}
                                    onChange={(e) => setAmountInput(e.target.value)}
                                    placeholder="0,00"
                                    className="mt-1 w-full rounded-2xl border border-white/[0.09] bg-[#1A211D] px-3.5 py-3 font-mono text-base font-bold text-[#F5F7F5] placeholder-[#6E7771] outline-none focus:border-[#22C55E]"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-semibold text-[#9CA8A0]">
                                    Forma de pagamento
                                </label>
                                <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                                    {PAYMENT_METHODS.map((item) => (
                                        <button
                                            key={item}
                                            type="button"
                                            onClick={() => setMethod(item)}
                                            className={`rounded-xl border py-2 text-xs font-semibold transition ${
                                                method === item
                                                    ? 'border-[#22C55E] bg-[#22C55E]/15 text-[#22C55E]'
                                                    : 'border-white/[0.08] bg-[#1A211D] text-[#9CA8A0] hover:text-[#F5F7F5]'
                                            }`}
                                        >
                                            {item}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {selectableBankNames.length > 0 && (
                                <div>
                                    <label className="block text-[11px] font-semibold text-[#9CA8A0]">
                                        Banco / Cartão
                                    </label>
                                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                                        {selectableBankNames.map((bank) => (
                                            <button
                                                key={bank}
                                                type="button"
                                                onClick={() =>
                                                    setSelectedBankLabel(selectedBankLabel === bank ? '' : bank)
                                                }
                                                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                                                    selectedBankLabel === bank
                                                        ? 'border-[#009EE3] bg-[#009EE3]/15 text-[#38BDF8]'
                                                        : 'border-white/[0.08] bg-[#1A211D] text-[#9CA8A0]'
                                                }`}
                                            >
                                                {bank}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {kind === 'expense' && (
                                <div>
                                    <label className="block text-[11px] font-semibold text-[#9CA8A0]">
                                        Categoria
                                    </label>
                                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                                        {CATEGORY_ORDER.map((cat) => {
                                            const meta = CATEGORY_META[cat];
                                            const active = category === cat;
                                            return (
                                                <button
                                                    key={cat}
                                                    type="button"
                                                    onClick={() => setCategory(cat)}
                                                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                                                        active
                                                            ? 'border-[#22C55E] bg-[#22C55E]/12 text-[#F5F7F5]'
                                                            : 'border-white/[0.08] bg-[#1A211D] text-[#9CA8A0] hover:text-[#F5F7F5]'
                                                    }`}
                                                >
                          <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: meta.hex }}
                          />
                                                    <span className="truncate">{meta.label}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            <button
                                type="submit"
                                className="w-full rounded-2xl bg-[#22C55E] py-3.5 text-sm font-bold text-[#0B0E0C] shadow-[0_8px_24px_-6px_rgba(34,197,94,0.45)] transition hover:bg-[#16A34A]"
                            >
                                Salvar lançamento
                            </button>
                        </form>

                        <div className="mt-3 border-t border-white/[0.07] pt-3">
                            <button
                                type="button"
                                onClick={() => fileRef.current?.click()}
                                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] py-2.5 text-xs font-semibold text-[#9CA8A0] hover:text-[#F5F7F5]"
                            >
                                <Upload className="h-3.5 w-3.5" />
                                Importar extrato CSV / OFX
                            </button>
                            <input
                                ref={fileRef}
                                type="file"
                                accept=".csv,.ofx"
                                onChange={onFileImport}
                                className="hidden"
                            />
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}

export function EditTransactionModal({
                                         tx,
                                         onClose,
                                         onUpdateCategory,
                                         onDelete,
                                     }: {
    tx: Transaction | null;
    onClose: () => void;
    onUpdateCategory: (
        tx: Transaction,
        newCategory: CategoryType,
        ruleKeyword?: string
    ) => void;
    onDelete: (id: string) => void;
}) {
    const [applyAlways, setApplyAlways] = useState(false);
    const [ruleKeyword, setRuleKeyword] = useState('');

    useEffect(() => {
        if (tx) {
            setApplyAlways(false);
            setRuleKeyword(extractRuleKeyword(tx.title));
        }
    }, [tx]);

    return (
        <AnimatePresence>
            {tx && (
                <div
                    onClick={onClose}
                    className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm"
                >
                    <motion.div
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={SPRING_SNAPPY}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-t-[30px] border-t border-white/[0.1] bg-[#131815] px-5 pb-8 pt-3 text-[#F5F7F5] shadow-2xl"
                    >
                        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15" />

                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <h3 className="truncate text-lg font-bold text-[#F5F7F5]">
                                    {tx.title}
                                </h3>
                                <p className="mt-0.5 font-mono text-xs text-[#9CA8A0]">
                                    {formatBRL(tx.amount)} · {normalizePaymentMethod(tx.method)} ·{' '}
                                    {tx.date.split('-').reverse().join('/')}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={onClose}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-[#9CA8A0] hover:text-[#F5F7F5]"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Regra aprendida por usuário */}
                        <div className="mt-4 rounded-2xl border border-white/[0.08] bg-[#1A211D] p-3">
                            <label className="flex cursor-pointer items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5">
                                    <Repeat className="h-4 w-4 shrink-0 text-[#22C55E]" />
                                    <div>
                                        <p className="text-xs font-semibold text-[#F5F7F5]">
                                            Aplicar sempre para descrições parecidas
                                        </p>
                                        <p className="text-[10.5px] text-[#9CA8A0]">
                                            Salva uma regra automática para futuras compras
                                        </p>
                                    </div>
                                </div>

                                <input
                                    type="checkbox"
                                    checked={applyAlways}
                                    onChange={(e) => setApplyAlways(e.target.checked)}
                                    className="h-4 w-4 accent-[#22C55E]"
                                />
                            </label>

                            {applyAlways && (
                                <div className="mt-2.5 border-t border-white/[0.06] pt-2.5">
                                    <label className="block text-[10.5px] font-medium text-[#9CA8A0]">
                                        Palavra-chave identificada
                                    </label>
                                    <input
                                        type="text"
                                        value={ruleKeyword}
                                        onChange={(e) => setRuleKeyword(e.target.value)}
                                        placeholder="Ex: ifood, olx danilo, 99 ride"
                                        className="mt-1 w-full rounded-xl border border-white/[0.09] bg-[#131815] px-3 py-2 font-mono text-xs text-[#F5F7F5] outline-none focus:border-[#22C55E]"
                                    />
                                </div>
                            )}
                        </div>

                        <div className="mt-4">
                            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#9CA8A0]">
                                <Sparkles className="h-3.5 w-3.5 text-[#22C55E]" />
                                Mover para categoria
                            </p>

                            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                                {CATEGORY_ORDER.map((cat) => {
                                    const meta = CATEGORY_META[cat];
                                    const active = tx.category === cat;
                                    return (
                                        <button
                                            key={cat}
                                            type="button"
                                            onClick={() =>
                                                onUpdateCategory(
                                                    tx,
                                                    cat,
                                                    applyAlways && ruleKeyword.trim().length >= 2
                                                        ? ruleKeyword.trim()
                                                        : undefined
                                                )
                                            }
                                            className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-3 text-left text-xs font-semibold transition ${
                                                active
                                                    ? 'border-[#22C55E]/60 bg-[#22C55E]/12 text-[#F5F7F5]'
                                                    : 'border-white/[0.08] bg-[#1A211D] text-[#D7DDD9] hover:border-white/20'
                                            }`}
                                        >
                      <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: meta.hex }}
                      />
                                            <span className="truncate">{meta.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => onDelete(tx.id)}
                            className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/12 py-3.5 text-xs font-bold text-rose-400 transition hover:bg-rose-500/20"
                        >
                            <Trash2 className="h-4 w-4" />
                            Excluir este lançamento
                        </button>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}