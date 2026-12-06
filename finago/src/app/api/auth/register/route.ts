import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { claimLegacyDataForOwner } from '@/lib/serverAuth';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const email = String(body?.email || '').toLowerCase().trim();
        const password = String(body?.password || '');
        const name = String(body?.name || '').trim();

        if (!email || !email.includes('@')) {
            return NextResponse.json({ error: 'Informe um e-mail válido.' }, { status: 400 });
        }

        if (password.length < 6) {
            return NextResponse.json(
                { error: 'A senha precisa ter pelo menos 6 caracteres.' },
                { status: 400 }
            );
        }

        const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: {
                full_name: name || email.split('@')[0],
            },
        });

        if (error) {
            const msg = error.message.toLowerCase();
            if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
                return NextResponse.json(
                    { error: 'Este e-mail já possui conta. Use a aba "Entrar" com sua senha.' },
                    { status: 409 }
                );
            }
            return NextResponse.json({ error: error.message }, { status: 400 });
        }

        if (created.user) {
            await claimLegacyDataForOwner(created.user.id, created.user.email);

            const { data: existingCfg } = await supabaseAdmin
                .from('finago_config')
                .select('user_id')
                .eq('user_id', created.user.id)
                .maybeSingle();

            if (!existingCfg) {
                await supabaseAdmin.from('finago_config').insert({
                    user_id: created.user.id,
                    user_name: name || email.split('@')[0],
                    monthly_budget: 2000,
                    invoice_due_date: '10/12',
                    initial_invoice_amount: 0,
                });
            }
        }

        return NextResponse.json({ ok: true });
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro ao criar conta';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}