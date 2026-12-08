/**
 * Provider availability check.
 *
 * Supabase exposes the enabled auth providers at `/auth/v1/settings`. Asking
 * first means a disabled provider produces a clear message instead of sending
 * the user to an error page from the auth server.
 */
import { supabaseUrl, supabaseAnonKey } from './supabase';

let cached: Record<string, boolean> | null = null;

export async function getEnabledProviders(): Promise<Record<string, boolean>> {
  if (cached) return cached;
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: supabaseAnonKey },
    });
    if (!res.ok) return {};
    const body = (await res.json()) as { external?: Record<string, boolean> };
    cached = body.external ?? {};
    return cached;
  } catch {
    // Network failure: let the real attempt decide and surface its error.
    return {};
  }
}

export async function isProviderEnabled(provider: string): Promise<boolean> {
  const providers = await getEnabledProviders();
  return providers[provider] === true;
}
