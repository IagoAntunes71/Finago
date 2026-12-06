import { NextRequest } from 'next/server';
import { createClient, User } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/supabase';

const LEGACY_OWNER_EMAIL = (
    process.env.FINAGO_OWNER_EMAIL || 'iagoantunesdev@outlook.com'
)
    .trim()
    .toLowerCase();

export async function requireAuthUser(req: NextRequest): Promise<User | null> {
    const authHeader = req.headers.get('authorization') || req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    if (!token || token === 'undefined' || token === 'null') {
        return null;
    }

    try {
        if (supabaseAdmin && typeof supabaseAdmin.auth?.getUser === 'function') {
            const { data, error } = await supabaseAdmin.auth.getUser(token);
            if (!error && data?.user) {
                return data.user;
            }
        }
    } catch {
        // Tenta validar via cliente público abaixo
    }

    const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
    const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();

    if (supabaseUrl && anonKey) {
        try {
            const fallbackClient = createClient(supabaseUrl, anonKey, {
                auth: {
                    autoRefreshToken: false,
                    persistSession: false,
                },
            });
            const { data, error } = await fallbackClient.auth.getUser(token);
            if (!error && data?.user) {
                return data.user;
            }
        } catch {
            return null;
        }
    }

    return null;
}

export async function claimLegacyDataForOwner(
    userOrId: string | { id: string; email?: string | null },
    emailArg?: string | null
): Promise<void> {
    const userId = typeof userOrId === 'string' ? userOrId : userOrId?.id;
    const rawEmail = typeof userOrId === 'string' ? emailArg : userOrId?.email;

    if (!userId) return;

    const normalizedEmail = String(rawEmail || '').trim().toLowerCase();
    if (normalizedEmail && normalizedEmail !== LEGACY_OWNER_EMAIL) {
        return;
    }

    if (!supabaseAdmin || typeof supabaseAdmin.from !== 'function') {
        return;
    }

    await Promise.allSettled([
        supabaseAdmin
            .from('finago_transactions')
            .update({ user_id: userId })
            .is('user_id', null),
        supabaseAdmin
            .from('finago_config')
            .update({ user_id: userId })
            .is('user_id', null),
        supabaseAdmin
            .from('finago_bank_connections')
            .update({ user_id: userId })
            .is('user_id', null),
        supabaseAdmin
            .from('finago_category_rules')
            .update({ user_id: userId })
            .is('user_id', null),
    ]);
}