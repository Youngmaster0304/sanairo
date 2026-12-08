import React, { useState } from 'react';
import { useAuthStore } from '../../stores/useAuthStore';
import { Eye, EyeOff, Smartphone, Mail } from 'lucide-react';
import { Button } from '../ui/Button';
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

export const AuthScreens: React.FC = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [mode, setMode] = useState<Mode>('email');
  const [showPassword, setShowPassword] = useState(false);
  const { login, signUp, loginWithGoogle, sendPhoneOtp, verifyPhoneOtp, isLoading, error, clearError } = useAuthStore();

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

  const errBox = error && (
    <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3" role="alert">
      {error}
      <button type="button" onClick={clearError} className="ml-2 font-bold underline">Dismiss</button>
    </div>
  );

  const googleButton = (
    <div>
      <div className="my-6 flex items-center justify-center">
        <div className="h-[1px] bg-gray-200 flex-1"></div>
        <span className="text-xs text-gray-400 px-3 uppercase tracking-wider">OR</span>
        <div className="h-[1px] bg-gray-200 flex-1"></div>
      </div>

      <button
        type="button"
        onClick={handleGoogle}
        disabled={isLoading}
        className="w-full bg-white border border-gray-200 hover:bg-gray-50 text-black font-semibold rounded-xl px-4 py-3 flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-60"
      >
        <svg className="w-5 h-5" viewBox="0 0 24 24">
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
        </svg>
        Continue with Google
      </button>
    </div>
  );

  const modeToggle = (
    <div className="flex items-center justify-center gap-4 mt-4">
      <button
        type="button"
        onClick={() => { setMode('email'); clearError(); }}
        className={`flex items-center gap-1.5 text-xs font-semibold ${mode === 'email' ? 'text-[#F5B700]' : 'text-gray-400 hover:text-black'}`}
      >
        <Mail size={14} /> Email
      </button>
      <button
        type="button"
        onClick={() => { setMode('phone'); clearError(); }}
        className={`flex items-center gap-1.5 text-xs font-semibold ${mode === 'phone' ? 'text-[#F5B700]' : 'text-gray-400 hover:text-black'}`}
      >
        <Smartphone size={14} /> Phone number
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#1F1F1F] flex flex-col relative font-sans overflow-hidden">
      {/* Top Section - Branding */}
      <div className="flex-1 flex flex-col items-center justify-center pt-8 pb-12 animate-fade-in">
        <img
          src={logoUrl}
          alt="Sanairo Logo"
          className="w-[100px] h-[100px] object-contain drop-shadow-xl"
        />
        <h1 className="text-white text-[42px] font-serif font-bold mt-2 tracking-tight">
          Sanairo
        </h1>
        <p className="text-[#9A9A9A] text-sm mt-3 px-8 text-center">
          Social media, redesigned for productive life.
        </p>
      </div>

      {/* Bottom Sheet - Form */}
      <div className="bg-white w-full rounded-t-[32px] px-6 py-8 shadow-[0_-10px_40px_rgba(0,0,0,0.1)] animate-slide-up">
        {mode === 'email' ? (
          <>
            <h2 className="text-2xl font-serif font-bold text-black mb-1">
              {isLogin ? 'Welcome back' : 'Create an account'}
            </h2>
            {modeToggle}

            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              {!isLogin && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-[#666666] uppercase tracking-wider pl-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-[#F5F5F5] border-none rounded-xl px-4 py-3.5 text-black placeholder-[#999999] focus:ring-2 focus:ring-[#F5B700] transition-all outline-none"
                    placeholder="Rakesh Gupta"
                    required
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-[#666666] uppercase tracking-wider pl-1">
                  Email or Username
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#F5F5F5] border-none rounded-xl px-4 py-3.5 text-black placeholder-[#999999] focus:ring-2 focus:ring-[#F5B700] transition-all outline-none"
                  placeholder="you@example.com"
                  required
                />
              </div>

              <div className="space-y-1.5 relative">
                <label className="text-[11px] font-bold text-[#666666] uppercase tracking-wider pl-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-[#F5F5F5] border-none rounded-xl px-4 py-3.5 pr-12 text-black placeholder-[#999999] focus:ring-2 focus:ring-[#F5B700] transition-all outline-none"
                    placeholder="••••••••"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[#999999] hover:text-black transition-colors"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {isLogin && (
                <div className="flex justify-end pt-1 pb-2">
                  <button type="button" className="text-xs font-semibold text-[#F5B700] hover:text-[#d9a200] transition-colors">
                    Forgot password?
                  </button>
                </div>
              )}

              {errBox}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-[#F5B700] hover:bg-[#E5AB00] text-black font-bold rounded-xl px-4 py-3.5 shadow-md active:scale-[0.98] transition-transform disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isLoading ? 'Please wait…' : isLogin ? 'Log in' : 'Sign up'}
              </button>
            </form>

            {googleButton}

            <div className="mt-8 text-center pb-4">
              <p className="text-sm text-gray-500">
                {isLogin ? "Don't have an account?" : 'Already have an account?'}
                <button
                  type="button"
                  onClick={() => setIsLogin(!isLogin)}
                  className="ml-1 text-black font-bold hover:underline"
                >
                  {isLogin ? 'Sign up' : 'Log in'}
                </button>
              </p>
            </div>
          </>
        ) : (
          <>
            <h2 className="text-2xl font-serif font-bold text-black mb-1">
              {phoneStep === 'number' ? 'Sign in with phone' : 'Enter the code'}
            </h2>
            {modeToggle}

            {phoneStep === 'number' ? (
              <form onSubmit={handlePhoneStart} className="space-y-4 mt-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-[#666666] uppercase tracking-wider pl-1">
                    Mobile number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-[#F5F5F5] border-none rounded-xl px-4 py-3.5 text-black placeholder-[#999999] focus:ring-2 focus:ring-[#F5B700] transition-all outline-none"
                    placeholder="+91 98765 43210"
                    autoComplete="tel"
                    required
                  />
                  <p className="text-[11px] text-gray-400 pl-1">International format with country code.</p>
                </div>

                {errBox}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-[#F5B700] hover:bg-[#E5AB00] text-black font-bold rounded-xl px-4 py-3.5 shadow-md active:scale-[0.98] transition-transform disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isLoading ? 'Sending…' : 'Send code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handlePhoneVerify} className="space-y-4 mt-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-[#666666] uppercase tracking-wider pl-1">
                    One-time code
                  </label>
                  <p className="text-xs text-gray-400 pl-1">Sent to {phone}</p>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={8}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-[#F5F5F5] border-none rounded-xl px-4 py-3.5 text-black text-center tracking-[0.4em] placeholder-[#999999] focus:ring-2 focus:ring-[#F5B700] transition-all outline-none"
                    placeholder="123456"
                    required
                  />
                </div>

                {errBox}

                <button
                  type="submit"
                  disabled={isLoading || otp.length < 4}
                  className="w-full bg-[#F5B700] hover:bg-[#E5AB00] text-black font-bold rounded-xl px-4 py-3.5 shadow-md active:scale-[0.98] transition-transform disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isLoading ? 'Verifying…' : 'Verify & sign in'}
                </button>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => { setPhoneStep('number'); clearError(); }}
                    className="text-xs font-semibold text-gray-400 hover:text-black"
                  >
                    ← Change number
                  </button>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={async (e) => { await handlePhoneStart(e as unknown as React.FormEvent); }}
                    className="text-xs font-semibold text-[#F5B700] hover:text-[#d9a200]"
                  >
                    Resend code
                  </button>
                </div>
              </form>
            )}

            {googleButton}
          </>
        )}
      </div>
    </div>
  );
};

