import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { discoverPluggyItems, syncPluggyItem } from '@/lib/pluggy';

function isAuthorized(req: NextRequest): boolean {
  const expected = process.env.NEXT_PUBLIC_FINAGO_TOKEN;
  const cronSecret = process.env.CRON_SECRET;
  const headerToken =
      req.headers.get('x-api-key') ||
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

  if (cronSecret && headerToken === cronSecret) return true;
  if (!expected) return true;
  return headerToken === expected;
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const onlyList = searchParams.get('onlyList') === '1';

  if (onlyList) {
    const { data: connections } = await supabaseAdmin
        .from('finago_bank_connections')
        .select('*')
        .order('created_at', { ascending: false });

    return NextResponse.json({ connections: connections || [] });
  }

  await discoverPluggyItems();

  const { data: connections } = await supabaseAdmin
      .from('finago_bank_connections')
      .select('*')
      .order('created_at', { ascending: false });

  const results = [];
  for (const conn of connections || []) {
    const res = await syncPluggyItem(conn.item_id, conn.connector_name);
    results.push(res);
  }

  const { data: updatedConnections } = await supabaseAdmin
      .from('finago_bank_connections')
      .select('*')
      .order('created_at', { ascending: false });

  return NextResponse.json({ ok: true, results, connections: updatedConnections || [] });
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));

    if (body?.itemId) {
      const result = await syncPluggyItem(body.itemId, body.connectorName);
      const { data: connections } = await supabaseAdmin
          .from('finago_bank_connections')
          .select('*')
          .order('created_at', { ascending: false });

      return NextResponse.json({ ok: true, results: [result], connections: connections || [] });
    }

    await discoverPluggyItems();

    const { data: connections } = await supabaseAdmin
        .from('finago_bank_connections')
        .select('*');

    const results = [];
    for (const conn of connections || []) {
      const res = await syncPluggyItem(conn.item_id, conn.connector_name);
      results.push(res);
    }

    const { data: updatedConnections } = await supabaseAdmin
        .from('finago_bank_connections')
        .select('*')
        .order('created_at', { ascending: false });

    return NextResponse.json({ ok: true, results, connections: updatedConnections || [] });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro na sincronização';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const itemId = searchParams.get('itemId');
  if (!itemId) {
    return NextResponse.json({ error: 'itemId obrigatório' }, { status: 400 });
  }

  const { error } = await supabaseAdmin
      .from('finago_bank_connections')
      .delete()
      .eq('item_id', itemId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}