'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  motion,
  AnimatePresence,
  useSpring,
  useTransform,
  PanInfo,
} from 'framer-motion';
import {
  Home,
  BarChart2,
  Plus,
  CreditCard,
  User,
  Utensils,
  Car,
  ShoppingCart,
  Receipt,
  FileText,
  Upload,
  X,
  CheckCircle2,
  RefreshCw,
  Trash2,
  Landmark,
  ArrowUpRight,
  SlidersHorizontal,
  Check,
  AlertCircle,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Settings2,
  Pencil,
  Wallet,
} from 'lucide-react';
import {
  BankConnection,
  BudgetConfig,
  CategoryType,
  PaymentMethod,
  Transaction,
  TransactionKind,
} from '@/types/finance';
import { formatBRL, parseBankStatement } from '@/utils/parsers';

const PluggyConnect = dynamic(
    () => import('react-pluggy-connect').then((mod) => mod.PluggyConnect),
    { ssr: false }
);

const API_TOKEN = process.env.NEXT_PUBLIC_FINAGO_TOKEN || '';

const SPRING_SNAPPY = { type: 'spring' as const, stiffness: 380, damping: 30 };
const SPRING_GENTLE = { type: 'spring' as const, stiffness: 280, damping: 28 };

const BANK_ACCENT_COLORS = ['#22C55E', '#38BDF8', '#F59E0B', '#F472B6'];

const DEFAULT_CONFIG: BudgetConfig = {
  userName: 'Iago',
  monthlyBudget: 3250,
  invoiceDueDate: '5/12',
  initialInvoiceAmount: 0,
};

interface DateInfo {
  todayISO: string;
  monthPrefix: string;
  monthLabel: string;
  lastDayLabel: string;
  remainingDays: number;
  dayOfMonth: number;
  lastDayOfMonth: number;
  formattedHeaderDate: string;
  greeting: string;
}

interface ToastMessage {
  id: string;
  title: string;
  subtitle?: string;
  variant: 'success' | 'error' | 'info';
}

interface BankInvoiceSummary {
  cardKey: string;
  itemId: string;
  bankName: string;
  viaAggregator: string | null;
  color: string;
  invoiceAmount: number;
  creditLimit: number | null;
  availableLimit: number | null;
  dueDate: string;
  isQuitacaoCard?: boolean;
  cardTransactions: Transaction[];
}

function normalizeBankDisplayName(rawName?: string | null): string {
  const clean = String(rawName || '').trim();
  if (!clean) return '';
  const norm = clean
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  if (
      norm === 'gold' ||
      norm === 'cartao gold' ||
      norm.includes('nubank') ||
      norm.includes('nu pagamentos') ||
      norm.includes('ultravioleta') ||
      norm.includes('roxinho')
  ) {
    return 'Nubank';
  }
  if (norm.includes('mercado pago') || norm.includes('mercadopago')) {
    return 'Mercado Pago';
  }
  if (norm.includes('neon')) {
    return 'Neon';
  }
  return clean;
}

function getBankAccentColor(bankName: string, fallbackIndex = 0): string {
  const norm = normalizeBankDisplayName(bankName).toLowerCase();
  if (norm === 'nubank') return '#9333EA';
  if (norm === 'mercado pago') return '#009EE3';
  if (norm === 'neon') return '#00E5FF';
  if (norm === 'quitação' || norm === 'quitacao') return '#22C55E';
  return BANK_ACCENT_COLORS[fallbackIndex % BANK_ACCENT_COLORS.length];
}

function BankBrandIcon({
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
          <svg
              viewBox="0 0 24 24"
              fill="none"
              className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'}
          >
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
          <svg
              viewBox="0 0 24 24"
              fill="none"
              className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'}
          >
            <ellipse
                cx="12"
                cy="12"
                rx="9.2"
                ry="6.4"
                stroke="currentColor"
                strokeWidth="1.9"
            />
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
          <svg
              viewBox="0 0 24 24"
              fill="none"
              className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'}
          >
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

const CATEGORY_META: Record<
    CategoryType,
    {
      label: string;
      shortLabel: string;
      hex: string;
      badgeBg: string;
      badgeText: string;
      badgeBorder: string;
    }
> = {
  food: {
    label: 'Alimentação',
    shortLabel: 'Alimentação',
    hex: '#F97316',
    badgeBg: 'bg-orange-500/12',
    badgeText: 'text-orange-400',
    badgeBorder: 'border-orange-500/20',
  },
  market: {
    label: 'Mercado & Farmácia',
    shortLabel: 'Mercado',
    hex: '#22C55E',
    badgeBg: 'bg-emerald-500/12',
    badgeText: 'text-emerald-400',
    badgeBorder: 'border-emerald-500/20',
  },
  bills: {
    label: 'Contas & Assinaturas',
    shortLabel: 'Contas',
    hex: '#A78BFA',
    badgeBg: 'bg-violet-500/12',
    badgeText: 'text-violet-400',
    badgeBorder: 'border-violet-500/20',
  },
  transport: {
    label: 'Transporte',
    shortLabel: 'Transporte',
    hex: '#38BDF8',
    badgeBg: 'bg-sky-500/12',
    badgeText: 'text-sky-400',
    badgeBorder: 'border-sky-500/20',
  },
  other: {
    label: 'Outros & Produtos',
    shortLabel: 'Outros',
    hex: '#94A3B8',
    badgeBg: 'bg-slate-400/10',
    badgeText: 'text-slate-300',
    badgeBorder: 'border-white/10',
  },
};

const INITIAL_DATE_INFO: DateInfo = {
  todayISO: '',
  monthPrefix: '',
  monthLabel: '',
  lastDayLabel: '--/--',
  remainingDays: 1,
  dayOfMonth: 1,
  lastDayOfMonth: 30,
  formattedHeaderDate: '',
  greeting: 'Olá',
};

function getTodayISO() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(new Date());
}

function getCurrentTimeBR() {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

function AnimatedNumber({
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

function SplitCurrencyTicker({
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

function DailySparkline({ values }: { values: number[] }) {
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

function InvoiceProgressRing({ percent }: { percent: number }) {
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

function CategoryBadgeIcon({ category }: { category: CategoryType }) {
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

function SwipeableTransactionRow({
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

export default function FinagoApp() {
  const [activeTab, setActiveTab] = useState<'inicio' | 'resumo' | 'cartoes' | 'perfil'>('inicio');
  const [config, setConfig] = useState<BudgetConfig>(DEFAULT_CONFIG);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [listFilter, setListFilter] = useState<'month' | 'today'>('month');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<CategoryType | null>(null);
  const [expandedCardKey, setExpandedCardKey] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [syncing, setSyncing] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [dateInfo, setDateInfo] = useState<DateInfo>(INITIAL_DATE_INFO);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Sub-painel ativo dentro do Perfil ('menu' | 'banks' | 'limits' | 'account')
  const [profileSection, setProfileSection] = useState<'menu' | 'banks' | 'limits' | 'account'>(
      'menu'
  );

  // Estados Open Finance (Pluggy)
  const [connectToken, setConnectToken] = useState<string | null>(null);
  const [connections, setConnections] = useState<BankConnection[]>([]);
  const [syncingBanks, setSyncingBanks] = useState(false);

  // Estados do formulário "+ Anotar um gasto"
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('Cartão');
  const [kind, setKind] = useState<TransactionKind>('expense');
  const [category, setCategory] = useState<CategoryType>('food');
  const [selectedBankLabel, setSelectedBankLabel] = useState<string>('');

  const toastTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const profileImportInputRef = useRef<HTMLInputElement | null>(null);

  const pushToast = useCallback(
      (titleText: string, subtitleText?: string, variant: ToastMessage['variant'] = 'success') => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        setToasts((prev) => [...prev.slice(-2), { id, title: titleText, subtitle: subtitleText, variant }]);
        toastTimers.current[id] = setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, 3800);
      },
      []
  );

  const dismissToast = useCallback((id: string) => {
    if (toastTimers.current[id]) clearTimeout(toastTimers.current[id]);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const syncFromCloud = useCallback(async () => {
    setSyncing(true);
    try {
      const headers = { 'x-api-key': API_TOKEN };
      const [txRes, cfgRes, connRes] = await Promise.all([
        fetch('/api/transactions', { headers }),
        fetch('/api/config', { headers }),
        fetch('/api/open-finance/sync?onlyList=1', { headers }),
      ]);

      if (txRes.ok) {
        const txData = await txRes.json();
        setTransactions(txData.transactions || []);
      }
      if (cfgRes.ok) {
        const cfgData = await cfgRes.json();
        if (cfgData.config) setConfig(cfgData.config);
      }
      if (connRes.ok) {
        const connData = await connRes.json();
        setConnections(connData.connections || []);
      }
    } catch {
      // Mantém estado atual caso esteja temporariamente offline
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    const now = new Date();
    const todayISO = getTodayISO();
    const [yearStr, monthStr, dayStr] = todayISO.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);

    const lastDayOfMonth = new Date(year, month, 0).getDate();
    const remainingDays = Math.max(1, lastDayOfMonth - day + 1);

    const weekday = now.toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      weekday: 'long',
    });
    const dayAndMonth = now.toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: 'numeric',
      month: 'long',
    });
    const monthName = now.toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      month: 'long',
    });
    const formattedHeaderDate = `${weekday.charAt(0).toUpperCase() + weekday.slice(1)}, ${dayAndMonth}`;
    const monthLabel = monthName.charAt(0).toUpperCase() + monthName.slice(1);

    const hourBR = Number(
        new Intl.DateTimeFormat('en-US', {
          timeZone: 'America/Sao_Paulo',
          hour: '2-digit',
          hour12: false,
        }).format(now)
    );
    const greeting = hourBR < 12 ? 'Bom dia' : hourBR < 18 ? 'Boa tarde' : 'Boa noite';

    setDateInfo({
      todayISO,
      monthPrefix: `${yearStr}-${monthStr}`,
      monthLabel,
      lastDayLabel: `${lastDayOfMonth}/${monthStr}`,
      remainingDays,
      dayOfMonth: day,
      lastDayOfMonth,
      formattedHeaderDate,
      greeting,
    });

    syncFromCloud();
  }, [syncFromCloud]);

  const metrics = useMemo(() => {
    const monthTransactions = dateInfo.monthPrefix
        ? transactions.filter((t) => t.date.startsWith(dateInfo.monthPrefix))
        : transactions;

    const monthExpenses = monthTransactions.filter((t) => t.kind === 'expense');
    const totalSpent = monthExpenses.reduce((acc, t) => acc + t.amount, 0);

    const remainingBudget = config.monthlyBudget - totalSpent;
    const dailyAllowance = Math.max(0, remainingBudget / dateInfo.remainingDays);
    const progressPercent =
        config.monthlyBudget > 0
            ? Math.min(100, Math.max(0, (totalSpent / config.monthlyBudget) * 100))
            : 0;

    const idealPacePercent = Math.min(
        100,
        Math.max(4, (dateInfo.dayOfMonth / Math.max(1, dateInfo.lastDayOfMonth)) * 100)
    );
    const isOverPace = progressPercent > idealPacePercent + 3;

    const todayExpenses = monthExpenses.filter((t) => t.date === dateInfo.todayISO);
    const spentToday = todayExpenses.reduce((acc, t) => acc + t.amount, 0);

    const sparklineValues: number[] = [];
    if (dateInfo.todayISO) {
      const baseTime = new Date(`${dateInfo.todayISO}T12:00:00Z`).getTime();
      for (let i = 6; i >= 0; i--) {
        const dStr = new Date(baseTime - i * 86400000).toISOString().slice(0, 10);
        const dayTotal = monthExpenses
            .filter((t) => t.date === dStr)
            .reduce((sum, t) => sum + t.amount, 0);
        sparklineValues.push(dayTotal);
      }
    } else {
      sparklineValues.push(0, 0, 0, 0, 0, 0, 0);
    }

    // Fatura do Mês individual por cartão (Nubank, Mercado Pago, Neon) — mesmo quando estiver em aberto
    const bankInvoices: BankInvoiceSummary[] = [];
    let colorIdx = 0;

    for (const conn of connections) {
      const cards = Array.isArray(conn.credit_cards) ? conn.credit_cards : [];
      const isAggregator =
          conn.connector_name.toLowerCase().replace(/\s+/g, '') === 'meupluggy';

      if (cards.length > 0) {
        for (const card of cards) {
          const cardBankName = normalizeBankDisplayName(card.name || conn.connector_name);
          const color = getBankAccentColor(cardBankName, colorIdx);
          colorIdx += 1;

          // Apenas compras de crédito vinculadas a este banco (pagamentos ficam no card Quitação)
          const cardTxs = monthTransactions.filter((t) => {
            if (t.kind !== 'expense' || t.method !== 'Cartão') return false;
            const txBank = normalizeBankDisplayName(t.bankName);
            if (txBank && txBank.toLowerCase() === cardBankName.toLowerCase()) {
              return true;
            }
            if (cards.length === 1 && t.itemId === conn.item_id) {
              return true;
            }
            return false;
          });

          const computedMonthCharges = cardTxs.reduce((sum, t) => sum + t.amount, 0);

          // 1. Se existe fatura oficial do mês atual (openBillAmount > 0), usa ela (ex: Nubank)
          // 2. Se a fatura ainda está em aberto e não fechou (ex: Mercado Pago), usa openCycleAmount ou o saldo em aberto sem parcelas futuras
          const officialMonthBill =
              card.openBillAmount != null && Number(card.openBillAmount) > 0
                  ? Number(card.openBillAmount)
                  : null;

          const openCycleFallback =
              card.openCycleAmount != null && Number(card.openCycleAmount) > 0
                  ? Number(card.openCycleAmount)
                  : computedMonthCharges > 0
                      ? computedMonthCharges
                      : Math.max(0, Number(card.balance || 0));

          const invoiceAmount =
              officialMonthBill !== null ? officialMonthBill : openCycleFallback;

          bankInvoices.push({
            cardKey: `${conn.item_id}-${card.accountId}`,
            itemId: conn.item_id,
            bankName: cardBankName,
            viaAggregator: isAggregator ? conn.connector_name : null,
            color,
            invoiceAmount,
            creditLimit:
                card.creditLimit != null && card.creditLimit > 0 ? Number(card.creditLimit) : null,
            availableLimit:
                card.availableCreditLimit != null ? Number(card.availableCreditLimit) : null,
            dueDate: card.dueDate || 'Em aberto',
            cardTransactions: cardTxs,
          });
        }
      } else {
        const displayConnName = normalizeBankDisplayName(conn.connector_name);
        const color = getBankAccentColor(displayConnName, colorIdx);
        colorIdx += 1;

        const connTxs = monthTransactions.filter(
            (t) =>
                (t.itemId === conn.item_id ||
                    normalizeBankDisplayName(t.bankName) === displayConnName) &&
                t.kind === 'expense' &&
                t.method === 'Cartão'
        );
        const charges = connTxs.reduce((sum, t) => sum + t.amount, 0);

        bankInvoices.push({
          cardKey: conn.item_id,
          itemId: conn.item_id,
          bankName: displayConnName,
          viaAggregator: null,
          color,
          invoiceAmount: charges,
          creditLimit: null,
          availableLimit: null,
          dueDate: config.invoiceDueDate,
          cardTransactions: connTxs,
        });
      }
    }

    // Card "Quitação": reúne EXCLUSIVAMENTE os pagamentos de fatura (kind === 'invoice_payment')
    const quitacaoTransactions = monthTransactions.filter(
        (t) => t.kind === 'invoice_payment'
    );
    const totalQuitacao = quitacaoTransactions.reduce((sum, t) => sum + t.amount, 0);

    if (quitacaoTransactions.length > 0 || totalQuitacao > 0) {
      bankInvoices.push({
        cardKey: 'quitacao-faturas',
        itemId: 'quitacao-faturas',
        bankName: 'Quitação',
        viaAggregator: null,
        color: '#22C55E',
        invoiceAmount: totalQuitacao,
        creditLimit: null,
        availableLimit: null,
        dueDate: config.invoiceDueDate,
        isQuitacaoCard: true,
        cardTransactions: quitacaoTransactions,
      });
    }

    const totalCardsGross = bankInvoices
        .filter((b) => !b.isQuitacaoCard)
        .reduce((sum, b) => sum + b.invoiceAmount, 0);

    const cardCharges = monthExpenses
        .filter((t) => t.method === 'Cartão')
        .reduce((acc, t) => acc + t.amount, 0);
    const fallbackInvoice = Math.max(
        0,
        config.initialInvoiceAmount + cardCharges - totalQuitacao
    );

    const currentInvoice =
        bankInvoices.some((b) => !b.isQuitacaoCard)
            ? Math.max(0, totalCardsGross - totalQuitacao)
            : fallbackInvoice;

    const invoiceShareOfBudget =
        config.monthlyBudget > 0 ? Math.min(100, (currentInvoice / config.monthlyBudget) * 100) : 0;

    const activeBanksCount = Math.max(
        connections.length,
        bankInvoices.filter((b) => !b.isQuitacaoCard).length
    );

    const categoryTotals: Record<CategoryType, number> = {
      food: 0,
      market: 0,
      bills: 0,
      transport: 0,
      other: 0,
    };

    for (const tx of monthExpenses) {
      const cat: CategoryType = CATEGORY_META[tx.category] ? tx.category : 'other';
      categoryTotals[cat] += tx.amount;
    }

    const categoryBreakdown = (Object.keys(CATEGORY_META) as CategoryType[])
        .map((cat) => {
          const amount = categoryTotals[cat];
          const shareOfSpent = totalSpent > 0 ? (amount / totalSpent) * 100 : 0;
          const shareOfBudget = config.monthlyBudget > 0 ? (amount / config.monthlyBudget) * 100 : 0;
          return {
            category: cat,
            ...CATEGORY_META[cat],
            amount,
            shareOfSpent,
            shareOfBudget,
          };
        })
        .sort((a, b) => b.amount - a.amount);

    return {
      monthTransactions,
      monthExpenses,
      totalSpent,
      remainingBudget,
      dailyAllowance,
      progressPercent,
      idealPacePercent,
      isOverPace,
      todayExpenses,
      spentToday,
      sparklineValues,
      currentInvoice,
      totalQuitacao,
      invoiceShareOfBudget,
      bankInvoices,
      activeBanksCount,
      categoryBreakdown,
    };
  }, [transactions, config, dateInfo, connections]);

  async function handleOpenPluggyConnect(existingItemId?: string) {
    setSyncingBanks(true);
    try {
      const res = await fetch('/api/open-finance/connect-token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': API_TOKEN,
        },
        body: JSON.stringify(existingItemId ? { itemId: existingItemId } : {}),
      });
      const data = await res.json();
      if (data.accessToken) {
        setConnectToken(data.accessToken);
      } else {
        pushToast('Falha ao iniciar Open Finance', data.error || 'Tente novamente.', 'error');
      }
    } catch {
      pushToast('Servidor indisponível', 'Não foi possível conectar com o Open Finance.', 'error');
    } finally {
      setSyncingBanks(false);
    }
  }

  async function handleSyncAllBanks(specificItem?: { itemId: string; connectorName?: string }) {
    setSyncingBanks(true);
    try {
      const res = await fetch('/api/open-finance/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': API_TOKEN,
        },
        body: JSON.stringify(specificItem || {}),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast('Erro na sincronização', data.error || 'Não foi possível atualizar.', 'error');
        return;
      }
      if (data.connections) setConnections(data.connections);
      await syncFromCloud();

      const results = (data.results || []) as Array<{
        connectorName: string;
        accountsCount?: number;
        importedCount: number;
      }>;
      const totalImported = results.reduce((sum, r) => sum + (r.importedCount || 0), 0);
      const totalAccounts = results.reduce((sum, r) => sum + (r.accountsCount || 0), 0);
      pushToast(
          'Faturas atualizadas',
          `${totalAccounts} conta(s)/cartão(ões) · ${totalImported} lançamento(s)`,
          'success'
      );
    } finally {
      setSyncingBanks(false);
    }
  }

  async function handleRemoveConnection(itemId: string, name: string) {
    setConnections((prev) => prev.filter((c) => c.item_id !== itemId));
    await fetch(`/api/open-finance/sync?itemId=${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
      headers: { 'x-api-key': API_TOKEN },
    });
    pushToast('Conexão removida', `${name} foi desconectado do Finago.`, 'info');
  }

  async function handleAddTransaction(e: React.FormEvent) {
    e.preventDefault();
    const parsedAmount = parseFloat(amountInput.replace(',', '.'));
    if (!title.trim() || isNaN(parsedAmount) || parsedAmount <= 0) return;

    const matchedCard = metrics.bankInvoices.find(
        (b) => !b.isQuitacaoCard && b.bankName.toLowerCase() === selectedBankLabel.toLowerCase()
    );

    const newTx: Transaction = {
      id: `finago-${Date.now()}`,
      title: title.trim(),
      amount: parsedAmount,
      method,
      kind,
      category,
      date: dateInfo.todayISO || getTodayISO(),
      time: getCurrentTimeBR(),
      bankName: selectedBankLabel || undefined,
      itemId: matchedCard ? matchedCard.itemId : undefined,
    };

    setTransactions((prev) => [newTx, ...prev]);
    setTitle('');
    setAmountInput('');
    setKind('expense');
    setIsModalOpen(false);

    await fetch('/api/transactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_TOKEN,
      },
      body: JSON.stringify(newTx),
    });

    pushToast(
        'Lançamento registrado',
        `${newTx.title} · ${formatBRL(newTx.amount)}${selectedBankLabel ? ` (${selectedBankLabel})` : ''}`,
        'success'
    );
  }

  async function handleUpdateTransactionCategory(tx: Transaction, newCategory: CategoryType) {
    setTransactions((prev) =>
        prev.map((item) => (item.id === tx.id ? { ...item, category: newCategory } : item))
    );
    setEditingTx(null);

    await fetch('/api/transactions', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_TOKEN,
      },
      body: JSON.stringify({ id: tx.id, category: newCategory }),
    });

    pushToast(
        'Categoria atualizada',
        `${tx.title} movido para ${CATEGORY_META[newCategory].shortLabel}`,
        'success'
    );
  }

  async function handleDeleteTransaction(id: string) {
    const removed = transactions.find((t) => t.id === id);
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    if (editingTx?.id === id) setEditingTx(null);

    await fetch(`/api/transactions?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'x-api-key': API_TOKEN },
    });

    pushToast('Lançamento excluído', removed?.title, 'info');
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await fetch('/api/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': API_TOKEN,
        },
        body: JSON.stringify(config),
      });
      setProfileSection('menu');
      pushToast(
          'Configurações salvas',
          `${config.userName} · Teto de ${formatBRL(config.monthlyBudget, false)}`,
          'success'
      );
    } finally {
      setSavingConfig(false);
    }
  }

  function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = String(event.target?.result || '');
      const imported = parseBankStatement(content, file.name);
      if (imported.length > 0) {
        setTransactions((prev) => [...imported, ...prev]);
        setIsModalOpen(false);
        await fetch('/api/transactions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': API_TOKEN,
          },
          body: JSON.stringify(imported),
        });
        pushToast('Extrato importado', `${imported.length} lançamentos salvos na nuvem.`, 'success');
      } else {
        pushToast('Arquivo não reconhecido', 'Envie um extrato válido em formato CSV ou OFX.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  const displayedList =
      listFilter === 'today'
          ? metrics.monthTransactions.filter((t) => t.date === dateInfo.todayISO)
          : metrics.monthTransactions;

  const filteredCategoryTransactions = selectedCategoryFilter
      ? metrics.monthExpenses.filter(
          (t) => (CATEGORY_META[t.category] ? t.category : 'other') === selectedCategoryFilter
      )
      : [];

  const selectableBankNames = Array.from(
      new Set(
          metrics.bankInvoices
              .filter((b) => !b.isQuitacaoCard)
              .map((b) => b.bankName)
      )
  );

  const bankCardsOnly = metrics.bankInvoices.filter((b) => !b.isQuitacaoCard);
  const barSegments = metrics.bankInvoices.filter((b) => b.invoiceAmount > 0);
  const barSegmentsTotal = barSegments.reduce((s, b) => s + b.invoiceAmount, 0);

  return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-between bg-[#0B0E0C] pb-32 text-[#F5F7F5]">
        {/* TOAST FLUTUANTE */}
        <div className="pointer-events-none fixed left-0 right-0 top-4 z-50 mx-auto flex max-w-md flex-col items-center gap-2 px-5">
          <AnimatePresence>
            {toasts.map((toast) => (
                <motion.div
                    key={toast.id}
                    initial={{ opacity: 0, y: -20, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -14, scale: 0.94 }}
                    transition={SPRING_SNAPPY}
                    onClick={() => dismissToast(toast.id)}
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

        <main className="px-5 pt-7">
          {/* CABEÇALHO GLOBAL (oculto na aba Perfil para exibir o cabeçalho com ondas curvas) */}
          {activeTab !== 'perfil' && (
              <header className="mb-6 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md border border-[#22C55E]/25 bg-[#22C55E]/10 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#22C55E]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
                  FINAGO
                </span>
                    <p className="text-xs font-medium text-[#9CA8A0]">{dateInfo.formattedHeaderDate}</p>
                  </div>
                  <h1 className="mt-1 text-[22px] font-bold tracking-tight text-[#F5F7F5]">
                    {dateInfo.greeting}, {config.userName}
                  </h1>
                </div>

                <div className="flex items-center gap-2.5">
                  <motion.button
                      whileTap={{ scale: 0.92 }}
                      transition={SPRING_SNAPPY}
                      onClick={syncFromCloud}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-[#131815] text-[#9CA8A0] shadow-sm transition-colors hover:border-white/15 hover:text-[#F5F7F5]"
                      aria-label="Atualizar dados"
                  >
                    <RefreshCw
                        className={`h-4 w-4 ${syncing ? 'animate-spin text-[#22C55E]' : ''}`}
                        strokeWidth={1.75}
                    />
                  </motion.button>

                  <motion.button
                      whileTap={{ scale: 0.92 }}
                      transition={SPRING_SNAPPY}
                      onClick={() => {
                        setProfileSection('menu');
                        setActiveTab('perfil');
                      }}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-[#22C55E]/30 bg-gradient-to-b from-[#1F2A23] to-[#131815] text-sm font-bold text-[#F5F7F5] shadow-inner"
                      aria-label="Perfil"
                  >
                    {config.userName.charAt(0).toUpperCase()}
                  </motion.button>
                </div>
              </header>
          )}

          <AnimatePresence mode="wait">
            {/* ====================================================================
              ABA 1: INÍCIO
              ==================================================================== */}
            {activeTab === 'inicio' && (
                <motion.div
                    key="tab-inicio"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={SPRING_GENTLE}
                >
                  <section className="finago-hero-card relative mb-4 overflow-hidden rounded-[26px] p-5">
                    {syncing && (
                        <div className="animate-finago-shimmer pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.03] to-transparent" />
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-[#9CA8A0]">
                        Disponível até{' '}
                        <span className="font-mono text-[#F5F7F5]">{dateInfo.lastDayLabel}</span>
                      </p>

                      <div className="flex items-center gap-1.5">
                    <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            metrics.remainingBudget < 0
                                ? 'border-rose-500/30 bg-rose-500/12 text-rose-400'
                                : metrics.isOverPace
                                    ? 'border-amber-500/30 bg-amber-500/12 text-amber-300'
                                    : 'border-[#22C55E]/25 bg-[#22C55E]/10 text-[#22C55E]'
                        }`}
                    >
                      <span
                          className={`h-1.5 w-1.5 rounded-full ${
                              metrics.remainingBudget < 0
                                  ? 'bg-rose-400'
                                  : metrics.isOverPace
                                      ? 'bg-amber-400'
                                      : 'bg-[#22C55E]'
                          }`}
                      />
                      {metrics.remainingBudget < 0
                          ? 'Limite excedido'
                          : metrics.isOverPace
                              ? 'Acima do ritmo'
                              : 'Ritmo saudável'}
                    </span>

                        <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] font-medium text-[#9CA8A0]">
                      {metrics.activeBanksCount}{' '}
                          {metrics.activeBanksCount === 1 ? 'banco' : 'bancos'}
                    </span>
                      </div>
                    </div>

                    <div className="mt-2.5">
                      <SplitCurrencyTicker value={metrics.remainingBudget} size="hero" />
                    </div>

                    <p className="mt-2 text-xs text-[#9CA8A0]">
                      Ritmo sugerido de{' '}
                      <strong className="font-mono font-semibold text-[#F5F7F5]">
                        <AnimatedNumber value={metrics.dailyAllowance} decimals={0} prefix="R$ " />
                        /dia
                      </strong>{' '}
                      nos próximos {dateInfo.remainingDays}{' '}
                      {dateInfo.remainingDays === 1 ? 'dia' : 'dias'}
                    </p>

                    <div className="relative mt-5">
                      <div className="relative h-2.5 w-full overflow-visible rounded-full bg-white/[0.07]">
                        <motion.div
                            className={`relative h-full rounded-full ${
                                metrics.progressPercent >= 95
                                    ? 'bg-gradient-to-r from-rose-500 to-rose-400'
                                    : metrics.isOverPace
                                        ? 'bg-gradient-to-r from-amber-500 to-amber-300'
                                        : 'bg-gradient-to-r from-[#16A34A] to-[#22C55E]'
                            }`}
                            initial={{ width: '0%' }}
                            animate={{ width: `${metrics.progressPercent}%` }}
                            transition={{ duration: 0.85, ease: 'easeOut' }}
                        >
                      <span
                          className={`absolute -right-1 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-[#131815] ${
                              metrics.progressPercent >= 95
                                  ? 'bg-rose-300 shadow-[0_0_10px_#FB7185]'
                                  : metrics.isOverPace
                                      ? 'bg-amber-200 shadow-[0_0_10px_#FCD34D]'
                                      : 'bg-emerald-200 shadow-[0_0_10px_#22C55E]'
                          }`}
                      />
                        </motion.div>

                        <div
                            style={{ left: `${metrics.idealPacePercent}%` }}
                            className="pointer-events-none absolute -top-1.5 h-5 w-[1.5px] -translate-x-1/2 bg-white/45"
                            title="Ritmo ideal até hoje"
                        />
                      </div>

                      <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] text-[#9CA8A0]">
                    <span>
                      Gasto:{' '}
                      <strong className="font-semibold text-[#F5F7F5]">
                        <AnimatedNumber value={metrics.totalSpent} decimals={2} prefix="R$ " />
                      </strong>
                    </span>
                        <button
                            onClick={() => {
                              setProfileSection('limits');
                              setActiveTab('perfil');
                            }}
                            className="inline-flex items-center gap-1 text-[#9CA8A0] transition-colors hover:text-[#22C55E]"
                        >
                          Teto:{' '}
                          <span className="text-[#F5F7F5]">
                        {formatBRL(config.monthlyBudget, false)}
                      </span>
                        </button>
                      </div>
                    </div>
                  </section>

                  <section className="mb-6 grid grid-cols-2 gap-3">
                    <motion.div
                        whileTap={{ scale: 0.97 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => setActiveTab('resumo')}
                        className="finago-surface-1 group cursor-pointer rounded-[22px] p-4 transition-colors hover:border-white/[0.13]"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-[#9CA8A0]">
                          <span className="h-2 w-2 rounded-full bg-orange-400 shadow-[0_0_8px_#FB923C]" />
                          Gasto hoje
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#6E7771] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F5F7F5]" />
                      </div>

                      <div className="mt-2">
                        <SplitCurrencyTicker value={metrics.spentToday} size="bento" />
                      </div>

                      <div className="mt-2.5 flex items-center justify-between">
                        <span className="text-[11px] font-medium text-[#22C55E]">Por categoria</span>
                        <DailySparkline values={metrics.sparklineValues} />
                      </div>
                    </motion.div>

                    <motion.div
                        whileTap={{ scale: 0.97 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => setActiveTab('cartoes')}
                        className="finago-surface-1 group cursor-pointer rounded-[22px] p-4 transition-colors hover:border-white/[0.13]"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-[#9CA8A0]">
                          <span className="h-2 w-2 rounded-full bg-[#009EE3] shadow-[0_0_8px_#009EE3]" />
                          Crédito do mês
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#6E7771] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F5F7F5]" />
                      </div>

                      <div className="mt-2">
                        <SplitCurrencyTicker value={metrics.currentInvoice} size="bento" />
                      </div>

                      <div className="mt-2.5 flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[#009EE3]">
                      {bankCardsOnly.length > 0
                          ? `Ver ${bankCardsOnly.length} ${
                              bankCardsOnly.length === 1 ? 'fatura' : 'faturas'
                          }`
                          : `Vence ${config.invoiceDueDate}`}
                    </span>
                        <InvoiceProgressRing percent={metrics.invoiceShareOfBudget} />
                      </div>
                    </motion.div>
                  </section>

                  <section>
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-[15px] font-bold tracking-tight text-[#F5F7F5]">
                        {listFilter === 'month' ? `Gastos de ${dateInfo.monthLabel}` : 'Gastos de hoje'}
                      </h2>

                      <div className="relative flex items-center rounded-full border border-white/[0.08] bg-[#131815] p-0.5">
                        {(['month', 'today'] as const).map((mode) => {
                          const active = listFilter === mode;
                          return (
                              <button
                                  key={mode}
                                  onClick={() => setListFilter(mode)}
                                  className={`relative z-10 px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                      active ? 'text-[#0B0E0C]' : 'text-[#9CA8A0] hover:text-[#F5F7F5]'
                                  }`}
                              >
                                {active && (
                                    <motion.span
                                        layoutId="homeFilterPill"
                                        transition={SPRING_SNAPPY}
                                        className="absolute inset-0 -z-10 rounded-full bg-[#22C55E]"
                                    />
                                )}
                                {mode === 'month' ? 'Mês' : 'Hoje'}
                              </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="finago-surface-1 rounded-[24px] px-4">
                      {displayedList.length === 0 ? (
                          <div className="py-9 text-center">
                            <p className="text-sm font-medium text-[#9CA8A0]">
                              {syncing
                                  ? 'Sincronizando lançamentos...'
                                  : listFilter === 'today'
                                      ? 'Nenhum gasto registrado hoje.'
                                      : 'Nenhum lançamento encontrado neste mês.'}
                            </p>
                            <p className="mt-1 text-xs text-[#6E7771]">
                              Toque no botão + para anotar ou conecte seu banco no Perfil.
                            </p>
                          </div>
                      ) : (
                          <AnimatePresence initial={false}>
                            {displayedList.map((tx, idx) => (
                                <SwipeableTransactionRow
                                    key={tx.id}
                                    tx={tx}
                                    index={idx}
                                    onSelect={(item) => setEditingTx(item)}
                                    onDelete={handleDeleteTransaction}
                                />
                            ))}
                          </AnimatePresence>
                      )}
                    </div>
                  </section>
                </motion.div>
            )}

            {/* ====================================================================
              ABA 2: RESUMO POR CATEGORIAS
              ==================================================================== */}
            {activeTab === 'resumo' && (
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
                                          onClick={() => setEditingTx(tx)}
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
            )}

            {/* ====================================================================
              ABA 3: BANCOS & FATURAS DO MÊS (NUBANK, MERCADO PAGO E QUITAÇÃO)
              ==================================================================== */}
            {activeTab === 'cartoes' && (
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
                        Total líquido de {dateInfo.monthLabel}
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
                              {metrics.bankInvoices.map((bank) => {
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

                          setKind('invoice_payment');
                          setTitle(
                              firstBankWithBalance
                                  ? `Pagamento fatura ${firstBankWithBalance.bankName}`
                                  : 'Pagamento de fatura'
                          );
                          setSelectedBankLabel(firstBankWithBalance ? firstBankWithBalance.bankName : '');
                          setAmountInput(
                              String(
                                  (
                                      firstBankWithBalance?.invoiceAmount ?? metrics.currentInvoice
                                  ).toFixed(2)
                              )
                          );
                          setIsModalOpen(true);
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
                          onClick={() => handleSyncAllBanks()}
                          disabled={syncingBanks}
                          className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-[#9CA8A0] transition-colors hover:border-[#22C55E]/40 hover:text-[#22C55E] disabled:opacity-50"
                      >
                        <RefreshCw
                            className={`h-3 w-3 ${syncingBanks ? 'animate-spin text-[#22C55E]' : ''}`}
                        />
                        Sincronizar
                      </motion.button>
                    </div>

                    {metrics.bankInvoices.length === 0 ? (
                        <div className="rounded-2xl border border-white/[0.06] bg-[#1A211D]/60 p-4 text-center">
                          <p className="text-xs text-[#9CA8A0]">
                            Nenhuma fatura encontrada ainda. Gerencie seus bancos no Perfil.
                          </p>
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                          {metrics.bankInvoices.map((bank, idx) => {
                            const isExpanded = expandedCardKey === bank.cardKey;
                            const monthPercentOfLimit =
                                !bank.isQuitacaoCard && bank.creditLimit && bank.creditLimit > 0
                                    ? Math.min(100, (bank.invoiceAmount / bank.creditLimit) * 100)
                                    : null;

                            const isNubank = bank.bankName.toLowerCase() === 'nubank';
                            const isMercadoPago = bank.bankName.toLowerCase() === 'mercado pago';
                            const isQuitacao = Boolean(bank.isQuitacaoCard);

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
                                      Abate faturas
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
                                              : bank.dueDate === 'Em aberto'
                                                  ? 'Fatura do mês · Em aberto'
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
                                        <div className="mt-1.5 flex justify-between font-mono text-[10px] text-[#6E7771]">
                                <span>
                                  Limite:{' '}
                                  {bank.creditLimit ? formatBRL(bank.creditLimit, false) : '--'}
                                </span>
                                          {bank.availableLimit !== null && (
                                              <span>Disp.: {formatBRL(bank.availableLimit, false)}</span>
                                          )}
                                        </div>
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
                                                    onClick={() => {
                                                      setKind('invoice_payment');
                                                      setTitle(`Pagamento fatura ${bank.bankName}`);
                                                      setSelectedBankLabel(bank.bankName);
                                                      setAmountInput(String(bank.invoiceAmount.toFixed(2)));
                                                      setIsModalOpen(true);
                                                    }}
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
            )}

            {/* ====================================================================
              ABA 4: PERFIL (DESIGN CURVED-WAVE + ATALHO BANCOS CONECTADOS)
              ==================================================================== */}
            {activeTab === 'perfil' && (
                <motion.div
                    key="tab-perfil"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={SPRING_GENTLE}
                    className="space-y-4"
                >
                  <div className="overflow-hidden rounded-[30px] border border-white/[0.08] bg-[#131815] shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
                    {/* CABEÇALHO DO PERFIL COM AVATAR CENTRALIZADO E ONDAS EM CAMADAS */}
                    <div className="relative bg-gradient-to-b from-[#19221C] to-[#131815] pt-5">
                      {/* Barra superior limpa */}
                      <div className="flex items-center justify-between px-5">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#22C55E]/25 bg-[#22C55E]/10 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#22C55E]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
                      FINAGO
                    </span>

                        <motion.button
                            whileTap={{ scale: 0.92 }}
                            onClick={() => handleSyncAllBanks()}
                            disabled={syncingBanks}
                            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-[#131815]/90 text-[#9CA8A0] transition hover:border-[#22C55E]/40 hover:text-[#22C55E]"
                            aria-label="Sincronizar bancos"
                        >
                          <RefreshCw
                              className={`h-4 w-4 ${syncingBanks ? 'animate-spin text-[#22C55E]' : ''}`}
                          />
                        </motion.button>
                      </div>

                      {/* Avatar Circular + Botão Lápis */}
                      <div className="mt-4 flex flex-col items-center px-5 text-center">
                        <div className="relative">
                          <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-[#22C55E]/40 bg-gradient-to-br from-[#233328] via-[#17211B] to-[#0E1310] text-3xl font-bold text-[#F5F7F5] shadow-[0_12px_32px_rgba(34,197,94,0.2)]">
                            {config.userName.charAt(0).toUpperCase()}
                          </div>

                          <motion.button
                              whileTap={{ scale: 0.9 }}
                              type="button"
                              onClick={() =>
                                  setProfileSection(profileSection === 'account' ? 'menu' : 'account')
                              }
                              className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#1E2621] text-[#F5F7F5] shadow-lg transition hover:border-[#22C55E] hover:text-[#22C55E]"
                              aria-label="Editar nome do perfil"
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
                          </motion.button>
                        </div>

                        <h2 className="mt-3.5 text-xl font-bold tracking-tight text-[#F5F7F5]">
                          {config.userName}
                        </h2>
                        <p className="mt-0.5 font-mono text-xs text-[#9CA8A0]">
                          Teto {formatBRL(config.monthlyBudget, false)} · {metrics.activeBanksCount}{' '}
                          {metrics.activeBanksCount === 1 ? 'banco ativo' : 'bancos ativos'}
                        </p>
                      </div>

                      {/* Ondas Curvas Duplas (assinatura visual do 4º print adaptada ao Finago) */}
                      <div className="relative mt-4 h-16 w-full overflow-hidden">
                        <svg
                            viewBox="0 0 400 72"
                            preserveAspectRatio="none"
                            className="h-full w-full"
                        >
                          <defs>
                            <linearGradient id="finagoWave1" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#16A34A" stopOpacity="0.85" />
                              <stop offset="50%" stopColor="#22C55E" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#10B981" stopOpacity="0.8" />
                            </linearGradient>
                            <linearGradient id="finagoWave2" x1="1" y1="0" x2="0" y2="0">
                              <stop offset="0%" stopColor="#22C55E" stopOpacity="0.55" />
                              <stop offset="100%" stopColor="#059669" stopOpacity="0.45" />
                            </linearGradient>
                          </defs>

                          {/* Onda secundária cruzada */}
                          <path
                              d="M0,12 C125,68 275,58 400,6 L400,72 L0,72 Z"
                              fill="url(#finagoWave2)"
                          />
                          {/* Onda principal */}
                          <path
                              d="M0,4 C110,64 290,64 400,14 L400,72 L0,72 Z"
                              fill="url(#finagoWave1)"
                          />
                          {/* Recorte inferior suave que conecta com a lista do menu */}
                          <path
                              d="M0,46 C135,66 265,36 400,52 L400,72 L0,72 Z"
                              fill="#131815"
                          />
                        </svg>
                      </div>
                    </div>

                    {/* LISTA DE MENU VERTICAL (ESTILO 4º PRINT) */}
                    <div className="divide-y divide-white/[0.05] px-2 pb-2">
                      {/* 1. Meu Perfil */}
                      <div>
                        <button
                            type="button"
                            onClick={() =>
                                setProfileSection(profileSection === 'account' ? 'menu' : 'account')
                            }
                            className={`flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left transition-colors ${
                                profileSection === 'account'
                                    ? 'bg-[#22C55E]/[0.08] text-[#F5F7F5]'
                                    : 'text-[#D7DDD9] hover:bg-white/[0.03]'
                            }`}
                        >
                          <div className="flex items-center gap-3.5">
                            <User className="h-[18px] w-[18px] text-[#9CA8A0]" strokeWidth={1.7} />
                            <span className="text-sm font-medium">Meu Perfil</span>
                          </div>
                          <ChevronRight
                              className={`h-4 w-4 text-[#6E7771] transition-transform ${
                                  profileSection === 'account' ? 'rotate-90 text-[#22C55E]' : ''
                              }`}
                          />
                        </button>

                        <AnimatePresence>
                          {profileSection === 'account' && (
                              <motion.form
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={SPRING_SNAPPY}
                                  onSubmit={handleSaveConfig}
                                  className="overflow-hidden px-4 pb-4 pt-2"
                              >
                                <div className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#1A211D] p-3.5">
                                  <div>
                                    <label className="block text-[11px] font-semibold text-[#9CA8A0]">
                                      Seu nome
                                    </label>
                                    <input
                                        type="text"
                                        value={config.userName}
                                        onChange={(e) =>
                                            setConfig({ ...config, userName: e.target.value })
                                        }
                                        placeholder="Como você quer ser chamado"
                                        className="mt-1 w-full rounded-xl border border-white/[0.09] bg-[#131815] px-3 py-2.5 text-sm font-medium text-[#F4F6F4] outline-none focus:border-[#22C55E]"
                                    />
                                  </div>
                                  <button
                                      type="submit"
                                      disabled={savingConfig}
                                      className="w-full rounded-xl bg-[#22C55E] py-2.5 text-xs font-bold text-[#0B0E0C] transition hover:bg-[#16A34A] disabled:opacity-60"
                                  >
                                    {savingConfig ? 'Salvando...' : 'Salvar nome'}
                                  </button>
                                </div>
                              </motion.form>
                          )}
                        </AnimatePresence>
                      </div>

                      {/* 2. Bancos Conectados (com badge contador igual ao 4º print) */}
                      <div>
                        <button
                            type="button"
                            onClick={() =>
                                setProfileSection(profileSection === 'banks' ? 'menu' : 'banks')
                            }
                            className={`flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left transition-colors ${
                                profileSection === 'banks'
                                    ? 'bg-[#22C55E]/[0.08] text-[#F5F7F5]'
                                    : 'text-[#D7DDD9] hover:bg-white/[0.03]'
                            }`}
                        >
                          <div className="flex items-center gap-3.5">
                            <Landmark
                                className="h-[18px] w-[18px] text-[#9CA8A0]"
                                strokeWidth={1.7}
                            />
                            <span className="text-sm font-medium">Bancos Conectados</span>
                          </div>

                          <div className="flex items-center gap-2">
                        <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#22C55E] px-1.5 font-mono text-[11px] font-bold text-[#0B0E0C]">
                          {connections.length}
                        </span>
                            <ChevronRight
                                className={`h-4 w-4 text-[#6E7771] transition-transform ${
                                    profileSection === 'banks' ? 'rotate-90 text-[#22C55E]' : ''
                                }`}
                            />
                          </div>
                        </button>

                        <AnimatePresence>
                          {profileSection === 'banks' && (
                              <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={SPRING_SNAPPY}
                                  className="overflow-hidden px-4 pb-4 pt-2"
                              >
                                <div className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#1A211D] p-3.5">
                                  <div className="flex items-center justify-between">
                                    <p className="text-[11px] leading-relaxed text-[#9CA8A0]">
                                      Gerencie <strong className="text-[#F5F7F5]">MeuPluggy</strong> ou
                                      conecte novos bancos.
                                    </p>

                                    {connections.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => handleSyncAllBanks()}
                                            disabled={syncingBanks}
                                            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#22C55E]/30 bg-[#22C55E]/10 px-2.5 py-1 text-[10.5px] font-semibold text-[#22C55E] disabled:opacity-60"
                                        >
                                          <RefreshCw
                                              className={`h-3 w-3 ${syncingBanks ? 'animate-spin' : ''}`}
                                          />
                                          Atualizar
                                        </button>
                                    )}
                                  </div>

                                  {connections.length > 0 && (
                                      <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-[#131815]">
                                        {connections.map((conn, idx) => (
                                            <div
                                                key={conn.item_id}
                                                className="flex items-center justify-between px-3 py-2.5"
                                            >
                                              <div className="flex min-w-0 items-center gap-2.5 pr-2">
                                      <span
                                          className="h-2 w-2 shrink-0 rounded-full"
                                          style={{
                                            backgroundColor: getBankAccentColor(
                                                conn.connector_name,
                                                idx
                                            ),
                                          }}
                                      />
                                                <div className="min-w-0">
                                                  <p className="truncate text-xs font-bold text-[#F5F7F5]">
                                                    {conn.connector_name}
                                                  </p>
                                                  <p className="truncate text-[10.5px] text-[#9CA8A0]">
                                                    {Array.isArray(conn.credit_cards) &&
                                                    conn.credit_cards.length > 0
                                                        ? conn.credit_cards
                                                            .map((c) => normalizeBankDisplayName(c.name))
                                                            .join(', ')
                                                        : conn.status === 'UPDATED'
                                                            ? 'Conectado'
                                                            : conn.status}
                                                  </p>
                                                </div>
                                              </div>

                                              <div className="flex shrink-0 items-center gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenPluggyConnect(conn.item_id)}
                                                    disabled={syncingBanks}
                                                    className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2 py-1 text-[10.5px] font-semibold text-[#9CA8A0] transition hover:border-[#22C55E]/40 hover:text-[#22C55E]"
                                                >
                                                  <Settings2 className="h-3 w-3" />
                                                  Gerenciar
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleSyncAllBanks({
                                                          itemId: conn.item_id,
                                                          connectorName: conn.connector_name,
                                                        })
                                                    }
                                                    disabled={syncingBanks}
                                                    className="rounded-lg p-1.5 text-[#9CA8A0] hover:bg-white/[0.06] hover:text-[#22C55E]"
                                                    aria-label="Sincronizar banco"
                                                >
                                                  <RefreshCw
                                                      className={`h-3.5 w-3.5 ${
                                                          syncingBanks ? 'animate-spin' : ''
                                                      }`}
                                                  />
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleRemoveConnection(conn.item_id, conn.connector_name)
                                                    }
                                                    className="rounded-lg p-1.5 text-[#6E7771] hover:bg-rose-500/10 hover:text-rose-400"
                                                    aria-label="Remover banco"
                                                >
                                                  <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                              </div>
                                            </div>
                                        ))}
                                      </div>
                                  )}

                                  <button
                                      type="button"
                                      onClick={() => handleOpenPluggyConnect()}
                                      disabled={syncingBanks}
                                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 py-2.5 text-xs font-semibold text-[#22C55E] transition hover:bg-[#22C55E]/15 disabled:opacity-60"
                                  >
                                    <Landmark className="h-3.5 w-3.5" />
                                    {syncingBanks
                                        ? 'Preparando conexão...'
                                        : '+ Conectar banco via Open Finance'}
                                  </button>
                                </div>
                              </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      {/* 3. Limite & Fatura */}
                      <div>
                        <button
                            type="button"
                            onClick={() =>
                                setProfileSection(profileSection === 'limits' ? 'menu' : 'limits')
                            }
                            className={`flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left transition-colors ${
                                profileSection === 'limits'
                                    ? 'bg-[#22C55E]/[0.08] text-[#F5F7F5]'
                                    : 'text-[#D7DDD9] hover:bg-white/[0.03]'
                            }`}
                        >
                          <div className="flex items-center gap-3.5">
                            <Wallet className="h-[18px] w-[18px] text-[#9CA8A0]" strokeWidth={1.7} />
                            <span className="text-sm font-medium">Limite & Fatura</span>
                          </div>
                          <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-[#9CA8A0]">
                          {formatBRL(config.monthlyBudget, false)}
                        </span>
                            <ChevronRight
                                className={`h-4 w-4 text-[#6E7771] transition-transform ${
                                    profileSection === 'limits' ? 'rotate-90 text-[#22C55E]' : ''
                                }`}
                            />
                          </div>
                        </button>

                        <AnimatePresence>
                          {profileSection === 'limits' && (
                              <motion.form
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={SPRING_SNAPPY}
                                  onSubmit={handleSaveConfig}
                                  className="overflow-hidden px-4 pb-4 pt-2"
                              >
                                <div className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#1A211D] p-3.5">
                                  <div>
                                    <label className="block text-[11px] font-semibold text-[#9CA8A0]">
                                      Limite máximo de gastos no mês (R$)
                                    </label>
                                    <input
                                        type="number"
                                        value={config.monthlyBudget}
                                        onChange={(e) =>
                                            setConfig({
                                              ...config,
                                              monthlyBudget: Number(e.target.value) || 0,
                                            })
                                        }
                                        placeholder="Ex: 1600"
                                        className="mt-1 w-full rounded-xl border border-white/[0.09] bg-[#131815] px-3 py-2.5 font-mono text-sm font-semibold tabular-nums text-[#F4F6F4] outline-none focus:border-[#22C55E]"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-[11px] font-semibold text-[#9CA8A0]">
                                      Dia de vencimento padrão da fatura
                                    </label>
                                    <input
                                        type="text"
                                        value={config.invoiceDueDate}
                                        onChange={(e) =>
                                            setConfig({ ...config, invoiceDueDate: e.target.value })
                                        }
                                        placeholder="Ex: 5/12"
                                        className="mt-1 w-full rounded-xl border border-white/[0.09] bg-[#131815] px-3 py-2.5 font-mono text-sm font-medium text-[#F4F6F4] outline-none focus:border-[#22C55E]"
                                    />
                                  </div>

                                  <button
                                      type="submit"
                                      disabled={savingConfig}
                                      className="w-full rounded-xl bg-[#22C55E] py-2.5 text-xs font-bold text-[#0B0E0C] transition hover:bg-[#16A34A] disabled:opacity-60"
                                  >
                                    {savingConfig ? 'Salvando...' : 'Salvar limite na nuvem'}
                                  </button>
                                </div>
                              </motion.form>
                          )}
                        </AnimatePresence>
                      </div>

                      {/* 4. Importar Extrato */}
                      <button
                          type="button"
                          onClick={() => profileImportInputRef.current?.click()}
                          className="flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left text-[#D7DDD9] transition-colors hover:bg-white/[0.03]"
                      >
                        <div className="flex items-center gap-3.5">
                          <Upload className="h-[18px] w-[18px] text-[#9CA8A0]" strokeWidth={1.7} />
                          <span className="text-sm font-medium">Importar Extrato (CSV / OFX)</span>
                        </div>
                        <ChevronRight className="h-4 w-4 text-[#6E7771]" />
                      </button>

                      <input
                          ref={profileImportInputRef}
                          type="file"
                          accept=".csv,.ofx"
                          onChange={handleFileImport}
                          className="hidden"
                      />

                      {/* 5. Configurações / Sincronizar Nuvem */}
                      <button
                          type="button"
                          onClick={() => syncFromCloud()}
                          className="flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left text-[#D7DDD9] transition-colors hover:bg-white/[0.03]"
                      >
                        <div className="flex items-center gap-3.5">
                          <SlidersHorizontal
                              className="h-[18px] w-[18px] text-[#9CA8A0]"
                              strokeWidth={1.7}
                          />
                          <span className="text-sm font-medium">Sincronizar Dados na Nuvem</span>
                        </div>
                        <ChevronRight className="h-4 w-4 text-[#6E7771]" />
                      </button>
                    </div>

                    {/* RODAPÉ SEPARADO (ESTILO LOGOUT DO 4º PRINT) */}
                    <div className="border-t border-white/[0.07] px-4 py-3.5">
                      <button
                          type="button"
                          onClick={() => handleSyncAllBanks()}
                          disabled={syncingBanks}
                          className="flex w-full items-center justify-center gap-2 rounded-xl py-1.5 text-xs font-semibold text-[#9CA8A0] transition hover:text-[#22C55E] disabled:opacity-50"
                      >
                        <RefreshCw
                            className={`h-3.5 w-3.5 ${syncingBanks ? 'animate-spin text-[#22C55E]' : ''}`}
                        />
                        {syncingBanks ? 'Atualizando Open Finance...' : 'Atualizar Open Finance'}
                      </button>
                    </div>
                  </div>
                </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* WIDGET PLUGGY CONNECT */}
        {connectToken && (
            <PluggyConnect
                connectToken={connectToken}
                includeSandbox={true}
                onSuccess={(data: { item?: { id?: string; connector?: { name?: string } } }) => {
                  setConnectToken(null);
                  if (data?.item?.id) {
                    handleSyncAllBanks({
                      itemId: data.item.id,
                      connectorName: data.item.connector?.name,
                    });
                  }
                }}
                onError={() => {
                  setConnectToken(null);
                }}
                onClose={() => {
                  setConnectToken(null);
                }}
            />
        )}

        {/* FLOATING GLASSMORPHIC DOCK */}
        <nav className="fixed bottom-4 left-0 right-0 z-30 mx-auto max-w-md px-4">
          <div className="flex items-center justify-between rounded-full border border-white/[0.09] bg-[#131815]/90 px-3 py-2 shadow-[0_20px_50px_rgba(0,0,0,0.85)] backdrop-blur-xl">
            {(
                [
                  { id: 'inicio', label: 'Início', icon: Home },
                  { id: 'resumo', label: 'Resumo', icon: BarChart2 },
                ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                  <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[10.5px] font-semibold transition-colors ${
                          active ? 'text-[#F5F7F5]' : 'text-[#6E7771] hover:text-[#9CA8A0]'
                      }`}
                  >
                    {active && (
                        <motion.span
                            layoutId="dockActivePill"
                            transition={SPRING_SNAPPY}
                            className="absolute inset-x-2 inset-y-0.5 -z-10 rounded-full bg-white/[0.07]"
                        />
                    )}
                    <Icon
                        className={`h-[18px] w-[18px] ${active ? 'text-[#22C55E]' : ''}`}
                        strokeWidth={active ? 2 : 1.65}
                    />
                    {tab.label}
                  </button>
              );
            })}

            <motion.button
                whileTap={{ scale: 0.9 }}
                animate={{ rotate: isModalOpen ? 45 : 0 }}
                transition={SPRING_SNAPPY}
                onClick={() => {
                  setKind('expense');
                  setTitle('');
                  setAmountInput('');
                  setSelectedBankLabel(selectableBankNames[0] || '');
                  setIsModalOpen((prev) => !prev);
                }}
                className="mx-1.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#22C55E] text-[#0B0E0C] shadow-[0_0_24px_rgba(34,197,94,0.45)] transition-colors hover:bg-[#16A34A]"
                aria-label="Anotar lançamento"
            >
              <Plus className="h-6 w-6" strokeWidth={2.4} />
            </motion.button>

            {(
                [
                  { id: 'cartoes', label: 'Bancos', icon: CreditCard },
                  { id: 'perfil', label: 'Perfil', icon: User },
                ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                  <button
                      key={tab.id}
                      onClick={() => {
                        if (tab.id === 'perfil') setProfileSection('menu');
                        setActiveTab(tab.id);
                      }}
                      className={`relative flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[10.5px] font-semibold transition-colors ${
                          active ? 'text-[#F5F7F5]' : 'text-[#6E7771] hover:text-[#9CA8A0]'
                      }`}
                  >
                    {active && (
                        <motion.span
                            layoutId="dockActivePill"
                            transition={SPRING_SNAPPY}
                            className="absolute inset-x-2 inset-y-0.5 -z-10 rounded-full bg-white/[0.07]"
                        />
                    )}
                    <Icon
                        className={`h-[18px] w-[18px] ${active ? 'text-[#22C55E]' : ''}`}
                        strokeWidth={active ? 2 : 1.65}
                    />
                    {tab.label}
                  </button>
              );
            })}
          </div>
        </nav>

        {/* BOTTOM SHEET: ANOTAR LANÇAMENTO / QUITAÇÃO */}
        <AnimatePresence>
          {isModalOpen && (
              <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={() => setIsModalOpen(false)}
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
                        setIsModalOpen(false);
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
                        onClick={() => setIsModalOpen(false)}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-[#1A211D] text-[#9CA8A0] hover:text-[#F5F7F5]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <form onSubmit={handleAddTransaction} className="space-y-3.5">
                    <div>
                      <label className="text-xs font-semibold text-[#9CA8A0]">Tipo de registro</label>
                      <select
                          value={kind}
                          onChange={(e) => setKind(e.target.value as TransactionKind)}
                          className="mt-1 w-full rounded-2xl border border-white/[0.09] bg-[#1A211D] px-3.5 py-2.5 text-sm font-medium text-[#F4F6F4] outline-none focus:border-[#22C55E]"
                      >
                        <option value="expense">Gasto (desconta do limite mensal)</option>
                        <option value="invoice_payment">Quitação de fatura (abate fatura)</option>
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
                          onChange={handleFileImport}
                          className="hidden"
                      />
                    </label>
                  </div>
                </motion.div>
              </motion.div>
          )}
        </AnimatePresence>

        {/* BOTTOM SHEET: RECLASSIFICAR CATEGORIA */}
        <AnimatePresence>
          {editingTx && (
              <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setEditingTx(null)}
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
                        setEditingTx(null);
                      }
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-md rounded-t-[28px] border-t border-white/[0.12] bg-[#131815] px-5 pb-8 pt-3 shadow-[0_-20px_60px_rgba(0,0,0,0.85)]"
                >
                  <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />

                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-base font-bold text-[#F5F7F5]">{editingTx.title}</p>
                      <p className="mt-0.5 font-mono text-xs text-[#9CA8A0]">
                        {formatBRL(editingTx.amount)}
                        {editingTx.bankName
                            ? ` · ${normalizeBankDisplayName(editingTx.bankName)}`
                            : ''}{' '}
                        · {editingTx.method} · {editingTx.date.split('-').reverse().join('/')}
                      </p>
                    </div>
                    <button
                        onClick={() => setEditingTx(null)}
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
                      const active = editingTx.category === catKey;
                      return (
                          <motion.button
                              key={catKey}
                              whileTap={{ scale: 0.96 }}
                              onClick={() => handleUpdateTransactionCategory(editingTx, catKey)}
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
                      onClick={() => handleDeleteTransaction(editingTx.id)}
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/25 bg-rose-500/10 py-3 text-xs font-bold text-rose-400 transition hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                    Excluir este lançamento
                  </motion.button>
                </motion.div>
              </motion.div>
          )}
        </AnimatePresence>
      </div>
  );
}