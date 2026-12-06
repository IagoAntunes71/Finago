import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { requireAuthUser } from '@/lib/serverAuth';
import { syncPluggyItem } from '@/lib/pluggy';
import { BankCreditCard } from '@/types/finance';

export async function GET(req: NextRequest) {
  const user = await requireAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const onlyList = searchParams.get('onlyList') === '1';

  const { data: connections } = await supabaseAdmin
      .from('finago_bank_connections')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

  if (onlyList) {
    return NextResponse.json({ connections: connections || [] });
  }

  const results = [];
  for (const conn of connections || []) {
    const res = await syncPluggyItem(conn.item_id, conn.connector_name, user.id);
    results.push(res);
  }

  const { data: updatedConnections } = await supabaseAdmin
      .from('finago_bank_connections')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

  return NextResponse.json({ ok: true, results, connections: updatedConnections || [] });
}

export async function POST(req: NextRequest) {
  const user = await requireAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));

    if (body?.itemId) {
      const { data: existingConn } = await supabaseAdmin
          .from('finago_bank_connections')
          .select('user_id')
          .eq('item_id', body.itemId)
          .maybeSingle();

      if (existingConn && existingConn.user_id && existingConn.user_id !== user.id) {
        return NextResponse.json({ error: 'Conexão pertence a outro usuário.' }, { status: 403 });
      }

      const result = await syncPluggyItem(body.itemId, body.connectorName, user.id);
      const { data: connections } = await supabaseAdmin
          .from('finago_bank_connections')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

      return NextResponse.json({ ok: true, results: [result], connections: connections || [] });
    }

    const { data: connections } = await supabaseAdmin
        .from('finago_bank_connections')
        .select('*')
        .eq('user_id', user.id);

    const results = [];
    for (const conn of connections || []) {
      const res = await syncPluggyItem(conn.item_id, conn.connector_name, user.id);
      results.push(res);
    }

    const { data: updatedConnections } = await supabaseAdmin
        .from('finago_bank_connections')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

    return NextResponse.json({ ok: true, results, connections: updatedConnections || [] });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro na sincronização';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const user = await requireAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const body = await req.json();
  const { itemId, accountId, manualOpenAmount } = body || {};
  if (!itemId || !accountId) {
    return NextResponse.json({ error: 'itemId e accountId são obrigatórios' }, { status: 400 });
  }

  const { data: conn } = await supabaseAdmin
      .from('finago_bank_connections')
      .select('*')
      .eq('item_id', itemId)
      .eq('user_id', user.id)
      .maybeSingle();

  if (!conn) {
    return NextResponse.json({ error: 'Conexão não encontrada' }, { status: 404 });
  }

  const cards: BankCreditCard[] = Array.isArray(conn.credit_cards) ? conn.credit_cards : [];
  const updatedCards = cards.map((card) =>
      card.accountId === accountId
          ? {
            ...card,
            manualOpenAmount:
                manualOpenAmount === null || manualOpenAmount === undefined
                    ? null
                    : Math.max(0, Number(manualOpenAmount)),
          }
          : card
  );

  await supabaseAdmin
      .from('finago_bank_connections')
      .update({ credit_cards: updatedCards })
      .eq('item_id', itemId)
      .eq('user_id', user.id);

  const { data: updatedConnections } = await supabaseAdmin
      .from('finago_bank_connections')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

  return NextResponse.json({ ok: true, connections: updatedConnections || [] });
}

export async function DELETE(req: NextRequest) {
  const user = await requireAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const itemId = searchParams.get('itemId');
  if (!itemId) {
    return NextResponse.json({ error: 'itemId obrigatório' }, { status: 400 });
  }

  await supabaseAdmin
      .from('finago_bank_connections')
      .delete()
      .eq('item_id', itemId)
      .eq('user_id', user.id);

  return NextResponse.json({ ok: true });
}