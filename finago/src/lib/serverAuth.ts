import { NextRequest } from 'next/server';
import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/supabase';

const LEGACY_OWNER_EMAIL = (
    process.env.FINAGO_OWNER_EMAIL || 'iagoantunesdev@outlook.com'
)
    .trim()
    .toLowerCase();

let adminVerified: boolean | null = null;

function createUserScopedClient(token: string): SupabaseClient | null {
    const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
    const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();
    if (!supabaseUrl || !anonKey || !token) return null;

    return createClient(supabaseUrl, anonKey, {
        auth: {
            autoRefreshToken: false,
            persistSession: false,
        },
        global: {
            headers: {
                Authorization: `Bearer ${token}`,
            },
        },
    });
}

async function isAdminClientHealthy(): Promise<boolean> {
    if (adminVerified !== null) return adminVerified;

    const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
    const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

    if (!supabaseUrl || !serviceRoleKey || typeof supabaseAdmin?.from !== 'function') {
        adminVerified = false;
        return false;
    }

    try {
        const { error } = await supabaseAdmin
            .from('finago_config')
            .select('user_id')
            .limit(1);

        if (
            error &&
            /invalid api key|jwt|unauthorized|apikey/i.test(error.message || '')
        ) {
            adminVerified = false;
            return false;
        }

        adminVerified = true;
        return true;
    } catch {
        adminVerified = false;
        return false;
    }
}

export async function requireAuthUser(req: NextRequest): Promise<User | null> {
    const authHeader =
        req.headers.get('authorization') || req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    if (!token || token === 'undefined' || token === 'null') {
        return null;
    }

    if (await isAdminClientHealthy()) {
        try {
            const { data, error } = await supabaseAdmin.auth.getUser(token);
            if (!error && data?.user) {
                return data.user;
            }
        } catch {
            // Continua para validação via chave pública
        }
    }

    const fallbackClient = createUserScopedClient(token);
    if (fallbackClient) {
        try {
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

export async function getAuthContext(
    req: NextRequest
): Promise<{ user: User; db: SupabaseClient } | null> {
    const authHeader =
        req.headers.get('authorization') || req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    const user = await requireAuthUser(req);
    if (!user) return null;

    const adminOk = await isAdminClientHealthy();
    if (adminOk) {
        await claimLegacyDataForOwner(user).catch(() => null);
        return { user, db: supabaseAdmin };
    }

    const userDb = createUserScopedClient(token);
    if (!userDb) return null;

    return { user, db: userDb };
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

    if (!(await isAdminClientHealthy())) {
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