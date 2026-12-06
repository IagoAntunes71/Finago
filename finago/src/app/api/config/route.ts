import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/serverAuth';
import { BudgetConfig } from '@/types/finance';
import { DEFAULT_CONFIG } from '@/utils/financeHelpers';

export async function GET(req: NextRequest) {
    const auth = await getAuthContext(req);
    if (!auth) {
        return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const { user, db } = auth;

    const { data, error } = await db
        .from('finago_config')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data) {
        return NextResponse.json({ config: DEFAULT_CONFIG });
    }

    const config: BudgetConfig = {
        userName: data.user_name || DEFAULT_CONFIG.userName,
        monthlyBudget: Number(data.monthly_budget ?? DEFAULT_CONFIG.monthlyBudget),
        invoiceDueDate: data.invoice_due_date || DEFAULT_CONFIG.invoiceDueDate,
        initialInvoiceAmount: Number(data.initial_invoice_amount ?? 0),
        avatarUrl: data.avatar_url || undefined,
    };

    return NextResponse.json({ config });
}

export async function POST(req: NextRequest) {
    const auth = await getAuthContext(req);
    if (!auth) {
        return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const { user, db } = auth;
    const body = (await req.json()) as BudgetConfig;

    const basePayload = {
        user_id: user.id,
        user_name: body.userName || DEFAULT_CONFIG.userName,
        monthly_budget: Number(body.monthlyBudget ?? DEFAULT_CONFIG.monthlyBudget),
        invoice_due_date: body.invoiceDueDate || DEFAULT_CONFIG.invoiceDueDate,
        initial_invoice_amount: Number(body.initialInvoiceAmount ?? 0),
    };

    let { error } = await db
        .from('finago_config')
        .upsert(
            {
                ...basePayload,
                avatar_url: body.avatarUrl || null,
            },
            { onConflict: 'user_id' }
        );

    if (error && /avatar_url/i.test(error.message || '')) {
        const retry = await db
            .from('finago_config')
            .upsert(basePayload, { onConflict: 'user_id' });
        error = retry.error;
    }

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
}