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

function parseAmount(raw: unknown): number {
    if (typeof raw === 'number') return raw;
    const cleaned = String(raw || '0')
        .replace(/[^\d,.-]/g, '')
        .replace(/\.(?=\d{3}(?:,|$))/g, '')
        .replace(',', '.');
    return Math.abs(parseFloat(cleaned)) || 0;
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
    const defaultDate = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
    }).format(now);
    const defaultTime = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).format(now);

    const rows = items.map((item, idx) => ({
        id: item.id || `finago-${Date.now()}-${idx}`,
        title: String(item.title || 'Compra Apple Pay').trim(),
        amount: parseAmount(item.amount),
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