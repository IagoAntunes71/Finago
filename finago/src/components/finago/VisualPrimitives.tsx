'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, useSpring, useTransform } from 'framer-motion';
import {
    Utensils,
    Car,
    ShoppingCart,
    Receipt,
    FileText,
    CreditCard,
    CheckCircle2,
    Check,
    AlertCircle,
} from 'lucide-react';
import { CategoryType } from '@/types/finance';
import { CATEGORY_META, normalizeBankDisplayName } from '@/utils/financeHelpers';

export const SPRING_SNAPPY = { type: 'spring' as const, stiffness: 380, damping: 30 };
export const SPRING_GENTLE = { type: 'spring' as const, stiffness: 280, damping: 28 };

export interface ToastMessage {
    id: string;
    title: string;
    subtitle?: string;
    variant: 'success' | 'error' | 'info';
}

export function ToastContainer({
                                   toasts,
                                   onDismiss,
                               }: {
    toasts: ToastMessage[];
    onDismiss: (id: string) => void;
}) {
    return (
        <div className="pointer-events-none fixed left-0 right-0 top-4 z-50 mx-auto flex max-w-md flex-col items-center gap-2 px-5">
            <AnimatePresence>
                {toasts.map((toast) => (
                    <motion.div
                        key={toast.id}
                        initial={{ opacity: 0, y: -20, scale: 0.94 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -14, scale: 0.94 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => onDismiss(toast.id)}
                        className="pointer-events-auto flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-white/10 bg-[#1A211D]/95 px-4 py-3 shadow-[0_16px_40px_rgba(0,0,0,0.75)] backdrop-blur-xl"
                    >
                        <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                                toast.variant === 'error'
                                    ? 'bg-rose-500/15 text-rose-400'
                                    : toast.variant === 'info'
                                        ? 'bg-sky-500/15 text-sky-400'
                                        : 'bg-emerald-500/15 text-emerald-400'
                            }`}
                        >
                            {toast.variant === 'error' ? (
                                <AlertCircle className="h-4 w-4" />
                            ) : (
                                <Check className="h-4 w-4" />
                            )}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-[#F5F7F5]">{toast.title}</p>
                            {toast.subtitle && (
                                <p className="truncate text-[11px] text-[#9CA8A0]">{toast.subtitle}</p>
                            )}
                        </div>
                    </motion.div>
                ))}
            </AnimatePresence>
        </div>
    );
}

export function BankBrandIcon({
                                  bankName,
                                  size = 'md',
                              }: {
    bankName: string;
    size?: 'sm' | 'md';
}) {
    const normalized = normalizeBankDisplayName(bankName).toLowerCase();
    const dimensions = size === 'sm' ? 'h-5 w-5 rounded-md' : 'h-8 w-8 rounded-xl';

    if (normalized === 'nubank') {
        return (
            <div
                className={`flex ${dimensions} shrink-0 items-center justify-center bg-[#820AD1] text-white shadow-[0_4px_12px_rgba(130,10,209,0.45)]`}
                title="Nubank"
            >
                <svg viewBox="0 0 24 24" fill="none" className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'}>
                    <path
                        d="M4.2 17.5V10.4C4.2 7.8 6.1 6 8.4 6C10.7 6 12.2 7.6 12.2 10.2V17.5"
                        stroke="currentColor"
                        strokeWidth="2.3"
                        strokeLinecap="round"
                    />
                    <path
                        d="M11.8 6.5V13.6C11.8 16.2 13.7 18 16 18C18.3 18 19.8 16.4 19.8 13.8V6.5"
                        stroke="currentColor"
                        strokeWidth="2.3"
                        strokeLinecap="round"
                    />
                </svg>
            </div>
        );
    }

    if (normalized === 'mercado pago') {
        return (
            <div
                className={`flex ${dimensions} shrink-0 items-center justify-center bg-[#009EE3] text-white shadow-[0_4px_12px_rgba(0,158,227,0.45)]`}
                title="Mercado Pago"
            >
                <svg viewBox="0 0 24 24" fill="none" className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'}>
                    <ellipse cx="12" cy="12" rx="9.2" ry="6.4" stroke="currentColor" strokeWidth="1.9" />
                    <path
                        d="M7.6 12.2L10.3 10.2C11.1 9.6 12.1 9.7 12.8 10.3L14.2 11.5C14.8 12 15.7 12 16.3 11.4L17 10.8"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <path
                        d="M8.8 13.5L10.8 14.7C11.5 15.1 12.4 15.1 13.1 14.6L15.4 13"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            </div>
        );
    }

    if (normalized === 'neon') {
        return (
            <div
                className={`flex ${dimensions} shrink-0 items-center justify-center bg-[#00B8D4] text-[#051B24] shadow-[0_4px_12px_rgba(0,229,255,0.35)]`}
                title="Neon"
            >
                <svg viewBox="0 0 24 24" fill="none" className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'}>
                    <path
                        d="M6.5 17.5V6.5L17.5 17.5V6.5"
                        stroke="currentColor"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            </div>
        );
    }

    if (normalized === 'quitação' || normalized === 'quitacao') {
        return (
            <div
                className={`flex ${dimensions} shrink-0 items-center justify-center border border-[#22C55E]/35 bg-[#22C55E]/15 text-[#22C55E]`}
                title="Quitação"
            >
                <CheckCircle2 className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} strokeWidth={2} />
            </div>
        );
    }

    return (
        <div
            className={`flex ${dimensions} shrink-0 items-center justify-center border border-white/10 bg-white/[0.06] text-[#9CA8A0]`}
        >
            <CreditCard className={size === 'sm' ? 'h-3 w-3' : 'h-4 w-4'} strokeWidth={1.8} />
        </div>
    );
}

export function AnimatedNumber({
                                   value,
                                   decimals = 2,
                                   prefix = '',
                                   suffix = '',
                                   className = '',
                               }: {
    value: number;
    decimals?: number;
    prefix?: string;
    suffix?: string;
    className?: string;
}) {
    const spring = useSpring(value, { stiffness: 120, damping: 24, mass: 0.8 });
    const display = useTransform(spring, (latest) => {
        const safe = Number.isFinite(latest) ? latest : 0;
        return `${prefix}${safe.toLocaleString('pt-BR', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
        })}${suffix}`;
    });

    useEffect(() => {
        spring.set(value);
    }, [value, spring]);

    return <motion.span className={`tabular-nums ${className}`}>{display}</motion.span>;
}

export function SplitCurrencyTicker({
                                        value,
                                        size = 'hero',
                                    }: {
    value: number;
    size?: 'hero' | 'bento' | 'card' | 'compact';
}) {
    const spring = useSpring(value, { stiffness: 120, damping: 24, mass: 0.8 });
    const [parts, setParts] = useState(() => {
        const abs = Math.abs(value);
        const [intPart, decPart] = abs.toFixed(2).split('.');
        return {
            isNeg: value < 0,
            integer: Number(intPart).toLocaleString('pt-BR'),
            cents: decPart,
        };
    });

    useEffect(() => {
        spring.set(value);
    }, [value, spring]);

    useEffect(() => {
        const unsub = spring.on('change', (latest) => {
            const safe = Number.isFinite(latest) ? latest : 0;
            const abs = Math.abs(safe);
            const [intPart, decPart] = abs.toFixed(2).split('.');
            setParts({
                isNeg: safe < -0.004,
                integer: Number(intPart).toLocaleString('pt-BR'),
                cents: decPart,
            });
        });
        return () => unsub();
    }, [spring]);

    if (size === 'hero') {
        return (
            <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
        <span className="self-start pt-2 text-base font-medium text-[#9CA8A0]">
          {parts.isNeg ? '-R$' : 'R$'}
        </span>
                <span className="text-[42px] font-bold leading-none tracking-tight text-[#F5F7F5]">
          {parts.integer}
        </span>
                <span className="text-xl font-semibold text-[#9CA8A0]">,{parts.cents}</span>
            </div>
        );
    }

    if (size === 'card') {
        return (
            <div className="flex items-baseline gap-1 font-mono tabular-nums">
        <span className="self-start pt-1 text-xs font-medium text-[#9CA8A0]">
          {parts.isNeg ? '-R$' : 'R$'}
        </span>
                <span className="text-3xl font-bold leading-none tracking-tight text-[#F5F7F5]">
          {parts.integer}
        </span>
                <span className="text-base font-semibold text-[#9CA8A0]">,{parts.cents}</span>
            </div>
        );
    }

    if (size === 'compact') {
        return (
            <div className="flex items-baseline gap-0.5 font-mono tabular-nums">
        <span className="text-[11px] font-medium text-[#9CA8A0]">
          {parts.isNeg ? '-R$' : 'R$'}
        </span>
                <span className="text-lg font-bold leading-none tracking-tight text-[#F5F7F5]">
          {parts.integer}
        </span>
                <span className="text-xs font-semibold text-[#9CA8A0]">,{parts.cents}</span>
            </div>
        );
    }

    return (
        <div className="flex items-baseline gap-1 font-mono tabular-nums">
      <span className="self-start pt-0.5 text-[11px] font-medium text-[#9CA8A0]">
        {parts.isNeg ? '-R$' : 'R$'}
      </span>
            <span className="text-[22px] font-bold leading-none tracking-tight text-[#F5F7F5]">
        {parts.integer}
      </span>
            <span className="text-xs font-semibold text-[#9CA8A0]">,{parts.cents}</span>
        </div>
    );
}

export function DailySparkline({ values }: { values: number[] }) {
    const width = 76;
    const height = 26;
    const max = Math.max(...values, 1);
    const points = values.map((v, idx) => {
        const x = values.length === 1 ? width / 2 : (idx / (values.length - 1)) * (width - 8) + 4;
        const y = height - 4 - (v / max) * (height - 8);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    const pathD = `M ${points.join(' L ')}`;
    const lastPoint = points[points.length - 1]?.split(',') || ['72', '13'];

    return (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
            <defs>
                <linearGradient id="sparkGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#F97316" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#F97316" stopOpacity="1" />
                </linearGradient>
            </defs>
            <motion.path
                d={pathD}
                fill="none"
                stroke="url(#sparkGrad)"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0.3 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.85, ease: 'easeOut' }}
            />
            <motion.circle
                cx={lastPoint[0]}
                cy={lastPoint[1]}
                r="2.6"
                fill="#F97316"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.65, ...SPRING_SNAPPY }}
            />
        </svg>
    );
}

export function InvoiceProgressRing({ percent }: { percent: number }) {
    const size = 28;
    const strokeWidth = 2.75;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const clamped = Math.min(100, Math.max(0, percent));
    const offset = circumference - (clamped / 100) * circumference;

    return (
        <svg width={size} height={size} className="-rotate-90">
            <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth={strokeWidth}
            />
            <motion.circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="#009EE3"
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: offset }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
            />
        </svg>
    );
}

export function CategoryBadgeIcon({ category }: { category: CategoryType }) {
    const meta = CATEGORY_META[category] || CATEGORY_META.other;
    const iconProps = { className: 'h-[18px] w-[18px]', strokeWidth: 1.5 };

    const icon =
        category === 'food' ? (
            <Utensils {...iconProps} />
        ) : category === 'transport' ? (
            <Car {...iconProps} />
        ) : category === 'market' ? (
            <ShoppingCart {...iconProps} />
        ) : category === 'bills' ? (
            <FileText {...iconProps} />
        ) : (
            <Receipt {...iconProps} />
        );

    return (
        <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border ${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder}`}
        >
            {icon}
        </div>
    );
}