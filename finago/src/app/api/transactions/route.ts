import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { Transaction } from '@/types/finance';

function isAuthorized(req: NextRequest): boolean {
    const expected = process.env.NEXT_PUBLIC_FINAGO_TOKEN;
    if (!expected) return true;
    const headerToken =
        req.headers.get('x-api-key') ||
        req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    return headerToken === expected;
}

export async function GET(req: NextRequest) {
    if (!isAuthorized(req)) {
        return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const { data, error } = await supabaseAdmin
        .from('finago_transactions')
        .select('*')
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
        kind: row.kind,
        category: row.category,
        date: row.date,
        time: row.time,
    }));

    return NextResponse.json({ transactions });
}

export async function POST(req: NextRequest) {
    if (!isAuthorized(req)) {
        return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const body = await req.json();
    const items: Transaction[] = Array.isArray(body) ? body : [body];

    const now = new Date();
    const defaultDate = now.toISOString().split('T')[0];
    const defaultTime = now.toTimeString().slice(0, 5);

    const rows = items.map((item, idx) => ({
        id: item.id || `finago-${Date.now()}-${idx}`,
        title: String(item.title || 'Gasto').trim(),
        amount: Number(item.amount),
        method: item.method || 'Cartão',
        kind: item.kind || 'expense',
        category: item.category || 'other',
        date: item.date || defaultDate,
        time: item.time || defaultTime,
    }));

    const { error } = await supabaseAdmin.from('finago_transactions').upsert(rows);

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, count: rows.length });
}

export async function DELETE(req: NextRequest) {
    if (!isAuthorized(req)) {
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
        .eq('id', id);

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
}