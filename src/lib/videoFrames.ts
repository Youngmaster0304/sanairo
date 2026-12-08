/**
 * Extract evenly spaced JPEG frames from a video file using the browser's
 * native decoder. Used so uploaded videos can go through the same image
 * moderation as photos (soft-porn detection needs frames, not filenames).
 */
export async function extractVideoFrames(file: File, count = 5): Promise<File[]> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.src = url;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Video took too long to load.')), 15000);
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Could not read this video.'));
      };
    });

    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    if (duration <= 0) return [];

    const frames: File[] = [];
    const canvas = document.createElement('canvas');
    const maxW = 720;
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return [];

    for (let i = 0; i < count; i++) {
      const target = Math.min(duration - 0.05, Math.max(0.05, (duration * (i + 0.5)) / count));
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 4000);
        video.onseeked = () => {
          clearTimeout(timer);
          resolve();
        };
        video.currentTime = target;
      });

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85)
      );
      if (blob) {
        frames.push(new File([blob], `frame-${i}.jpg`, { type: 'image/jpeg' }));
      }
    }
    return frames;
  } finally {
    URL.revokeObjectURL(url);
    video.removeAttribute('src');
    video.load();
  }
}
