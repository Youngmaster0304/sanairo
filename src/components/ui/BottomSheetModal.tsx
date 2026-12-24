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
    <div className="fixed inset-0 z-[140] flex items-end justify-center bg-black/60 transition-opacity duration-200 animate-fadeIn md:items-center md:p-6">
      <div
        className="fixed inset-0"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 max-h-[88vh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-2xl border-t border-white/[0.1] bg-[#121214] p-5 no-scrollbar animate-slideUp md:rounded-2xl md:border md:border-white/[0.1]"
      >
        {/* Handle bar */}
        <div className="relative mx-auto mb-4 h-1 w-10 rounded-full bg-white/20 md:hidden" />

        {title && (
          <div className="relative mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3">
            <h3 className="text-[17px] font-bold text-[#F5F5F5]">{title}</h3>
            <button
              onClick={onClose}
              aria-label="Close"
              className="ripple-host rounded-full p-1.5 text-[#A8A8A8] transition-colors hover:bg-white/[0.08] hover:text-white"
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
