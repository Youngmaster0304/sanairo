import React, { useEffect, useId, useRef } from 'react';
import { useUIStore } from '../../stores/useUIStore';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface BottomSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export const BottomSheetModal: React.FC<BottomSheetModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
}) => {
  const overlayId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const registerOverlay = useUIStore((s) => s.registerOverlay);
  const unregisterOverlay = useUIStore((s) => s.unregisterOverlay);

  useEffect(() => {
    if (!isOpen) return;
    registerOverlay(overlayId, () => onCloseRef.current());
    return () => unregisterOverlay(overlayId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, overlayId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-md transition-opacity duration-300 animate-fadeIn md:items-center md:p-6">
      <div
        className="fixed inset-0"
        onClick={onClose}
      />

      <div className="relative z-10 max-h-[88vh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[28px] border-t border-white/[0.09] bg-[#0C0F16]/95 p-5 shadow-[0_-20px_70px_-20px_rgba(0,0,0,0.9)] backdrop-blur-2xl no-scrollbar animate-slideUp md:rounded-[28px] md:border md:border-white/[0.08]">
        {/* Soft brand light at the top edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-24 rounded-full bg-[#0095F6]/15 blur-3xl"
        />
        {/* Handle bar */}
        <div className="relative mx-auto mb-4 h-1.5 w-12 rounded-full bg-white/20" />

        {title && (
          <div className="relative mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3">
            <h3 className="font-display text-lg font-bold text-[#F5F5F5]">{title}</h3>
            <button
              onClick={onClose}
              aria-label="Close"
              className="ripple-host rounded-full p-1.5 text-[#9A9A9A] transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        <div className="relative">{children}</div>
      </div>
    </div>,
    document.body
  );
};
