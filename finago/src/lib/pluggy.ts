import { SupabaseClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/supabase';
import {
  BankConnection,
  BankCreditCard,
  CategoryType,
  PastPaidBillSummary,
  PaymentMethod,
  TransactionKind,
} from '@/types/finance';
import {
  hasInstallmentPattern,
  matchUserCategoryRule,
} from '@/utils/financeHelpers';

const PLUGGY_BASE_URL = 'https://api.pluggy.ai';
const MAX_PAGINATION_PAGES = 40;

export type { BankConnection };

interface PluggyRawAccount {
  id: string;
  type?: string;
  subtype?: string;
  name?: string;
  marketingName?: string | null;
  balance?: number;
  creditData?: {
    level?: string | null;
    brand?: string | null;
    balanceCloseDate?: string | null;
    balanceDueDate?: string | null;
    availableCreditLimit?: number | null;
    creditLimit?: number | null;
  } | null;
}

interface PluggyRawBill {
  id: string;
  dueDate?: string | null;
  totalAmount?: number | null;
  state?: string | null;
}

interface PluggyRawTransaction {
  id: string;
  amount?: number;
  date?: string;
  description?: string;
  type?: string;
  status?: string;
  operationType?: string;
  creditCardMetadata?: {
    billId?: string | null;
    billForecastDate?: string | null;
    billPostDate?: string | null;
    installmentNumber?: number | null;
    totalInstallments?: number | null;
  } | null;
}

function normalizeText(text: string): string {
  return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
}

function subtractOneMonthISO(isoDate: string): string {
  const [yStr, mStr, dStr] = isoDate.slice(0, 10).split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 2; // 0-indexed previous month, handles Jan -> Dec of previous year
  const day = Number(dStr);
  const target = new Date(Date.UTC(year, monthIdx, 1));
  const y = target.getUTCFullYear();
  const m = target.getUTCMonth() + 1;
  const maxDayInPrevMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const safeDay = Math.min(day, maxDayInPrevMonth);
  return `${y}-${String(m).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

function addOneMonthISO(isoDate: string): string {
  const [yStr, mStr, dStr] = isoDate.slice(0, 10).split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr); // 0-indexed next month (month - 1 + 1), handles Dec -> Jan of next year
  const day = Number(dStr);
  const target = new Date(Date.UTC(year, monthIdx, 1));
  const y = target.getUTCFullYear();
  const m = target.getUTCMonth() + 1;
  const maxDayInNextMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const safeDay = Math.min(day, maxDayInNextMonth);
  return `${y}-${String(m).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

export function resolveInstitutionName(
    connectorName: string,
    accountName?: string | null,
    marketingName?: string | null
): string {
  const normConnector = normalizeText(connectorName);
  const combined = normalizeText(
      `${connectorName || ''} ${accountName || ''} ${marketingName || ''}`
  ).trim();

  if (
      combined.includes('nubank') ||
      combined.includes('nu pagamentos') ||
      combined.includes('ultravioleta') ||
      combined.includes('roxinho') ||
      /^gold\b/.test(normalizeText(accountName || '').trim()) ||
      /^gold\b/.test(normalizeText(marketingName || '').trim()) ||
      combined.includes('cartao gold')
  ) {
    return 'Nubank';
  }

  if (combined.includes('mercado pago') || combined.includes('mercadopago')) {
    return 'Mercado Pago';
  }

  if (combined.includes('neon')) {
    return 'Neon';
  }

  if (normConnector !== 'meupluggy' && normConnector !== 'meu pluggy') {
    return connectorName;
  }

  if (combined.includes('itau')) return 'Itaú';
  if (combined.includes('bradesco')) return 'Bradesco';
  if (combined.includes('santander')) return 'Santander';
  if (combined.includes('inter')) return 'Banco Inter';
  if (combined.includes('c6')) return 'C6 Bank';
  if (combined.includes('caixa')) return 'Caixa';
  if (combined.includes('banco do brasil')) return 'Banco do Brasil';
  if (combined.includes('btg')) return 'BTG Pactual';
  if (combined.includes('picpay')) return 'PicPay';

  const cleanAcc = String(accountName || marketingName || '').trim();
  return cleanAcc || connectorName;
}

function inferCategory(
    title: string,
    userRules: Array<{ keyword: string; category: CategoryType }>,
    creditCardMetadata?: PluggyRawTransaction['creditCardMetadata']
): CategoryType {
  const matchedRule = matchUserCategoryRule(title, userRules);
  if (matchedRule) return matchedRule;

  if (
      hasInstallmentPattern(title) ||
      (creditCardMetadata?.totalInstallments && Number(creditCardMetadata.totalInstallments) > 1)
  ) {
    return 'installments';
  }

  const normalized = normalizeText(title);

  const foodKeywords = [
    'ifood', 'rappi', 'uber eats', 'restaurante', 'lanchonete', 'hamburgueria',
    'burger', 'pizzaria', 'pizza', 'churrascaria', 'sushi', 'cafe', 'cafeteria',
    'sorveteria', 'acai', 'bar ', 'pub', 'bistro', 'cantina', 'mcdonalds',
    'mc donalds', 'starbucks', 'madero', 'outback', 'subway', 'coco bambu',
  ];

  const transportKeywords = [
    'uber', '99app', '99pop', '99 ', 'cabify', 'indrive', 'posto', 'combustivel',
    'gasolina', 'etanol', 'shell', 'ipiranga', 'petrobras', 'estacionamento',
    'estapar', 'pedagio', 'sem parar', 'veloe', 'conectcar', 'azul linhas',
    'gol linhas', 'latam', 'metro', 'onibus',
  ];

  const marketKeywords = [
    'mercado', 'supermercado', 'hipermercado', 'atacadao', 'assai', 'carrefour',
    'pao de acucar', 'extra ', 'padaria', 'panificadora', 'acougue', 'hortifruti',
    'sacolao', 'feira', 'farmacia', 'drogaria', 'droga raia', 'drogasil',
    'pague menos', 'panvel', 'petz', 'cobasi', 'mercadinho', 'armazem',
  ];

  const billsKeywords = [
    'energia', 'enel', 'coelba', 'cemig', 'light', 'agua', 'sabesp', 'embasa',
    'internet', 'vivo', 'claro', 'tim ', 'oi ', 'aluguel', 'condominio', 'iptu',
    'netflix', 'spotify', 'youtube', 'amazon prime', 'disney', 'icloud',
    'apple.com/bill', 'google', 'academia', 'smart fit', 'bluefit', 'seguro',
    'plano de saude', 'unimed', 'amil', 'faculdade', 'escola', 'boleto',
  ];

  if (foodKeywords.some((kw) => normalized.includes(kw))) return 'food';
  if (transportKeywords.some((kw) => normalized.includes(kw))) return 'transport';
  if (marketKeywords.some((kw) => normalized.includes(kw))) return 'market';
  if (billsKeywords.some((kw) => normalized.includes(kw))) return 'bills';
  return 'other';
}

function daysBetween(dateA: string, dateB: string): number {
  const a = new Date(`${dateA}T12:00:00Z`).getTime();
  const b = new Date(`${dateB}T12:00:00Z`).getTime();
  return Math.abs(Math.round((a - b) / (1000 * 60 * 60 * 24)));
}

function formatPluggyShortDate(rawDate?: string | null): string | null {
  if (!rawDate) return null;
  const isoDate = String(rawDate).slice(0, 10);
  const parts = isoDate.split('-');
  if (parts.length !== 3) return null;
  return `${Number(parts[2])}/${Number(parts[1])}`;
}

export async function getPluggyApiKey(): Promise<string> {
  const clientId = process.env.PLUGGY_CLIENT_ID;
  const clientSecret = process.env.PLUGGY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error('PLUGGY_CLIENT_ID ou PLUGGY_CLIENT_SECRET não configurados.');
  }

  const res = await fetch(`${PLUGGY_BASE_URL}/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId, clientSecret }),
  });

  if (!res.ok) {
    throw new Error(`Falha na autenticação Pluggy (${res.status})`);
  }

  const data = await res.json();
  return data.apiKey;
}

export async function createPluggyConnectToken(
    itemId?: string,
    webhookUrl?: string
): Promise<string> {
  const apiKey = await getPluggyApiKey();

  const payloadWithWebhook: Record<string, unknown> = {
    ...(itemId ? { itemId } : {}),
    ...(webhookUrl ? { options: { webhookUrl } } : {}),
  };

  let res = await fetch(`${PLUGGY_BASE_URL}/connect_token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-KEY': apiKey,
    },
    body: JSON.stringify(payloadWithWebhook),
  });

  if (!res.ok && webhookUrl) {
    res = await fetch(`${PLUGGY_BASE_URL}/connect_token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-KEY': apiKey,
      },
      body: JSON.stringify(itemId ? { itemId } : {}),
    });
  }

  if (!res.ok) {
    throw new Error(`Erro ao gerar Connect Token (${res.status})`);
  }

  const data = await res.json();
  return data.accessToken;
}

function buildNextPaginationUrl(nextVal: string, currentQuery: string): string {
  if (nextVal.startsWith('http://') || nextVal.startsWith('https://')) {
    return nextVal;
  }
  if (nextVal.startsWith('/')) {
    return `${PLUGGY_BASE_URL}${nextVal}`;
  }
  if (nextVal.startsWith('?')) {
    return `${PLUGGY_BASE_URL}/v2/transactions${nextVal}`;
  }
  const baseUrl = new URL(`${PLUGGY_BASE_URL}/v2/transactions${currentQuery}`);
  baseUrl.searchParams.set('page', nextVal);
  return baseUrl.toString();
}

async function fetchAccountTransactions(
    accountId: string,
    headers: Record<string, string>,
    fromDateISO?: string
): Promise<{ transactions: PluggyRawTransaction[]; truncated: boolean }> {
  const allTxs: PluggyRawTransaction[] = [];
  const endpoints = [
    `${PLUGGY_BASE_URL}/transactions`,
    `${PLUGGY_BASE_URL}/v2/transactions`,
  ];

  const buildQuery = (includeFrom: boolean, page?: number) => {
    const params = new URLSearchParams();
    params.set('accountId', accountId);
    if (includeFrom && fromDateISO) {
      params.set('from', fromDateISO);
    }
    params.set('pageSize', '500');
    if (typeof page === 'number' && page > 1) {
      params.set('page', String(page));
    }
    return `?${params.toString()}`;
  };

  let activeBaseUrl = endpoints[0];
  let includeFrom = Boolean(fromDateISO);
  let query = buildQuery(includeFrom);
  let nextUrl: string | null = `${activeBaseUrl}${query}`;
  const visited = new Set<string>();
  let pages = 0;
  let truncated = false;

  while (nextUrl !== null) {
    if (visited.has(nextUrl)) {
      throw new Error('Paginação cíclica detectada na Pluggy');
    }
    if (pages >= MAX_PAGINATION_PAGES) {
      truncated = true;
      break;
    }
    visited.add(nextUrl);

    const res = await fetch(nextUrl, { headers });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      console.error(
          `[pluggy] Erro ao listar transações (${res.status}) em ${nextUrl}:`,
          errBody.slice(0, 400)
      );

      if (pages === 0 && includeFrom) {
        includeFrom = false;
        query = buildQuery(false);
        nextUrl = `${activeBaseUrl}${query}`;
        continue;
      }

      if (pages === 0 && activeBaseUrl === endpoints[0]) {
        activeBaseUrl = endpoints[1];
        includeFrom = Boolean(fromDateISO);
        query = buildQuery(includeFrom);
        nextUrl = `${activeBaseUrl}${query}`;
        continue;
      }

      if (pages === 0 && !includeFrom && activeBaseUrl === endpoints[1]) {
        query = `?accountId=${encodeURIComponent(accountId)}`;
        nextUrl = `${activeBaseUrl}${query}`;
        activeBaseUrl = endpoints[0];
        continue;
      }

      throw new Error(`Erro ao listar transações Pluggy (${res.status})`);
    }

    pages += 1;
    const data: {
      results?: PluggyRawTransaction[];
      next?: string | null;
      totalPages?: number;
      page?: number;
    } = await res.json();

    if (!Array.isArray(data.results)) {
      throw new Error('Resposta inválida de transações Pluggy');
    }
    allTxs.push(...data.results);

    if (
        typeof data.totalPages === 'number' &&
        typeof data.page === 'number' &&
        data.page < data.totalPages
    ) {
      const u = new URL(`${activeBaseUrl}${query}`);
      u.searchParams.set('page', String(data.page + 1));
      nextUrl = u.toString();
    } else if (
        data.next &&
        typeof data.next === 'string' &&
        data.next.trim().length > 0 &&
        !data.next.includes('after=')
    ) {
      const rawNext = data.next.trim();
      if (rawNext.startsWith('http://') || rawNext.startsWith('https://')) {
        nextUrl = rawNext;
      } else if (rawNext.startsWith('/')) {
        nextUrl = `${PLUGGY_BASE_URL}${rawNext}`;
      } else if (rawNext.startsWith('?')) {
        nextUrl = `${activeBaseUrl}${rawNext}`;
      } else {
        const u = new URL(`${activeBaseUrl}${query}`);
        u.searchParams.set('page', rawNext);
        nextUrl = u.toString();
      }
    } else {
      nextUrl = null;
    }
  }

  return { transactions: allTxs, truncated };
}

async function fetchCurrentCycleBill(
    accountId: string,
    balanceDueDate: string | null | undefined,
    todayISO: string,
    headers: Record<string, string>
): Promise<{
  openBillAmount: number | null;
  openBillId: string | null;
  openBillDueDate: string | null;
  nextOpenBillAmount: number | null;
  nextOpenBillId: string | null;
  nextOpenBillDueDate: string | null;
  billReadFailed?: boolean;
  pastBillIds: string[];
  futureBillIds: string[];
  latestPastDueISO: string | null;
  billsCount: number;
  rawBills: PluggyRawBill[];
}> {
  const empty = {
    openBillAmount: null,
    openBillId: null,
    openBillDueDate: null,
    nextOpenBillAmount: null,
    nextOpenBillId: null,
    nextOpenBillDueDate: null,
    pastBillIds: [],
    futureBillIds: [],
    latestPastDueISO: null,
    billsCount: 0,
    rawBills: [],
  };

  try {
    const billsRes = await fetch(`${PLUGGY_BASE_URL}/bills?accountId=${encodeURIComponent(accountId)}`, {
      headers,
    });
    if (!billsRes.ok) {
      console.error(`[pluggy] Falha ao buscar faturas para conta ${accountId}: HTTP ${billsRes.status}`);
      throw new Error(`Erro ao listar faturas Pluggy (${billsRes.status})`);
    }

    const billsJson: { results?: PluggyRawBill[] } = await billsRes.json();
    if (!Array.isArray(billsJson.results)) {
      throw new Error('Resposta inválida de faturas Pluggy');
    }
    const bills = billsJson.results.sort((a, b) =>
        String(a.dueDate || '').localeCompare(String(b.dueDate || ''))
    );

    if (bills.length === 0) return { ...empty, rawBills: [] };

    const pastBills = bills.filter((b) => {
      const dueISO = String(b.dueDate || '').slice(0, 10);
      const state = String(b.state || '').toUpperCase();
      if (state === 'OPEN') return false;
      return state === 'PAID' || (dueISO !== '' && dueISO < todayISO);
    });

    const pastBillIds = pastBills.map((b) => b.id).filter(Boolean);
    const latestPastDueISO =
        pastBills
            .map((b) => String(b.dueDate || '').slice(0, 10))
            .filter(Boolean)
            .sort()
            .pop() || null;

    const upcomingBills = bills.filter((b) => {
      const dueISO = String(b.dueDate || '').slice(0, 10);
      const state = String(b.state || '').toUpperCase();
      if (state === 'PAID') return false;
      return state === 'OPEN' || (dueISO !== '' && dueISO >= todayISO);
    });

    if (upcomingBills.length === 0) {
      return {
        ...empty,
        pastBillIds,
        latestPastDueISO,
        billsCount: bills.length,
        rawBills: bills,
      };
    }

    const targetDueISO = balanceDueDate ? String(balanceDueDate).slice(0, 10) : null;

    let currentBill = upcomingBills.find(
        (b) => String(b.state || '').toUpperCase() === 'OPEN'
    );

    if (!currentBill && targetDueISO) {
      currentBill = upcomingBills.find(
          (b) => String(b.dueDate || '').slice(0, 10) === targetDueISO
      );
    }

    if (!currentBill) {
      currentBill = upcomingBills[0];
    }

    const remainingUpcoming = upcomingBills.filter(
        (b) => b.id !== currentBill.id && String(b.dueDate || '') > String(currentBill.dueDate || '')
    );
    const nextBill = remainingUpcoming[0] || null;
    const futureBillIds = remainingUpcoming
        .slice(1)
        .map((b) => b.id)
        .filter(Boolean);

    return {
      openBillAmount: typeof currentBill.totalAmount === 'number' ? Math.max(0, currentBill.totalAmount) : null,
      openBillId: currentBill.id || null,
      openBillDueDate: formatPluggyShortDate(currentBill.dueDate),
      nextOpenBillAmount: typeof nextBill?.totalAmount === 'number' ? Math.max(0, nextBill.totalAmount) : null,
      nextOpenBillId: nextBill?.id || null,
      nextOpenBillDueDate: formatPluggyShortDate(nextBill?.dueDate),
      pastBillIds,
      futureBillIds,
      latestPastDueISO,
      billsCount: bills.length,
      rawBills: bills,
    };
  } catch (err) {
    console.error(`[pluggy] Erro em fetchCurrentCycleBill (${accountId}):`, err);
    return { ...empty, billReadFailed: true };
  }
}

export async function syncPluggyItem(
    itemId: string,
    fallbackConnectorName = 'Banco conectado',
    userId?: string,
    dbClient?: SupabaseClient
): Promise<{
  importedCount: number;
  accountsCount: number;
  connectorName: string;
  creditCards: BankCreditCard[];
}> {
  const db = dbClient || supabaseAdmin;
  const apiKey = await getPluggyApiKey();
  const headers = { 'X-API-KEY': apiKey };

  const { data: prevConnRow } = await db
      .from('finago_bank_connections')
      .select('credit_cards, user_id, last_sync_at')
      .eq('item_id', itemId)
      .maybeSingle();

  const resolvedUserId = userId || prevConnRow?.user_id || undefined;
  const previousCardsMap = new Map<string, BankCreditCard>();
  if (Array.isArray(prevConnRow?.credit_cards)) {
    for (const c of prevConnRow.credit_cards as BankCreditCard[]) {
      previousCardsMap.set(c.accountId, c);
    }
  }

  let userRules: Array<{ keyword: string; category: CategoryType }> = [];
  if (resolvedUserId) {
    const { data: rulesRows } = await db
        .from('finago_category_rules')
        .select('keyword, category')
        .eq('user_id', resolvedUserId);
    userRules = (rulesRows || []).map((r) => ({
      keyword: r.keyword,
      category: r.category as CategoryType,
    }));
  }

  const itemRes = await fetch(`${PLUGGY_BASE_URL}/items/${encodeURIComponent(itemId)}`, { headers });
  if (!itemRes.ok) throw new Error(`Erro ao consultar conexão Pluggy (${itemRes.status})`);
  const itemData = await itemRes.json();
  const connectorName = itemData?.connector?.name || fallbackConnectorName;
  const status = itemData?.status || 'UPDATED';

  const accRes = await fetch(`${PLUGGY_BASE_URL}/accounts?itemId=${encodeURIComponent(itemId)}`, { headers });
  if (!accRes.ok) {
    throw new Error(`Erro ao listar contas Pluggy (${accRes.status})`);
  }
  const accJson = await accRes.json();
  if (!Array.isArray(accJson.results)) throw new Error('Resposta inválida de contas Pluggy');
  const accounts: PluggyRawAccount[] = accJson.results;

  const todayISO = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(new Date());
  const [curYearStr, curMonthStr] = todayISO.split('-');
  const lastDayOfCurMonth = new Date(Date.UTC(Number(curYearStr), Number(curMonthStr), 0)).getUTCDate();
  const endOfCurrentMonthISO = `${curYearStr}-${curMonthStr}-${String(lastDayOfCurMonth).padStart(
      2,
      '0'
  )}`;

  const historyFromDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(Date.now() - 180 * 24 * 60 * 60 * 1000));

  const maxFutureDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(Date.now() + 180 * 24 * 60 * 60 * 1000));

  const creditAccounts = accounts.filter(
      (acc) => acc.type === 'CREDIT' && (!acc.subtype || acc.subtype === 'CREDIT_CARD')
  );
  const billMetaByAccountId = new Map<
      string,
      {
        openBillId: string | null;
        nextOpenBillId: string | null;
        pastBillIds: Set<string>;
        futureBillIds: Set<string>;
        cycleStartISO: string;
        cycleEndISO: string;
        nextCycleEndISO: string;
        rawBills: PluggyRawBill[];
      }
  >();

  const creditCardsDraft: Array<{
    acc: PluggyRawAccount;
    bankLabel: string;
    openBillAmount: number | null;
    openBillId: string | null;
    openBillDueDate: string | null;
    nextOpenBillAmount: number | null;
    nextOpenBillId: string | null;
    nextOpenBillDueDate: string | null;
    billsCount: number;
    billReadFailed?: boolean;
    rawBills: PluggyRawBill[];
  }> = [];

  for (const acc of creditAccounts) {
    const bankLabel = resolveInstitutionName(
        connectorName,
        acc.name,
        acc.marketingName
    );
    const {
      openBillAmount,
      openBillId,
      openBillDueDate,
      nextOpenBillAmount,
      nextOpenBillId,
      nextOpenBillDueDate,
      pastBillIds,
      futureBillIds,
      latestPastDueISO,
      billsCount,
      billReadFailed,
      rawBills,
    } = await fetchCurrentCycleBill(
        acc.id,
        acc.creditData?.balanceDueDate,
        todayISO,
        headers
    );

    const rawCloseISO = acc.creditData?.balanceCloseDate
        ? String(acc.creditData.balanceCloseDate).slice(0, 10)
        : null;

    let cycleStartISO = subtractOneMonthISO(endOfCurrentMonthISO);
    let cycleEndISO = endOfCurrentMonthISO;

    if (rawCloseISO && rawCloseISO >= todayISO) {
      cycleStartISO = subtractOneMonthISO(rawCloseISO);
      cycleEndISO = rawCloseISO;
    } else if (latestPastDueISO && addOneMonthISO(latestPastDueISO) >= todayISO) {
      cycleStartISO = latestPastDueISO;
      cycleEndISO = addOneMonthISO(latestPastDueISO);
    }

    const nextCycleEndISO = addOneMonthISO(cycleEndISO);

    billMetaByAccountId.set(acc.id, {
      openBillId,
      nextOpenBillId,
      pastBillIds: new Set(pastBillIds),
      futureBillIds: new Set(futureBillIds),
      cycleStartISO,
      cycleEndISO,
      nextCycleEndISO,
      rawBills,
    });

    creditCardsDraft.push({
      acc,
      bankLabel,
      openBillAmount,
      openBillId,
      openBillDueDate,
      nextOpenBillAmount,
      nextOpenBillId,
      nextOpenBillDueDate,
      billsCount,
      billReadFailed,
      rawBills,
    });
  }

  let firstName = '';
  if (resolvedUserId) {
    const { data: cfgData } = await db
        .from('finago_config')
        .select('user_name')
        .eq('user_id', resolvedUserId)
        .maybeSingle();
    firstName = normalizeText(cfgData?.user_name || '').split(' ')[0];
  }

  let existingQuery = db
      .from('finago_transactions')
      .select('id, amount, date, kind, category');
  if (resolvedUserId) {
    existingQuery = existingQuery.eq('user_id', resolvedUserId);
  } else {
    existingQuery = existingQuery.is('user_id', null);
  }
  const { data: existingRows } = await existingQuery;

  const existingById = new Map((existingRows || []).map((r) => [r.id, r]));
  const manualCandidates = (existingRows || []).filter((r) => !r.id.startsWith('pluggy-'));
  const claimedManualIds = new Set<string>();
  const existingInvoicePayments = (existingRows || []).filter((r) => r.kind === 'invoice_payment');

  const openCycleSumByAccountId = new Map<string, number>();
  const nextCycleSumByAccountId = new Map<string, number>();
  const rawTxCountByAccountId = new Map<string, number>();
  const txCoverageByAccountId = new Map<
      string,
      { oldestDate: string | null; newestDate: string | null; truncated: boolean }
  >();
  const billPaymentsByBillIdByAccountId = new Map<string, Map<string, number>>();
  const cardPaymentSignalsByAccountId = new Map<
      string,
      Array<{ amount: number; date: string }>
  >();

  const rowsToUpsert: Array<{
    id: string;
    user_id?: string;
    title: string;
    amount: number;
    method: PaymentMethod;
    kind: TransactionKind;
    category: CategoryType;
    date: string;
    time: string;
    bank_name: string;
    item_id: string;
    account_type: string;
    is_future_forecast: boolean;
    bill_id: string | null;
    bill_due_month: string | null;
  }> = [];

  for (const acc of accounts) {
    const accountBankName = resolveInstitutionName(
        connectorName,
        acc.name,
        acc.marketingName
    );
    const billMeta = billMetaByAccountId.get(acc.id);
    const { transactions: pluggyTxs, truncated } = await fetchAccountTransactions(
        acc.id,
        headers,
        historyFromDate
    );
    rawTxCountByAccountId.set(acc.id, pluggyTxs.length);

    let oldestTxDate: string | null = null;
    let newestTxDate: string | null = null;
    let cardOpenCycleSum = 0;
    let cardNextCycleSum = 0;
    const paymentsByBill = new Map<string, number>();
    const cardPaySignals: Array<{ amount: number; date: string }> = [];

    for (const tx of pluggyTxs) {
      if (String(tx.status || '').toUpperCase() === 'CANCELLED') continue;

      const pluggyTxId = `pluggy-${tx.id}`;
      const absAmount = Math.abs(Number(tx.amount || 0));
      if (absAmount <= 0) continue;

      const rawDate = tx.date ? new Date(tx.date) : new Date();
      const txDate = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
      }).format(rawDate);

      if (!oldestTxDate || txDate < oldestTxDate) oldestTxDate = txDate;
      if (!newestTxDate || txDate > newestTxDate) newestTxDate = txDate;

      const isCreditCharge =
          acc.type === 'CREDIT' &&
          (tx.type === 'DEBIT' || (!tx.type && Number(tx.amount || 0) > 0));

      const isRefund = tx.operationType === 'ESTORNO' || tx.operationType === 'CASHBACK';
      const isBillPayment =
          tx.operationType === 'PAGAMENTO_FATURA' ||
          /pagamento (recebido|da fatura|de fatura)/.test(normalizeText(tx.description || ''));

      const metadata = tx.creditCardMetadata;
      const billId = metadata?.billId ? String(metadata.billId) : null;

      if (acc.type === 'CREDIT' && isBillPayment) {
        if (billId) {
          paymentsByBill.set(billId, Number(((paymentsByBill.get(billId) || 0) + absAmount).toFixed(2)));
        }
        cardPaySignals.push({ amount: absAmount, date: txDate });
      }

      if (!isBillPayment && (isCreditCharge || isRefund) && billMeta) {
        const postingDate = metadata?.billPostDate || txDate;
        const forecast = metadata?.billForecastDate;
        const dueDate = acc.creditData?.balanceDueDate?.slice(0, 10);
        const currentMonth = (dueDate && dueDate >= todayISO ? dueDate : billMeta.cycleEndISO).slice(0, 7);
        const nextMonth = addOneMonthISO(`${currentMonth}-01`).slice(0, 7);
        const amount = isRefund ? -absAmount : absAmount;

        if (billId && billId === billMeta.openBillId) {
          cardOpenCycleSum += amount;
        } else if (billId && billId === billMeta.nextOpenBillId) {
          cardNextCycleSum += amount;
        } else if (billId && (billMeta.pastBillIds.has(billId) || billMeta.futureBillIds.has(billId))) {
          // Fatura de outro ciclo
        } else if (forecast) {
          if (forecast === currentMonth) cardOpenCycleSum += amount;
          if (forecast === nextMonth) cardNextCycleSum += amount;
        } else if (!billId && postingDate > billMeta.cycleStartISO && postingDate <= billMeta.cycleEndISO) {
          cardOpenCycleSum += amount;
        } else if (!billId && postingDate > billMeta.cycleEndISO && postingDate <= billMeta.nextCycleEndISO) {
          cardNextCycleSum += amount;
        }
      }

      const isFutureForecast = txDate > todayISO;
      if (isFutureForecast && txDate > maxFutureDate) continue;

      const txTime = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(rawDate);

      const cleanTitle = String(tx.description || 'Lançamento bancário').trim();
      const normTitle = normalizeText(cleanTitle);

      let kind: TransactionKind | null = null;
      let method: PaymentMethod = 'Crédito';

      if (acc.type === 'CREDIT') {
        if (isRefund) continue;
        if (isCreditCharge && !isBillPayment) {
          kind = 'expense';
          method = 'Crédito';
        } else if (isBillPayment) {
          kind = 'invoice_payment';
          method = 'Crédito';
        } else {
          continue;
        }
      } else {
        if (isFutureForecast) continue;

        const isBillPaymentOnChecking =
            tx.operationType === 'PAGAMENTO_FATURA' ||
            /pagamento\s*(de\s*)?fatura|pagto\s*fatura|fatura\s*cartao|pagamento\s*cartao/.test(
                normTitle
            );

        const isOwnTransfer =
            normTitle.includes('mesma titularidade') ||
            normTitle.includes('transferencia entre contas') ||
            normTitle.includes('transf entre contas') ||
            (firstName.length >= 3 && normTitle.includes(firstName) && normTitle.includes('pix'));

        if (isOwnTransfer) {
          kind = 'transfer';
          method = normTitle.includes('pix') ? 'Pix' : 'Débito';
        } else if (isBillPaymentOnChecking) {
          kind = 'invoice_payment';
          method = normTitle.includes('pix') ? 'Pix' : 'Débito';
        } else if (
            tx.type === 'CREDIT' ||
            (!tx.type && Number(tx.amount || 0) > 0 && /pix\s*recebido|credito|ted\s*receb|deposito/.test(normTitle))
        ) {
          kind = 'income';
          method = normTitle.includes('pix') ? 'Pix' : 'Débito';
        } else {
          kind = 'expense';
          method = normTitle.includes('pix') ? 'Pix' : 'Débito';
        }
      }

      const existingRow = existingById.get(pluggyTxId);

      if (!existingRow) {
        if (kind === 'expense' && !isFutureForecast) {
          const duplicateManual = manualCandidates.find(
              (m) =>
                  !claimedManualIds.has(m.id) &&
                  m.kind === 'expense' &&
                  Math.abs(Number(m.amount) - absAmount) <= 0.05 &&
                  daysBetween(m.date, txDate) <= 2
          );
          if (duplicateManual) {
            claimedManualIds.add(duplicateManual.id);
            continue;
          }
        }

        if (kind === 'invoice_payment') {
          const duplicateInvoice = existingInvoicePayments.find(
              (inv) =>
                  Math.abs(Number(inv.amount) - absAmount) <= 0.05 &&
                  daysBetween(inv.date, txDate) <= 3
          );
          if (duplicateInvoice) continue;
        }
      }

      const inferredCat =
          kind === 'income'
              ? 'other'
              : inferCategory(cleanTitle, userRules, tx.creditCardMetadata);

      const preservedCat =
          existingRow?.category && existingRow.category !== 'other'
              ? (existingRow.category as CategoryType)
              : inferredCat;

      const billDueMonth =
          metadata?.billForecastDate && /^\d{4}-\d{2}/.test(metadata.billForecastDate)
              ? metadata.billForecastDate.slice(0, 7)
              : isFutureForecast
                  ? txDate.slice(0, 7)
                  : null;

      rowsToUpsert.push({
        id: pluggyTxId,
        ...(resolvedUserId ? { user_id: resolvedUserId } : {}),
        title: cleanTitle,
        amount: absAmount,
        method,
        kind,
        category: preservedCat,
        date: txDate,
        time: txTime,
        bank_name: accountBankName,
        item_id: itemId,
        account_type: acc.type || 'CHECKING',
        is_future_forecast: isFutureForecast,
        bill_id: billId,
        bill_due_month: billDueMonth,
      });
    }

    txCoverageByAccountId.set(acc.id, {
      oldestDate: oldestTxDate,
      newestDate: newestTxDate,
      truncated,
    });

    if (acc.type === 'CREDIT') {
      openCycleSumByAccountId.set(acc.id, Number(cardOpenCycleSum.toFixed(2)));
      nextCycleSumByAccountId.set(acc.id, Number(cardNextCycleSum.toFixed(2)));
      billPaymentsByBillIdByAccountId.set(acc.id, paymentsByBill);
      cardPaymentSignalsByAccountId.set(acc.id, cardPaySignals);
    }
  }

  const creditCards: BankCreditCard[] = creditCardsDraft.map(
      ({
         acc,
         bankLabel,
         openBillAmount,
         openBillId,
         openBillDueDate,
         nextOpenBillAmount,
         nextOpenBillDueDate,
         billsCount,
         billReadFailed,
         rawBills,
       }) => {
        const rawBalance = Math.abs(Number(acc.balance || 0));
        const txOpenCycle = openCycleSumByAccountId.get(acc.id) ?? 0;
        const txNextCycle = nextCycleSumByAccountId.get(acc.id) ?? 0;
        const rawTxCount = rawTxCountByAccountId.get(acc.id) ?? 0;
        const prevCard = previousCardsMap.get(acc.id);
        const coverage = txCoverageByAccountId.get(acc.id);

        const computedNext = Math.max(0, Number(txNextCycle.toFixed(2)));
        const preservedOpenCycle = Math.max(0, Number(txOpenCycle.toFixed(2)));
        const preservedNextCycle = computedNext;

        const sameBillCycle = (prevCard?.openBillId ?? null) === (openBillId ?? null);
        const resolvedManualAmount =
            sameBillCycle && txOpenCycle <= 0 && computedNext === 0
                ? (prevCard?.manualOpenAmount ?? null)
                : null;

        const rawDueISO = acc.creditData?.balanceDueDate
            ? String(acc.creditData.balanceDueDate).slice(0, 10)
            : null;
        const isDueInPast = rawDueISO ? rawDueISO < todayISO : false;

        const resolvedDueDate =
            openBillDueDate ||
            (!isDueInPast ? formatPluggyShortDate(rawDueISO) : 'Em aberto') ||
            'Em aberto';

        const paymentsByBill = billPaymentsByBillIdByAccountId.get(acc.id) || new Map<string, number>();
        const cardPaySignals = cardPaymentSignalsByAccountId.get(acc.id) || [];

        const pastPaidBills: PastPaidBillSummary[] = rawBills
            .filter((b) => {
              const dueISO = String(b.dueDate || '').slice(0, 10);
              const state = String(b.state || '').toUpperCase();
              if (b.id === openBillId) return false;
              return state === 'PAID' || (dueISO !== '' && dueISO < todayISO);
            })
            .map((b) => {
              const dueISO = String(b.dueDate || '').slice(0, 10);
              const originalAmount = Math.max(0, Number(b.totalAmount ?? 0));
              const state = String(b.state || '').toUpperCase();

              let paidFromBill = paymentsByBill.get(b.id) || 0;
              if (paidFromBill === 0 && originalAmount > 0 && dueISO) {
                const nearPayment = cardPaySignals.find(
                    (sig) =>
                        Math.abs(sig.amount - originalAmount) <= 1.0 &&
                        daysBetween(sig.date, dueISO) <= 25
                );
                if (nearPayment) {
                  paidFromBill = nearPayment.amount;
                }
              }

              const paidAmount = Number(paidFromBill.toFixed(2));
              let status: PastPaidBillSummary['status'] = 'PENDENTE_CONFIRMACAO';
              let paymentConfirmed = false;

              if (state === 'PAID' && paidAmount === 0 && originalAmount > 0) {
                status = 'PENDENTE_CONFIRMACAO';
                paymentConfirmed = false;
              } else if (paidAmount >= originalAmount && originalAmount > 0) {
                status = 'QUITADA';
                paymentConfirmed = true;
              } else if (paidAmount > 0) {
                status = 'PARCIALMENTE_PAGA';
                paymentConfirmed = true;
              } else {
                status = 'PENDENTE_CONFIRMACAO';
                paymentConfirmed = false;
              }

              return {
                billId: b.id,
                dueDateISO: dueISO,
                dueDateShort: formatPluggyShortDate(dueISO) || dueISO,
                dueMonth: dueISO ? dueISO.slice(0, 7) : '',
                originalAmount,
                paidAmount,
                status,
                paymentConfirmed,
              };
            })
            .sort((a, b) => b.dueDateISO.localeCompare(a.dueDateISO))
            .slice(0, 12);

        return {
          accountId: acc.id,
          name: bankLabel,
          balance: rawBalance,
          openBillAmount,
          openBillId,
          openCycleAmount: preservedOpenCycle,
          nextOpenBillAmount,
          nextDueDate: nextOpenBillDueDate || 'Em aberto',
          nextCycleAmount: preservedNextCycle,
          manualOpenAmount: resolvedManualAmount,
          rawBillsCount: billsCount,
          invoiceUnavailable: Boolean(billReadFailed && rawTxCount === 0 && openBillAmount == null),
          invoiceEstimated: openBillAmount == null,
          rawTxCount,
          creditLimit:
              acc.creditData?.creditLimit != null ? Number(acc.creditData.creditLimit) : null,
          availableCreditLimit:
              acc.creditData?.availableCreditLimit != null
                  ? Number(acc.creditData.availableCreditLimit)
                  : null,
          dueDate: resolvedDueDate,
          closeDate: formatPluggyShortDate(acc.creditData?.balanceCloseDate),
          brand: acc.creditData?.brand || null,
          level: acc.creditData?.level || null,
          pastPaidBills,
          historyCoverageStartISO: coverage?.oldestDate || null,
          historyCoverageEndISO: coverage?.newestDate || null,
          historyTruncated: Boolean(coverage?.truncated),
        };
      }
  );

  if (rowsToUpsert.length > 0) {
    let { error: upsertError } = await db
        .from('finago_transactions')
        .upsert(rowsToUpsert, { onConflict: 'id' });

    if (
        upsertError &&
        /(account_type|is_future_forecast|bill_id|bill_due_month)/i.test(upsertError.message || '')
    ) {
      const legacyRows = rowsToUpsert.map(
          ({
             account_type: _a,
             is_future_forecast: _b,
             bill_id: _c,
             bill_due_month: _d,
             ...rest
           }) => rest
      );
      const retry = await db
          .from('finago_transactions')
          .upsert(legacyRows, { onConflict: 'id' });
      upsertError = retry.error;
    }

    if (upsertError) {
      throw new Error(`Erro ao salvar lançamentos no Supabase: ${upsertError.message}`);
    }
  }

  let oldestAcrossAccounts: string | null = null;
  let newestAcrossAccounts: string | null = null;
  let anyTruncated = false;

  for (const cov of txCoverageByAccountId.values()) {
    if (cov.oldestDate && (!oldestAcrossAccounts || cov.oldestDate < oldestAcrossAccounts)) {
      oldestAcrossAccounts = cov.oldestDate;
    }
    if (cov.newestDate && (!newestAcrossAccounts || cov.newestDate > newestAcrossAccounts)) {
      newestAcrossAccounts = cov.newestDate;
    }
    if (cov.truncated) anyTruncated = true;
  }

  const connectionPayload = {
    item_id: itemId,
    ...(resolvedUserId ? { user_id: resolvedUserId } : {}),
    connector_name: connectorName,
    status,
    last_sync_at: new Date().toISOString(),
    credit_cards: creditCards,
    history_coverage: {
      oldestTxDate: oldestAcrossAccounts,
      newestTxDate: newestAcrossAccounts,
      totalFetched: rowsToUpsert.length,
      truncated: anyTruncated,
    },
  };

  let { error: connUpsertError } = await db
      .from('finago_bank_connections')
      .upsert(connectionPayload, { onConflict: 'item_id' });

  if (connUpsertError && /history_coverage/i.test(connUpsertError.message || '')) {
    const { history_coverage: _hc, ...legacyConnPayload } = connectionPayload;
    const retryConn = await db
        .from('finago_bank_connections')
        .upsert(legacyConnPayload, { onConflict: 'item_id' });
    connUpsertError = retryConn.error;
  }

  if (connUpsertError) {
    throw new Error(`Erro ao salvar banco no Supabase: ${connUpsertError.message}`);
  }

  return {
    importedCount: rowsToUpsert.length,
    accountsCount: accounts.length,
    connectorName,
    creditCards,
  };
}