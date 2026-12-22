import React, { useState } from 'react';
import { useAuthStore } from '../../stores/useAuthStore';
import {
  Eye,
  EyeOff,
  Smartphone,
  Mail,
  Lock,
  User,
  Phone,
  KeyRound,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import logoUrl from '../../assets/logo.png';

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

const FIELD_CLASS =
  'w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-[15px] text-slate-900 placeholder-slate-400 outline-none transition-all focus:border-[#0095F6] focus:bg-white focus:ring-4 focus:ring-[#0095F6]/10';
const LABEL_CLASS = 'mb-1.5 ml-1 block text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500';
const SUBMIT_CLASS =
  'ripple-host mt-1 flex w-full items-center justify-center gap-2 rounded-2xl brand-gradient px-4 py-3.5 text-sm font-bold text-white shadow-[0_16px_34px_-16px_rgba(0,149,246,0.95)] ring-1 ring-white/15 transition-all hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60';

/** Shared first-impression frame: ambient brand light, logo, and a crisp white card. */
const AuthFrame: React.FC<{ children: React.ReactNode; footerNote?: string }> = ({ children, footerNote }) => (
  <div className="relative isolate flex min-h-[100dvh] flex-col overflow-hidden bg-[#06080D] font-body text-white">
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10"
      style={{
        background:
          'radial-gradient(60% 45% at 18% 0%, rgba(0,149,246,0.34), transparent 66%), radial-gradient(48% 38% at 100% 20%, rgba(124,92,255,0.30), transparent 70%), radial-gradient(50% 40% at 50% 100%, rgba(34,211,238,0.12), transparent 72%)',
      }}
    />
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 opacity-[0.16]"
      style={{
        backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.75) 1px, transparent 0)',
        backgroundSize: '24px 24px',
        maskImage: 'linear-gradient(to bottom, black, transparent 55%)',
        WebkitMaskImage: 'linear-gradient(to bottom, black, transparent 55%)',
      }}
    />

    <div className="relative mx-auto flex w-full max-w-[440px] flex-1 flex-col lg:justify-center lg:py-9">
      {/* Brand */}
      <div className="flex flex-col items-center px-6 pb-6 pt-9 text-center lg:pb-6 lg:pt-0">
        <div className="relative mb-2.5">
          <span aria-hidden="true" className="absolute inset-0 rounded-[20px] bg-[#0095F6]/55 blur-2xl" />
          <img
            src={logoUrl}
            alt="Sanairo Logo"
            className="relative h-16 w-16 rounded-[20px] object-cover shadow-[0_20px_44px_-14px_rgba(0,149,246,0.85)] ring-1 ring-white/25"
          />
        </div>
        <h1 className="font-serif text-[36px] font-bold italic leading-none tracking-tight text-white [text-shadow:0_2px_20px_rgba(0,149,246,0.35)]">
          Sanairo
        </h1>
        <p className="mt-2.5 max-w-[290px] text-[12.5px] leading-relaxed text-[#A9B4C6]">
          Social media, redesigned for a productive life.
        </p>
        <div className="mt-2.5 flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#8FD0FF] backdrop-blur-sm">
          <Sparkles className="h-3 w-3" />
          Productive, not addictive
        </div>
      </div>

      {/* Form card */}
      <div className="relative flex-1 rounded-t-[32px] border-t border-white/15 bg-white px-6 pb-7 pt-6 text-slate-900 shadow-[0_-24px_80px_-20px_rgba(0,0,0,0.85)] lg:flex-none lg:rounded-[32px] lg:border lg:border-black/[0.05]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#0095F6]/70 to-transparent"
        />
        {children}
        {footerNote && (
          <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[11px] leading-relaxed text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-[#3DDC84]" />
            {footerNote}
          </p>
        )}
      </div>
    </div>
  </div>
);

const errorBox = (error: string | null, onDismiss: () => void) =>
  error ? (
    <div
      role="alert"
      className="flex items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-medium leading-snug text-red-700"
    >
      <span>{error}</span>
      <button type="button" onClick={onDismiss} className="shrink-0 text-xs font-bold underline underline-offset-2">
        Dismiss
      </button>
    </div>
  ) : null;

const GoogleButton: React.FC<{ onClick: () => void; disabled: boolean }> = ({ onClick, disabled }) => (
  <div>
    <div className="my-5 flex items-center gap-3">
      <div className="h-px flex-1 bg-slate-200" />
      <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">OR</span>
      <div className="h-px flex-1 bg-slate-200" />
    </div>

    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="ripple-host flex w-full items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-60"
    >
      <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
      </svg>
      Continue with Google
    </button>
  </div>
);

const ModeToggle: React.FC<{ mode: Mode; onChange: (mode: Mode) => void }> = ({ mode, onChange }) => (
  <div className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1" role="tablist" aria-label="Sign-in method">
    {([
      { id: 'email' as Mode, label: 'Email', icon: <Mail className="h-3.5 w-3.5" /> },
      { id: 'phone' as Mode, label: 'Phone number', icon: <Smartphone className="h-3.5 w-3.5" /> },
    ]).map((option) => {
      const active = mode === option.id;
      return (
        <button
          key={option.id}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(option.id)}
          className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all ${
            active
              ? 'bg-white text-[#0077D4] shadow-[0_2px_10px_-4px_rgba(15,23,42,0.25)]'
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

  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [phoneStep, setPhoneStep] = useState<'number' | 'code'>('number');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLogin) {
      await login(email, password);
    } else {
      // Username derived from email local-part (matches handle_new_user trigger default);
      // sanitized + lowercased for the unique constraint.
      const username = email.split('@')[0].toLowerCase().replace(/[^a-z0-9_.]/g, '') || 'user';
      await signUp(email, password, username, name.trim() || username);
    }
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
    setPhoneStep('number');
  };

  const authToggle = (
    <p className="mt-6 text-center text-[13px] text-slate-500">
      {isLogin ? "Don't have an account?" : 'Already have an account?'}
      <button
        type="button"
        onClick={() => {
          setIsLogin(!isLogin);
          clearError();
          setResetMode('none');
        }}
        className="ml-1.5 font-bold text-slate-900 underline-offset-2 hover:underline"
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
              <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0095F6]/10 text-[#0077D4]">
                <KeyRound className="h-5 w-5" />
              </span>
              <h2 className="font-display text-[24px] font-bold tracking-[-0.02em] text-slate-900">
                Forgot password?
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">
                Enter the email on your account and we’ll send a secure link to choose a new password.
              </p>
            </div>

            <form onSubmit={handleResetRequest} className="space-y-4">
              <div>
                <label htmlFor="reset-email" className={LABEL_CLASS}>Email address</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
                  <input
                    id="reset-email"
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    className={`${FIELD_CLASS} pl-11`}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              {errorBox(error, clearError)}

              <button type="submit" disabled={isLoading} className={SUBMIT_CLASS}>
                {isLoading ? 'Sending…' : 'Send reset link'}
                {!isLoading && <ArrowRight className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={closeReset}
                className="mx-auto flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to log in
              </button>
            </form>
          </>
        ) : (
          <div className="text-center">
            <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#3DDC84]/15 text-[#1FA45B]">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <h2 className="font-display text-[24px] font-bold tracking-[-0.02em] text-slate-900">
              Check your inbox
            </h2>
            <p className="mx-auto mt-2 max-w-[320px] text-[13px] leading-relaxed text-slate-500">
              If an account exists for <span className="font-semibold text-slate-800">{resetEmail}</span>, we’ve sent a link to reset your password. Open it on this device to choose a new one.
            </p>
            <p className="mt-2 text-xs text-slate-400">Don’t see it? Check spam, or try again in a minute.</p>

            <button
              type="button"
              onClick={closeReset}
              className={`${SUBMIT_CLASS} mt-6`}
            >
              Back to log in
            </button>
            <button
              type="button"
              onClick={() => setResetMode('request')}
              className="mt-3 rounded-full px-4 py-2 text-xs font-semibold text-[#0077D4] transition-colors hover:text-[#005FA8]"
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
            <h2 className="font-display text-[24px] font-bold tracking-[-0.02em] text-slate-900">
              {isLogin ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-1 text-[13px] text-slate-500">
              {isLogin ? 'Pick up where you left off.' : 'A calmer place to share and grow.'}
            </p>
          </div>
          <ModeToggle mode={mode} onChange={switchMode} />

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <label htmlFor="auth-name" className={LABEL_CLASS}>Full name</label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={`${FIELD_CLASS} pl-11`}
                    placeholder="Rakesh Gupta"
                    autoComplete="name"
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className={LABEL_CLASS}>Email or Username</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`${FIELD_CLASS} pl-11`}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className={LABEL_CLASS}>Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${FIELD_CLASS} pl-11 pr-12`}
                  placeholder="••••••••"
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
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
                  className="rounded-full px-1 text-xs font-semibold text-[#0077D4] transition-colors hover:text-[#005FA8]"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {errorBox(error, clearError)}

            <button type="submit" disabled={isLoading} className={SUBMIT_CLASS}>
              {isLoading ? 'Please wait…' : isLogin ? 'Log in' : 'Sign up'}
              {!isLoading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <GoogleButton onClick={handleGoogle} disabled={isLoading} />
          {authToggle}
        </>
      ) : (
        <>
          <div className="mb-4">
            <h2 className="font-display text-[24px] font-bold tracking-[-0.02em] text-slate-900">
              {phoneStep === 'number' ? 'Sign in with phone' : 'Enter the code'}
            </h2>
            <p className="mt-1 text-[13px] text-slate-500">
              {phoneStep === 'number'
                ? 'We’ll text you a one-time verification code.'
                : `We sent a code to ${phone}.`}
            </p>
          </div>
          <ModeToggle mode={mode} onChange={switchMode} />

          {phoneStep === 'number' ? (
            <form onSubmit={handlePhoneStart} className="space-y-4">
              <div>
                <label htmlFor="auth-phone" className={LABEL_CLASS}>Mobile number</label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
                  <input
                    id="auth-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={`${FIELD_CLASS} pl-11`}
                    placeholder="+91 98765 43210"
                    autoComplete="tel"
                    required
                  />
                </div>
                <p className="mt-1.5 pl-1 text-[11px] text-slate-400">International format with country code.</p>
              </div>

              {errorBox(error, clearError)}

              <button type="submit" disabled={isLoading} className={SUBMIT_CLASS}>
                {isLoading ? 'Sending…' : 'Send code'}
                {!isLoading && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
          ) : (
            <form onSubmit={handlePhoneVerify} className="space-y-4">
              <div>
                <label htmlFor="auth-otp" className={LABEL_CLASS}>One-time code</label>
                <input
                  id="auth-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  className={`${FIELD_CLASS} text-center text-lg font-bold tracking-[0.45em]`}
                  placeholder="123456"
                  required
                />
              </div>

              {errorBox(error, clearError)}

              <button type="submit" disabled={isLoading || otp.length < 4} className={SUBMIT_CLASS}>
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
                  className="rounded-full px-1 text-xs font-semibold text-slate-500 transition-colors hover:text-slate-900"
                >
                  ← Change number
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={async (e) => {
                    await handlePhoneStart(e as unknown as React.FormEvent);
                  }}
                  className="rounded-full px-1 text-xs font-semibold text-[#0077D4] transition-colors hover:text-[#005FA8] disabled:opacity-50"
                >
                  Resend code
                </button>
              </div>
            </form>
          )}

          <GoogleButton onClick={handleGoogle} disabled={isLoading} />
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
  const { updatePassword, finishPasswordRecovery, isLoading, error, clearError } = useAuthStore();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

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
        <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0095F6]/10 text-[#0077D4]">
          <KeyRound className="h-5 w-5" />
        </span>
        <h2 className="font-display text-[24px] font-bold tracking-[-0.02em] text-slate-900">
          Set a new password
        </h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">
          Choose a password you haven’t used before. At least 6 characters.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="new-password" className={LABEL_CLASS}>New password</label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
            <input
              id="new-password"
              type={showPassword ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={`${FIELD_CLASS} pl-11 pr-12`}
              placeholder="••••••••"
              autoComplete="new-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="confirm-password" className={LABEL_CLASS}>Confirm new password</label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
            <input
              id="confirm-password"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={`${FIELD_CLASS} pl-11`}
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

        <button type="submit" disabled={isLoading} className={SUBMIT_CLASS}>
          {isLoading ? 'Saving…' : 'Update password'}
          {!isLoading && <ArrowRight className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={() => {
            clearError();
            finishPasswordRecovery();
          }}
          className="mx-auto flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-slate-900"
        >
          Not now
        </button>
      </form>
    </AuthFrame>
  );
};
