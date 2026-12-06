import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/serverAuth';
import { CategoryType, Transaction, TransactionKind } from '@/types/finance';
import {
  hasInstallmentPattern,
  matchUserCategoryRule,
  normalizePaymentMethod,
} from '@/utils/financeHelpers';

const VALID_CATEGORIES: CategoryType[] = [
  'food',
  'transport',
  'market',
  'bills',
  'installments',
  'other',
];

const VALID_KINDS: TransactionKind[] = [
  'expense',
  'invoice_payment',
  'transfer',
  'income',
];

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { user, db } = auth;

  const { data, error } = await db
      .from('finago_transactions')
      .select('*')
      .eq('user_id', user.id)
      .order('date', { ascending: false })
      .order('time', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const transactions: Transaction[] = (data || []).map((row) => {
    const rawCategory = (row.category || 'other') as CategoryType;
    const resolvedCategory: CategoryType =
        rawCategory === 'other' && hasInstallmentPattern(row.title)
            ? 'installments'
            : VALID_CATEGORIES.includes(rawCategory)
                ? rawCategory
                : 'other';

    return {
      id: row.id,
      title: row.title,
      amount: Number(row.amount),
      method: normalizePaymentMethod(row.method),
      kind: VALID_KINDS.includes(row.kind) ? row.kind : 'expense',
      category: resolvedCategory,
      date: row.date,
      time: row.time,
      bankName: row.bank_name || undefined,
      itemId: row.item_id || undefined,
      accountType: row.account_type || undefined,
      isFutureForecast: Boolean(row.is_future_forecast),
      billId: row.bill_id || undefined,
      billDueMonth: row.bill_due_month || undefined,
    };
  });

  return NextResponse.json({ transactions });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { user, db } = auth;
  const body = await req.json();
  const items: Transaction[] = Array.isArray(body) ? body : [body];

  if (items.length === 0) {
    return NextResponse.json({ error: 'Nenhum lançamento enviado.' }, { status: 400 });
  }

  const { data: rulesRows } = await db
      .from('finago_category_rules')
      .select('keyword, category')
      .eq('user_id', user.id);

  const userRules = (rulesRows || []).map((r) => ({
    keyword: r.keyword,
    category: r.category as CategoryType,
  }));

  const rows: Array<Record<string, unknown>> = [];

  for (const t of items) {
    const amountNum = Number(t?.amount);
    if (!t?.id || !t?.title || !Number.isFinite(amountNum) || amountNum <= 0) {
      return NextResponse.json({ error: 'Dados de lançamento inválidos.' }, { status: 400 });
    }

    const ruleCat = matchUserCategoryRule(t.title, userRules);
    const resolvedCategory: CategoryType =
        (!t.category || t.category === 'other') && ruleCat
            ? ruleCat
            : (!t.category || t.category === 'other') && hasInstallmentPattern(t.title)
                ? 'installments'
                : VALID_CATEGORIES.includes(t.category)
                    ? t.category
                    : 'other';

    const kindVal: TransactionKind = VALID_KINDS.includes(t.kind) ? t.kind : 'expense';

    rows.push({
      id: String(t.id),
      user_id: user.id,
      title: String(t.title).trim(),
      amount: amountNum,
      method: normalizePaymentMethod(t.method),
      kind: kindVal,
      category: resolvedCategory,
      date: String(t.date),
      time: String(t.time || '00:00'),
      bank_name: t.bankName || null,
      item_id: t.itemId || null,
      account_type: t.accountType || (normalizePaymentMethod(t.method) === 'Crédito' ? 'CREDIT' : 'CHECKING'),
      is_future_forecast: Boolean(t.isFutureForecast),
      bill_id: t.billId || null,
      bill_due_month: t.billDueMonth || null,
    });
  }

  let { error } = await db
      .from('finago_transactions')
      .upsert(rows, { onConflict: 'id' });

  if (error && /(account_type|is_future_forecast|bill_id|bill_due_month)/i.test(error.message || '')) {
    const legacyRows = rows.map(({ id, user_id, title, amount, method, kind, category, date, time, bank_name, item_id }) => ({
      id,
      user_id,
      title,
      amount,
      method,
      kind,
      category,
      date,
      time,
      bank_name,
      item_id,
    }));
    const retry = await db.from('finago_transactions').upsert(legacyRows, { onConflict: 'id' });
    error = retry.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function PATCH(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { user, db } = auth;
  const body = await req.json();
  if (!body?.id) {
    return NextResponse.json({ error: 'ID obrigatório' }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (body.category !== undefined) {
    if (!VALID_CATEGORIES.includes(body.category)) {
      return NextResponse.json({ error: 'Categoria inválida' }, { status: 400 });
    }
    updates.category = body.category;
  }
  if (body.title !== undefined) {
    const cleanTitle = String(body.title).trim();
    if (!cleanTitle) {
      return NextResponse.json({ error: 'Descrição inválida' }, { status: 400 });
    }
    updates.title = cleanTitle;
  }
  if (body.amount !== undefined) {
    const amountNum = Number(body.amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      return NextResponse.json({ error: 'Valor inválido' }, { status: 400 });
    }
    updates.amount = amountNum;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'Nenhum campo válido para atualizar' }, { status: 400 });
  }

  const { error } = await db
      .from('finago_transactions')
      .update(updates)
      .eq('id', body.id)
      .eq('user_id', user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { user, db } = auth;
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'ID obrigatório' }, { status: 400 });
  }

  const { error } = await db
      .from('finago_transactions')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
