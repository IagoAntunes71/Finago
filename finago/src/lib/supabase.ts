import { createClient, SupabaseClient } from '@supabase/supabase-js';

function cleanEnv(val?: string): string {
    return (val || '').trim().replace(/^["']|["']$/g, '');
}

const supabaseUrl = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL);
const serviceRoleKey = cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);
const anonKey = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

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