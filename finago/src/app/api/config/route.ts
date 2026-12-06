import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/serverAuth';
import { BudgetConfig } from '@/types/finance';
import { DEFAULT_CONFIG } from '@/utils/financeHelpers';

function getCurrentCompetenciaBR(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })
        .format(new Date())
        .slice(0, 7);
}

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

    const rawHistory =
        data.budget_history && typeof data.budget_history === 'object'
            ? (data.budget_history as Record<string, unknown>)
            : {};
    const budgetHistory: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawHistory)) {
        if (/^\d{4}-\d{2}$/.test(k) && typeof Number(v) === 'number' && Number.isFinite(Number(v))) {
            budgetHistory[k] = Number(v);
        }
    }

    const config: BudgetConfig = {
        userName: data.user_name || DEFAULT_CONFIG.userName,
        monthlyBudget: Number(data.monthly_budget ?? DEFAULT_CONFIG.monthlyBudget),
        invoiceDueDate: data.invoice_due_date || DEFAULT_CONFIG.invoiceDueDate,
        initialInvoiceAmount: Number(data.initial_invoice_amount ?? 0),
        avatarUrl: data.avatar_url || undefined,
        showCashflowMetrics: Boolean(data.show_cashflow_metrics ?? false),
        budgetHistory,
    };

    return NextResponse.json({ config });
}

export async function POST(req: NextRequest) {
    const auth = await getAuthContext(req);
    if (!auth) {
        return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const { user, db } = auth;
    const body = (await req.json()) as BudgetConfig & { targetCompetencia?: string };

    const budgetVal = Number(body.monthlyBudget ?? DEFAULT_CONFIG.monthlyBudget);
    if (!Number.isFinite(budgetVal) || budgetVal < 0) {
        return NextResponse.json({ error: 'Teto mensal inválido.' }, { status: 400 });
    }

    const currentComp = getCurrentCompetenciaBR();
    const targetComp =
        body.targetCompetencia && /^\d{4}-\d{2}$/.test(body.targetCompetencia)
            ? body.targetCompetencia
            : currentComp;

    const mergedHistory: Record<string, number> = {
        ...(body.budgetHistory && typeof body.budgetHistory === 'object' ? body.budgetHistory : {}),
    };
    mergedHistory[targetComp] = budgetVal;
    if (!mergedHistory[currentComp] && targetComp === currentComp) {
        mergedHistory[currentComp] = budgetVal;
    }

    const basePayload: Record<string, unknown> = {
        user_id: user.id,
        user_name: String(body.userName || DEFAULT_CONFIG.userName).trim() || DEFAULT_CONFIG.userName,
        monthly_budget: targetComp === currentComp || body.monthlyBudget !== undefined ? budgetVal : DEFAULT_CONFIG.monthlyBudget,
        invoice_due_date: body.invoiceDueDate || DEFAULT_CONFIG.invoiceDueDate,
        initial_invoice_amount: Number(body.initialInvoiceAmount ?? 0),
        show_cashflow_metrics: Boolean(body.showCashflowMetrics ?? false),
        budget_history: mergedHistory,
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

    if (error && /(avatar_url|show_cashflow_metrics|budget_history)/i.test(error.message || '')) {
        const fallbackPayload = {
            user_id: user.id,
            user_name: basePayload.user_name,
            monthly_budget: basePayload.monthly_budget,
            invoice_due_date: basePayload.invoice_due_date,
            initial_invoice_amount: basePayload.initial_invoice_amount,
        };
        const retry = await db
            .from('finago_config')
            .upsert(fallbackPayload, { onConflict: 'user_id' });
        error = retry.error;
    }

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, budgetHistory: mergedHistory });
}
