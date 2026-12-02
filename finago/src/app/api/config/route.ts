import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { BudgetConfig } from '@/types/finance';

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
        .from('finago_config')
        .select('*')
        .eq('id', 1)
        .single();

    if (error || !data) {
        return NextResponse.json({ config: null });
    }

    const config: BudgetConfig = {
        userName: data.user_name,
        monthlyBudget: Number(data.monthly_budget),
        invoiceDueDate: data.invoice_due_date,
        initialInvoiceAmount: Number(data.initial_invoice_amount),
    };

    return NextResponse.json({ config });
}

export async function POST(req: NextRequest) {
    if (!isAuthorized(req)) {
        return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const body: BudgetConfig = await req.json();

    const { error } = await supabaseAdmin.from('finago_config').upsert({
        id: 1,
        user_name: body.userName,
        monthly_budget: Number(body.monthlyBudget),
        invoice_due_date: body.invoiceDueDate,
        initial_invoice_amount: Number(body.initialInvoiceAmount || 0),
    });

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
}