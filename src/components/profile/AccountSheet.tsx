import React, { useEffect, useState } from 'react';
import { ShieldCheck, Trash2, LogOut, ChevronLeft, ExternalLink } from 'lucide-react';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { supabase } from '../../lib/supabase';
import { Capacitor } from '@capacitor/core';

/**
 * Profile menu: privacy policy, log out, and account deletion.
 *
 * Deletion calls the `delete-account` Edge Function, which verifies the
 * caller's JWT, erases their rows, and removes the auth user with the service
 * role. The service key never reaches the client, and a user can only ever
 * delete their own account (the target id comes from the verified token).
 */
interface AccountSheetProps {
  open: boolean;
  onClose: () => void;
}

const FALLBACK_PUBLIC_URL = 'https://youngmaster0304.github.io/sanairo';

export const AccountSheet: React.FC<AccountSheetProps> = ({ open, onClose }) => {
  const { isDarkMode, showToast } = useUIStore();
  const signOut = useAuthStore((s) => s.signOut);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [appVersion, setAppVersion] = useState('1.5.4');

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    import('@capacitor/app')
      .then((m) => m.App.getInfo())
      .then((info) => setAppVersion(info.version))
      .catch(() => {});
  }, []);
  const [deleting, setDeleting] = useState(false);

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const soft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';

  const close = () => {
    setConfirmingDelete(false);
    onClose();
  };

  const openPrivacy = async () => {
    const base = ((import.meta.env.VITE_PUBLIC_APP_URL as string | undefined) || FALLBACK_PUBLIC_URL).replace(/\/$/, '');
    const url = `${base}/privacy.html`;
    try {
      if (Capacitor.isNativePlatform()) {
        const { Browser } = await import('@capacitor/browser');
        await Browser.open({ url });
      } else {
        window.open(url, '_blank', 'noopener');
      }
    } catch {
      showToast('Could not open the privacy policy');
    }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
      if (error) throw error;
      close();
      await signOut();
      showToast('Your account has been deleted');
    } catch {
      showToast('Could not delete the account. Please try again or contact support.');
    } finally {
      setDeleting(false);
    }
  };

  const rowCls = `flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition-colors ${isDarkMode ? 'hover:bg-white/5' : 'hover:bg-gray-100'}`;

  return (
    <BottomSheetModal isOpen={open} onClose={close} title={confirmingDelete ? undefined : 'Account'}>
      {!confirmingDelete ? (
        <div className="flex flex-col">
          <button type="button" onClick={openPrivacy} className={`${rowCls} ${ink}`}>
            <ShieldCheck className="h-5 w-5 shrink-0" />
            <span className="flex-1">Privacy Policy</span>
            <ExternalLink className={`h-4 w-4 ${soft}`} />
          </button>
          <button
            type="button"
            onClick={async () => { close(); await signOut(); }}
            className={`${rowCls} ${ink}`}
          >
            <LogOut className="h-5 w-5 shrink-0" />
            <span className="flex-1">Log out</span>
          </button>
          <button type="button" onClick={() => setConfirmingDelete(true)} className={`${rowCls} text-[#FF3040] hover:bg-[#FF3040]/10`}>
            <Trash2 className="h-5 w-5 shrink-0" />
            <span className="flex-1">Delete account</span>
          </button>
          <p className={`pt-3 text-center text-[11px] ${soft}`}>Sanairo v{appVersion}</p>
        </div>
      ) : (
        <div className="flex flex-col">
          <div className="mb-3 flex items-center gap-2">
            <button type="button" onClick={() => setConfirmingDelete(false)} aria-label="Back" className={`rounded-full p-1 ${soft}`}>
              <ChevronLeft className="h-5 w-5" />
            </button>
            <p className={`text-sm font-semibold ${ink}`}>Delete your account?</p>
          </div>
          <p className={`text-sm leading-relaxed ${ink}`}>
            This permanently deletes your account, posts, stories, comments, tickets and messages you sent. This cannot be undone.
          </p>
          <p className={`mt-2 text-xs leading-relaxed ${soft}`}>
            Posts you created will be removed. Event tickets you hold will be cancelled.
          </p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              className={`flex-1 rounded-xl py-3 text-sm font-semibold ${isDarkMode ? 'bg-white/10 text-[#F5F5F5]' : 'bg-gray-100 text-black'}`}
            >
              Keep my account
            </button>
            <button
              type="button"
              onClick={deleteAccount}
              disabled={deleting}
              className="flex-1 rounded-xl bg-[#FF3040] py-3 text-sm font-bold text-white disabled:opacity-50"
            >
              {deleting ? 'Deleting…' : 'Delete permanently'}
            </button>
          </div>
        </div>
      )}
    </BottomSheetModal>
  );
};
