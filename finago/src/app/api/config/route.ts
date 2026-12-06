import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { requireAuthUser } from '@/lib/serverAuth';
import { BudgetConfig } from '@/types/finance';

export async function GET(req: NextRequest) {
    const user = await requireAuthUser(req);
    if (!user) {
        return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const { data, error } = await supabaseAdmin
        .from('finago_config')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

    if (error || !data) {
        const defaultName =
            String(user.user_metadata?.full_name || '').trim() ||
            String(user.email || '').split('@')[0] ||
            'Usuário';
        return NextResponse.json({
            config: {
                userName: defaultName,
                monthlyBudget: 2000,
                invoiceDueDate: '10/12',
                initialInvoiceAmount: 0,
            } satisfies BudgetConfig,
        });
    }

    const config: BudgetConfig = {
        userName: data.user_name,
        monthlyBudget: Number(data.monthly_budget),
        invoiceDueDate: data.invoice_due_date,
        initialInvoiceAmount: Number(data.initial_invoice_amount || 0),
        avatarUrl: data.avatar_url || undefined,
    };

    return NextResponse.json({ config });
}

export async function POST(req: NextRequest) {
    const user = await requireAuthUser(req);
    if (!user) {
        return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const body: BudgetConfig = await req.json();

    const payload = {
        user_id: user.id,
        user_name: body.userName,
        monthly_budget: Number(body.monthlyBudget),
        invoice_due_date: body.invoiceDueDate,
        initial_invoice_amount: Number(body.initialInvoiceAmount || 0),
        avatar_url: body.avatarUrl || null,
    };

    const { error } = await supabaseAdmin
        .from('finago_config')
        .upsert(payload, { onConflict: 'user_id' });

    if (error) {
        const { avatar_url: _ignored, ...fallbackPayload } = payload;
        const { error: fallbackError } = await supabaseAdmin
            .from('finago_config')
            .upsert(fallbackPayload, { onConflict: 'user_id' });

        if (fallbackError) {
            return NextResponse.json({ error: fallbackError.message }, { status: 500 });
        }
    }

    return NextResponse.json({ ok: true });
}