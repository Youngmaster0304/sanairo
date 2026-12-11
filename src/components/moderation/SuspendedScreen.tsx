import React from 'react';
import { ShieldOff } from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import logoUrl from '../../assets/logo.png';

/** Full-screen block for accounts banned after three content violations. */
export const SuspendedScreen: React.FC = () => {
  const { signOut, user } = useAuthStore();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0D0D0D] px-8 text-center text-white">
      <img src={logoUrl} alt="Sanairo" className="mb-8 h-14 w-14 rounded-xl" />
      <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-[#FF3040]/15">
        <ShieldOff className="h-10 w-10 text-[#FF3040]" />
      </div>
      <h1 className="text-xl font-bold">Account suspended</h1>
      <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/60">
        {user?.username ? `@${user.username}` : 'This account'} was suspended after three
        content violations. Posting, commenting and messaging are disabled.
      </p>
      <p className="mt-3 max-w-xs text-xs leading-relaxed text-white/40">
        If you believe this is a mistake, reply to the review email from our team and we will
        take another look.
      </p>
      <button
        onClick={() => signOut()}
        className="mt-8 w-full max-w-xs rounded-xl bg-[#0095F6] py-3 text-sm font-bold text-black active:scale-[0.98]"
      >
        Sign out
      </button>
    </div>
  );
};
