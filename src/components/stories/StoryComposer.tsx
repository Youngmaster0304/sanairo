import React, { useRef, useState } from 'react';
import { X, Camera, Image as ImageIcon, Send } from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import { useCreateStory } from '../../hooks/useSupabase';
import { uploadPostMedia } from '../../lib/storage';
import { capturePhoto } from '../../lib/camera';
import { Button } from '../ui/Button';

interface StoryComposerProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Minimal story composer: take a photo or pick one, add an optional caption,
 * publish to the 24h story ring.
 */
export const StoryComposer: React.FC<StoryComposerProps> = ({ open, onClose }) => {
  const userId = useAuthStore((s) => s.user?.id);
  const createStory = useCreateStory();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  // Same synchronous guard as the post composer: rapid taps must not create
  // several identical stories.
  const shareLock = useRef(false);

  if (!open) return null;

  const reset = () => {
    shareLock.current = false;
    setFile(null);
    setPreviewUrl(null);
    setCaption('');
    setError(null);
    setIsBusy(false);
  };

  const close = () => {
    reset();
    onClose();
  };

  const applyFile = (next: File) => {
    setFile(next);
    setPreviewUrl(URL.createObjectURL(next));
    setError(null);
  };

  const handlePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.files?.[0];
    if (next) applyFile(next);
    e.target.value = '';
  };

  const handleTakePhoto = async () => {
    setError(null);
    try {
      const photo = await capturePhoto();
      if (photo) applyFile(photo);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open the camera.');
    }
  };

  const handleShare = async () => {
    if (!file || !userId || shareLock.current) return;
    shareLock.current = true;
    setIsBusy(true);
    setError(null);
    try {
      const mediaUrl = await uploadPostMedia(file, userId);
      await createStory.mutateAsync({
        mediaUrl,
        mediaType: file.type.startsWith('video/') ? 'video' : 'image',
        caption: caption.trim() || undefined,
      });
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not publish your story.');
      setIsBusy(false);
      shareLock.current = false;
    }
  };

  return (
    <div className="fixed inset-0 z-[110] bg-[#0D0D0D] flex flex-col animate-fade-in lg:inset-y-6 lg:left-1/2 lg:right-auto lg:w-[440px] lg:-translate-x-1/2 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-white/10 lg:shadow-2xl">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <button onClick={close} className="text-[#F5F5F5] p-1" aria-label="Close">
          <X className="w-6 h-6" />
        </button>
        <h2 className="text-base font-bold text-[#F5F5F5]">New Story</h2>
        <button
          onClick={handleShare}
          disabled={!file || isBusy}
          className="text-[#0095F6] font-bold text-sm disabled:opacity-40"
        >
          {isBusy ? 'Sharing…' : 'Share'}
        </button>
      </div>

      {!file ? (
        <div className="flex-1 flex flex-col items-center justify-center px-6 gap-3">
          <input ref={fileInputRef} type="file" accept="image/*,video/*" onChange={handlePick} className="hidden" />
          {error && (
            <div className="w-full bg-red-500/10 border border-red-500/30 text-red-300 text-xs rounded-xl px-4 py-3">
              {error}
            </div>
          )}
          <button
            onClick={handleTakePhoto}
            className="w-full max-w-sm flex items-center justify-center gap-2 bg-[#0095F6] text-white font-bold py-4 rounded-xl active:scale-[0.98]"
          >
            <Camera className="w-5 h-5" />
            Take photo
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full max-w-sm flex items-center justify-center gap-2 bg-white/10 text-[#F5F5F5] font-bold py-4 rounded-xl active:scale-[0.98]"
          >
            <ImageIcon className="w-5 h-5" />
            Choose from library
          </button>
          <p className="text-[11px] text-[#9A9A9A] text-center mt-2 max-w-xs">
            Stories disappear after 24 hours. Photos and short videos are supported.
          </p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col overflow-y-auto">
          {error && (
            <div className="mx-4 mt-3 bg-red-500/10 border border-red-500/30 text-red-300 text-xs rounded-xl px-4 py-3">
              {error}
            </div>
          )}
          <div className="relative w-full flex-1 min-h-[300px] bg-black overflow-hidden">
            {file.type.startsWith('video/') ? (
              <video src={previewUrl || undefined} className="absolute inset-0 w-full h-full object-contain" controls playsInline />
            ) : (
              <img src={previewUrl || undefined} alt="Story preview" className="absolute inset-0 w-full h-full object-contain" />
            )}
            <button
              onClick={() => { setFile(null); setPreviewUrl(null); }}
              className="absolute top-3 right-3 bg-black/60 text-white p-1.5 rounded-full"
              aria-label="Remove media"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-4 py-3">
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Add a caption…"
              maxLength={140}
              className="w-full bg-transparent text-sm text-[#F5F5F5] placeholder-[#9A9A9A] outline-none"
            />
            <div className="text-right text-[10px] text-[#6E6E6E]">{caption.length}/140</div>
          </div>

          <div className="px-4 py-4 mt-auto">
            <Button variant="gold" size="lg" fullWidth onClick={handleShare} disabled={isBusy}>
              <Send className="w-4 h-4" />
              <span>{isBusy ? 'Publishing…' : 'Share to Story'}</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
