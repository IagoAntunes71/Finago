'use client';

import React from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { DateInfo, shiftMonthPrefix } from '@/utils/financeHelpers';

function formatShortMonthPt(monthPrefix: string): string {
    const match = /^(\d{4})-(\d{2})$/.exec(monthPrefix);
    if (!match) return monthPrefix;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const dt = new Date(Date.UTC(year, month - 1, 15, 15, 0, 0));
    const name = dt.toLocaleDateString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        month: 'short',
    }).replace('.', '');
    return `${name.charAt(0).toUpperCase() + name.slice(1)}/${String(year).slice(-2)}`;
}

export function MonthSelector({
    dateInfo,
    onSelectMonth,
}: {
    dateInfo: DateInfo;
    onSelectMonth: (monthPrefix: string) => void;
}) {
    const currentComp = dateInfo.selectedMonthPrefix || dateInfo.currentMonthPrefix;
    const prevComp = shiftMonthPrefix(currentComp, -1);
    const nextComp = shiftMonthPrefix(currentComp, 1);

    if (!currentComp) return null;

    return (
        <div className="flex items-center justify-between gap-1.5 rounded-2xl border border-white/[0.08] bg-[#131815] px-2 py-1.5">
            <button
                type="button"
                onClick={() => onSelectMonth(prevComp)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-[#9CA8A0] transition hover:bg-white/[0.06] hover:text-[#F5F7F5]"
                aria-label="Mês anterior"
            >
                <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 text-xs">
                <button
                    type="button"
                    onClick={() => onSelectMonth(prevComp)}
                    className="truncate rounded-lg px-2 py-1 font-medium text-[#6E7771] transition hover:bg-white/[0.04] hover:text-[#9CA8A0]"
                >
                    {formatShortMonthPt(prevComp)}
                </button>

                <span className="text-[#2D3631]">|</span>

                <div className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/12 px-3 py-1 font-mono text-xs font-bold text-[#F5F7F5]">
                    <span>{dateInfo.monthLabel}</span>
                    <span className="text-[11px] font-semibold text-[#22C55E]">{dateInfo.yearLabel}</span>
                </div>

                <span className="text-[#2D3631]">|</span>

                <button
                    type="button"
                    onClick={() => onSelectMonth(nextComp)}
                    className="truncate rounded-lg px-2 py-1 font-medium text-[#6E7771] transition hover:bg-white/[0.04] hover:text-[#9CA8A0]"
                >
                    {formatShortMonthPt(nextComp)}
                </button>
            </div>

            <div className="flex shrink-0 items-center gap-1">
                {!dateInfo.isCurrentMonth && dateInfo.currentMonthPrefix && (
                    <button
                        type="button"
                        onClick={() => onSelectMonth(dateInfo.currentMonthPrefix)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/10 px-2 py-1 text-[10.5px] font-semibold text-[#22C55E] transition hover:bg-[#22C55E]/20"
                        title="Voltar ao mês atual"
                    >
                        <RotateCcw className="h-3 w-3" />
                        Atual
                    </button>
                )}

                <button
                    type="button"
                    onClick={() => onSelectMonth(nextComp)}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-[#9CA8A0] transition hover:bg-white/[0.06] hover:text-[#F5F7F5]"
                    aria-label="Próximo mês"
                >
                    <ChevronRight className="h-4 w-4" />
                </button>
            </div>
        </div>
    );
}
