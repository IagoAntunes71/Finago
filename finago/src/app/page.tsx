'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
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
} from 'lucide-react';
import {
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
  formattedHeaderDate: string;
  greeting: string;
}

interface BankConnection {
  item_id: string;
  connector_name: string;
  status: string;
  last_sync_at: string | null;
}

const CATEGORY_META: Record<
    CategoryType,
    { label: string; color: string; bg: string; text: string }
> = {
  food: {
    label: 'Alimentação',
    color: '#D96B43',
    bg: 'bg-[#FCEEE9]',
    text: 'text-[#D96B43]',
  },
  market: {
    label: 'Mercado & Farmácia',
    color: '#2E6F40',
    bg: 'bg-[#E8F5EC]',
    text: 'text-[#2E6F40]',
  },
  bills: {
    label: 'Contas & Assinaturas',
    color: '#7C5CFC',
    bg: 'bg-[#F1EDFF]',
    text: 'text-[#7C5CFC]',
  },
  transport: {
    label: 'Transporte',
    color: '#4A72B2',
    bg: 'bg-[#EBF1FA]',
    text: 'text-[#4A72B2]',
  },
  other: {
    label: 'Outros & Produtos',
    color: '#6B7280',
    bg: 'bg-neutral-100',
    text: 'text-neutral-600',
  },
};

const INITIAL_DATE_INFO: DateInfo = {
  todayISO: '',
  monthPrefix: '',
  monthLabel: '',
  lastDayLabel: '--/--',
  remainingDays: 1,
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

export default function FinagoApp() {
  const [activeTab, setActiveTab] = useState<'inicio' | 'resumo' | 'cartoes' | 'perfil'>('inicio');
  const [config, setConfig] = useState<BudgetConfig>(DEFAULT_CONFIG);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [listFilter, setListFilter] = useState<'month' | 'today'>('month');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<CategoryType | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [syncing, setSyncing] = useState(true);
  const [dateInfo, setDateInfo] = useState<DateInfo>(INITIAL_DATE_INFO);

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

    const todayExpenses = monthExpenses.filter((t) => t.date === dateInfo.todayISO);
    const spentToday = todayExpenses.reduce((acc, t) => acc + t.amount, 0);

    const cardCharges = monthExpenses
        .filter((t) => t.method === 'Cartão')
        .reduce((acc, t) => acc + t.amount, 0);
    const invoicePayments = monthTransactions
        .filter((t) => t.kind === 'invoice_payment')
        .reduce((acc, t) => acc + t.amount, 0);

    const currentInvoice = Math.max(0, config.initialInvoiceAmount + cardCharges - invoicePayments);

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
      todayExpenses,
      spentToday,
      currentInvoice,
      categoryBreakdown,
    };
  }, [transactions, config, dateInfo]);

  async function handleOpenPluggyConnect() {
    setSyncingBanks(true);
    try {
      const res = await fetch('/api/open-finance/connect-token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': API_TOKEN,
        },
      });
      const data = await res.json();
      if (data.accessToken) {
        setConnectToken(data.accessToken);
      } else {
        alert(data.error || 'Não foi possível iniciar o Open Finance.');
      }
    } catch {
      alert('Erro ao conectar com o servidor do Open Finance.');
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
        alert(data.error || 'Erro ao sincronizar banco.');
        return;
      }
      if (data.connections) setConnections(data.connections);
      await syncFromCloud();

      const summary = (data.results || [])
          .map(
              (r: { connectorName: string; accountsCount?: number; importedCount: number }) =>
                  `${r.connectorName}: ${r.accountsCount ?? 0} conta(s), ${r.importedCount} lançamento(s)`
          )
          .join('\n');
      if (summary) alert(`Sincronização concluída:\n${summary}`);
    } finally {
      setSyncingBanks(false);
    }
  }

  async function handleRemoveConnection(itemId: string) {
    setConnections((prev) => prev.filter((c) => c.item_id !== itemId));
    await fetch(`/api/open-finance/sync?itemId=${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
      headers: { 'x-api-key': API_TOKEN },
    });
  }

  async function handleAddTransaction(e: React.FormEvent) {
    e.preventDefault();
    const parsedAmount = parseFloat(amountInput.replace(',', '.'));
    if (!title.trim() || isNaN(parsedAmount) || parsedAmount <= 0) return;

    const newTx: Transaction = {
      id: `finago-${Date.now()}`,
      title: title.trim(),
      amount: parsedAmount,
      method,
      kind,
      category,
      date: dateInfo.todayISO || getTodayISO(),
      time: getCurrentTimeBR(),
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
  }

  async function handleDeleteTransaction(id: string) {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    await fetch(`/api/transactions?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'x-api-key': API_TOKEN },
    });
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSyncing(true);
    await fetch('/api/config', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_TOKEN,
      },
      body: JSON.stringify(config),
    });
    setSyncing(false);
    alert('Configurações salvas na nuvem!');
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
        alert(`Finago: ${imported.length} lançamentos importados e salvos na nuvem!`);
      } else {
        alert('Não foi possível identificar lançamentos neste arquivo CSV/OFX.');
      }
    };
    reader.readAsText(file);
  }

  function renderCategoryIcon(cat: CategoryType) {
    const meta = CATEGORY_META[cat] || CATEGORY_META.other;
    const icon =
        cat === 'food' ? (
            <Utensils className="h-5 w-5" />
        ) : cat === 'transport' ? (
            <Car className="h-5 w-5" />
        ) : cat === 'market' ? (
            <ShoppingCart className="h-5 w-5" />
        ) : cat === 'bills' ? (
            <FileText className="h-5 w-5" />
        ) : (
            <Receipt className="h-5 w-5" />
        );

    return (
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.bg} ${meta.text}`}>
          {icon}
        </div>
    );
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

  return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-between pb-24">
        <main className="px-5 pt-8">
          {/* Cabeçalho Finago */}
          <header className="mb-5 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#2E6F40]/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2E6F40]">
                Finago
              </span>
                <p className="text-xs font-medium text-neutral-500">{dateInfo.formattedHeaderDate}</p>
              </div>
              <h1 className="mt-0.5 text-xl font-bold tracking-tight text-[#181A18]">
                {dateInfo.greeting}, {config.userName}
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <button
                  onClick={syncFromCloud}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-neutral-500 shadow-sm"
                  aria-label="Sincronizar"
              >
                <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin text-[#2E6F40]' : ''}`} />
              </button>
              <button
                  onClick={() => setActiveTab('perfil')}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E5E3DC] text-sm font-semibold text-neutral-700"
                  aria-label="Perfil"
              >
                {config.userName.charAt(0).toUpperCase()}
              </button>
            </div>
          </header>

          {activeTab === 'inicio' && (
              <>
                {/* Card Principal Escuro: Visão Geral do Mês */}
                <section className="mb-4 rounded-3xl bg-[#181A18] p-5 text-white shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-neutral-400">
                      Ainda dá para gastar até {dateInfo.lastDayLabel}
                    </p>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-neutral-300">
                  {connections.length} {connections.length === 1 ? 'banco' : 'bancos'}
                </span>
                  </div>

                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-lg font-medium text-neutral-300">R$</span>
                    <span className="text-4xl font-bold tracking-tight">
                  {metrics.remainingBudget.toLocaleString('pt-BR', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                  </div>

                  <p className="mt-1.5 text-xs text-neutral-300">
                    Cerca de{' '}
                    <strong className="font-semibold text-white">
                      {formatBRL(metrics.dailyAllowance, false)} por dia
                    </strong>{' '}
                    nos próximos {dateInfo.remainingDays} dias
                  </p>

                  <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-neutral-700">
                    <div
                        className={`h-full rounded-full transition-all duration-300 ${
                            metrics.progressPercent >= 90 ? 'bg-[#D96B43]' : 'bg-[#E5E3DC]'
                        }`}
                        style={{ width: `${metrics.progressPercent}%` }}
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] text-neutral-400">
                    <span>Gasto em {dateInfo.monthLabel}: {formatBRL(metrics.totalSpent)}</span>
                    <button
                        onClick={() => setActiveTab('perfil')}
                        className="underline decoration-neutral-600 underline-offset-2 hover:text-white"
                    >
                      Limite {formatBRL(config.monthlyBudget, false)}
                    </button>
                  </div>
                </section>

                {/* Dois Cards Secundários */}
                <section className="mb-6 grid grid-cols-2 gap-3">
                  <div
                      onClick={() => setActiveTab('resumo')}
                      className="cursor-pointer rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-500">
                      <span className="h-2 w-2 rounded-full bg-[#D96B43]" />
                      Gasto hoje
                    </div>
                    <p className="mt-1.5 text-xl font-bold text-[#181A18]">
                      {formatBRL(metrics.spentToday)}
                    </p>
                    <p className="mt-0.5 text-xs text-[#2E6F40] font-medium">
                      Ver por categoria →
                    </p>
                  </div>

                  <div
                      onClick={() => setActiveTab('cartoes')}
                      className="cursor-pointer rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-500">
                      <span className="h-2 w-2 rounded-full bg-[#4A72B2]" />
                      Fatura geral
                    </div>
                    <p className="mt-1.5 text-xl font-bold text-[#181A18]">
                      {formatBRL(metrics.currentInvoice, false)}
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-400">
                      Vence em {config.invoiceDueDate}
                    </p>
                  </div>
                </section>

                {/* Lista de Lançamentos */}
                <section>
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#181A18]">
                      {listFilter === 'month' ? `Gastos de ${dateInfo.monthLabel}` : 'Gastos de hoje'}
                    </h2>
                    <button
                        onClick={() => setListFilter(listFilter === 'month' ? 'today' : 'month')}
                        className="text-xs font-semibold text-[#2E6F40]"
                    >
                      {listFilter === 'month' ? 'Filtrar só hoje' : 'Ver mês inteiro'}
                    </button>
                  </div>

                  <div className="divide-y divide-neutral-100 rounded-2xl bg-white px-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                    {displayedList.length === 0 ? (
                        <p className="py-6 text-center text-sm text-neutral-400">
                          {syncing
                              ? 'Sincronizando com a nuvem...'
                              : listFilter === 'today'
                                  ? 'Nenhum gasto registrado hoje.'
                                  : 'Nenhum lançamento encontrado neste mês.'}
                        </p>
                    ) : (
                        displayedList.map((tx) => {
                          const catMeta = CATEGORY_META[tx.category] || CATEGORY_META.other;
                          return (
                              <div key={tx.id} className="flex items-center justify-between py-3.5">
                                <div className="flex items-center gap-3 min-w-0">
                                  {renderCategoryIcon(tx.category)}
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-[#181A18]">{tx.title}</p>
                                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-400">
                              <span
                                  className={`rounded px-1.5 py-0.5 font-medium ${
                                      tx.method === 'Pix'
                                          ? 'bg-[#E6F4F1] text-[#237A6B]'
                                          : 'bg-[#EEF2FA] text-[#4A72B2]'
                                  }`}
                              >
                                {tx.kind === 'invoice_payment'
                                    ? 'Quitação'
                                    : tx.kind === 'transfer'
                                        ? 'Transferência'
                                        : tx.method}
                              </span>
                                      {tx.kind === 'expense' && (
                                          <span className="rounded bg-neutral-100 px-1.5 py-0.5 font-medium text-neutral-600">
                                  {catMeta.label}
                                </span>
                                      )}
                                      <span>
                                {tx.date.split('-').slice(1).reverse().join('/')} · {tx.time}
                              </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="ml-2 flex shrink-0 items-center gap-2.5">
                          <span
                              className={`text-sm font-semibold ${
                                  tx.kind === 'expense' ? 'text-[#181A18]' : 'text-neutral-400'
                              }`}
                          >
                            {tx.kind === 'expense' ? `-${formatBRL(tx.amount)}` : formatBRL(tx.amount)}
                          </span>
                                  <button
                                      onClick={() => handleDeleteTransaction(tx.id)}
                                      className="text-neutral-300 hover:text-red-500"
                                      aria-label="Excluir"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>
                          );
                        })
                    )}
                  </div>
                </section>
              </>
          )}

          {activeTab === 'resumo' && (
              <div className="space-y-4">
                {/* Resumo Geral do Mês */}
                <section className="rounded-2xl bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#181A18]">
                      Resumo de {dateInfo.monthLabel}
                    </h2>
                    <span className="text-xs font-semibold text-[#2E6F40]">
                  {metrics.progressPercent.toFixed(0)}% do limite
                </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-[#F5F4F0] p-3.5">
                    <div>
                      <p className="text-[11px] text-neutral-500">Total gasto (3 bancos)</p>
                      <p className="mt-0.5 text-lg font-bold text-[#181A18]">
                        {formatBRL(metrics.totalSpent)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-neutral-500">Ainda disponível</p>
                      <p
                          className={`mt-0.5 text-lg font-bold ${
                              metrics.remainingBudget >= 0 ? 'text-[#2E6F40]' : 'text-[#D96B43]'
                          }`}
                      >
                        {formatBRL(metrics.remainingBudget)}
                      </p>
                    </div>
                  </div>
                </section>

                {/* Gastos por Categoria */}
                <section className="rounded-2xl bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                  <div className="mb-1 flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#181A18]">Onde você gastou mais</h3>
                    {selectedCategoryFilter && (
                        <button
                            onClick={() => setSelectedCategoryFilter(null)}
                            className="text-xs font-semibold text-[#2E6F40]"
                        >
                          Limpar filtro
                        </button>
                    )}
                  </div>
                  <p className="mb-4 text-xs text-neutral-500">
                    Toque em uma categoria para ver quais compras entraram nela.
                  </p>

                  <div className="space-y-4">
                    {metrics.categoryBreakdown.map((item) => {
                      const isSelected = selectedCategoryFilter === item.category;
                      return (
                          <div
                              key={item.category}
                              onClick={() =>
                                  setSelectedCategoryFilter(isSelected ? null : item.category)
                              }
                              className={`cursor-pointer rounded-xl p-2.5 transition ${
                                  isSelected ? 'bg-[#F5F4F0] ring-1 ring-[#2E6F40]' : 'hover:bg-neutral-50'
                              }`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2.5">
                                {renderCategoryIcon(item.category)}
                                <div>
                                  <p className="text-sm font-semibold text-[#181A18]">{item.label}</p>
                                  <p className="text-[11px] text-neutral-400">
                                    {item.shareOfSpent.toFixed(0)}% dos seus gastos
                                  </p>
                                </div>
                              </div>
                              <p className="text-sm font-bold text-[#181A18]">
                                {formatBRL(item.amount)}
                              </p>
                            </div>

                            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                              <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{
                                    width: `${Math.min(100, item.shareOfSpent)}%`,
                                    backgroundColor: item.color,
                                  }}
                              />
                            </div>
                          </div>
                      );
                    })}
                  </div>
                </section>

                {/* Lista filtrada quando uma categoria é clicada */}
                {selectedCategoryFilter && (
                    <section className="rounded-2xl bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                      <h3 className="mb-3 text-sm font-bold text-[#181A18]">
                        Lançamentos em {CATEGORY_META[selectedCategoryFilter].label}
                      </h3>
                      {filteredCategoryTransactions.length === 0 ? (
                          <p className="text-xs text-neutral-400">
                            Nenhum gasto nesta categoria neste mês.
                          </p>
                      ) : (
                          <div className="divide-y divide-neutral-100">
                            {filteredCategoryTransactions.map((tx) => (
                                <div key={tx.id} className="flex items-center justify-between py-2.5">
                                  <div>
                                    <p className="text-xs font-semibold text-[#181A18]">{tx.title}</p>
                                    <p className="text-[11px] text-neutral-400">
                                      {tx.method} · {tx.date.split('-').slice(1).reverse().join('/')}
                                    </p>
                                  </div>
                                  <span className="text-xs font-bold text-[#181A18]">
                          {formatBRL(tx.amount)}
                        </span>
                                </div>
                            ))}
                          </div>
                      )}
                    </section>
                )}
              </div>
          )}

          {activeTab === 'cartoes' && (
              <div className="space-y-4">
                <section className="space-y-4 rounded-2xl bg-white p-5">
                  <h2 className="text-base font-bold">Fatura Consolidada dos Cartões</h2>
                  <div className="rounded-xl bg-[#181A18] p-4 text-white">
                    <p className="text-xs text-neutral-400">Fatura atual em aberto</p>
                    <p className="mt-1 text-2xl font-bold">{formatBRL(metrics.currentInvoice)}</p>
                    <p className="mt-1 text-xs text-neutral-400">Vencimento: {config.invoiceDueDate}</p>
                  </div>
                  <button
                      onClick={() => {
                        setKind('invoice_payment');
                        setTitle('Pagamento de fatura');
                        setAmountInput(String(metrics.currentInvoice.toFixed(2)));
                        setIsModalOpen(true);
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2E6F40] py-3 text-sm font-semibold text-white"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Registrar quitação da fatura
                  </button>
                </section>

                {/* Seção Open Finance (Seus 3 Bancos) */}
                <section className="space-y-3 rounded-2xl bg-white p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Landmark className="h-4 w-4 text-[#2E6F40]" />
                      <h3 className="text-base font-bold text-[#181A18]">Meus Bancos Conectados</h3>
                    </div>
                    {connections.length > 0 && (
                        <button
                            onClick={() => handleSyncAllBanks()}
                            disabled={syncingBanks}
                            className="flex items-center gap-1 text-xs font-semibold text-[#2E6F40]"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${syncingBanks ? 'animate-spin' : ''}`} />
                          {syncingBanks ? 'Sincronizando...' : 'Atualizar agora'}
                        </button>
                    )}
                  </div>

                  <p className="text-xs text-neutral-500">
                    Conecte os seus bancos aqui. O Finago junta tudo em um só orçamento e ignora
                    transferências entre suas próprias contas.
                  </p>

                  {connections.length > 0 && (
                      <div className="divide-y divide-neutral-100 rounded-xl bg-[#F5F4F0] px-3">
                        {connections.map((conn) => (
                            <div key={conn.item_id} className="flex items-center justify-between py-2.5">
                              <div>
                                <p className="text-xs font-semibold text-[#181A18]">
                                  {conn.connector_name}
                                </p>
                                <p className="text-[11px] text-neutral-500">
                                  Status: {conn.status === 'UPDATED' ? 'Conectado' : conn.status}
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="h-2 w-2 rounded-full bg-[#2E6F40]" />
                                <button
                                    onClick={() => handleRemoveConnection(conn.item_id)}
                                    className="text-neutral-400 hover:text-red-500"
                                    aria-label="Remover conexão"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                        ))}
                      </div>
                  )}

                  <button
                      onClick={handleOpenPluggyConnect}
                      disabled={syncingBanks}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#2E6F40] py-2.5 text-sm font-semibold text-[#2E6F40] transition active:scale-[0.99]"
                  >
                    <Landmark className="h-4 w-4" />
                    {syncingBanks ? 'Preparando conexão...' : '+ Conectar banco via Open Finance'}
                  </button>
                </section>
              </div>
          )}

          {activeTab === 'perfil' && (
              <form onSubmit={handleSaveConfig} className="space-y-4 rounded-2xl bg-white p-5">
                <h2 className="text-base font-bold">Meu Limite e Configurações</h2>
                <div>
                  <label className="block text-xs font-medium text-neutral-500">Seu nome</label>
                  <input
                      type="text"
                      value={config.userName}
                      onChange={(e) => setConfig({ ...config, userName: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500">
                    Limite máximo de gastos no mês (R$)
                  </label>
                  <input
                      type="number"
                      value={config.monthlyBudget}
                      onChange={(e) =>
                          setConfig({ ...config, monthlyBudget: Number(e.target.value) || 0 })
                      }
                      className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm"
                  />
                  <p className="mt-1 text-[11px] text-neutral-400">
                    Esse é o teto geral somando todos os seus bancos conectados.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500">
                    Dia de vencimento da fatura principal
                  </label>
                  <input
                      type="text"
                      value={config.invoiceDueDate}
                      onChange={(e) => setConfig({ ...config, invoiceDueDate: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm"
                  />
                </div>
                <button
                    type="submit"
                    className="w-full rounded-xl bg-[#2E6F40] py-3 text-sm font-semibold text-white"
                >
                  Salvar limite na nuvem
                </button>
              </form>
          )}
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

        {/* BARRA DE NAVEGAÇÃO INFERIOR */}
        <nav className="fixed bottom-0 left-0 right-0 mx-auto flex max-w-md items-center justify-around border-t border-neutral-200/80 bg-[#F5F4F0]/95 px-4 pb-5 pt-2.5 backdrop-blur">
          <button
              onClick={() => setActiveTab('inicio')}
              className={`flex flex-col items-center gap-1 text-[11px] font-medium ${
                  activeTab === 'inicio' ? 'text-[#2E6F40]' : 'text-neutral-400'
              }`}
          >
            <Home className="h-5 w-5" />
            Início
          </button>

          <button
              onClick={() => setActiveTab('resumo')}
              className={`flex flex-col items-center gap-1 text-[11px] font-medium ${
                  activeTab === 'resumo' ? 'text-[#2E6F40]' : 'text-neutral-400'
              }`}
          >
            <BarChart2 className="h-5 w-5" />
            Resumo
          </button>

          <button
              onClick={() => {
                setKind('expense');
                setTitle('');
                setAmountInput('');
                setIsModalOpen(true);
              }}
              className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#2E6F40] text-white shadow-lg shadow-[#2E6F40]/30 transition active:scale-95"
              aria-label="Anotar um gasto no Finago"
          >
            <Plus className="h-7 w-7" />
          </button>

          <button
              onClick={() => setActiveTab('cartoes')}
              className={`flex flex-col items-center gap-1 text-[11px] font-medium ${
                  activeTab === 'cartoes' ? 'text-[#2E6F40]' : 'text-neutral-400'
              }`}
          >
            <CreditCard className="h-5 w-5" />
            Bancos
          </button>

          <button
              onClick={() => setActiveTab('perfil')}
              className={`flex flex-col items-center gap-1 text-[11px] font-medium ${
                  activeTab === 'perfil' ? 'text-[#2E6F40]' : 'text-neutral-400'
              }`}
          >
            <User className="h-5 w-5" />
            Perfil
          </button>
        </nav>

        {/* MODAL: ANOTAR GASTO / IMPORTAR EXTRATO */}
        {isModalOpen && (
            <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
              <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-xl">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#181A18]">Anotar lançamento</h3>
                  <button
                      onClick={() => setIsModalOpen(false)}
                      className="rounded-full p-1 text-neutral-400 hover:bg-neutral-100"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <form onSubmit={handleAddTransaction} className="space-y-3.5">
                  <div>
                    <label className="text-xs font-medium text-neutral-500">Tipo de registro</label>
                    <select
                        value={kind}
                        onChange={(e) => setKind(e.target.value as TransactionKind)}
                        className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm"
                    >
                      <option value="expense">Gasto (desconta do limite mensal)</option>
                      <option value="invoice_payment">Quitação de fatura (não duplica gasto)</option>
                      <option value="transfer">Transferência entre minhas contas</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-neutral-500">Descrição</label>
                    <input
                        type="text"
                        placeholder="Ex: iFood, Conta de Luz, Mercado..."
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm"
                        required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-neutral-500">Valor (R$)</label>
                      <input
                          type="text"
                          inputMode="decimal"
                          placeholder="0,00"
                          value={amountInput}
                          onChange={(e) => setAmountInput(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm"
                          required
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-neutral-500">Meio</label>
                      <select
                          value={method}
                          onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                          className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm"
                      >
                        <option value="Cartão">Cartão</option>
                        <option value="Pix">Pix</option>
                        <option value="Débito">Débito</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-neutral-500">Categoria</label>
                    <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as CategoryType)}
                        className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm"
                    >
                      <option value="food">Alimentação</option>
                      <option value="market">Mercado & Farmácia</option>
                      <option value="bills">Contas & Assinaturas</option>
                      <option value="transport">Transporte</option>
                      <option value="other">Outros & Produtos</option>
                    </select>
                  </div>

                  <button
                      type="submit"
                      className="w-full rounded-xl bg-[#2E6F40] py-3 text-sm font-semibold text-white transition active:scale-[0.99]"
                  >
                    Salvar no Finago
                  </button>
                </form>

                <div className="mt-4 border-t border-neutral-100 pt-3">
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-300 py-2.5 text-xs font-medium text-neutral-600 hover:bg-neutral-50">
                    <Upload className="h-4 w-4" />
                    Importar extrato CSV ou OFX do banco
                    <input
                        type="file"
                        accept=".csv,.ofx"
                        onChange={handleFileImport}
                        className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
        )}
      </div>
  );
}