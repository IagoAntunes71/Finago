import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { requireAuthUser } from '@/lib/serverAuth';
import { Transaction } from '@/types/finance';

export async function GET(req: NextRequest) {
  const user = await requireAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { data, error } = await supabaseAdmin
      .from('finago_transactions')
      .select('*')
      .eq('user_id', user.id)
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
    kind: row.kind || 'expense',
    category: row.category || 'other',
    date: row.date,
    time: row.time,
    bankName: row.bank_name || undefined,
    itemId: row.item_id || undefined,
  }));

  return NextResponse.json({ transactions });
}

export async function POST(req: NextRequest) {
  const user = await requireAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const body = await req.json();
  const items: Transaction[] = Array.isArray(body) ? body : [body];

  const rows = items.map((t) => ({
    id: t.id,
    user_id: user.id,
    title: t.title,
    amount: Number(t.amount),
    method: t.method,
    kind: t.kind || 'expense',
    category: t.category || 'other',
    date: t.date,
    time: t.time,
    bank_name: t.bankName || null,
    item_id: t.itemId || null,
  }));

  const { error } = await supabaseAdmin.from('finago_transactions').upsert(rows);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function PATCH(req: NextRequest) {
  const user = await requireAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const body = await req.json();
  if (!body?.id) {
    return NextResponse.json({ error: 'ID obrigatório' }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (body.category) updates.category = body.category;
  if (body.title) updates.title = body.title;
  if (body.amount !== undefined) updates.amount = Number(body.amount);

  const { error } = await supabaseAdmin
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
  const user = await requireAuthUser(req);
  if (!user) {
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
      .eq('id', id)
      .eq('user_id', user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}