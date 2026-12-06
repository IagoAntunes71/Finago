import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/serverAuth';
import { CategoryType, Transaction } from '@/types/finance';
import {
  hasInstallmentPattern,
  matchUserCategoryRule,
  normalizePaymentMethod,
} from '@/utils/financeHelpers';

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
            : rawCategory;

    return {
      id: row.id,
      title: row.title,
      amount: Number(row.amount),
      method: normalizePaymentMethod(row.method),
      kind: row.kind || 'expense',
      category: resolvedCategory,
      date: row.date,
      time: row.time,
      bankName: row.bank_name || undefined,
      itemId: row.item_id || undefined,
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

  const { data: rulesRows } = await db
      .from('finago_category_rules')
      .select('keyword, category')
      .eq('user_id', user.id);

  const userRules = (rulesRows || []).map((r) => ({
    keyword: r.keyword,
    category: r.category as CategoryType,
  }));

  const rows = items.map((t) => {
    const ruleCat = matchUserCategoryRule(t.title, userRules);
    const resolvedCategory: CategoryType =
        (!t.category || t.category === 'other') && ruleCat
            ? ruleCat
            : (!t.category || t.category === 'other') && hasInstallmentPattern(t.title)
                ? 'installments'
                : t.category || 'other';

    return {
      id: t.id,
      user_id: user.id,
      title: t.title,
      amount: Number(t.amount),
      method: normalizePaymentMethod(t.method),
      kind: t.kind || 'expense',
      category: resolvedCategory,
      date: t.date,
      time: t.time,
      bank_name: t.bankName || null,
      item_id: t.itemId || null,
    };
  });

  const { error } = await db
      .from('finago_transactions')
      .upsert(rows, { onConflict: 'id' });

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
  if (body.category) updates.category = body.category;
  if (body.title) updates.title = body.title;
  if (body.amount !== undefined) updates.amount = Number(body.amount);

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