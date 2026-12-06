import { NextRequest, NextResponse } from 'next/server';
import { requireAuthUser } from '@/lib/serverAuth';
import { createPluggyConnectToken } from '@/lib/pluggy';

export async function POST(req: NextRequest) {
  const user = await requireAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const host = req.headers.get('host') || '';
    const proto = req.headers.get('x-forwarded-proto') || 'https';
    const isPublicHttps = host && !host.includes('localhost') && !host.includes('127.0.0.1');
    const webhookUrl = isPublicHttps ? `${proto}://${host}/api/open-finance/webhook` : undefined;

    const accessToken = await createPluggyConnectToken(body?.itemId, webhookUrl);
    return NextResponse.json({ accessToken });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao gerar token Pluggy';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}