import React, { useEffect, useRef, useState } from 'react';
import { ScanLine, X, Camera, CameraOff } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { useCheckInTicket } from '../../hooks/useSupabase';

/**
 * Door check-in.
 *
 * Most phones that run Sanairo can scan a QR, but the WebView is not guaranteed
 * to expose BarcodeDetector. So scanning is offered when the browser supports
 * it, and typing the six-to-eight character code always works.
 */
interface CheckInModalProps {
  eventId: string;
  eventTitle: string;
  onClose: () => void;
}

interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<DetectedBarcode[]>;
}
declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => BarcodeDetectorLike;
  }
}

export const CheckInModal: React.FC<CheckInModalProps> = ({ eventId, eventTitle, onClose }) => {
  const { isDarkMode, showToast } = useUIStore();
  const checkIn = useCheckInTicket();
  const [code, setCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const soft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';
  const field = isDarkMode ? 'bg-white/5 text-[#F5F5F5] placeholder-[#6E6E6E]' : 'bg-[#F5F5F5] text-black placeholder-[#999999]';

  const stopScan = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanning(false);
  };

  useEffect(() => () => stopScan(), []);

  useEffect(() => {
    if (!scanning) return;
    let alive = true;

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera not available');
        if (!window.BarcodeDetector) throw new Error('This device cannot scan QR codes');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });

        const tick = async () => {
          if (!alive) return;
          const video = videoRef.current;
          if (video && video.readyState >= 2) {
            try {
              const found = await detector.detect(video);
              if (found.length > 0) {
                const raw = found[0].rawValue || '';
                const parsed = raw.startsWith('SANAIRO:') ? raw.split(':').pop() || raw : raw;
                await submit(parsed);
                return;
              }
            } catch {
              // A failed frame is normal while the camera focuses.
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch (err) {
        setScanError(err instanceof Error ? err.message : 'Could not start the camera');
        setScanning(false);
      }
    })();

    return () => {
      alive = false;
      stopScan();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning]);

  const submit = async (raw: string) => {
    const clean = raw.trim().toUpperCase();
    if (!clean) return;
    try {
      await checkIn.mutateAsync({ eventId, code: clean });
      showToast(`Checked in ${clean}`);
      stopScan();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not check this ticket in');
      setCode(clean);
    }
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-end justify-center bg-black/70 md:items-center md:p-6">
      <div className={`w-full max-w-[420px] rounded-t-3xl p-4 md:rounded-3xl ${isDarkMode ? 'bg-[#0D0D0D]' : 'bg-white'}`}>
        <div className="flex items-center justify-between">
          <p className={`text-sm font-bold ${ink}`}>Check in</p>
          <button type="button" onClick={() => { stopScan(); onClose(); }} aria-label="Close" className={`rounded-full p-1 ${soft}`}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className={`mt-0.5 truncate text-xs ${soft}`}>{eventTitle}</p>

        {scanning ? (
          <div className="mt-3">
            <div className="relative overflow-hidden rounded-2xl bg-black">
              <video ref={videoRef} muted playsInline className="h-[260px] w-full object-cover" />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-40 w-40 rounded-2xl border-2 border-[#F5B700]" />
              </div>
            </div>
            <button
              type="button"
              onClick={stopScan}
              className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold ${isDarkMode ? 'bg-white/10 text-[#F5F5F5]' : 'bg-gray-100 text-black'}`}
            >
              <CameraOff className="h-4 w-4" /> Stop scanning
            </button>
          </div>
        ) : (
          <>
            <label className="mt-4 flex flex-col gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A9A9A]">Ticket code</span>
              <input
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => { if (e.key === 'Enter') void submit(code); }}
                placeholder="e.g. 8F2A91CD"
                maxLength={12}
                className={`w-full rounded-xl border-none px-4 py-3 text-center font-mono text-lg font-bold tracking-[0.25em] outline-none focus:ring-2 focus:ring-[#F5B700] ${field}`}
              />
            </label>

            {scanError && <p className="mt-2 text-[11px] text-[#FF3040]">{scanError}</p>}

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => { setScanError(null); setScanning(true); }}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold ${isDarkMode ? 'bg-white/10 text-[#F5F5F5]' : 'bg-gray-100 text-black'}`}
              >
                <Camera className="h-4 w-4" /> Scan QR
              </button>
              <button
                type="button"
                onClick={() => void submit(code)}
                disabled={!code.trim() || checkIn.isPending}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#F5B700] py-3 text-sm font-bold text-[#0D0D0D] disabled:opacity-50"
              >
                <ScanLine className="h-4 w-4" /> {checkIn.isPending ? 'Checking…' : 'Check in'}
              </button>
            </div>

            <p className={`mt-3 text-[11px] leading-relaxed ${soft}`}>
              Each ticket admits one person. A ticket can only be checked in once, so a screenshot sent to a friend will not work twice.
            </p>
          </>
        )}
      </div>
    </div>
  );
};
