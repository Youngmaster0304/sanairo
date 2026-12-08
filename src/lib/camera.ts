import { Capacitor } from '@capacitor/core';

/** Convert a data URL into a File so it can go through the normal upload path. */
function dataUrlToFile(dataUrl: string, name: string): File {
  const comma = dataUrl.indexOf(',');
  const header = dataUrl.slice(0, comma);
  const mime = /:(.*?);/.exec(header)?.[1] || 'image/jpeg';
  const binary = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], name, { type: mime });
}

function isCancel(err: unknown): boolean {
  const msg = String((err as Error)?.message || err).toLowerCase();
  return msg.includes('cancel') || msg.includes('user cancelled') || msg.includes('no image picked');
}

/**
 * Open the device camera and return the captured photo as a File.
 * Native (Android) uses the Capacitor Camera plugin; web browsers fall back to
 * a file input with `capture="environment"`.
 * Resolves null when the user cancels.
 */
export async function capturePhoto(): Promise<File | null> {
  if (Capacitor.isNativePlatform()) {
    const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera');
    try {
      const photo = await Camera.getPhoto({
        quality: 85,
        width: 1600,
        correctOrientation: true,
        allowEditing: false,
        saveToGallery: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera,
      });
      if (!photo.dataUrl) return null;
      const ext = photo.format || 'jpeg';
      return dataUrlToFile(photo.dataUrl, `photo-${Date.now()}.${ext}`);
    } catch (err) {
      if (isCancel(err)) return null;
      throw new Error(
        'Could not open the camera. Check that camera permission is allowed for Sanairo in system settings.'
      );
    }
  }

  return new Promise<File | null>((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.capture = 'environment';
    input.style.display = 'none';
    input.onchange = () => {
      const file = input.files?.[0] ?? null;
      input.remove();
      resolve(file);
    };
    document.body.appendChild(input);
    input.click();
  });
}
