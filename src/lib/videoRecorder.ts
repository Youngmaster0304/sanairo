/**
 * In-app video recording helpers.
 *
 * Uses the browser/WebView camera stream (`getUserMedia`) plus `MediaRecorder`,
 * so the same code works on Android (Capacitor WebView) and on the web. The
 * recorded clip is handed back as a normal `File`, which means it flows through
 * exactly the same upload + moderation path as a video picked from the gallery.
 */

export interface RecorderSupport {
  stream: MediaStream;
  mimeType: string;
}

/** Preferred container first: Cloudinary accepts mp4/webm for video uploads. */
const MIME_CANDIDATES = [
  'video/mp4;codecs=avc1',
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
];

export function pickVideoMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  for (const mime of MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

export function extensionForMime(mime: string): string {
  if (mime.includes('mp4')) return 'mp4';
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('quicktime')) return 'mov';
  return 'mp4';
}

export function isRecorderSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof MediaRecorder !== 'undefined'
  );
}

/**
 * Open the camera for recording. Prefers the rear camera and includes audio;
 * if audio is unavailable (no mic, permission denied) it retries video-only so
 * recording still works.
 */
export async function openRecordingStream(facing: 'environment' | 'user'): Promise<MediaStream> {
  const video: MediaTrackConstraints = {
    facingMode: facing === 'environment' ? { ideal: 'environment' } : 'user',
    width: { ideal: 720 },
    height: { ideal: 1280 },
    frameRate: { ideal: 30, max: 30 },
  };

  try {
    return await navigator.mediaDevices.getUserMedia({ video, audio: true });
  } catch (err) {
    const name = (err as Error)?.name;
    // Audio unavailable but video might still work.
    if (name === 'NotFoundError' || name === 'NotReadableError' || name === 'OverconstrainedError') {
      return await navigator.mediaDevices.getUserMedia({ video, audio: false });
    }
    throw err;
  }
}

/** Turn an error from getUserMedia/MediaRecorder into a message users can act on. */
export function recordingErrorMessage(err: unknown): string {
  const name = (err as Error)?.name || '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Camera or microphone access is blocked. Allow it for Sanairo in system settings, then try again.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'No camera was found on this device.';
  }
  if (name === 'NotReadableError') {
    return 'The camera is busy in another app. Close it and try again.';
  }
  return (err as Error)?.message || 'Could not start recording.';
}
