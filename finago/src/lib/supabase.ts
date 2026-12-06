import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();

export const supabaseAdmin: SupabaseClient =
    typeof window === 'undefined' && supabaseUrl && serviceRoleKey
        ? createClient(supabaseUrl, serviceRoleKey, {
            auth: {
                autoRefreshToken: false,
                persistSession: false,
            },
        })
        : ({} as SupabaseClient);

let browserClient: SupabaseClient | null = null;

export function getSupabaseBrowser(): SupabaseClient {
    if (!browserClient) {
        if (!supabaseUrl || !anonKey) {
            throw new Error(
                'Configure NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY nas variáveis de ambiente.'
            );
        }
        browserClient = createClient(supabaseUrl, anonKey, {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true,
            },
        });
    }
    return browserClient;
}