import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X, Circle, Square, RotateCcw } from 'lucide-react';
import {
  extensionForMime,
  openRecordingStream,
  pickVideoMimeType,
  recordingErrorMessage,
} from '../../lib/videoRecorder';

const MAX_SECONDS = 60;

interface VideoRecorderModalProps {
  open: boolean;
  onClose: () => void;
  onRecorded: (file: File) => void;
}

/**
 * In-app video recorder: live camera preview, one-tap record, 60 second cap.
 * Closing always releases the camera so the hardware is not held afterwards.
 */
export const VideoRecorderModal: React.FC<VideoRecorderModalProps> = ({ open, onClose, onRecorded }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const keepClipRef = useRef(false);

  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [status, setStatus] = useState<'starting' | 'ready' | 'recording'>('starting');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  /** Stop the active recording and hand the clip to the composer. */
  const finishRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    keepClipRef.current = true;
    recorder.stop();
  }, []);

  // Start (or restart) the camera whenever the sheet opens or the lens flips.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    (async () => {
      setStatus('starting');
      setError(null);
      setSeconds(0);
      try {
        stopStream();
        const stream = await openRecordingStream(facing);
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setStatus('ready');
      } catch (err) {
        if (!cancelled) {
          setError(recordingErrorMessage(err));
          setStatus('ready');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, facing, stopStream]);

  // Release everything when the sheet closes.
  useEffect(() => {
    if (open) return;
    keepClipRef.current = false;
    stopTimer();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.onstop = null;
      recorderRef.current.stop();
    }
    recorderRef.current = null;
    chunksRef.current = [];
    stopStream();
    setStatus('starting');
    setSeconds(0);
    setError(null);
  }, [open, stopStream, stopTimer]);

  useEffect(() => () => {
    stopTimer();
    stopStream();
  }, [stopStream, stopTimer]);

  const startRecording = () => {
    const stream = streamRef.current;
    if (!stream) return;
    const mimeType = pickVideoMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    } catch (err) {
      setError(recordingErrorMessage(err));
      return;
    }

    chunksRef.current = [];
    keepClipRef.current = false;
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      stopTimer();
      const type = recorder.mimeType || mimeType || 'video/mp4';
      const blob = new Blob(chunksRef.current, { type });
      chunksRef.current = [];
      if (keepClipRef.current && blob.size > 0) {
        const name = `clip-${Date.now()}.${extensionForMime(type)}`;
        onRecorded(new File([blob], name, { type }));
        onClose();
      } else {
        setStatus('ready');
        setSeconds(0);
      }
    };

    recorderRef.current = recorder;
    startedAtRef.current = Date.now();
    recorder.start(1000);
    setStatus('recording');
    setSeconds(0);
    stopTimer();
    timerRef.current = window.setInterval(() => {
      const elapsed = (Date.now() - startedAtRef.current) / 1000;
      setSeconds(elapsed);
      if (elapsed >= MAX_SECONDS) finishRecording();
    }, 200);
  };

  const handleStop = () => {
    if (status === 'recording') finishRecording();
    else startRecording();
  };

  if (!open) return null;

  const shown = Math.min(MAX_SECONDS, Math.floor(seconds));
  const timeLabel = `0:${String(shown).padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-[80] bg-black flex flex-col lg:inset-y-6 lg:left-1/2 lg:right-auto lg:w-[440px] lg:-translate-x-1/2 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-white/10 lg:shadow-2xl">
      {/* Live preview */}
      <div className="relative flex-1 overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className={`w-full h-full object-cover ${facing === 'user' ? 'scale-x-[-1]' : ''}`}
        />

        {/* Top bar */}
        <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 py-4">
          <button
            onClick={onClose}
            aria-label="Close recorder"
            className="p-2 rounded-full bg-black/50 text-white active:scale-95"
          >
            <X className="w-6 h-6" />
          </button>
          <div
            className={`px-3 py-1 rounded-full text-xs font-bold tracking-wider ${
              status === 'recording' ? 'bg-red-600 text-white' : 'bg-black/50 text-white'
            }`}
          >
            {status === 'recording' ? `${timeLabel} / 1:00` : 'VIDEO'}
          </div>
        </div>

        {/* Starting / error overlays */}
        {status === 'starting' && !error && (
          <div className="absolute inset-0 flex items-center justify-center text-white/80 text-sm">
            Starting camera…
          </div>
        )}
        {error && (
          <div className="absolute inset-x-4 bottom-24 rounded-xl bg-red-600/90 text-white text-xs px-4 py-3" role="alert">
            {error}
          </div>
        )}

        {/* Progress bar while recording */}
        {status === 'recording' && (
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
            <div
              className="h-full bg-red-500 transition-all duration-200"
              style={{ width: `${Math.min(100, (seconds / MAX_SECONDS) * 100)}%` }}
            />
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="bg-black px-8 py-6 flex items-center justify-between">
        <div className="w-12" />

        <button
          onClick={handleStop}
          disabled={status === 'starting' || !!error}
          aria-label={status === 'recording' ? 'Stop recording' : 'Start recording'}
          className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center disabled:opacity-40 active:scale-95 transition-transform"
        >
          {status === 'recording' ? (
            <Square className="w-7 h-7 text-red-500 fill-red-500" />
          ) : (
            <Circle className="w-14 h-14 text-red-500 fill-red-500" />
          )}
        </button>

        <button
          onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
          disabled={status === 'recording'}
          aria-label="Flip camera"
          className="w-12 h-12 rounded-full bg-white/10 text-white flex items-center justify-center disabled:opacity-40 active:scale-95"
        >
          <RotateCcw className="w-5 h-5" />
        </button>
      </div>

      <p className="bg-black text-center text-[11px] text-white/50 pb-4 px-6">
        Tap to record. Clips stop automatically at 1 minute. Recording uses your
        camera and microphone.
      </p>
    </div>
  );
};
