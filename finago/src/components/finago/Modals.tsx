'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Upload, Sparkles, Trash2 } from 'lucide-react';
import {
    CategoryType,
    PaymentMethod,
    Transaction,
    TransactionKind,
} from '@/types/finance';
import { formatBRL } from '@/utils/parsers';
import { CATEGORY_META, normalizeBankDisplayName } from '@/utils/financeHelpers';
import { SPRING_SNAPPY } from './VisualPrimitives';

export function AddTransactionModal({
                                        isOpen,
                                        onClose,
                                        onSubmit,
                                        onFileImport,
                                        selectableBankNames,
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
    kind: TransactionKind;
    setKind: (k: TransactionKind) => void;
    selectedBankLabel: string;
    setSelectedBankLabel: (b: string) => void;
    title: string;
    setTitle: (t: string) => void;
    amountInput: string;
    setAmountInput: (a: string) => void;
    method: PaymentMethod;
    setMethod: (m: PaymentMethod) => void;
    category: CategoryType;
    setCategory: (c: CategoryType) => void;
}) {
    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    onClick={onClose}
                    className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 backdrop-blur-md"
                >
                    <motion.div
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={SPRING_SNAPPY}
                        drag="y"
                        dragConstraints={{ top: 0, bottom: 0 }}
                        dragElastic={{ top: 0.05, bottom: 0.45 }}
                        onDragEnd={(_e, info) => {
                            if (info.offset.y > 110 || info.velocity.y > 500) {
                                onClose();
                            }
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-t-[28px] border-t border-white/[0.12] bg-[#131815] px-5 pb-8 pt-3 shadow-[0_-20px_60px_rgba(0,0,0,0.85)]"
                    >
                        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />

                        <div className="mb-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-bold text-[#F5F7F5]">Anotar lançamento</h3>
                                <p className="text-[11px] text-[#9CA8A0]">
                                    Desconta automaticamente do seu limite mensal
                                </p>
                            </div>
                            <button
                                onClick={onClose}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-[#1A211D] text-[#9CA8A0] hover:text-[#F5F7F5]"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={onSubmit} className="space-y-3.5">
                            <div>
                                <label className="text-xs font-semibold text-[#9CA8A0]">Tipo de registro</label>
                                <select
                                    value={kind}
                                    onChange={(e) => setKind(e.target.value as TransactionKind)}
                                    className="mt-1 w-full rounded-2xl border border-white/[0.09] bg-[#1A211D] px-3.5 py-2.5 text-sm font-medium text-[#F4F6F4] outline-none focus:border-[#22C55E]"
                                >
                                    <option value="expense">Gasto (desconta do limite mensal)</option>
                                    <option value="invoice_payment">Quitação de fatura</option>
                                    <option value="transfer">Transferência entre minhas contas</option>
                                </select>
                            </div>

                            {selectableBankNames.length > 0 && (
                                <div>
                                    <label className="text-xs font-semibold text-[#9CA8A0]">
                                        Banco / Cartão vinculado
                                    </label>
                                    <select
                                        value={selectedBankLabel}
                                        onChange={(e) => setSelectedBankLabel(e.target.value)}
                                        className="mt-1 w-full rounded-2xl border border-white/[0.09] bg-[#1A211D] px-3.5 py-2.5 text-sm font-medium text-[#F4F6F4] outline-none focus:border-[#22C55E]"
                                    >
                                        <option value="">Geral / Sem banco específico</option>
                                        {selectableBankNames.map((bName) => (
                                            <option key={bName} value={bName}>
                                                {bName}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div>
                                <label className="text-xs font-semibold text-[#9CA8A0]">Descrição</label>
                                <input
                                    type="text"
                                    placeholder="Ex: iFood, Conta de Luz, Mercado..."
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    className="mt-1 w-full rounded-2xl border border-white/[0.09] bg-[#1A211D] px-3.5 py-2.5 text-sm font-medium text-[#F4F6F4] placeholder-[#6E7771] outline-none focus:border-[#22C55E]"
                                    required
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-[#9CA8A0]">Valor (R$)</label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        placeholder="0,00"
                                        value={amountInput}
                                        onChange={(e) => setAmountInput(e.target.value)}
                                        className="mt-1 w-full rounded-2xl border border-white/[0.09] bg-[#1A211D] px-3.5 py-2.5 font-mono text-sm font-semibold text-[#F4F6F4] placeholder-[#6E7771] outline-none focus:border-[#22C55E]"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="text-xs font-semibold text-[#9CA8A0]">Meio</label>
                                    <select
                                        value={method}
                                        onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                                        className="mt-1 w-full rounded-2xl border border-white/[0.09] bg-[#1A211D] px-3.5 py-2.5 text-sm font-medium text-[#F4F6F4] outline-none focus:border-[#22C55E]"
                                    >
                                        <option value="Cartão">Cartão</option>
                                        <option value="Pix">Pix</option>
                                        <option value="Débito">Débito</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-semibold text-[#9CA8A0]">Categoria</label>
                                <select
                                    value={category}
                                    onChange={(e) => setCategory(e.target.value as CategoryType)}
                                    className="mt-1 w-full rounded-2xl border border-white/[0.09] bg-[#1A211D] px-3.5 py-2.5 text-sm font-medium text-[#F4F6F4] outline-none focus:border-[#22C55E]"
                                >
                                    <option value="food">Alimentação</option>
                                    <option value="market">Mercado & Farmácia</option>
                                    <option value="bills">Contas & Assinaturas</option>
                                    <option value="transport">Transporte</option>
                                    <option value="other">Outros & Produtos</option>
                                </select>
                            </div>

                            <motion.button
                                whileTap={{ scale: 0.97 }}
                                transition={SPRING_SNAPPY}
                                type="submit"
                                className="w-full rounded-2xl bg-[#22C55E] py-3.5 text-sm font-bold text-[#0B0E0C] shadow-[0_8px_24px_-6px_rgba(34,197,94,0.45)] transition hover:bg-[#16A34A]"
                            >
                                Salvar no Finago
                            </motion.button>
                        </form>

                        <div className="mt-4 border-t border-white/[0.07] pt-3.5">
                            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-[#1A211D]/60 py-2.5 text-xs font-medium text-[#9CA8A0] transition hover:border-[#22C55E]/40 hover:text-[#F5F7F5]">
                                <Upload className="h-4 w-4 text-[#22C55E]" strokeWidth={1.75} />
                                Importar extrato CSV ou OFX do banco
                                <input
                                    type="file"
                                    accept=".csv,.ofx"
                                    onChange={onFileImport}
                                    className="hidden"
                                />
                            </label>
                        </div>
                    </motion.div>
                </motion.div>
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
    onUpdateCategory: (tx: Transaction, newCategory: CategoryType) => void;
    onDelete: (id: string) => void;
}) {
    return (
        <AnimatePresence>
            {tx && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onClose}
                    className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 backdrop-blur-md"
                >
                    <motion.div
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={SPRING_SNAPPY}
                        drag="y"
                        dragConstraints={{ top: 0, bottom: 0 }}
                        dragElastic={{ top: 0.05, bottom: 0.45 }}
                        onDragEnd={(_e, info) => {
                            if (info.offset.y > 100 || info.velocity.y > 500) {
                                onClose();
                            }
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-t-[28px] border-t border-white/[0.12] bg-[#131815] px-5 pb-8 pt-3 shadow-[0_-20px_60px_rgba(0,0,0,0.85)]"
                    >
                        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />

                        <div className="mb-4 flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="truncate text-base font-bold text-[#F5F7F5]">{tx.title}</p>
                                <p className="mt-0.5 font-mono text-xs text-[#9CA8A0]">
                                    {formatBRL(tx.amount)}
                                    {tx.bankName ? ` · ${normalizeBankDisplayName(tx.bankName)}` : ''} ·{' '}
                                    {tx.method} · {tx.date.split('-').reverse().join('/')}
                                </p>
                            </div>
                            <button
                                onClick={onClose}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-[#1A211D] text-[#9CA8A0]"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#9CA8A0]">
                            <Sparkles className="h-3.5 w-3.5 text-[#22C55E]" />
                            Mover para categoria
                        </p>

                        <div className="grid grid-cols-2 gap-2">
                            {(Object.keys(CATEGORY_META) as CategoryType[]).map((catKey) => {
                                const meta = CATEGORY_META[catKey];
                                const active = tx.category === catKey;
                                return (
                                    <motion.button
                                        key={catKey}
                                        whileTap={{ scale: 0.96 }}
                                        onClick={() => onUpdateCategory(tx, catKey)}
                                        className={`flex items-center gap-2.5 rounded-2xl border p-2.5 text-left transition ${
                                            active
                                                ? 'border-[#22C55E]/60 bg-[#22C55E]/12 text-[#F5F7F5]'
                                                : 'border-white/[0.07] bg-[#1A211D] text-[#9CA8A0] hover:border-white/15 hover:text-[#F5F7F5]'
                                        }`}
                                    >
                    <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.hex }}
                    />
                                        <span className="truncate text-xs font-semibold">{meta.label}</span>
                                    </motion.button>
                                );
                            })}
                        </div>

                        <motion.button
                            whileTap={{ scale: 0.97 }}
                            onClick={() => onDelete(tx.id)}
                            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/25 bg-rose-500/10 py-3 text-xs font-bold text-rose-400 transition hover:bg-rose-500/20"
                        >
                            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                            Excluir este lançamento
                        </motion.button>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}