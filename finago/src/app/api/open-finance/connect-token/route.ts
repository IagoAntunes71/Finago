import { NextRequest, NextResponse } from 'next/server';
import { createPluggyConnectToken } from '@/lib/pluggy';

function isAuthorized(req: NextRequest): boolean {
    const expected = process.env.NEXT_PUBLIC_FINAGO_TOKEN;
    if (!expected) return true;
    const headerToken =
        req.headers.get('x-api-key') ||
        req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    return headerToken === expected;
}

export async function POST(req: NextRequest) {
    if (!isAuthorized(req)) {
        return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    try {
        const body = await req.json().catch(() => ({}));
        const accessToken = await createPluggyConnectToken(body?.itemId);
        return NextResponse.json({ accessToken });
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro ao conectar com Pluggy';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}