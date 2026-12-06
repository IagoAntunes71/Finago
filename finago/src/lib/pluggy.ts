import { supabaseAdmin } from '@/lib/supabase';
import {
  BankConnection,
  BankCreditCard,
  CategoryType,
  PaymentMethod,
  TransactionKind,
} from '@/types/finance';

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
  creditCardMetadata?: {
    billId?: string | null;
    installmentNumber?: number | null;
    totalInstallments?: number | null;
  } | null;
}

interface PluggyRawItem {
  id: string;
  status?: string;
  connector?: {
    name?: string;
  };
}

function normalizeText(text: string): string {
  return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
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

function inferCategory(title: string): CategoryType {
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

export async function createPluggyConnectToken(itemId?: string): Promise<string> {
  const apiKey = await getPluggyApiKey();

  const res = await fetch(`${PLUGGY_BASE_URL}/connect_token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-KEY': apiKey,
    },
    body: JSON.stringify(itemId ? { itemId } : {}),
  });

  if (!res.ok) {
    throw new Error(`Erro ao gerar Connect Token (${res.status})`);
  }

  const data = await res.json();
  return data.accessToken;
}

export async function discoverPluggyItems(): Promise<void> {
  try {
    const apiKey = await getPluggyApiKey();
    const res = await fetch(`${PLUGGY_BASE_URL}/items`, {
      headers: { 'X-API-KEY': apiKey },
    });
    if (!res.ok) return;

    const json: { results?: PluggyRawItem[] } = await res.json();
    const items = json.results || [];
    if (items.length === 0) return;

    const { data: existing } = await supabaseAdmin
        .from('finago_bank_connections')
        .select('item_id');

    const existingSet = new Set((existing || []).map((row) => row.item_id));
    const missing = items.filter((it) => it.id && !existingSet.has(it.id));

    for (const item of missing) {
      await supabaseAdmin.from('finago_bank_connections').upsert({
        item_id: item.id,
        connector_name: item.connector?.name || 'Banco conectado',
        status: item.status || 'UPDATED',
        last_sync_at: new Date().toISOString(),
      });
    }
  } catch {
    // Ignora silenciosamente se o plano Pluggy não expuser listagem global /items
  }
}

async function fetchCurrentMonthBill(
    accountId: string,
    balanceDueDate: string | null | undefined,
    headers: Record<string, string>
): Promise<{ openBillAmount: number | null; openBillId: string | null }> {
  try {
    const billsRes = await fetch(`${PLUGGY_BASE_URL}/bills?accountId=${accountId}`, {
      headers,
    });
    if (!billsRes.ok) {
      return { openBillAmount: null, openBillId: null };
    }

    const billsJson: { results?: PluggyRawBill[] } = await billsRes.json();
    const bills = billsJson.results || [];
    if (bills.length === 0) {
      return { openBillAmount: null, openBillId: null };
    }

    const todayISO = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
    }).format(new Date());
    const currentMonthPrefix = todayISO.slice(0, 7);
    const targetDueISO = balanceDueDate ? String(balanceDueDate).slice(0, 10) : null;

    // 1. Prioriza a fatura explicitamente marcada como OPEN (ciclo atual)
    let currentBill = bills.find(
        (b) => String(b.state || '').toUpperCase() === 'OPEN'
    );

    // 2. Se não vier state OPEN, busca pela data de vencimento atual ou do mês corrente
    if (!currentBill && targetDueISO) {
      currentBill = bills.find(
          (b) =>
              String(b.dueDate || '').slice(0, 10) === targetDueISO &&
              String(b.state || '').toUpperCase() !== 'PAID'
      );
    }

    if (!currentBill) {
      currentBill = bills.find(
          (b) =>
              String(b.dueDate || '').startsWith(currentMonthPrefix) &&
              String(b.state || '').toUpperCase() !== 'PAID'
      );
    }

    if (!currentBill) {
      return { openBillAmount: null, openBillId: null };
    }

    return {
      openBillAmount: Math.abs(Number(currentBill.totalAmount || 0)),
      openBillId: currentBill.id || null,
    };
  } catch {
    return { openBillAmount: null, openBillId: null };
  }
}

export async function syncPluggyItem(
    itemId: string,
    fallbackConnectorName = 'Banco conectado'
): Promise<{
  importedCount: number;
  accountsCount: number;
  connectorName: string;
  creditCards: BankCreditCard[];
}> {
  const apiKey = await getPluggyApiKey();
  const headers = { 'X-API-KEY': apiKey };

  // 1. Buscar metadados da conexão (Item)
  const itemRes = await fetch(`${PLUGGY_BASE_URL}/items/${itemId}`, { headers });
  const itemData = itemRes.ok ? await itemRes.json() : null;
  const connectorName = itemData?.connector?.name || fallbackConnectorName;
  const status = itemData?.status || 'UPDATED';

  // 2. Buscar contas vinculadas ao Item
  const accRes = await fetch(`${PLUGGY_BASE_URL}/accounts?itemId=${itemId}`, { headers });
  if (!accRes.ok) {
    throw new Error(`Erro ao listar contas Pluggy (${accRes.status})`);
  }
  const accJson = await accRes.json();
  const accounts: PluggyRawAccount[] = accJson.results || [];

  // Mapear cada cartão de crédito buscando a fatura do mês atual (sem parcelas futuras)
  const creditAccounts = accounts.filter((acc) => acc.type === 'CREDIT');
  const openBillByAccountId = new Map<string, string | null>();
  const creditCards: BankCreditCard[] = [];

  for (const acc of creditAccounts) {
    const bankLabel = resolveInstitutionName(
        connectorName,
        acc.name,
        acc.marketingName
    );
    const { openBillAmount, openBillId } = await fetchCurrentMonthBill(
        acc.id,
        acc.creditData?.balanceDueDate,
        headers
    );
    openBillByAccountId.set(acc.id, openBillId);

    creditCards.push({
      accountId: acc.id,
      name: bankLabel,
      balance: Math.abs(Number(acc.balance || 0)),
      openBillAmount,
      openBillId,
      creditLimit:
          acc.creditData?.creditLimit != null ? Number(acc.creditData.creditLimit) : null,
      availableCreditLimit:
          acc.creditData?.availableCreditLimit != null
              ? Number(acc.creditData.availableCreditLimit)
              : null,
      dueDate: formatPluggyShortDate(acc.creditData?.balanceDueDate),
      closeDate: formatPluggyShortDate(acc.creditData?.balanceCloseDate),
      brand: acc.creditData?.brand || null,
      level: acc.creditData?.level || null,
    });
  }

  const { error: connErr } = await supabaseAdmin.from('finago_bank_connections').upsert({
    item_id: itemId,
    connector_name: connectorName,
    status,
    last_sync_at: new Date().toISOString(),
    credit_cards: creditCards,
  });

  if (connErr) {
    await supabaseAdmin.from('finago_bank_connections').upsert({
      item_id: itemId,
      connector_name: connectorName,
      status,
      last_sync_at: new Date().toISOString(),
    });
  }

  // 3. Buscar nome do usuário para detectar transferências próprias
  const { data: cfgData } = await supabaseAdmin
      .from('finago_config')
      .select('user_name')
      .eq('id', 1)
      .single();
  const firstName = normalizeText(cfgData?.user_name || '').split(' ')[0];

  // 4. Buscar lançamentos já salvos no Finago
  const { data: existingRows } = await supabaseAdmin
      .from('finago_transactions')
      .select('id, amount, date, kind');

  const existingIds = new Set((existingRows || []).map((r) => r.id));
  const manualCandidates = (existingRows || []).filter((r) => !r.id.startsWith('pluggy-'));
  const claimedManualIds = new Set<string>();
  const existingInvoicePayments = (existingRows || []).filter((r) => r.kind === 'invoice_payment');

  const todayISO = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(new Date());
  const [curYearStr, curMonthStr] = todayISO.split('-');
  const lastDayOfCurMonth = new Date(Number(curYearStr), Number(curMonthStr), 0).getDate();
  const endOfCurrentMonthISO = `${curYearStr}-${curMonthStr}-${String(lastDayOfCurMonth).padStart(
      2,
      '0'
  )}`;

  const fromDateObj = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000);
  const fromDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(fromDateObj);

  const rowsToUpsert: Array<{
    id: string;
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
    const openBillId = openBillByAccountId.get(acc.id) || null;

    const txRes: Response = await fetch(
        `${PLUGGY_BASE_URL}/transactions?accountId=${acc.id}&pageSize=100`,
        { headers }
    );
    if (!txRes.ok) continue;

    const txJson: { results?: PluggyRawTransaction[] } = await txRes.json();
    const pluggyTxs = txJson.results || [];

    for (const tx of pluggyTxs) {
      const pluggyTxId = `pluggy-${tx.id}`;
      const absAmount = Math.abs(Number(tx.amount || 0));
      if (absAmount <= 0) continue;

      const rawDate = tx.date ? new Date(tx.date) : new Date();
      const txDate = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
      }).format(rawDate);

      // Ignora transações fora da janela passada ou lançamentos futuros de parcelas
      if (txDate < fromDate || txDate > endOfCurrentMonthISO) continue;

      // Se o cartão informou a fatura aberta atual e a transação pertence a uma fatura futura, ignora
      if (
          acc.type === 'CREDIT' &&
          openBillId &&
          tx.creditCardMetadata?.billId &&
          tx.creditCardMetadata.billId !== openBillId &&
          txDate > todayISO
      ) {
        continue;
      }

      const txTime = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(rawDate);

      const cleanTitle = String(tx.description || 'Lançamento bancário').trim();
      const normTitle = normalizeText(cleanTitle);

      let kind: TransactionKind = 'expense';
      let method: PaymentMethod = 'Cartão';

      if (acc.type === 'CREDIT') {
        if (tx.type === 'DEBIT') {
          kind = 'expense';
          method = 'Cartão';
        } else {
          kind = 'invoice_payment';
          method = 'Cartão';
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

      if (!existingIds.has(pluggyTxId)) {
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

      rowsToUpsert.push({
        id: pluggyTxId,
        title: cleanTitle,
        amount: absAmount,
        method,
        kind,
        category: inferCategory(cleanTitle),
        date: txDate,
        time: txTime,
        bank_name: accountBankName,
        item_id: itemId,
      });
    }
  }

  if (rowsToUpsert.length > 0) {
    const { error: upsertError } = await supabaseAdmin
        .from('finago_transactions')
        .upsert(rowsToUpsert);

    if (upsertError) {
      const fallbackRows = rowsToUpsert.map(({ bank_name: _b, item_id: _i, ...rest }) => rest);
      const { error: fallbackError } = await supabaseAdmin
          .from('finago_transactions')
          .upsert(fallbackRows);
      if (fallbackError) {
        throw new Error(`Erro ao salvar no Supabase: ${fallbackError.message}`);
      }
    }
  }

  return {
    importedCount: rowsToUpsert.length,
    accountsCount: accounts.length,
    connectorName,
    creditCards,
  };
}