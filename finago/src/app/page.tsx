'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import { Session } from '@supabase/supabase-js';
import { Home, BarChart2, Plus, CreditCard, User, RefreshCw } from 'lucide-react';
import {
  BankConnection,
  BudgetConfig,
  CategoryRule,
  CategorySubbudget,
  CategoryType,
  PaymentMethod,
  Transaction,
  TransactionKind,
} from '@/types/finance';
import { formatBRL, parseBankStatement } from '@/utils/parsers';
import {
  CATEGORY_META,
  computeFinanceMetrics,
  DateInfo,
  DEFAULT_CONFIG,
  getBrazilDateInfo,
  getCurrentTimeBR,
  getPreviousMonthPrefix,
  getTodayISO,
  INITIAL_DATE_INFO,
  normalizeForMatch,
} from '@/utils/financeHelpers';
import { getSupabaseBrowser } from '@/lib/supabase';
import {
  SPRING_SNAPPY,
  ToastContainer,
  ToastMessage,
} from '@/components/finago/VisualPrimitives';
import { HomeTab } from '@/components/finago/HomeTab';
import { SummaryTab } from '@/components/finago/SummaryTab';
import { BanksTab } from '@/components/finago/BanksTab';
import { ProfileTab } from '@/components/finago/ProfileTab';
import { AuthScreen } from '@/components/finago/AuthScreen';
import {
  AddTransactionModal,
  EditTransactionModal,
} from '@/components/finago/Modals';

const PluggyConnect = dynamic(
    () => import('react-pluggy-connect').then((mod) => mod.PluggyConnect),
    { ssr: false }
);

export default function FinagoApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeTab, setActiveTab] = useState<'inicio' | 'resumo' | 'cartoes' | 'perfil'>('inicio');
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [config, setConfig] = useState<BudgetConfig>(DEFAULT_CONFIG);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categoryRules, setCategoryRules] = useState<CategoryRule[]>([]);
  const [subbudgets, setSubbudgets] = useState<CategorySubbudget[]>([]);
  const [listFilter, setListFilter] = useState<'month' | 'today'>('month');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<CategoryType | null>(null);
  const [expandedCardKey, setExpandedCardKey] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [syncing, setSyncing] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [dateInfo, setDateInfo] = useState<DateInfo>(INITIAL_DATE_INFO);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [profileSection, setProfileSection] = useState<
      'menu' | 'banks' | 'rules' | 'limits' | 'account'
  >('menu');

  // Open Finance (Pluggy)
  const [connectToken, setConnectToken] = useState<string | null>(null);
  const [connections, setConnections] = useState<BankConnection[]>([]);
  const [syncingBanks, setSyncingBanks] = useState(false);

  // Formulário de lançamento
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('Crédito');
  const [kind, setKind] = useState<TransactionKind>('expense');
  const [category, setCategory] = useState<CategoryType>('food');
  const [selectedBankLabel, setSelectedBankLabel] = useState<string>('');

  const toastTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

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

  const getValidAccessToken = useCallback(
      async (forceRefresh = false): Promise<string | null> => {
        const supabase = getSupabaseBrowser();

        if (!forceRefresh) {
          const { data } = await supabase.auth.getSession();
          const current = data.session;
          if (current?.access_token) {
            const nowSec = Math.floor(Date.now() / 1000);
            const expiresAt = current.expires_at ?? nowSec + 300;
            if (expiresAt - nowSec > 60) {
              return current.access_token;
            }
          }
        }

        const { data: refreshed, error } = await supabase.auth.refreshSession();
        if (!error && refreshed.session?.access_token) {
          setSession(refreshed.session);
          return refreshed.session.access_token;
        }

        return null;
      },
      []
  );

  const authorizedFetch = useCallback(
      async (url: string, init?: RequestInit): Promise<Response> => {
        let token = await getValidAccessToken(false);

        const makeRequest = (bearer: string | null) => {
          const headers = new Headers(init?.headers || {});
          if (bearer) {
            headers.set('Authorization', `Bearer ${bearer}`);
          }
          return fetch(url, { ...init, headers });
        };

        let res = await makeRequest(token);

        if (res.status === 401) {
          token = await getValidAccessToken(true);
          if (token) {
            res = await makeRequest(token);
          }
        }

        return res;
      },
      [getValidAccessToken]
  );

  useEffect(() => {
    const supabase = getSupabaseBrowser();

    supabase.auth.getSession().then(async ({ data }) => {
      const active = data.session ?? null;
      if (active) {
        const nowSec = Math.floor(Date.now() / 1000);
        if ((active.expires_at ?? nowSec + 300) - nowSec <= 60) {
          const { data: refreshed } = await supabase.auth.refreshSession();
          setSession(refreshed.session ?? null);
        } else {
          setSession(active);
        }
      } else {
        setSession(null);
      }
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
      setAuthReady(true);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const syncFromCloud = useCallback(async () => {
    setSyncing(true);
    try {
      const [txRes, cfgRes, connRes, rulesRes, subRes] = await Promise.all([
        authorizedFetch('/api/transactions'),
        authorizedFetch('/api/config'),
        authorizedFetch('/api/open-finance/sync?onlyList=1'),
        authorizedFetch('/api/category-rules'),
        authorizedFetch('/api/category-subbudgets'),
      ]);

      if (
          txRes.status === 401 &&
          cfgRes.status === 401 &&
          connRes.status === 401
      ) {
        const supabase = getSupabaseBrowser();
        await supabase.auth.signOut();
        setSession(null);
        pushToast('Sessão expirada', 'Entre novamente com seu e-mail e senha.', 'info');
        return;
      }

      if (txRes.ok) {
        const txData = await txRes.json();
        setTransactions(txData.transactions || []);
      }
      if (cfgRes.ok) {
        const cfgData = await cfgRes.json();
        if (cfgData.config) {
          const userId = session?.user?.id;
          const avatarKey = userId ? `finago_avatar_${userId}` : '';
          const localAvatar =
              typeof window !== 'undefined' && avatarKey
                  ? window.localStorage.getItem(avatarKey) || undefined
                  : undefined;
          setConfig({
            ...DEFAULT_CONFIG,
            ...cfgData.config,
            avatarUrl: cfgData.config.avatarUrl || localAvatar,
          });
        }
      }
      if (connRes.ok) {
        const connData = await connRes.json();
        setConnections(connData.connections || []);
      }
      if (rulesRes.ok) {
        const rulesData = await rulesRes.json();
        setCategoryRules(rulesData.rules || []);
      }
      if (subRes.ok) {
        const subData = await subRes.json();
        setSubbudgets(subData.subbudgets || []);
      }
    } catch {
      // Mantém estado atual offline
    } finally {
      setSyncing(false);
    }
  }, [authorizedFetch, session?.user?.id, pushToast]);

  useEffect(() => {
    const refreshClock = () => {
      const info = getBrazilDateInfo(new Date(), selectedMonth || undefined);
      setDateInfo(info);
      if (!selectedMonth && info.currentMonthPrefix) {
        setSelectedMonth(info.currentMonthPrefix);
      }
    };
    refreshClock();

    const interval = setInterval(refreshClock, 30_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshClock();
        if (session) syncFromCloud();
      }
    };
    window.addEventListener('focus', refreshClock);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', refreshClock);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [session, syncFromCloud, selectedMonth]);

  useEffect(() => {
    if (session) {
      syncFromCloud();
    }
  }, [session, syncFromCloud]);

  const metrics = useMemo(
      () => computeFinanceMetrics(transactions, config, dateInfo || INITIAL_DATE_INFO, connections, subbudgets),
      [transactions, config, dateInfo, connections, subbudgets]
  );

  async function handleSignOut() {
    const supabase = getSupabaseBrowser();
    await supabase.auth.signOut();
    setSession(null);
    setTransactions([]);
    setConnections([]);
    setCategoryRules([]);
    setSubbudgets([]);
    setConfig(DEFAULT_CONFIG);
    setActiveTab('inicio');
  }

  async function handleOpenPluggyConnect(existingItemId?: string) {
    setSyncingBanks(true);
    try {
      const res = await authorizedFetch('/api/open-finance/connect-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(existingItemId ? { itemId: existingItemId } : {}),
      });
      const data = await res.json();
      if (res.ok && data.accessToken) {
        setConnectToken(data.accessToken);
      } else {
        pushToast(
            'Falha ao iniciar Open Finance',
            data.error || 'Tente sair e entrar novamente na sua conta.',
            'error'
        );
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
      const res = await authorizedFetch('/api/open-finance/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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

  async function handleSaveManualOpenAmount(
      itemId: string,
      accountId: string,
      amount: number | null
  ) {
    const res = await authorizedFetch('/api/open-finance/sync', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId, accountId, manualOpenAmount: amount }),
    });
    const data = await res.json();
    if (res.ok && data.connections) {
      setConnections(data.connections);
      pushToast(
          amount ? 'Valor em aberto atualizado' : 'Ajuste removido',
          amount ? `Fatura em aberto definida para ${formatBRL(amount)}` : undefined,
          'success'
      );
    }
  }

  async function handleRemoveConnection(itemId: string, name: string) {
    setConnections((prev) => prev.filter((c) => c.item_id !== itemId));
    await authorizedFetch(`/api/open-finance/sync?itemId=${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
    });
    pushToast('Conexão removida', `${name} foi desconectado do Finago.`, 'info');
  }

  async function handleAddTransaction(e: React.FormEvent) {
    e.preventDefault();
    const parsedAmount = parseFloat(amountInput.replace(',', '.'));
    if (!title.trim() || isNaN(parsedAmount) || parsedAmount <= 0) return;

    const matchedCard = metrics.bankCardsOnly.find(
        (b) => b.bankName.toLowerCase() === selectedBankLabel.toLowerCase()
    );

    const todayISO = dateInfo.todayISO || getTodayISO();
    const txDate =
        dateInfo.monthPrefix && !todayISO.startsWith(dateInfo.monthPrefix)
            ? `${dateInfo.monthPrefix}-01`
            : todayISO;
    const isFutureForecast = txDate > todayISO;

    const newTx: Transaction = {
      id: `finago-${Date.now()}`,
      title: title.trim(),
      amount: parsedAmount,
      method,
      kind,
      category,
      date: txDate,
      time: getCurrentTimeBR(),
      bankName: selectedBankLabel || undefined,
      itemId: matchedCard ? matchedCard.itemId : undefined,
      accountType: method === 'Crédito' ? 'CREDIT' : 'CHECKING',
      isFutureForecast,
    };

    setTransactions((prev) => [newTx, ...prev]);
    setTitle('');
    setAmountInput('');
    setKind('expense');
    setIsModalOpen(false);

    await authorizedFetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newTx),
    });

    pushToast(
        'Lançamento registrado',
        `${newTx.title} · ${formatBRL(newTx.amount)}${selectedBankLabel ? ` (${selectedBankLabel})` : ''}`,
        'success'
    );
  }

  async function handleUpdateTransactionCategory(
      tx: Transaction,
      newCategory: CategoryType,
      ruleKeyword?: string
  ) {
    const normKw = ruleKeyword ? normalizeForMatch(ruleKeyword) : '';

    setTransactions((prev) =>
        prev.map((item) => {
          if (item.id === tx.id) return { ...item, category: newCategory };
          if (normKw && normalizeForMatch(item.title).includes(normKw)) {
            return { ...item, category: newCategory };
          }
          return item;
        })
    );
    setEditingTx(null);

    await authorizedFetch('/api/transactions', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: tx.id, category: newCategory }),
    });

    if (normKw.length >= 2) {
      const ruleRes = await authorizedFetch('/api/category-rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyword: normKw, category: newCategory }),
      });
      if (ruleRes.ok) {
        const ruleData = await ruleRes.json();
        if (ruleData.rules) setCategoryRules(ruleData.rules);
        pushToast(
            `Regra salva: "${normKw}"`,
            `Sempre classificado em ${CATEGORY_META[newCategory].label}`,
            'success'
        );
        return;
      }
    }

    pushToast('Categoria atualizada', `${tx.title} atualizado`, 'success');
  }

  async function handleDeleteCategoryRule(id: string, keyword: string) {
    setCategoryRules((prev) => prev.filter((r) => r.id !== id));
    await authorizedFetch(`/api/category-rules?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    pushToast('Regra removida', `"${keyword}" excluída`, 'info');
  }

  async function handleSaveSubbudget(cat: CategoryType, limitAmount: number) {
    const comp = dateInfo.monthPrefix || dateInfo.currentMonthPrefix;
    const res = await authorizedFetch('/api/category-subbudgets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ competencia: comp, category: cat, limitAmount }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast('Erro ao salvar subteto', data.error || 'Tente novamente.', 'error');
      return;
    }
    if (Array.isArray(data.subbudgets)) {
      setSubbudgets(data.subbudgets);
    } else {
      setSubbudgets((prev) => {
        const filtered = prev.filter((s) => !(s.competencia === comp && s.category === cat));
        return [...filtered, { competencia: comp, category: cat, limitAmount }];
      });
    }
    pushToast(
        `Subteto de ${CATEGORY_META[cat].label}`,
        `${formatBRL(limitAmount)} em ${dateInfo.monthLabel} ${dateInfo.yearLabel}`,
        'success'
    );
  }

  async function handleDeleteSubbudget(cat: CategoryType) {
    const comp = dateInfo.monthPrefix || dateInfo.currentMonthPrefix;
    setSubbudgets((prev) => prev.filter((s) => !(s.competencia === comp && s.category === cat)));
    const res = await authorizedFetch(
        `/api/category-subbudgets?competencia=${encodeURIComponent(comp)}&category=${encodeURIComponent(cat)}`,
        { method: 'DELETE' }
    );
    const data = await res.json().catch(() => ({}));
    if (Array.isArray(data.subbudgets)) {
      setSubbudgets(data.subbudgets);
    }
    pushToast('Subteto removido', `${CATEGORY_META[cat].label} sem limite específico`, 'info');
  }

  async function handleCopyPreviousSubbudgets() {
    const targetComp = dateInfo.monthPrefix || dateInfo.currentMonthPrefix;
    const prevComp = getPreviousMonthPrefix(targetComp);
    const prevItems = subbudgets.filter((s) => s.competencia === prevComp && s.limitAmount > 0);
    const existingTargetCats = new Set(
        subbudgets.filter((s) => s.competencia === targetComp).map((s) => s.category)
    );

    const toCopy = prevItems.filter((s) => !existingTargetCats.has(s.category));
    if (toCopy.length === 0) {
      pushToast('Nada para copiar', 'Todos os subtetos do mês anterior já existem neste mês.', 'info');
      return;
    }

    for (const item of toCopy) {
      await authorizedFetch('/api/category-subbudgets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          competencia: targetComp,
          category: item.category,
          limitAmount: item.limitAmount,
        }),
      });
    }

    const res = await authorizedFetch('/api/category-subbudgets');
    if (res.ok) {
      const subData = await res.json();
      setSubbudgets(subData.subbudgets || []);
    }

    pushToast(
        'Subtetos copiados',
        `${toCopy.length} limite(s) copiado(s) de ${prevComp}`,
        'success'
    );
  }

  function handleCopyWebhookUrl() {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}/api/open-finance/webhook`;
    navigator.clipboard?.writeText(url);
    pushToast('URL do Webhook copiada', url, 'success');
  }

  async function handleDeleteTransaction(id: string) {
    const removed = transactions.find((t) => t.id === id);
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    if (editingTx?.id === id) setEditingTx(null);

    await authorizedFetch(`/api/transactions?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });

    pushToast('Lançamento excluído', removed?.title, 'info');
  }

  async function persistConfig(
      nextConfig: BudgetConfig,
      feedbackTitle: string,
      feedbackSub?: string,
      targetCompetencia?: string
  ) {
    setSavingConfig(true);
    try {
      const comp = targetCompetencia || dateInfo.monthPrefix || dateInfo.currentMonthPrefix;
      const res = await authorizedFetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...nextConfig,
          targetCompetencia: comp,
        }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data?.budgetHistory) {
          setConfig((prev) => ({ ...prev, budgetHistory: data.budgetHistory }));
        }
      }
      pushToast(feedbackTitle, feedbackSub, 'success');
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    const targetComp = dateInfo.monthPrefix || dateInfo.currentMonthPrefix;
    const updatedHistory: Record<string, number> = {
      ...(config.budgetHistory || {}),
      [targetComp]: Number(config.monthlyBudget ?? DEFAULT_CONFIG.monthlyBudget),
    };
    const nextCfg: BudgetConfig = {
      ...config,
      budgetHistory: updatedHistory,
    };
    setConfig(nextCfg);
    setProfileSection('menu');
    await persistConfig(
        nextCfg,
        'Configurações salvas',
        `${nextCfg.userName} · Teto de ${formatBRL(nextCfg.monthlyBudget, false)} (${targetComp})`,
        targetComp
    );
  }

  async function handleUpdateAvatar(avatarUrl: string | undefined) {
    const nextConfig: BudgetConfig = { ...config, avatarUrl };
    setConfig(nextConfig);
    if (typeof window !== 'undefined' && session?.user?.id) {
      const avatarKey = `finago_avatar_${session.user.id}`;
      if (avatarUrl) {
        window.localStorage.setItem(avatarKey, avatarUrl);
      } else {
        window.localStorage.removeItem(avatarKey);
      }
    }
    await persistConfig(
        nextConfig,
        avatarUrl ? 'Foto de perfil atualizada' : 'Foto de perfil removida'
    );
  }

  function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = String(event.target?.result || '');
      const imported = parseBankStatement(content, file.name);
      if (imported.length > 0) {
        setIsModalOpen(false);
        await authorizedFetch('/api/transactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(imported),
        });
        await syncFromCloud();
        pushToast('Extrato importado', `${imported.length} lançamentos salvos na nuvem.`, 'success');
      } else {
        pushToast('Arquivo não reconhecido', 'Envie um extrato válido em formato CSV ou OFX.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  if (!authReady) {
    return (
        <div className="mx-auto flex min-h-screen max-w-md items-center justify-center bg-[#0B0E0C] text-[#9CA8A0]">
          <div className="flex items-center gap-2.5 text-sm font-medium">
            <RefreshCw className="h-4 w-4 animate-spin text-[#22C55E]" />
            Carregando Finago...
          </div>
        </div>
    );
  }

  if (!session) {
    return <AuthScreen onAuthenticated={syncFromCloud} />;
  }

  const selectableBankNames = Array.from(
      new Set(metrics.bankCardsOnly.map((b) => b.bankName))
  );

  return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-between bg-[#0B0E0C] pb-32 text-[#F5F7F5]">
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />

        <main className="px-5 pt-7">
          {activeTab !== 'perfil' && (
              <header className="mb-4 flex items-center justify-between">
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
                      className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-[#22C55E]/30 bg-gradient-to-b from-[#1F2A23] to-[#131815] text-sm font-bold text-[#F5F7F5] shadow-inner"
                      aria-label="Perfil"
                  >
                    {config.avatarUrl ? (
                        <img
                            src={config.avatarUrl}
                            alt={config.userName}
                            className="h-full w-full object-cover"
                        />
                    ) : (
                        config.userName.charAt(0).toUpperCase()
                    )}
                  </motion.button>
                </div>
              </header>
          )}

          <AnimatePresence mode="wait">
            {activeTab === 'inicio' && (
                <HomeTab
                    config={config}
                    dateInfo={dateInfo}
                    metrics={metrics}
                    syncing={syncing}
                    listFilter={listFilter}
                    setListFilter={setListFilter}
                    onSelectMonth={setSelectedMonth}
                    onOpenLimits={() => {
                      setProfileSection('limits');
                      setActiveTab('perfil');
                    }}
                    onOpenResumo={() => setActiveTab('resumo')}
                    onOpenCartoes={() => setActiveTab('cartoes')}
                    onSelectTx={(tx) => setEditingTx(tx)}
                    onDeleteTx={handleDeleteTransaction}
                />
            )}

            {activeTab === 'resumo' && (
                <SummaryTab
                    dateInfo={dateInfo}
                    metrics={metrics}
                    subbudgets={subbudgets}
                    selectedCategoryFilter={selectedCategoryFilter}
                    setSelectedCategoryFilter={setSelectedCategoryFilter}
                    onSelectMonth={setSelectedMonth}
                    onSelectTx={(tx) => setEditingTx(tx)}
                    onSaveSubbudget={handleSaveSubbudget}
                    onDeleteSubbudget={handleDeleteSubbudget}
                    onCopyPreviousSubbudgets={handleCopyPreviousSubbudgets}
                />
            )}

            {activeTab === 'cartoes' && (
                <BanksTab
                    dateInfo={dateInfo}
                    metrics={metrics}
                    syncingBanks={syncingBanks}
                    expandedCardKey={expandedCardKey}
                    setExpandedCardKey={setExpandedCardKey}
                    onSelectMonth={setSelectedMonth}
                    onSyncAll={() => handleSyncAllBanks()}
                    onOpenQuitacao={(bankName, amount) => {
                      setKind('invoice_payment');
                      setTitle(bankName ? `Pagamento fatura ${bankName}` : 'Pagamento de fatura');
                      setSelectedBankLabel(bankName);
                      setAmountInput(String(amount.toFixed(2)));
                      setIsModalOpen(true);
                    }}
                    onSaveManualOpenAmount={handleSaveManualOpenAmount}
                />
            )}

            {activeTab === 'perfil' && (
                <ProfileTab
                    userEmail={session.user.email || ''}
                    config={config}
                    setConfig={setConfig}
                    connections={connections}
                    categoryRules={categoryRules}
                    activeBanksCount={metrics.activeBanksCount}
                    profileSection={profileSection}
                    setProfileSection={setProfileSection}
                    savingConfig={savingConfig}
                    syncingBanks={syncingBanks}
                    onSaveConfig={handleSaveConfig}
                    onUpdateAvatar={handleUpdateAvatar}
                    onOpenPluggyConnect={handleOpenPluggyConnect}
                    onSyncAllBanks={handleSyncAllBanks}
                    onRemoveConnection={handleRemoveConnection}
                    onDeleteCategoryRule={handleDeleteCategoryRule}
                    onCopyWebhookUrl={handleCopyWebhookUrl}
                    onFileImport={handleFileImport}
                    onSyncCloud={syncFromCloud}
                    onSignOut={handleSignOut}
                />
            )}
          </AnimatePresence>
        </main>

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
                onError={() => setConnectToken(null)}
                onClose={() => setConnectToken(null)}
            />
        )}

        {/* BARRA DE NAVEGAÇÃO FLUTUANTE */}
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

        <AddTransactionModal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            onSubmit={handleAddTransaction}
            onFileImport={handleFileImport}
            selectableBankNames={selectableBankNames}
            categoryRules={categoryRules}
            kind={kind}
            setKind={setKind}
            selectedBankLabel={selectedBankLabel}
            setSelectedBankLabel={setSelectedBankLabel}
            title={title}
            setTitle={setTitle}
            amountInput={amountInput}
            setAmountInput={setAmountInput}
            method={method}
            setMethod={setMethod}
            category={category}
            setCategory={setCategory}
        />

        <EditTransactionModal
            tx={editingTx}
            onClose={() => setEditingTx(null)}
            onUpdateCategory={handleUpdateTransactionCategory}
            onDelete={handleDeleteTransaction}
        />
      </div>
  );
}
