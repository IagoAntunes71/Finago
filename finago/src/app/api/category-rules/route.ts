import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { requireAuthUser } from '@/lib/serverAuth';
import { CategoryRule, CategoryType } from '@/types/finance';
import { normalizeForMatch } from '@/utils/financeHelpers';

export async function GET(req: NextRequest) {
    const user = await requireAuthUser(req);
    if (!user) {
        return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const { data, error } = await supabaseAdmin
        .from('finago_category_rules')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

    if (error) {
        return NextResponse.json({ rules: [] });
    }

    const rules: CategoryRule[] = (data || []).map((row) => ({
        id: row.id,
        keyword: row.keyword,
        category: row.category as CategoryType,
        createdAt: row.created_at,
    }));

    return NextResponse.json({ rules });
}

export async function POST(req: NextRequest) {
    const user = await requireAuthUser(req);
    if (!user) {
        return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const body = await req.json();
    const keyword = normalizeForMatch(body?.keyword);
    const category = String(body?.category || '') as CategoryType;

    if (!keyword || keyword.length < 2 || !category) {
        return NextResponse.json(
            { error: 'Palavra-chave e categoria são obrigatórias.' },
            { status: 400 }
        );
    }

    const { error } = await supabaseAdmin
        .from('finago_category_rules')
        .upsert(
            {
                user_id: user.id,
                keyword,
                category,
            },
            { onConflict: 'user_id,keyword' }
        );

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Aplica a regra imediatamente em lançamentos parecidos já salvos do usuário
    const { data: userTxs } = await supabaseAdmin
        .from('finago_transactions')
        .select('id, title')
        .eq('user_id', user.id);

    const matchingIds = (userTxs || [])
        .filter((tx) => normalizeForMatch(tx.title).includes(keyword))
        .map((tx) => tx.id);

    if (matchingIds.length > 0) {
        await supabaseAdmin
            .from('finago_transactions')
            .update({ category })
            .in('id', matchingIds)
            .eq('user_id', user.id);
    }

    const { data: updatedRules } = await supabaseAdmin
        .from('finago_category_rules')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

    const rules: CategoryRule[] = (updatedRules || []).map((row) => ({
        id: row.id,
        keyword: row.keyword,
        category: row.category as CategoryType,
        createdAt: row.created_at,
    }));

    return NextResponse.json({
        ok: true,
        rules,
        updatedCount: matchingIds.length,
    });
}

export async function DELETE(req: NextRequest) {
    const user = await requireAuthUser(req);
    if (!user) {
        return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
        return NextResponse.json({ error: 'ID obrigatório' }, { status: 400 });
    }

    await supabaseAdmin
        .from('finago_category_rules')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

    return NextResponse.json({ ok: true });
}