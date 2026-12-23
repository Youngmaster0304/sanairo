import { create } from 'zustand';
import { AuthError, Session } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { supabase } from '../lib/supabase';
import { isProviderEnabled } from '../lib/providers';
import { Profile } from '../../lib/types';

// ============================================================================
// Auth Store — real Supabase Auth (email/password + OAuth)
// Domain state mirrors the live session; zustand holds no independent truth.
// ============================================================================

interface AuthStore {
  /** Current user's profile row (from public.profiles) */
  user: Profile | null;
  isAuthenticated: boolean;
  /** Set once the initial session restore completes — gate route rendering on this */
  initialized: boolean;
  isLoading: boolean;
  error: string | null;

  /** Subscribe to supabase.auth changes and restore the session. Call once at app start. */
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  signUp: (email: string, password: string, username: string, displayName: string) => Promise<boolean>;
  loginWithGoogle: () => Promise<boolean>;
  /** Send an SMS one-time passcode to `phone` (E.164, e.g. +919876543210) */
  sendPhoneOtp: (phone: string) => Promise<boolean>;
  /** Verify `token` (6-digit code) for `phone`; creates a session on success */
  verifyPhoneOtp: (phone: string, token: string) => Promise<boolean>;
  /** True after the user opens a password-recovery link, until the new password is saved */
  isPasswordRecovery: boolean;
  /** Email a password-reset link that returns to the app */
  requestPasswordReset: (email: string) => Promise<boolean>;
  /** Save the new password from the recovery session */
  updatePassword: (password: string) => Promise<boolean>;
  /** Leave the recovery screen without changing the password */
  finishPasswordRecovery: () => void;
  signOut: () => Promise<void>;
  clearError: () => void;

  /**
   * Persist profile edits (profiles table is the source of truth).
   * Resolves with a user-safe error message, or null when the save succeeded.
   */
  updateProfile: (data: Partial<Profile>) => Promise<string | null>;
  /** Re-read the profile row (used after moderation changes warning/ban state) */
  refreshProfile: () => Promise<void>;
  /** Persist onboarding choices (interests + daily goal) to the profile */
  completeOnboarding: (interests: string[], goal: string) => Promise<void>;
}

/** Map Supabase auth errors to messages safe to show users */
function humanizeAuthError(err: AuthError): string {
  const msg = err.message || '';
  if (msg.includes('Invalid login credentials')) return 'Incorrect email or password.';
  if (msg.includes('Email not confirmed')) return 'Please confirm your email first.';
  if (msg.includes('already registered') || msg.includes('already been registered'))
    return 'An account with this email already exists.';
  if (msg.includes('Password should be at least')) return 'Password must be at least 6 characters.';
  if (msg.includes('rate limit') || msg.includes('For security purposes'))
    return 'Too many attempts. Please wait a minute and try again.';
  if (/profiles_username|username.*(taken|exists|unique)|duplicate key/i.test(msg))
    return 'That username is already taken. Try another.';
  if (/database error saving new user/i.test(msg))
    return 'Could not create your account. That username may already be taken — try another.';
  if (msg.includes('username')) return 'That username is already taken. Try another.';
  if (msg.includes('Signups not allowed')) return 'Signups are currently disabled.';
  if (msg.includes('Auth session missing') || msg.includes('session missing') || msg.includes('expired'))
    return 'This reset link has expired. Request a new one and try again.';
  // Phone / SMS
  if (/MSG91 is not configured/i.test(msg)) return 'SMS sending isn\'t configured yet. Please use email sign-in or try again later.';
  if (/MSG91 (rejected|error)/i.test(msg)) return "Couldn't send your verification code. Check your number and try again in a minute.";
  if (/service currently unavailable due to hook|hookDismiss/i.test(msg)) return "Couldn't send your verification code. Please try again in a minute.";
  if (msg.includes('Invalid OTP') || msg.includes('Token has expired') || msg.includes('invalid'))
    return 'Incorrect or expired code. Request a new one and try again.';
  if (/for security purposes|rate limit|too many requests/i.test(msg))
    return 'Too many attempts. Please wait a minute and try again.';
  if (/sms/i.test(msg) || /send.*(sms|code)/i.test(msg))
    return "Couldn't send your verification code. Wait a minute and retry.";
  if (msg.includes('phone') || msg.includes('Phone')) return 'Enter a valid phone number in international format (e.g. +91…).';
  return msg || 'Something went wrong. Please try again.';
}

async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  return (data as Profile) ?? null;
}

/**
 * Every auth request must be able to give up.
 *
 * supabase-js serialises auth work behind a lock; a request that never settles
 * therefore left the button stuck on "Please wait…" forever. This rejects
 * instead, so the user sees a retryable message.
 */
const AUTH_TIMEOUT_MS = 20000;

function withAuthTimeout<T>(promise: Promise<T>, ms = AUTH_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('AUTH_TIMEOUT')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

const NETWORK_ERROR = 'Could not reach Sanairo. Check your connection and try again.';

export const useAuthStore = create<AuthStore>((set, get) => ({
  user: null,
  isAuthenticated: false,
  initialized: false,
  isLoading: false,
  error: null,
  isPasswordRecovery: false,

  init: async () => {
    // A recovery link lands on the app with `type=recovery` (implicit flow)
    // before supabase-js swaps the URL for a session. Remember it in case the
    // PASSWORD_RECOVERY event fired before our listener below was attached.
    try {
      const landing = `${window.location.search}${window.location.hash}`;
      if (/[?#&]type=recovery(?:&|$)/.test(landing)) {
        set({ isPasswordRecovery: true });
      }
    } catch { /* non-browser */ }

    // Restore an existing session (survives reload / app restart). A hung
    // storage/refresh call must still let the app render the login screen.
    try {
      const { data: { session } } = await withAuthTimeout(supabase.auth.getSession());
      if (session) {
        const profile = await fetchProfile(session.user.id);
        set({ user: profile, isAuthenticated: true, initialized: true });
      } else {
        set({ initialized: true });
      }
    } catch {
      set({ initialized: true });
    }

    // React to sign-in / sign-out / token refresh from any source.
    //
    // This callback MUST stay synchronous: supabase-js holds its internal auth
    // lock while it notifies subscribers, so awaiting another client call here
    // (the profile query) deadlocks every later sign-in and token refresh — the
    // app then sits on "Please wait…" until it is restarted. The profile read is
    // therefore deferred out of the callback entirely.
    supabase.auth.onAuthStateChange((event: string, session: Session | null) => {
      if (event === 'PASSWORD_RECOVERY') {
        set({ isPasswordRecovery: true, error: null });
        return;
      }
      if (event === 'SIGNED_OUT') {
        set({ user: null, isAuthenticated: false });
        return;
      }
      if (!session) return;
      const userId = session.user.id;
      setTimeout(() => {
        void fetchProfile(userId)
          .then((profile) => {
            if (profile) set({ user: profile, isAuthenticated: true });
          })
          .catch(() => {
            // Keep the session; the next refresh retries the profile read.
          });
      }, 0);
    });
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { error } = await withAuthTimeout(supabase.auth.signInWithPassword({ email, password }));
      if (error) {
        set({ isLoading: false, error: humanizeAuthError(error) });
        return false;
      }
      // The session event loads the profile; nothing else to wait for.
      set({ isLoading: false });
      return true;
    } catch (e) {
      set({ isLoading: false, error: NETWORK_ERROR });
      return false;
    }
  },

  signUp: async (email, password, username, displayName) => {
    set({ isLoading: true, error: null });
    try {
      const { data, error } = await withAuthTimeout(
        supabase.auth.signUp({
          email,
          password,
          // handle_new_user() trigger reads these into public.profiles
          options: { data: { username, display_name: displayName } },
        }),
      );
      if (error) {
        set({ isLoading: false, error: humanizeAuthError(error) });
        return false;
      }
      // Local config has confirmations disabled: session returns immediately.
      // If confirmations are ever enabled, data.session is null and the user
      // must verify email before isAuthenticated flips — handled by listener.
      if (data.session) {
        set({ isLoading: false });
        return true;
      }
      set({ isLoading: false });
      set({ error: 'Account created. Check your email to confirm, then log in.' });
      return false;
    } catch {
      set({ isLoading: false, error: NETWORK_ERROR });
      return false;
    }
  },

  loginWithGoogle: async () => {
    set({ isLoading: true, error: null });
    const baseUrl = import.meta.env.BASE_URL || '/';
    const isNative = Capacitor.isNativePlatform();

    // Check first: a provider that is not configured server-side would
    // otherwise send the user to a raw auth-server error page.
    const googleReady = await isProviderEnabled('google');
    if (!googleReady) {
      set({ isLoading: false, error: 'Google sign-in is not available yet. Please use your email or phone number.' });
      return false;
    }

    if (isNative) {
      // Native Android: Google blocks OAuth inside webviews. Open the system
      // browser and return via appUrlOpen on com.sanairo.app://auth-callback.
      const NATIVE_CALLBACK = 'com.sanairo.app://auth-callback';
      const { Browser } = await import('@capacitor/browser');
      const { App } = await import('@capacitor/app');

      let listenerHandle: { remove: () => Promise<void> } | null = null;
      try {
        listenerHandle = await App.addListener('appUrlOpen', async (event: { url: string }) => {
          if (!event.url || !event.url.startsWith(NATIVE_CALLBACK)) return;
          try { await Browser.close(); } catch { /* ignore */ }

          try {
            const q = event.url.indexOf('?');
            const h = event.url.indexOf('#');
            const queryStr = q >= 0 ? event.url.slice(q + 1, h > q ? h : undefined) : '';
            const params = new URLSearchParams(queryStr);

            const oauthErr = params.get('error_description') || params.get('error');
            if (oauthErr) {
              set({ error: oauthErr });
            } else if (params.get('code')) {
              // PKCE flow
              const { error: exErr } = await supabase.auth.exchangeCodeForSession(params.get('code')!);
              if (exErr) set({ error: humanizeAuthError(exErr) });
            } else if (h >= 0) {
              // Implicit flow fallback
              const hashParams = new URLSearchParams(event.url.slice(h + 1));
              const access_token = hashParams.get('access_token');
              const refresh_token = hashParams.get('refresh_token');
              if (access_token && refresh_token) {
                const { error: sessErr } = await supabase.auth.setSession({ access_token, refresh_token });
                if (sessErr) set({ error: humanizeAuthError(sessErr) });
              }
            }
          } catch (err) {
            set({ error: String((err as Error)?.message || err) });
          } finally {
            set({ isLoading: false });
            try { await listenerHandle?.remove(); } catch { /* ignore */ }
          }
        });

        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: NATIVE_CALLBACK, skipBrowserRedirect: true },
        });
        if (error) {
          set({ isLoading: false, error: humanizeAuthError(error) });
          try { await listenerHandle?.remove(); } catch { /* ignore */ }
          return false;
        }
        if (!data.url) {
          set({ isLoading: false, error: 'Could not start Google sign-in.' });
          try { await listenerHandle?.remove(); } catch { /* ignore */ }
          return false;
        }
        await Browser.open({ url: data.url });
        return true;
      } catch (err) {
        set({ isLoading: false, error: String((err as Error)?.message || err).slice(0, 300) });
        try { await listenerHandle?.remove(); } catch { /* ignore */ }
        return false;
      }
    }

    // Web: full-page redirect; session resumes via onAuthStateChange
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}${baseUrl}` },
    });
    if (error) {
      set({ isLoading: false, error: humanizeAuthError(error) });
      return false;
    }
    return true;
  },

  sendPhoneOtp: async (phone) => {
    set({ isLoading: true, error: null });
    try {
      const { error } = await withAuthTimeout(
        supabase.auth.signInWithOtp({ phone, options: { shouldCreateUser: true } }),
      );
      if (error) {
        set({ isLoading: false, error: humanizeAuthError(error) });
        return false;
      }
      set({ isLoading: false });
      return true;
    } catch {
      set({ isLoading: false, error: NETWORK_ERROR });
      return false;
    }
  },

  verifyPhoneOtp: async (phone, token) => {
    set({ isLoading: true, error: null });
    try {
      const { error } = await withAuthTimeout(supabase.auth.verifyOtp({ phone, token, type: 'sms' }));
      if (error) {
        set({ isLoading: false, error: humanizeAuthError(error) });
        return false;
      }
      // The session event loads the profile.
      set({ isLoading: false });
      return true;
    } catch {
      set({ isLoading: false, error: NETWORK_ERROR });
      return false;
    }
  },

  requestPasswordReset: async (email) => {
    set({ isLoading: true, error: null });
    try {
      const baseUrl = import.meta.env.BASE_URL || '/';
      // On Android the email link opens in the browser, so it must return to
      // the public web app (https://localhost is dead outside the WebView).
      const publicUrl = (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)?.trim()
        || 'https://youngmaster0304.github.io/sanairo';
      const redirectTo = Capacitor.isNativePlatform()
        ? `${publicUrl.replace(/\/+$/, '')}/`
        : `${window.location.origin}${baseUrl}`;
      const { error } = await withAuthTimeout(
        supabase.auth.resetPasswordForEmail(email, { redirectTo }),
      );
      if (error) {
        set({ isLoading: false, error: humanizeAuthError(error) });
        return false;
      }
      set({ isLoading: false });
      return true;
    } catch {
      set({ isLoading: false, error: NETWORK_ERROR });
      return false;
    }
  },

  updatePassword: async (password) => {
    if (password.length < 6) {
      set({ error: 'Password must be at least 6 characters.' });
      return false;
    }
    set({ isLoading: true, error: null });
    try {
      const { error } = await withAuthTimeout(supabase.auth.updateUser({ password }));
      if (error) {
        set({ isLoading: false, error: humanizeAuthError(error) });
        return false;
      }
      set({ isLoading: false, isPasswordRecovery: false });
      return true;
    } catch {
      set({ isLoading: false, error: NETWORK_ERROR });
      return false;
    }
  },

  finishPasswordRecovery: () => set({ isPasswordRecovery: false, error: null }),

  signOut: async () => {
    await supabase.auth.signOut();
    set({ user: null, isAuthenticated: false });
  },

  clearError: () => set({ error: null }),

  updateProfile: async (data) => {
    const current = get().user;
    if (!current) return 'You need to be signed in to do that.';
    const payload: Partial<Profile> = { ...data };
    if (typeof payload.username === 'string') {
      payload.username = payload.username.trim().toLowerCase();
    }
    // Optimistic update; revert on failure
    set({ user: { ...current, ...payload } });
    const { error } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', current.id);
    if (error) {
      set({ user: current });
      let message = 'Could not save profile changes.';
      const code = (error as { code?: string }).code;
      const text = `${error.message || ''} ${(error as { details?: string }).details || ''}`;
      if (code === '23505' || /duplicate key|unique/i.test(text)) {
        message = 'That username is already taken. Try another.';
      } else if (code === '23514' || /profiles_username_format|check constraint/i.test(text)) {
        message = 'Usernames are 3–24 characters using lowercase letters, numbers, dots and underscores.';
      } else if (/row-level security|permission/i.test(text)) {
        message = 'You can only change your own profile.';
      }
      set({ error: message });
      return message;
    }
    // Refresh updated_at from server
    const fresh = await fetchProfile(current.id);
    if (fresh) set({ user: fresh });
    return null;
  },

  refreshProfile: async () => {
    const current = get().user;
    if (!current) return;
    const fresh = await fetchProfile(current.id);
    if (fresh) set({ user: fresh });
  },

  completeOnboarding: async (interests, goal) => {
    const failure = await get().updateProfile({ interests, productivity_goal: goal });
    if (failure) throw new Error(failure);
  },
}));

// Registered at module load (before init() awaits anything) so a recovery
// event emitted while the Supabase client is booting is never missed.
if (typeof window !== 'undefined') {
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      useAuthStore.setState({ isPasswordRecovery: true, error: null });
    }
  });
}
