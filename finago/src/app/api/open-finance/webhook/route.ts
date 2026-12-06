import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { syncPluggyItem } from '@/lib/pluggy';

export async function GET() {
  return NextResponse.json({ ok: true, service: 'finago-pluggy-webhook' });
}

export async function POST(req: NextRequest) {
  try {
    const expectedSecret = process.env.PLUGGY_WEBHOOK_SECRET;
    if (expectedSecret) {
      const headerSecret = req.headers.get('x-pluggy-webhook-secret') || '';
      const querySecret = new URL(req.url).searchParams.get('secret') || '';
      if (headerSecret !== expectedSecret && querySecret !== expectedSecret) {
        return NextResponse.json({ error: 'Webhook não autorizado' }, { status: 401 });
      }
    }

    const payload = await req.json().catch(() => ({}));
    const event = String(payload?.event || '');
    const itemId = String(
        payload?.itemId || payload?.data?.itemId || payload?.item?.id || ''
    ).trim();

    const supportedEvents = ['item/updated', 'item/error', 'item/waiting_user_input',
      'transactions/created', 'transactions/updated', 'transactions/deleted'];
    if (!itemId || !supportedEvents.includes(event)) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const { data: conn } = await supabaseAdmin
        .from('finago_bank_connections')
        .select('item_id, user_id, connector_name')
        .eq('item_id', itemId)
        .maybeSingle();

    if (!conn) {
      return NextResponse.json({ ok: true, ignored: 'unknown_item' });
    }

    if (event === 'item/error' || event === 'item/waiting_user_input') {
      await supabaseAdmin
          .from('finago_bank_connections')
          .update({
            status: event === 'item/error' ? 'LOGIN_ERROR' : 'WAITING_USER_INPUT',
          })
          .eq('item_id', itemId);

      return NextResponse.json({ ok: true, event, itemId });
    }

    if (event === 'transactions/deleted' && Array.isArray(payload?.transactionIds)) {
      const deletedIds = (payload.transactionIds as string[]).map((id) => `pluggy-${id}`);
      if (deletedIds.length > 0 && conn.user_id) {
        await supabaseAdmin
            .from('finago_transactions')
            .delete()
            .in('id', deletedIds)
            .eq('user_id', conn.user_id)
            .eq('item_id', itemId);
      }
    }

    const syncResult = await syncPluggyItem(
        itemId,
        conn.connector_name || 'Banco conectado',
        conn.user_id || undefined
    );

    return NextResponse.json({
      ok: true,
      event,
      itemId,
      importedCount: syncResult.importedCount,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro no webhook Pluggy';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}