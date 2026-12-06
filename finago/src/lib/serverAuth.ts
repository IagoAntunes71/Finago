import { NextRequest } from 'next/server';
import { User } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/supabase';

const OWNER_EMAIL = 'iagoantunesdev@outlook.com';

export async function claimLegacyDataForOwner(userId: string, email?: string | null) {
    if (!email || email.toLowerCase().trim() !== OWNER_EMAIL) return;

    // Anexa todas as transações, conexões e configurações antigas (sem user_id) ao perfil do Iago
    await supabaseAdmin
        .from('finago_transactions')
        .update({ user_id: userId })
        .is('user_id', null);

    await supabaseAdmin
        .from('finago_bank_connections')
        .update({ user_id: userId })
        .is('user_id', null);

    const { data: alreadyHasConfig } = await supabaseAdmin
        .from('finago_config')
        .select('user_id')
        .eq('user_id', userId)
        .maybeSingle();

    if (!alreadyHasConfig) {
        await supabaseAdmin
            .from('finago_config')
            .update({ user_id: userId })
            .is('user_id', null);
    }
}

export async function requireAuthUser(req: NextRequest): Promise<User | null> {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) return null;

    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data?.user) return null;

    await claimLegacyDataForOwner(data.user.id, data.user.email);
    return data.user;
}