import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { CategoryType, Transaction } from '@/types/finance';

function isAuthorized(req: NextRequest): boolean {
  const expected = process.env.NEXT_PUBLIC_FINAGO_TOKEN;
  if (!expected) return true;
  const headerToken =
      req.headers.get('x-api-key') ||
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  return headerToken === expected;
}

function parseAmount(raw: unknown): number {
  if (typeof raw === 'number') return raw;
  const cleaned = String(raw || '0')
      .replace(/[^\d,.-]/g, '')
      .replace(/\.(?=\d{3}(?:,|$))/g, '')
      .replace(',', '.');
  return Math.abs(parseFloat(cleaned)) || 0;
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
    'giraffas', 'habibs', 'spoleto',
  ];

  const transportKeywords = [
    'uber', '99app', '99pop', '99 ', 'cabify', 'indrive', 'posto', 'combustivel',
    'gasolina', 'etanol', 'shell', 'ipiranga', 'petrobras', 'br mania',
    'estacionamento', 'estapar', 'pedagio', 'sem parar', 'veloe', 'conectcar',
    'azul linhas', 'gol linhas', 'latam', 'metro', 'onibus',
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

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { data, error } = await supabaseAdmin
      .from('finago_transactions')
      .select('*')
      .order('date', { ascending: false })
      .order('time', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const transactions: Transaction[] = (data || []).map((row) => ({
    id: row.id,
    title: row.title,
    amount: Number(row.amount),
    method: row.method,
    kind: row.kind,
    category: row.category,
    date: row.date,
    time: row.time,
    bankName: row.bank_name || undefined,
    itemId: row.item_id || undefined,
  }));

  return NextResponse.json({ transactions });
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const body = await req.json();
  const items: Transaction[] = Array.isArray(body) ? body : [body];

  const now = new Date();
  const defaultDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(now);
  const defaultTime = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);

  const rows = items.map((item, idx) => {
    const cleanTitle = String(item.title || 'Compra Apple Pay').trim();
    const resolvedCategory = item.category ? item.category : inferCategory(cleanTitle);

    return {
      id: item.id || `finago-${Date.now()}-${idx}`,
      title: cleanTitle,
      amount: parseAmount(item.amount),
      method: item.method || 'Cartão',
      kind: item.kind || 'expense',
      category: resolvedCategory,
      date: item.date || defaultDate,
      time: item.time || defaultTime,
      bank_name: item.bankName || null,
      item_id: item.itemId || null,
    };
  });

  const { error } = await supabaseAdmin.from('finago_transactions').upsert(rows);

  if (error) {
    const fallbackRows = rows.map(({ bank_name: _b, item_id: _i, ...rest }) => rest);
    const { error: fallbackError } = await supabaseAdmin
        .from('finago_transactions')
        .upsert(fallbackRows);
    if (fallbackError) {
      return NextResponse.json({ error: fallbackError.message }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true, count: rows.length });
}

export async function PATCH(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const body = await req.json();
  const { id, category, kind } = body || {};

  if (!id) {
    return NextResponse.json({ error: 'ID obrigatório' }, { status: 400 });
  }

  const updates: Record<string, string> = {};
  if (category) updates.category = category;
  if (kind) updates.kind = kind;

  const { error } = await supabaseAdmin
      .from('finago_transactions')
      .update(updates)
      .eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'ID obrigatório' }, { status: 400 });
  }

  const { error } = await supabaseAdmin
      .from('finago_transactions')
      .delete()
      .eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}