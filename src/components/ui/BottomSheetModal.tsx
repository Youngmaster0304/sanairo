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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm transition-opacity duration-300 animate-fadeIn md:items-center md:p-6">
      <div
        className="fixed inset-0"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-lg bg-[#161616] border-t border-white/10 rounded-t-[24px] p-5 shadow-2xl max-h-[85vh] overflow-y-auto overscroll-contain no-scrollbar animate-slideUp md:rounded-[24px] md:border">
        {/* Handle bar */}
        <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto mb-4" />

        {title && (
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10">
            <h3 className="text-lg font-semibold text-[#F5F5F5] font-display">{title}</h3>
            <button
              onClick={onClose}
              aria-label="Close"
              className="p-1 text-[#9A9A9A] hover:text-white rounded-full hover:bg-white/5 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {children}
      </div>
    </div>
  , document.body);
};
