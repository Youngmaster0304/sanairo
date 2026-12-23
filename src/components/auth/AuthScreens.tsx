import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUIStore } from '../../stores/useUIStore';
import {
  Eye,
  EyeOff,
  Smartphone,
  Mail,
  Lock,
  User,
  AtSign,
  Phone,
  KeyRound,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import logoUrl from '../../assets/logo.png';
import {
  normalizeUsername,
  suggestUsername,
  validateUsername,
  USERNAME_MAX,
} from '../../lib/username';
import { isUsernameAvailable } from '../../hooks/useSupabase';

type Mode = 'email' | 'phone';

/** Normalize to E.164-ish; prefer +91 for bare Indian numbers */
function normalizePhoneInput(raw: string): string {
  let p = raw.replace(/[\s()-]/g, '');
  if (p.startsWith('+')) return p;
  if (/^\d{10}$/.test(p)) return '+91' + p;              // bare 10-digit → India
  if (/^91\d{10}$/.test(p)) return '+' + p;               // India with country code
  if (/^0\d{10}$/.test(p)) return '+91' + p.slice(1);     // India leading 0
  if (/^1\d{10}$/.test(p)) return '+' + p;                // NANP with country code
  if (/^\d{11,15}$/.test(p)) return '+' + p;              // other country-code-prefixed
  return p;
}

/** Clean, flat first impression: wordmark, one quiet line, one card. */
const AuthFrame: React.FC<{ children: React.ReactNode; footerNote?: string }> = ({ children, footerNote }) => {
  const isDarkMode = useUIStore((s) => s.isDarkMode);
  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-[#111111]';
  const soft = isDarkMode ? 'text-[#A8A8A8]' : 'text-slate-500';

  return (
    <div
      className={`flex min-h-[100dvh] flex-col font-body ${isDarkMode ? 'bg-[#000000] text-[#F5F5F5]' : 'bg-[#FAFAFA] text-[#111111]'}`}
    >
      <main className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center px-5 py-10">
        {/* Brand */}
        <div className="mb-6 flex flex-col items-center text-center">
          <img src={logoUrl} alt="Sanairo Logo" className="h-14 w-14 rounded-2xl object-cover" />
          <h1 className={`mt-3 font-serif text-[34px] font-bold italic leading-none tracking-tight ${ink}`}>
            Sanairo
          </h1>
          <p className={`mt-2 text-[13px] ${soft}`}>Productive, not addictive.</p>
        </div>

        {/* Form card */}
        <div
          className={`rounded-2xl border px-5 py-6 sm:px-6 ${
            isDarkMode ? 'border-white/[0.12] bg-[#0A0A0A]' : 'border-black/[0.1] bg-white'
          }`}
        >
          {children}
          {footerNote && (
            <p className={`mt-5 text-center text-[11.5px] leading-relaxed ${soft}`}>{footerNote}</p>
          )}
        </div>
      </main>
    </div>
  );
};

const errorBox = (error: string | null, onDismiss: () => void) =>
  error ? (
    <div
      role="alert"
      className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] font-medium leading-snug text-red-700"
    >
      <span>{error}</span>
      <button type="button" onClick={onDismiss} className="shrink-0 text-xs font-semibold underline underline-offset-2">
        Dismiss
      </button>
    </div>
  ) : null;

const GoogleButton: React.FC<{ onClick: () => void; disabled: boolean; dark: boolean }> = ({ onClick, disabled, dark }) => (
  <div>
    <div className="my-5 flex items-center gap-3">
      <div className={`h-px flex-1 ${dark ? 'bg-white/10' : 'bg-black/10'}`} />
      <span className={`text-[11px] font-semibold uppercase tracking-wider ${dark ? 'text-[#8E8E8E]' : 'text-slate-400'}`}>or</span>
      <div className={`h-px flex-1 ${dark ? 'bg-white/10' : 'bg-black/10'}`} />
    </div>

    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`ripple-host flex w-full items-center justify-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors disabled:opacity-60 ${
        dark
          ? 'border-white/15 bg-[#0A0A0A] text-[#F5F5F5] hover:bg-white/[0.05]'
          : 'border-black/10 bg-white text-[#111111] hover:bg-slate-50'
      }`}
    >
      <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
      </svg>
      Continue with Google
    </button>
  </div>
);

const ModeToggle: React.FC<{ mode: Mode; onChange: (mode: Mode) => void; dark: boolean }> = ({ mode, onChange, dark }) => (
  <div
    className={`mb-5 grid grid-cols-2 gap-1 rounded-xl p-1 ${dark ? 'bg-[#1C1C1F]' : 'bg-[#EFEFEF]'}`}
    role="tablist"
    aria-label="Sign-in method"
  >
    {([
      { id: 'email' as Mode, label: 'Email', icon: <Mail className="h-3.5 w-3.5" /> },
      { id: 'phone' as Mode, label: 'Phone', icon: <Smartphone className="h-3.5 w-3.5" /> },
    ]).map((option) => {
      const active = mode === option.id;
      return (
        <button
          key={option.id}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(option.id)}
          className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[12.5px] font-semibold transition-colors ${
            active
              ? dark
                ? 'bg-[#2A2A2E] text-white'
                : 'bg-white text-[#111111]'
              : dark
                ? 'text-[#A8A8A8] hover:text-white'
                : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {option.icon}
          {option.label}
        </button>
      );
    })}
  </div>
);

export const AuthScreens: React.FC = () => {
  const isDarkMode = useUIStore((s) => s.isDarkMode);
  const [isLogin, setIsLogin] = useState(true);
  const [mode, setMode] = useState<Mode>('email');
  const [showPassword, setShowPassword] = useState(false);
  const [resetMode, setResetMode] = useState<'none' | 'request' | 'sent'>('none');
  const [resetEmail, setResetEmail] = useState('');
  const {
    login,
    signUp,
    loginWithGoogle,
    sendPhoneOtp,
    verifyPhoneOtp,
    requestPasswordReset,
    isLoading,
    error,
    clearError,
  } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameEdited, setUsernameEdited] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [phoneStep, setPhoneStep] = useState<'number' | 'code'>('number');

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-[#111111]';
  const soft = isDarkMode ? 'text-[#A8A8A8]' : 'text-slate-500';
  const fieldCls = `w-full rounded-xl border px-3.5 py-3 text-[15px] outline-none transition-colors ${
    isDarkMode
      ? 'border-white/[0.12] bg-[#141416] text-[#F5F5F5] placeholder-[#6E6E6E] focus:border-white/30'
      : 'border-black/[0.12] bg-[#FAFAFA] text-[#111111] placeholder-slate-400 focus:border-black/30'
  }`;
  const submitCls =
    'ripple-host mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0095F6] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0084DA] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60';
  const iconCls = `pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 ${isDarkMode ? 'text-[#6E6E6E]' : 'text-slate-400'}`;
  const labelCls = `mb-1.5 block text-[12px] font-semibold ${ink}`;

  // Keep the suggested handle in sync with the email until the user edits it.
  useEffect(() => {
    if (isLogin || usernameEdited) return;
    setUsername(email ? suggestUsername(email) : '');
  }, [email, isLogin, usernameEdited]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (isLogin) {
      await login(email, password);
      return;
    }

    const handle = normalizeUsername(username);
    const issue = validateUsername(handle);
    if (issue) {
      setLocalError(issue);
      return;
    }
    try {
      const free = await isUsernameAvailable(handle);
      if (!free) {
        setLocalError('That username is already taken. Try another.');
        return;
      }
    } catch {
      setLocalError('Couldn’t check that username right now. Try again.');
      return;
    }
    await signUp(email, password, handle, name.trim() || handle);
  };

  const handlePhoneStart = async (e: React.FormEvent) => {
    e.preventDefault();
    const e164 = normalizePhoneInput(phone);
    const ok = await sendPhoneOtp(e164);
    if (ok) {
      setPhone(e164);
      setOtp('');
      setPhoneStep('code');
    }
  };

  const handlePhoneVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    await verifyPhoneOtp(phone, otp.trim());
  };

  const handleGoogle = async () => {
    await loginWithGoogle();
  };

  const openReset = () => {
    clearError();
    setResetEmail(email);
    setResetMode('request');
  };

  const closeReset = () => {
    clearError();
    setResetMode('none');
  };

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await requestPasswordReset(resetEmail.trim());
    if (ok) setResetMode('sent');
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    clearError();
    setLocalError(null);
    setPhoneStep('number');
  };

  const authToggle = (
    <p className={`mt-6 text-center text-[13px] ${soft}`}>
      {isLogin ? "Don't have an account?" : 'Already have an account?'}
      <button
        type="button"
        onClick={() => {
          setIsLogin(!isLogin);
          clearError();
          setLocalError(null);
          setResetMode('none');
        }}
        className={`ml-1.5 font-semibold underline-offset-2 hover:underline ${ink}`}
      >
        {isLogin ? 'Sign up' : 'Log in'}
      </button>
    </p>
  );

  if (resetMode !== 'none') {
    return (
      <AuthFrame footerNote="Reset links expire after a short time for your security.">
        {resetMode === 'request' ? (
          <>
            <div className="mb-5">
              <span className={`mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full border ${isDarkMode ? 'border-white/10 bg-white/[0.05]' : 'border-black/10 bg-[#FAFAFA]'}`}>
                <KeyRound className="h-5 w-5" />
              </span>
              <h2 className={`text-[22px] font-bold tracking-tight ${ink}`}>Forgot password?</h2>
              <p className={`mt-1.5 text-[13px] leading-relaxed ${soft}`}>
                Enter the email on your account and we’ll send a link to choose a new password.
              </p>
            </div>

            <form onSubmit={handleResetRequest} className="space-y-4">
              <div>
                <label htmlFor="reset-email" className={labelCls}>Email address</label>
                <div className="relative">
                  <Mail className={iconCls} />
                  <input
                    id="reset-email"
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    className={`${fieldCls} pl-10`}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              {errorBox(error, clearError)}

              <button type="submit" disabled={isLoading} className={submitCls}>
                {isLoading ? 'Sending…' : 'Send reset link'}
              </button>

              <button
                type="button"
                onClick={closeReset}
                className={`mx-auto flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${soft} hover:underline`}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to log in
              </button>
            </form>
          </>
        ) : (
          <div className="text-center">
            <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#1FA45B]/10 text-[#1FA45B]">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <h2 className={`text-[22px] font-bold tracking-tight ${ink}`}>Check your inbox</h2>
            <p className={`mx-auto mt-2 max-w-[320px] text-[13px] leading-relaxed ${soft}`}>
              If an account exists for <span className="font-semibold">{resetEmail}</span>, we’ve sent a link to reset your password. Open it on this device to choose a new one.
            </p>
            <p className={`mt-2 text-xs ${soft}`}>Don’t see it? Check spam, or try again in a minute.</p>

            <button type="button" onClick={closeReset} className={`${submitCls} mt-6`}>
              Back to log in
            </button>
            <button
              type="button"
              onClick={() => setResetMode('request')}
              className="mt-3 rounded-full px-4 py-2 text-xs font-semibold text-[#0095F6] transition-colors hover:text-[#0084DA]"
            >
              Use a different email
            </button>
          </div>
        )}
      </AuthFrame>
    );
  }

  return (
    <AuthFrame footerNote="Your account is protected with secure sign-in.">
      {mode === 'email' ? (
        <>
          <div className="mb-4">
            <h2 className={`text-[22px] font-bold tracking-tight ${ink}`}>
              {isLogin ? 'Log in' : 'Create your account'}
            </h2>
            <p className={`mt-1 text-[13px] ${soft}`}>
              {isLogin ? 'Welcome back. Pick up where you left off.' : 'A calmer place to share and grow.'}
            </p>
          </div>
          <ModeToggle mode={mode} onChange={switchMode} dark={isDarkMode} />

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <label htmlFor="auth-name" className={labelCls}>Full name</label>
                <div className="relative">
                  <User className={iconCls} />
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={`${fieldCls} pl-10`}
                    placeholder="Rakesh Gupta"
                    autoComplete="name"
                    required
                  />
                </div>
              </div>
            )}

            {!isLogin && (
              <div>
                <label htmlFor="auth-username" className={labelCls}>Username</label>
                <div className="relative">
                  <AtSign className={iconCls} />
                  <input
                    id="auth-username"
                    type="text"
                    value={username}
                    onChange={(e) => {
                      setUsernameEdited(true);
                      setUsername(normalizeUsername(e.target.value).slice(0, USERNAME_MAX));
                      setLocalError(null);
                    }}
                    maxLength={USERNAME_MAX}
                    className={`${fieldCls} pl-10`}
                    placeholder="yourname"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                  />
                </div>
                <p className={`mt-1.5 text-[11.5px] leading-snug ${soft}`}>
                  This is your @handle. You can change it anytime in Edit profile.
                </p>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className={labelCls}>Email</label>
              <div className="relative">
                <Mail className={iconCls} />
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`${fieldCls} pl-10`}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className={labelCls}>Password</label>
              <div className="relative">
                <Lock className={iconCls} />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${fieldCls} pl-10 pr-12`}
                  placeholder="••••••••"
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className={`absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full transition-colors ${
                    isDarkMode ? 'text-[#A8A8A8] hover:bg-white/10 hover:text-white' : 'text-slate-400 hover:bg-black/5 hover:text-slate-700'
                  }`}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {isLogin && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={openReset}
                  className="px-1 text-xs font-semibold text-[#0095F6] transition-colors hover:text-[#0084DA]"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {errorBox(localError || error, () => {
              setLocalError(null);
              clearError();
            })}

            <button type="submit" disabled={isLoading} className={submitCls}>
              {isLoading ? 'Please wait…' : isLogin ? 'Log in' : 'Sign up'}
              {!isLoading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <GoogleButton onClick={handleGoogle} disabled={isLoading} dark={isDarkMode} />
          {authToggle}
        </>
      ) : (
        <>
          <div className="mb-4">
            <h2 className={`text-[22px] font-bold tracking-tight ${ink}`}>
              {phoneStep === 'number' ? 'Sign in with phone' : 'Enter the code'}
            </h2>
            <p className={`mt-1 text-[13px] ${soft}`}>
              {phoneStep === 'number'
                ? 'We’ll text you a one-time verification code.'
                : `We sent a code to ${phone}.`}
            </p>
          </div>
          <ModeToggle mode={mode} onChange={switchMode} dark={isDarkMode} />

          {phoneStep === 'number' ? (
            <form onSubmit={handlePhoneStart} className="space-y-4">
              <div>
                <label htmlFor="auth-phone" className={labelCls}>Mobile number</label>
                <div className="relative">
                  <Phone className={iconCls} />
                  <input
                    id="auth-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={`${fieldCls} pl-10`}
                    placeholder="+91 98765 43210"
                    autoComplete="tel"
                    required
                  />
                </div>
                <p className={`mt-1.5 text-[11.5px] ${soft}`}>International format with country code.</p>
              </div>

              {errorBox(error, clearError)}

              <button type="submit" disabled={isLoading} className={submitCls}>
                {isLoading ? 'Sending…' : 'Send code'}
                {!isLoading && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
          ) : (
            <form onSubmit={handlePhoneVerify} className="space-y-4">
              <div>
                <label htmlFor="auth-otp" className={labelCls}>One-time code</label>
                <input
                  id="auth-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  className={`${fieldCls} text-center text-lg font-bold tracking-[0.45em]`}
                  placeholder="123456"
                  required
                />
              </div>

              {errorBox(error, clearError)}

              <button type="submit" disabled={isLoading || otp.length < 4} className={submitCls}>
                {isLoading ? 'Verifying…' : 'Verify & sign in'}
                {!isLoading && <ArrowRight className="h-4 w-4" />}
              </button>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPhoneStep('number');
                    clearError();
                  }}
                  className={`rounded-full px-1 text-xs font-semibold ${soft} hover:underline`}
                >
                  ← Change number
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={async (e) => {
                    await handlePhoneStart(e as unknown as React.FormEvent);
                  }}
                  className="rounded-full px-1 text-xs font-semibold text-[#0095F6] hover:text-[#0084DA] disabled:opacity-50"
                >
                  Resend code
                </button>
              </div>
            </form>
          )}

          <GoogleButton onClick={handleGoogle} disabled={isLoading} dark={isDarkMode} />
          {authToggle}
        </>
      )}
    </AuthFrame>
  );
};

/**
 * Shown when the user arrives from a password-reset email. The recovery
 * session already exists, so saving a new password is the only action needed.
 */
export const ResetPasswordScreen: React.FC = () => {
  const isDarkMode = useUIStore((s) => s.isDarkMode);
  const { updatePassword, finishPasswordRecovery, isLoading, error, clearError } = useAuthStore();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-[#111111]';
  const soft = isDarkMode ? 'text-[#A8A8A8]' : 'text-slate-500';
  const fieldCls = `w-full rounded-xl border px-3.5 py-3 text-[15px] outline-none transition-colors ${
    isDarkMode
      ? 'border-white/[0.12] bg-[#141416] text-[#F5F5F5] placeholder-[#6E6E6E] focus:border-white/30'
      : 'border-black/[0.12] bg-[#FAFAFA] text-[#111111] placeholder-slate-400 focus:border-black/30'
  }`;
  const iconCls = `pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 ${isDarkMode ? 'text-[#6E6E6E]' : 'text-slate-400'}`;
  const labelCls = `mb-1.5 block text-[12px] font-semibold ${ink}`;
  const submitCls =
    'ripple-host mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0095F6] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0084DA] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (newPassword.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setLocalError('The two passwords do not match.');
      return;
    }
    await updatePassword(newPassword);
  };

  return (
    <AuthFrame footerNote="You’ll stay signed in on this device after saving.">
      <div className="mb-5">
        <span className={`mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full border ${isDarkMode ? 'border-white/10 bg-white/[0.05]' : 'border-black/10 bg-[#FAFAFA]'}`}>
          <KeyRound className="h-5 w-5" />
        </span>
        <h2 className={`text-[22px] font-bold tracking-tight ${ink}`}>Set a new password</h2>
        <p className={`mt-1.5 text-[13px] leading-relaxed ${soft}`}>
          Choose a password you haven’t used before. At least 6 characters.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="new-password" className={labelCls}>New password</label>
          <div className="relative">
            <Lock className={iconCls} />
            <input
              id="new-password"
              type={showPassword ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={`${fieldCls} pl-10 pr-12`}
              placeholder="••••••••"
              autoComplete="new-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className={`absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full transition-colors ${
                isDarkMode ? 'text-[#A8A8A8] hover:bg-white/10 hover:text-white' : 'text-slate-400 hover:bg-black/5 hover:text-slate-700'
              }`}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="confirm-password" className={labelCls}>Confirm new password</label>
          <div className="relative">
            <Lock className={iconCls} />
            <input
              id="confirm-password"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={`${fieldCls} pl-10`}
              placeholder="••••••••"
              autoComplete="new-password"
              required
            />
          </div>
        </div>

        {errorBox(localError || error, () => {
          setLocalError(null);
          clearError();
        })}

        <button type="submit" disabled={isLoading} className={submitCls}>
          {isLoading ? 'Saving…' : 'Update password'}
          {!isLoading && <ArrowRight className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={() => {
            clearError();
            finishPasswordRecovery();
          }}
          className={`mx-auto flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${soft} hover:underline`}
        >
          Not now
        </button>
      </form>
    </AuthFrame>
  );
};
