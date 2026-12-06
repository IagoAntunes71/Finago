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
    const accessToken = await createPluggyConnectToken(body?.itemId);
    return NextResponse.json({ accessToken });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao gerar token Pluggy';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}