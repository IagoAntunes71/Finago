import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { syncPluggyItem } from '@/lib/pluggy';

export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { data, error } = await supabaseAdmin.from('finago_bank_connections')
    .select('item_id, user_id, connector_name')
    .not('user_id', 'is', null);

  if (error) return NextResponse.json({ ok: false }, { status: 500 });

  let failed = 0;
  for (const connection of data) {
    try {
      await syncPluggyItem(connection.item_id, connection.connector_name, connection.user_id);
    } catch (error) {
      failed += 1;
      console.error('Falha na reconciliação Pluggy', error);
    }
  }

  return NextResponse.json({ synced: data.length - failed, failed }, { status: failed ? 500 : 200 });
}
