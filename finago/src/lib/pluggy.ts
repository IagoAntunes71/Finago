import { supabaseAdmin } from '@/lib/supabase';
import { CategoryType, PaymentMethod, Transaction, TransactionKind } from '@/types/finance';

const PLUGGY_BASE_URL = 'https://api.pluggy.ai';

export interface BankConnection {
    item_id: string;
    connector_name: string;
    status: string;
    last_sync_at: string | null;
}

function normalizeText(text: string): string {
    return text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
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

    if (foodKeywords.some((kw) => normalized.includes(kw))) return 'food';
    if (transportKeywords.some((kw) => normalized.includes(kw))) return 'transport';
    if (marketKeywords.some((kw) => normalized.includes(kw))) return 'market';
    return 'other';
}

function daysBetween(dateA: string, dateB: string): number {
    const a = new Date(`${dateA}T12:00:00Z`).getTime();
    const b = new Date(`${dateB}T12:00:00Z`).getTime();
    return Math.abs(Math.round((a - b) / (1000 * 60 * 60 * 24)));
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

export async function syncPluggyItem(
    itemId: string,
    fallbackConnectorName = 'Banco conectado'
): Promise<{ importedCount: number; connectorName: string }> {
    const apiKey = await getPluggyApiKey();
    const headers = { 'X-API-KEY': apiKey };

    // 1. Buscar metadados da conexão (Item)
    const itemRes = await fetch(`${PLUGGY_BASE_URL}/items/${itemId}`, { headers });
    const itemData = itemRes.ok ? await itemRes.json() : null;
    const connectorName = itemData?.connector?.name || fallbackConnectorName;
    const status = itemData?.status || 'UPDATED';

    await supabaseAdmin.from('finago_bank_connections').upsert({
        item_id: itemId,
        connector_name: connectorName,
        status,
        last_sync_at: new Date().toISOString(),
    });

    // 2. Buscar nome do usuário para detectar transferências próprias
    const { data: cfgData } = await supabaseAdmin
        .from('finago_config')
        .select('user_name')
        .eq('id', 1)
        .single();
    const firstName = normalizeText(cfgData?.user_name || '').split(' ')[0];

    // 3. Buscar lançamentos já salvos no Finago (para anti-duplicidade com Apple Pay)
    const { data: existingRows } = await supabaseAdmin
        .from('finago_transactions')
        .select('id, amount, date, kind');

    const existingIds = new Set((existingRows || []).map((r) => r.id));
    const manualCandidates = (existingRows || []).filter((r) => !r.id.startsWith('pluggy-'));
    const claimedManualIds = new Set<string>();
    const existingInvoicePayments = (existingRows || []).filter((r) => r.kind === 'invoice_payment');

    // 4. Buscar contas vinculadas ao Item (Conta Corrente e Cartão de Crédito)
    const accRes = await fetch(`${PLUGGY_BASE_URL}/accounts?itemId=${itemId}`, { headers });
    if (!accRes.ok) {
        return { importedCount: 0, connectorName };
    }
    const accJson = await accRes.json();
    const accounts = accJson.results || [];

    // Janela dos últimos 30 dias
    const fromDateObj = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const fromDate = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
    }).format(fromDateObj);

    const rowsToUpsert: Transaction[] = [];

    for (const acc of accounts) {
        const txRes = await fetch(
            `${PLUGGY_BASE_URL}/transactions?accountId=${acc.id}&from=${fromDate}&pageSize=200`,
            { headers }
        );
        if (!txRes.ok) continue;

        const txJson = await txRes.json();
        const pluggyTxs = txJson.results || [];

        for (const tx of pluggyTxs) {
            const pluggyTxId = `pluggy-${tx.id}`;
            const absAmount = Math.abs(Number(tx.amount || 0));
            if (absAmount <= 0) continue;

            const rawDate = tx.date ? new Date(tx.date) : new Date();
            const txDate = new Intl.DateTimeFormat('en-CA', {
                timeZone: 'America/Sao_Paulo',
            }).format(rawDate);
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
                    // Pagamento ou estorno na fatura do cartão
                    kind = 'invoice_payment';
                    method = 'Cartão';
                }
            } else {
                // Conta corrente / poupança (BANK)
                if (tx.type === 'CREDIT') {
                    // Entradas/salários não somam nos gastos do orçamento
                    continue;
                }

                if (/pagamento\s*(de\s*)?fatura|pagto\s*fatura|fatura\s*cartao|pagamento\s*cartao/.test(normTitle)) {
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

            // Evita duplicar gasto já registrado pelo Apple Pay / manual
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
                    if (duplicateInvoice) {
                        continue;
                    }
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
            });
        }
    }

    if (rowsToUpsert.length > 0) {
        await supabaseAdmin.from('finago_transactions').upsert(rowsToUpsert);
    }

    return { importedCount: rowsToUpsert.length, connectorName };
}