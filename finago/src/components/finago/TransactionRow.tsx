'use client';

import React, { useState } from 'react';
import { motion, PanInfo } from 'framer-motion';
import { Trash2, SlidersHorizontal } from 'lucide-react';
import { Transaction } from '@/types/finance';
import { formatBRL } from '@/utils/parsers';
import {
    CATEGORY_META,
    getBankAccentColor,
    normalizeBankDisplayName,
} from '@/utils/financeHelpers';
import { CategoryBadgeIcon, SPRING_SNAPPY } from './VisualPrimitives';

export function SwipeableTransactionRow({
                                            tx,
                                            index,
                                            onSelect,
                                            onDelete,
                                        }: {
    tx: Transaction;
    index: number;
    onSelect: (tx: Transaction) => void;
    onDelete: (id: string) => void;
}) {
    const catMeta = CATEGORY_META[tx.category] || CATEGORY_META.other;
    const [isSwipedOpen, setIsSwipedOpen] = useState(false);
    const displayBank = normalizeBankDisplayName(tx.bankName);

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -40, height: 0 }}
            transition={{ ...SPRING_SNAPPY, delay: Math.min(index * 0.04, 0.32) }}
            className="relative overflow-hidden border-b border-white/[0.05] last:border-b-0"
        >
            <div className="absolute inset-y-1.5 right-1 flex items-center justify-end">
                <button
                    onClick={() => onDelete(tx.id)}
                    className="flex h-full items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/15 px-3.5 text-xs font-semibold text-rose-400 transition hover:bg-rose-500/25 active:scale-95"
                    aria-label="Confirmar exclusão"
                >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Excluir
                </button>
            </div>

            <motion.div
                drag="x"
                dragConstraints={{ left: -88, right: 0 }}
                dragElastic={0.12}
                animate={{ x: isSwipedOpen ? -88 : 0 }}
                transition={SPRING_SNAPPY}
                onDragEnd={(_e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
                    if (info.offset.x < -42) {
                        setIsSwipedOpen(true);
                    } else {
                        setIsSwipedOpen(false);
                    }
                }}
                onClick={() => {
                    if (isSwipedOpen) {
                        setIsSwipedOpen(false);
                    } else {
                        onSelect(tx);
                    }
                }}
                className="relative z-10 flex cursor-pointer items-center justify-between bg-[#131815] py-3.5 pr-1 transition-colors active:bg-[#1A211D]"
            >
                <div className="flex min-w-0 items-center gap-3">
                    <CategoryBadgeIcon category={tx.category} />

                    <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-semibold leading-snug text-[#F5F7F5]">
                            {tx.title}
                        </p>

                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span
                  className={`rounded-md px-1.5 py-0.5 font-medium ${
                      tx.kind === 'invoice_payment'
                          ? 'bg-emerald-500/12 text-emerald-400'
                          : tx.kind === 'transfer'
                              ? 'bg-amber-500/12 text-amber-300'
                              : tx.method === 'Pix'
                                  ? 'bg-teal-500/12 text-teal-300'
                                  : 'bg-sky-500/12 text-sky-300'
                  }`}
              >
                {tx.kind === 'invoice_payment'
                    ? 'Quitação'
                    : tx.kind === 'transfer'
                        ? 'Transferência'
                        : tx.method}
              </span>

                            {displayBank && (
                                <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-medium text-[#9CA8A0]">
                  <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: getBankAccentColor(displayBank) }}
                  />
                                    {displayBank}
                </span>
                            )}

                            {tx.kind === 'expense' && (
                                <span
                                    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-medium ${catMeta.badgeBg} ${catMeta.badgeText} ${catMeta.badgeBorder}`}
                                >
                  {catMeta.shortLabel}
                </span>
                            )}

                            <span className="font-mono tabular-nums text-[#6E7771]">
                {tx.date.split('-').slice(1).reverse().join('/')} · {tx.time}
              </span>
                        </div>
                    </div>
                </div>

                <div className="ml-2 flex shrink-0 items-center gap-2">
          <span
              className={`font-mono text-[13.5px] font-semibold tabular-nums ${
                  tx.kind === 'expense'
                      ? 'text-[#F5F7F5]'
                      : tx.kind === 'invoice_payment'
                          ? 'text-[#22C55E]'
                          : 'text-[#9CA8A0]'
              }`}
          >
            {tx.kind === 'expense' ? `-${formatBRL(tx.amount)}` : formatBRL(tx.amount)}
          </span>
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[#6E7771]" strokeWidth={1.6} />
                </div>
            </motion.div>
        </motion.div>
    );
}