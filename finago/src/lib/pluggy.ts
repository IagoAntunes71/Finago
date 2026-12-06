import { SupabaseClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/supabase';
import {
  BankConnection,
  BankCreditCard,
  CategoryType,
  PaymentMethod,
  TransactionKind,
} from '@/types/finance';
import {
  hasInstallmentPattern,
  matchUserCategoryRule,
} from '@/utils/financeHelpers';

const PLUGGY_BASE_URL = 'https://api.pluggy.ai';

export type { BankConnection };

interface PluggyRawAccount {
  id: string;
  type?: string;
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
  creditCardMetadata?: {
    billId?: string | null;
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
  let year = Number(yStr);
  let month = Number(mStr) - 1;
  const day = Number(dStr);
  if (month < 1) {
    month = 12;
    year -= 1;
  }
  const maxDayInPrevMonth = new Date(year, month, 0).getDate();
  const safeDay = Math.min(day, maxDayInPrevMonth);
  return `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

function addOneMonthISO(isoDate: string): string {
  const [yStr, mStr, dStr] = isoDate.slice(0, 10).split('-');
  let year = Number(yStr);
  let month = Number(mStr) + 1;
  const day = Number(dStr);
  if (month > 12) {
    month = 1;
    year += 1;
  }
  const maxDayInNextMonth = new Date(year, month, 0).getDate();
  const safeDay = Math.min(day, maxDayInNextMonth);
  return `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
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
    'internet', 'vivo', 'claro', 'tim', 'oi ', 'aluguel', 'condominio', 'iptu',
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

async function fetchAccountTransactions(
    accountId: string,
    headers: Record<string, string>
): Promise<PluggyRawTransaction[]> {
  const allTxs: PluggyRawTransaction[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages && page <= 5) {
    const res = await fetch(
        `${PLUGGY_BASE_URL}/transactions?accountId=${accountId}&pageSize=100&page=${page}`,
        { headers }
    );

    if (!res.ok) break;

    const json: { results?: PluggyRawTransaction[]; totalPages?: number } = await res.json();
    const results = json.results || [];
    allTxs.push(...results);
    totalPages = Number(json.totalPages || 1);
    if (results.length < 100) break;
    page += 1;
  }

  return allTxs;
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
  pastBillIds: string[];
  latestPastDueISO: string | null;
  billsCount: number;
}> {
  const empty = {
    openBillAmount: null,
    openBillId: null,
    openBillDueDate: null,
    nextOpenBillAmount: null,
    nextOpenBillId: null,
    nextOpenBillDueDate: null,
    pastBillIds: [],
    latestPastDueISO: null,
    billsCount: 0,
  };

  try {
    const billsRes = await fetch(`${PLUGGY_BASE_URL}/bills?accountId=${accountId}`, {
      headers,
    });
    if (!billsRes.ok) return empty;

    const billsJson: { results?: PluggyRawBill[] } = await billsRes.json();
    const bills = (billsJson.results || []).sort((a, b) =>
        String(a.dueDate || '').localeCompare(String(b.dueDate || ''))
    );

    if (bills.length === 0) return empty;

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

    const nextBill = upcomingBills.find((b) => b.id !== currentBill?.id) || null;

    const rawTotal = Math.abs(Number(currentBill.totalAmount || 0));
    const nextRawTotal = nextBill ? Math.abs(Number(nextBill.totalAmount || 0)) : 0;

    return {
      openBillAmount: rawTotal > 0 ? rawTotal : null,
      openBillId: currentBill.id || null,
      openBillDueDate: formatPluggyShortDate(currentBill.dueDate),
      nextOpenBillAmount: nextRawTotal > 0 ? nextRawTotal : null,
      nextOpenBillId: nextBill?.id || null,
      nextOpenBillDueDate: formatPluggyShortDate(nextBill?.dueDate),
      pastBillIds,
      latestPastDueISO,
      billsCount: bills.length,
    };
  } catch {
    return empty;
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
      .select('credit_cards, user_id')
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

  await fetch(`${PLUGGY_BASE_URL}/items/${itemId}`, {
    method: 'PATCH',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({}),
  }).catch(() => null);

  const itemRes = await fetch(`${PLUGGY_BASE_URL}/items/${itemId}`, { headers });
  const itemData = itemRes.ok ? await itemRes.json() : null;
  const connectorName = itemData?.connector?.name || fallbackConnectorName;
  const status = itemData?.status || 'UPDATED';

  const accRes = await fetch(`${PLUGGY_BASE_URL}/accounts?itemId=${itemId}`, { headers });
  if (!accRes.ok) {
    throw new Error(`Erro ao listar contas Pluggy (${accRes.status})`);
  }
  const accJson = await accRes.json();
  const accounts: PluggyRawAccount[] = accJson.results || [];

  const todayISO = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(new Date());
  const [curYearStr, curMonthStr] = todayISO.split('-');
  const lastDayOfCurMonth = new Date(Number(curYearStr), Number(curMonthStr), 0).getDate();
  const endOfCurrentMonthISO = `${curYearStr}-${curMonthStr}-${String(lastDayOfCurMonth).padStart(
      2,
      '0'
  )}`;

  const creditAccounts = accounts.filter((acc) => acc.type === 'CREDIT');
  const billMetaByAccountId = new Map<
      string,
      {
        openBillId: string | null;
        openBillAmount: number | null;
        nextOpenBillId: string | null;
        pastBillIds: Set<string>;
        cycleStartISO: string;
        cycleEndISO: string;
        rawCloseISO: string | null;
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
      latestPastDueISO,
      billsCount,
    } = await fetchCurrentCycleBill(
        acc.id,
        acc.creditData?.balanceDueDate,
        todayISO,
        headers
    );

    const pastSet = new Set(pastBillIds);
    const rawCloseISO = acc.creditData?.balanceCloseDate
        ? String(acc.creditData.balanceCloseDate).slice(0, 10)
        : null;

    let cycleStartISO = subtractOneMonthISO(todayISO);
    let cycleEndISO = endOfCurrentMonthISO;

    if (rawCloseISO) {
      if (rawCloseISO >= todayISO) {
        cycleStartISO = subtractOneMonthISO(rawCloseISO);
        cycleEndISO = rawCloseISO;
      } else {
        cycleStartISO = rawCloseISO;
        cycleEndISO = addOneMonthISO(rawCloseISO);
      }
    } else if (latestPastDueISO) {
      cycleStartISO = latestPastDueISO;
      cycleEndISO = addOneMonthISO(latestPastDueISO);
    }

    billMetaByAccountId.set(acc.id, {
      openBillId,
      openBillAmount,
      nextOpenBillId,
      pastBillIds: pastSet,
      cycleStartISO,
      cycleEndISO,
      rawCloseISO,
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
  }
  const { data: existingRows } = await existingQuery;

  const existingById = new Map((existingRows || []).map((r) => [r.id, r]));
  const manualCandidates = (existingRows || []).filter((r) => !r.id.startsWith('pluggy-'));
  const claimedManualIds = new Set<string>();
  const existingInvoicePayments = (existingRows || []).filter((r) => r.kind === 'invoice_payment');

  const fromDateObj = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);
  const fromDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(fromDateObj);

  const openCycleSumByAccountId = new Map<string, number>();
  const nextCycleSumByAccountId = new Map<string, number>();
  const rawTxCountByAccountId = new Map<string, number>();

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
  }> = [];

  for (const acc of accounts) {
    const accountBankName = resolveInstitutionName(
        connectorName,
        acc.name,
        acc.marketingName
    );
    const billMeta = billMetaByAccountId.get(acc.id);
    const pluggyTxs = await fetchAccountTransactions(acc.id, headers);
    rawTxCountByAccountId.set(acc.id, pluggyTxs.length);

    let cardOpenCycleSum = 0;
    let cardNextCycleSum = 0;

    for (const tx of pluggyTxs) {
      if (String(tx.status || '').toUpperCase() === 'CANCELLED') continue;

      const pluggyTxId = `pluggy-${tx.id}`;
      const absAmount = Math.abs(Number(tx.amount || 0));
      if (absAmount <= 0) continue;

      const rawDate = tx.date ? new Date(tx.date) : new Date();
      const txDate = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
      }).format(rawDate);

      const isCreditCharge =
          acc.type === 'CREDIT' &&
          (tx.type === 'DEBIT' || (!tx.type && Number(tx.amount || 0) > 0));

      if (isCreditCharge && billMeta) {
        const txBillId = tx.creditCardMetadata?.billId || null;
        const belongsToPastBill = txBillId ? billMeta.pastBillIds.has(txBillId) : false;

        if (!belongsToPastBill) {
          if (billMeta.openBillId) {
            // Já existe fatura fechada atual (ex.: 11/12):
            // Só entra nela o que tem o mesmo billId; compras novas (billId null ou próximo) vão para a nova fatura em aberto
            if (txBillId === billMeta.openBillId) {
              cardOpenCycleSum += absAmount;
            } else {
              cardNextCycleSum += absAmount;
            }
          } else {
            // Fatura do ciclo atual ainda está aberta (sem fechamento):
            // Tudo do ciclo corrente entra na fatura em aberto
            if (txDate >= billMeta.cycleStartISO) {
              cardOpenCycleSum += absAmount;
            }
          }
        }
      }

      if (txDate < fromDate || txDate > endOfCurrentMonthISO) continue;

      const txTime = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(rawDate);

      const cleanTitle = String(tx.description || 'Lançamento bancário').trim();
      const normTitle = normalizeText(cleanTitle);

      let kind: TransactionKind = 'expense';
      let method: PaymentMethod = 'Crédito';

      if (acc.type === 'CREDIT') {
        if (isCreditCharge) {
          kind = 'expense';
          method = 'Crédito';
        } else {
          kind = 'invoice_payment';
          method = 'Crédito';
        }
      } else {
        if (tx.type === 'CREDIT') continue;

        if (
            /pagamento\s*(de\s*)?fatura|pagto\s*fatura|fatura\s*cartao|pagamento\s*cartao/.test(
                normTitle
            )
        ) {
          kind = 'invoice_payment';
          method = 'Débito';
        } else if (
            normTitle.includes('mesma titularidade') ||
            (firstName.length >= 3 && normTitle.includes(firstName) && normTitle.includes('pix'))
        ) {
          kind = 'transfer';
          method = 'Pix';
        } else {
          kind = 'expense';
          method = normTitle.includes('pix') ? 'Pix' : 'Débito';
        }
      }

      const existingRow = existingById.get(pluggyTxId);

      if (!existingRow) {
        if (kind === 'expense') {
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

      const inferredCat = inferCategory(cleanTitle, userRules, tx.creditCardMetadata);
      const preservedCat =
          existingRow?.category && existingRow.category !== 'other'
              ? (existingRow.category as CategoryType)
              : inferredCat;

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
      });
    }

    if (acc.type === 'CREDIT') {
      openCycleSumByAccountId.set(acc.id, Number(cardOpenCycleSum.toFixed(2)));
      nextCycleSumByAccountId.set(acc.id, Number(cardNextCycleSum.toFixed(2)));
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
       }) => {
        const rawBalance = Math.abs(Number(acc.balance || 0));
        const txOpenCycle = openCycleSumByAccountId.get(acc.id) ?? 0;
        const txNextCycle = nextCycleSumByAccountId.get(acc.id) ?? 0;
        const rawTxCount = rawTxCountByAccountId.get(acc.id) ?? 0;
        const prevCard = previousCardsMap.get(acc.id);

        // Quando não há fatura fechada pendente, o saldo da conta de crédito na Pluggy (rawBalance)
        // já reflete o total atualmente em aberto
        const resolvedOpenCycle =
            openBillAmount === null
                ? Number(Math.max(txOpenCycle, rawBalance).toFixed(2))
                : txOpenCycle;

        // Quando há fatura fechada pendente (ex.: 11/12), a diferença entre rawBalance e openBillAmount
        // ou a soma dos lançamentos pós-fechamento traz o valor exato da nova fatura em aberto
        const balanceDeltaAfterClosed =
            openBillAmount !== null && rawBalance > openBillAmount
                ? Number((rawBalance - openBillAmount).toFixed(2))
                : 0;

        const resolvedNextCycle = Number(
            Math.max(txNextCycle, nextOpenBillAmount ?? 0, balanceDeltaAfterClosed).toFixed(2)
        );

        const hasAutomaticData =
            (openBillAmount !== null && openBillAmount > 0) ||
            resolvedOpenCycle > 0 ||
            resolvedNextCycle > 0;

        const rawDueISO = acc.creditData?.balanceDueDate
            ? String(acc.creditData.balanceDueDate).slice(0, 10)
            : null;
        const isDueInPast = rawDueISO ? rawDueISO < todayISO : false;

        const resolvedDueDate =
            openBillDueDate ||
            (!isDueInPast ? formatPluggyShortDate(rawDueISO) : 'Em aberto') ||
            'Em aberto';

        return {
          accountId: acc.id,
          name: bankLabel,
          balance: rawBalance,
          openBillAmount,
          openBillId,
          openCycleAmount: resolvedOpenCycle,
          nextOpenBillAmount,
          nextDueDate: nextOpenBillDueDate || 'Em aberto',
          nextCycleAmount: resolvedNextCycle,
          manualOpenAmount: hasAutomaticData ? null : (prevCard?.manualOpenAmount ?? null),
          rawBillsCount: billsCount,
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
        };
      }
  );

  const { error: connUpsertError } = await db
      .from('finago_bank_connections')
      .upsert(
          {
            item_id: itemId,
            ...(resolvedUserId ? { user_id: resolvedUserId } : {}),
            connector_name: connectorName,
            status,
            last_sync_at: new Date().toISOString(),
            credit_cards: creditCards,
          },
          { onConflict: 'item_id' }
      );

  if (connUpsertError) {
    throw new Error(`Erro ao salvar banco no Supabase: ${connUpsertError.message}`);
  }

  if (rowsToUpsert.length > 0) {
    const { error: upsertError } = await db
        .from('finago_transactions')
        .upsert(rowsToUpsert, { onConflict: 'id' });

    if (upsertError) {
      throw new Error(`Erro ao salvar lançamentos no Supabase: ${upsertError.message}`);
    }
  }

  return {
    importedCount: rowsToUpsert.length,
    accountsCount: accounts.length,
    connectorName,
    creditCards,
  };
}