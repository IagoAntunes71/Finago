import { NextRequest, NextResponse } from 'next/server';
import { syncPluggyItem } from '@/lib/pluggy';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const itemId = body?.itemId || body?.data?.item?.id;

        if (itemId) {
            await syncPluggyItem(String(itemId));
        }

        return NextResponse.json({ ok: true });
    } catch {
        return NextResponse.json({ ok: false }, { status: 200 });
    }
}