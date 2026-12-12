import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let serverAdminClient: SupabaseClient | null = null;
let browserPublicClient: SupabaseClient | null = null;

/**
 * Server-only Supabase admin client (uses secret/service-role key).
 * NEVER import or call this from client components.
 */
export function getSupabaseServerAdmin(): SupabaseClient | null {
  if (typeof window !== 'undefined') {
    throw new Error('getSupabaseServerAdmin must only be called on the server.');
  }

  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !secretKey || url.includes('your-project-id')) {
    return null;
  }

  if (!serverAdminClient) {
    serverAdminClient = createClient(url, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return serverAdminClient;
}

/**
 * Browser-safe Supabase client (uses publishable/anon key only).
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey || url.includes('your-project-id')) {
    return null;
  }

  if (!browserPublicClient) {
    browserPublicClient = createClient(url, anonKey);
  }
  return browserPublicClient;
}
