import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/serverAuth';
import { syncPluggyItem } from '@/lib/pluggy';
import { BankCreditCard } from '@/types/finance';

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { user, db } = auth;

  const { data, error } = await db
      .from('finago_bank_connections')
      .select('*')
      .eq('user_id', user.id)
      .order('last_sync_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ connections: data || [] });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { user, db } = auth;
  const body = await req.json().catch(() => ({}));

  try {
    const results: Array<{
      itemId: string;
      connectorName: string;
      importedCount: number;
      accountsCount: number;
    }> = [];

    if (body?.itemId) {
      const synced = await syncPluggyItem(
          String(body.itemId),
          String(body.connectorName || 'Banco conectado'),
          user.id,
          db
      );
      results.push({
        itemId: String(body.itemId),
        connectorName: synced.connectorName,
        importedCount: synced.importedCount,
        accountsCount: synced.accountsCount,
      });
    } else {
      const { data: existingConns, error: listErr } = await db
          .from('finago_bank_connections')
          .select('item_id, connector_name')
          .eq('user_id', user.id);

      if (listErr) {
        return NextResponse.json({ error: listErr.message }, { status: 500 });
      }

      for (const conn of existingConns || []) {
        const synced = await syncPluggyItem(
            conn.item_id,
            conn.connector_name || 'Banco conectado',
            user.id,
            db
        );
        results.push({
          itemId: conn.item_id,
          connectorName: synced.connectorName,
          importedCount: synced.importedCount,
          accountsCount: synced.accountsCount,
        });
      }
    }

    const { data: updatedConns } = await db
        .from('finago_bank_connections')
        .select('*')
        .eq('user_id', user.id)
        .order('last_sync_at', { ascending: false });

    return NextResponse.json({
      ok: true,
      results,
      connections: updatedConns || [],
    });
  } catch (err) {
    const message =
        err instanceof Error ? err.message : 'Erro ao sincronizar Open Finance';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { user, db } = auth;
  const body = await req.json();
  const { itemId, accountId, manualOpenAmount } = body || {};

  if (!itemId || !accountId) {
    return NextResponse.json(
        { error: 'itemId e accountId são obrigatórios' },
        { status: 400 }
    );
  }

  const { data: conn, error: fetchErr } = await db
      .from('finago_bank_connections')
      .select('credit_cards')
      .eq('item_id', itemId)
      .eq('user_id', user.id)
      .maybeSingle();

  if (fetchErr || !conn) {
    return NextResponse.json(
        { error: fetchErr?.message || 'Conexão não encontrada' },
        { status: 404 }
    );
  }

  const updatedCards = (Array.isArray(conn.credit_cards) ? conn.credit_cards : []).map(
      (card: BankCreditCard) =>
          card.accountId === accountId
              ? { ...card, manualOpenAmount: manualOpenAmount ?? null }
              : card
  );

  const { error: updateErr } = await db
      .from('finago_bank_connections')
      .update({ credit_cards: updatedCards })
      .eq('item_id', itemId)
      .eq('user_id', user.id);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  const { data: allConns } = await db
      .from('finago_bank_connections')
      .select('*')
      .eq('user_id', user.id)
      .order('last_sync_at', { ascending: false });

  return NextResponse.json({ ok: true, connections: allConns || [] });
}

export async function DELETE(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { user, db } = auth;
  const { searchParams } = new URL(req.url);
  const itemId = searchParams.get('itemId');

  if (!itemId) {
    return NextResponse.json({ error: 'itemId obrigatório' }, { status: 400 });
  }

  const { error } = await db
      .from('finago_bank_connections')
      .delete()
      .eq('item_id', itemId)
      .eq('user_id', user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}