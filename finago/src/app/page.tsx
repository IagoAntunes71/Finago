'use client';

import React, { useEffect, useMemo, useState } from 'react';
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
  Upload,
  X,
  CheckCircle2,
} from 'lucide-react';
import {
  BudgetConfig,
  CategoryType,
  PaymentMethod,
  Transaction,
  TransactionKind,
} from '@/types/finance';
import { formatBRL, parseBankStatement } from '@/utils/parsers';

const STORAGE_KEY_TX = 'finago_transactions_v1';
const STORAGE_KEY_CFG = 'finago_config_v1';

const DEFAULT_CONFIG: BudgetConfig = {
  userName: 'Lucas',
  monthlyBudget: 3250,
  invoiceDueDate: '5/12',
  initialInvoiceAmount: 1054.6,
};

interface DateInfo {
  todayISO: string;
  lastDayLabel: string;
  remainingDays: number;
  formattedHeaderDate: string;
  greeting: string;
}

const INITIAL_DATE_INFO: DateInfo = {
  todayISO: '',
  lastDayLabel: '--/--',
  remainingDays: 1,
  formattedHeaderDate: '',
  greeting: 'Olá',
};

function getTodayISO() {
  return new Date().toISOString().split('T')[0];
}

function getInitialTransactions(today: string): Transaction[] {
  return [
    {
      id: 'finago-1',
      title: 'iFood · Madero',
      amount: 54.9,
      method: 'Cartão',
      kind: 'expense',
      category: 'food',
      date: today,
      time: '20:12',
    },
    {
      id: 'finago-2',
      title: 'Uber',
      amount: 19.5,
      method: 'Cartão',
      kind: 'expense',
      category: 'transport',
      date: today,
      time: '18:40',
    },
    {
      id: 'finago-3',
      title: 'Padaria Santa Clara',
      amount: 13.0,
      method: 'Pix',
      kind: 'expense',
      category: 'market',
      date: today,
      time: '08:05',
    },
    {
      id: 'finago-4',
      title: 'Gastos anteriores do mês',
      amount: 1926.2,
      method: 'Cartão',
      kind: 'expense',
      category: 'other',
      date: '2026-12-01',
      time: '10:00',
    },
  ];
}

export default function FinagoApp() {
  const [activeTab, setActiveTab] = useState<'inicio' | 'resumo' | 'cartoes' | 'perfil'>('inicio');
  const [config, setConfig] = useState<BudgetConfig>(DEFAULT_CONFIG);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [showAllTransactions, setShowAllTransactions] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [dateInfo, setDateInfo] = useState<DateInfo>(INITIAL_DATE_INFO);

  // Estados do formulário "+ Anotar um gasto"
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('Cartão');
  const [kind, setKind] = useState<TransactionKind>('expense');
  const [category, setCategory] = useState<CategoryType>('food');

  // Calcula data atual e carrega dados locais apenas no cliente
  useEffect(() => {
    const now = new Date();
    const todayISO = getTodayISO();
    const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const remainingDays = Math.max(1, lastDayOfMonth - now.getDate() + 1);
    const monthNumber = String(now.getMonth() + 1).padStart(2, '0');

    const weekday = now.toLocaleDateString('pt-BR', { weekday: 'long' });
    const dayAndMonth = now.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
    const formattedHeaderDate = `${weekday.charAt(0).toUpperCase() + weekday.slice(1)}, ${dayAndMonth}`;

    const hour = now.getHours();
    const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';

    setDateInfo({
      todayISO,
      lastDayLabel: `${lastDayOfMonth}/${monthNumber}`,
      remainingDays,
      formattedHeaderDate,
      greeting,
    });

    const savedTx = localStorage.getItem(STORAGE_KEY_TX);
    const savedCfg = localStorage.getItem(STORAGE_KEY_CFG);
    if (savedCfg) setConfig(JSON.parse(savedCfg));
    if (savedTx) {
      setTransactions(JSON.parse(savedTx));
    } else {
      setTransactions(getInitialTransactions(todayISO));
    }
    setLoaded(true);
  }, []);

  // Persistir dados locais do Finago
  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(STORAGE_KEY_TX, JSON.stringify(transactions));
    localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(config));
  }, [transactions, config, loaded]);

  // Métricas consolidadas do Finago (sem duplicidade de fatura ou transferências)
  const metrics = useMemo(() => {
    const totalSpent = transactions
        .filter((t) => t.kind === 'expense')
        .reduce((acc, t) => acc + t.amount, 0);

    const remainingBudget = config.monthlyBudget - totalSpent;
    const dailyAllowance = Math.max(0, remainingBudget / dateInfo.remainingDays);
    const progressPercent = Math.min(100, Math.max(0, (totalSpent / config.monthlyBudget) * 100));

    const todayExpenses = transactions.filter(
        (t) => t.date === dateInfo.todayISO && t.kind === 'expense'
    );
    const spentToday = todayExpenses.reduce((acc, t) => acc + t.amount, 0);

    const cardCharges = transactions
        .filter((t) => t.kind === 'expense' && t.method === 'Cartão')
        .reduce((acc, t) => acc + t.amount, 0);
    const invoicePayments = transactions
        .filter((t) => t.kind === 'invoice_payment')
        .reduce((acc, t) => acc + t.amount, 0);

    const currentInvoice = Math.max(0, config.initialInvoiceAmount + cardCharges - invoicePayments);

    return {
      totalSpent,
      remainingBudget,
      dailyAllowance,
      progressPercent,
      todayExpenses,
      spentToday,
      currentInvoice,
    };
  }, [transactions, config, dateInfo]);

  function handleAddTransaction(e: React.FormEvent) {
    e.preventDefault();
    const parsedAmount = parseFloat(amountInput.replace(',', '.'));
    if (!title.trim() || isNaN(parsedAmount) || parsedAmount <= 0) return;

    const now = new Date();
    const timeStr = now.toTimeString().slice(0, 5);

    const newTx: Transaction = {
      id: `finago-${Date.now()}`,
      title: title.trim(),
      amount: parsedAmount,
      method,
      kind,
      category,
      date: dateInfo.todayISO || getTodayISO(),
      time: timeStr,
    };

    setTransactions((prev) => [newTx, ...prev]);
    setTitle('');
    setAmountInput('');
    setKind('expense');
    setIsModalOpen(false);
  }

  function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = String(event.target?.result || '');
      const imported = parseBankStatement(content, file.name);
      if (imported.length > 0) {
        setTransactions((prev) => [...imported, ...prev]);
        alert(`Finago: ${imported.length} lançamentos importados com sucesso!`);
        setIsModalOpen(false);
      } else {
        alert('Não foi possível identificar lançamentos neste arquivo CSV/OFX.');
      }
    };
    reader.readAsText(file);
  }

  function renderCategoryIcon(cat: CategoryType) {
    switch (cat) {
      case 'food':
        return (
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FCEEE9] text-[#D96B43]">
              <Utensils className="h-5 w-5" />
            </div>
        );
      case 'transport':
        return (
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF1FA] text-[#4A72B2]">
              <Car className="h-5 w-5" />
            </div>
        );
      case 'market':
        return (
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F5EC] text-[#2E6F40]">
              <ShoppingCart className="h-5 w-5" />
            </div>
        );
      default:
        return (
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600">
              <Receipt className="h-5 w-5" />
            </div>
        );
    }
  }

  const displayedList = showAllTransactions
      ? transactions
      : transactions.filter((t) => t.date === dateInfo.todayISO);

  return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-between pb-24">
        {/* CONTEÚDO PRINCIPAL */}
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
            <button
                onClick={() => setActiveTab('perfil')}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E5E3DC] text-sm font-semibold text-neutral-700"
                aria-label="Perfil"
            >
              {config.userName.charAt(0).toUpperCase()}
            </button>
          </header>

          {activeTab === 'inicio' && (
              <>
                {/* Card Principal Escuro: Ainda dá para gastar */}
                <section className="mb-4 rounded-3xl bg-[#181A18] p-5 text-white shadow-sm">
                  <p className="text-xs text-neutral-400">
                    Ainda dá para gastar até {dateInfo.lastDayLabel}
                  </p>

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

                  {/* Barra de Progresso */}
                  <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-neutral-700">
                    <div
                        className="h-full rounded-full bg-[#E5E3DC] transition-all duration-300"
                        style={{ width: `${metrics.progressPercent}%` }}
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] text-neutral-400">
                    <span>Gasto {formatBRL(metrics.totalSpent)}</span>
                    <span>Orçamento {formatBRL(config.monthlyBudget, false)}</span>
                  </div>
                </section>

                {/* Dois Cards Secundários: Gasto hoje & Fatura do cartão */}
                <section className="mb-6 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-500">
                      <span className="h-2 w-2 rounded-full bg-[#D96B43]" />
                      Gasto hoje
                    </div>
                    <p className="mt-1.5 text-xl font-bold text-[#181A18]">
                      {formatBRL(metrics.spentToday)}
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-400">
                      {metrics.todayExpenses.length}{' '}
                      {metrics.todayExpenses.length === 1 ? 'compra' : 'compras'}
                    </p>
                  </div>

                  <div
                      onClick={() => setActiveTab('cartoes')}
                      className="cursor-pointer rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-500">
                      <span className="h-2 w-2 rounded-full bg-[#4A72B2]" />
                      Fatura do cartão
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
                      {showAllTransactions ? 'Todos os lançamentos' : 'Hoje'}
                    </h2>
                    <button
                        onClick={() => setShowAllTransactions(!showAllTransactions)}
                        className="text-xs font-semibold text-[#2E6F40]"
                    >
                      {showAllTransactions ? 'Ver só hoje' : 'Ver tudo'}
                    </button>
                  </div>

                  <div className="divide-y divide-neutral-100 rounded-2xl bg-white px-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                    {displayedList.length === 0 ? (
                        <p className="py-6 text-center text-sm text-neutral-400">
                          Nenhum gasto registrado hoje.
                        </p>
                    ) : (
                        displayedList.map((tx) => (
                            <div key={tx.id} className="flex items-center justify-between py-3.5">
                              <div className="flex items-center gap-3">
                                {renderCategoryIcon(tx.category)}
                                <div>
                                  <p className="text-sm font-semibold text-[#181A18]">{tx.title}</p>
                                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-neutral-400">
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
                                    <span>{tx.time}</span>
                                  </div>
                                </div>
                              </div>

                              <span
                                  className={`text-sm font-semibold ${
                                      tx.kind === 'expense' ? 'text-[#181A18]' : 'text-neutral-400'
                                  }`}
                              >
                        {tx.kind === 'expense' ? `-${formatBRL(tx.amount)}` : formatBRL(tx.amount)}
                      </span>
                            </div>
                        ))
                    )}
                  </div>
                </section>
              </>
          )}

          {activeTab === 'resumo' && (
              <section className="space-y-4 rounded-2xl bg-white p-5">
                <h2 className="text-base font-bold">Resumo do Orçamento — Finago</h2>
                <p className="text-sm text-neutral-600">
                  Você já utilizou <strong>{metrics.progressPercent.toFixed(0)}%</strong> do seu
                  orçamento mensal de <strong>{formatBRL(config.monthlyBudget)}</strong>.
                </p>
                <div className="rounded-xl bg-[#F5F4F0] p-3 text-xs text-neutral-600">
                  <p className="font-semibold text-[#181A18]">Regras de consistência do Finago:</p>
                  <p className="mt-1">
                    • Compras no cartão entram uma única vez no orçamento.
                    <br />• Pagamentos de fatura abatem o cartão sem duplicar despesa.
                    <br />• Transferências entre contas próprias são ignoradas no total gasto.
                  </p>
                </div>
              </section>
          )}

          {activeTab === 'cartoes' && (
              <section className="space-y-4 rounded-2xl bg-white p-5">
                <h2 className="text-base font-bold">Cartão de Crédito</h2>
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
          )}

          {activeTab === 'perfil' && (
              <section className="space-y-4 rounded-2xl bg-white p-5">
                <h2 className="text-base font-bold">Configurações do Finago</h2>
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
                    Orçamento mensal (R$)
                  </label>
                  <input
                      type="number"
                      value={config.monthlyBudget}
                      onChange={(e) =>
                          setConfig({ ...config, monthlyBudget: Number(e.target.value) || 0 })
                      }
                      className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm"
                  />
                </div>
              </section>
          )}
        </main>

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
            Cartões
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
                      <option value="expense">Gasto (desconta do orçamento)</option>
                      <option value="invoice_payment">Quitação de fatura (não duplica gasto)</option>
                      <option value="transfer">Transferência entre minhas contas</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-neutral-500">Descrição</label>
                    <input
                        type="text"
                        placeholder="Ex: Padaria, Uber, Mercado..."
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
                      <option value="food">Alimentação / Restaurante</option>
                      <option value="transport">Transporte</option>
                      <option value="market">Mercado / Padaria</option>
                      <option value="other">Outros</option>
                    </select>
                  </div>

                  <button
                      type="submit"
                      className="w-full rounded-xl bg-[#2E6F40] py-3 text-sm font-semibold text-white transition active:scale-[0.99]"
                  >
                    Salvar no Finago
                  </button>
                </form>

                {/* Importação rápida de CSV / OFX */}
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