import { NextRequest } from 'next/server';
import { createClient, User } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/supabase';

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