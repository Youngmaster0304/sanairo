import React, { useState, useRef } from 'react';
import { X, Camera, Video, Tag, Send } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { useCreatePost } from '../../hooks/useSupabase';
import { useAuthStore } from '../../stores/useAuthStore';
import { uploadPostMedia } from '../../lib/storage';
import { capturePhoto } from '../../lib/camera';
import { extractVideoFrames } from '../../lib/videoFrames';
import { VideoRecorderModal } from './VideoRecorderModal';
import { contentTags, ContentTag } from '../../constants/theme';
import { Button } from '../ui/Button';

export const PostComposerModal: React.FC = () => {
  const { isComposerOpen, setComposerOpen } = useUIStore();
  const createPost = useCreatePost();
  const currentUserId = useAuthStore((s) => s.user?.id);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [caption, setCaption] = useState('');
  const [selectedTags, setSelectedTags] = useState<ContentTag[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [step, setStep] = useState<'select' | 'compose'>('select');
  const [error, setError] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isRecorderOpen, setIsRecorderOpen] = useState(false);
  // Covers the whole publish (upload + video frames + insert). Without this the
  // button looked idle for the entire upload of a long video, so people tapped
  // it repeatedly and created duplicate posts.
  const [publishStage, setPublishStage] = useState<'idle' | 'uploading' | 'saving'>('idle');
  // Synchronous lock: state updates are async, so several taps in the same tick
  // would all pass an "isPublishing" state check and create duplicate posts.
  const publishLock = useRef(false);

  if (!isComposerOpen) return null;

  const applySelectedFile = (file: File) => {
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError(null);
    setStep('compose');
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) applySelectedFile(file);
    e.target.value = '';
  };

  const handleTakePhoto = async () => {
    setIsCapturing(true);
    setError(null);
    try {
      const file = await capturePhoto();
      if (!file) return;
      applySelectedFile(file);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open the camera.');
    } finally {
      setIsCapturing(false);
    }
  };

  const toggleTag = (tag: ContentTag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const isPublishing = publishStage !== 'idle';

  const handlePost = async () => {
    if (!caption.trim() || selectedTags.length === 0 || createPost.isPending || publishLock.current) return;
    publishLock.current = true;
    setError(null);
    setPublishStage('uploading');
    try {
      // Real file -> upload to Storage first
      let mediaUrl: string | undefined;
      let frameUrls: string[] = [];
      if (selectedFile && currentUserId) {
        mediaUrl = await uploadPostMedia(selectedFile, currentUserId);
        // Videos are moderated through extracted frames (soft-porn detection).
        if (selectedFile.type.startsWith('video/')) {
          const frames = await extractVideoFrames(selectedFile, 5);
          const uploaded = await Promise.all(
            frames.map((frame) => uploadPostMedia(frame, currentUserId))
          );
          frameUrls = uploaded.filter((u): u is string => typeof u === 'string' && !!u);
        }
      } else if (previewUrl) {
        mediaUrl = previewUrl;
      }
      setPublishStage('saving');
      await createPost.mutateAsync({
        caption: caption.trim(),
        contentTags: selectedTags,
        mediaUrl,
        frameUrls,
        mediaType: selectedFile
          ? selectedFile.type.startsWith('video/')
            ? 'video'
            : 'image'
          : mediaUrl
            ? 'image'
            : 'text',
      });
      handleClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not publish your post.');
    } finally {
      publishLock.current = false;
      setPublishStage('idle');
    }
  };

  const handleClose = () => {
    publishLock.current = false;
    setPublishStage('idle');
    setCaption('');
    setSelectedTags([]);
    setPreviewUrl(null);
    setSelectedFile(null);
    setStep('select');
    setError(null);
    setComposerOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col animate-fade-in lg:inset-y-6 lg:left-1/2 lg:right-auto lg:w-[640px] lg:-translate-x-1/2 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-gray-200 lg:shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <button onClick={handleClose} className="text-black p-1" aria-label="Close composer">
          <X className="w-7 h-7 stroke-[1.5]" />
        </button>
        <h2 className="text-base font-bold text-black">New Post</h2>
        {step === 'compose' && (
          <button
            onClick={handlePost}
            disabled={!caption.trim() || selectedTags.length === 0 || isPublishing}
            className="text-[#F5B700] font-bold text-sm disabled:opacity-40"
          >
            {publishStage === 'uploading' ? 'Uploading…' : publishStage === 'saving' || createPost.isPending ? 'Sharing…' : 'Share'}
          </button>
        )}
        {step === 'select' && <div className="w-10" />}
      </div>

      {/* Step 1: Select media */}
      {step === 'select' && (
        <div className="flex-1 flex flex-col items-center justify-center px-6">
          <div className="w-28 h-28 rounded-full bg-gradient-to-tr from-[#FF2E88] to-[#F5B700] flex items-center justify-center mb-8 shadow-xl">
            <Camera className="w-14 h-14 text-white stroke-[1.5]" />
          </div>

          <h2 className="text-3xl font-bold text-black mb-3 font-display">
            Share a moment
          </h2>
          <p className="text-gray-500 text-center mb-10 px-4">
            Take a photo, record a video, or choose a file from your library
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            onChange={handleFileSelect}
            className="hidden"
          />

          <div className="w-full max-w-sm space-y-3">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl px-4 py-3" role="alert">
                {error}
              </div>
            )}
            <button
              onClick={handleTakePhoto}
              disabled={isCapturing}
              className="w-full flex items-center justify-center gap-2 bg-[#F5B700] hover:bg-[#E5AB00] text-black font-bold py-4 rounded-xl shadow-md transition-colors active:scale-[0.98] disabled:opacity-60"
            >
              <Camera className="w-5 h-5" />
              <span>{isCapturing ? 'Opening camera…' : 'Take photo'}</span>
            </button>
            <button
              onClick={() => setIsRecorderOpen(true)}
              className="w-full flex items-center justify-center gap-2 bg-black text-white font-bold py-4 rounded-xl shadow-md transition-colors active:scale-[0.98]"
            >
              <Video className="w-5 h-5" />
              <span>Record video</span>
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full bg-white border border-gray-300 text-black font-bold py-4 rounded-xl hover:bg-gray-50 transition-colors active:scale-[0.98]"
            >
              Choose from library
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Compose with caption + tags */}
      {step === 'compose' && (
        <div className="flex-1 flex flex-col overflow-y-auto">
          {/* Publish error */}
          {error && (
            <div className="mx-4 mt-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl px-4 py-3" role="alert">
              {error}
            </div>
          )}

          {/* Media preview */}
          {previewUrl && (
            <div className="w-full aspect-square bg-gray-100 relative">
              {selectedFile?.type.startsWith('video/') ? (
                <video
                  src={previewUrl}
                  className="w-full h-full object-cover"
                  controls
                  playsInline
                  muted
                />
              ) : (
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="w-full h-full object-cover"
                />
              )}
              <button
                onClick={() => { setPreviewUrl(null); setStep('select'); }}
                className="absolute top-3 right-3 bg-black/60 text-white p-1.5 rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Caption */}
          <div className="px-4 py-3">
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a caption..."
              className="w-full text-sm text-black placeholder-gray-400 resize-none outline-none min-h-[80px]"
              maxLength={2200}
            />
            <div className="text-right text-[10px] text-gray-400">
              {caption.length}/2200
            </div>
          </div>

          {/* Content Tags */}
          <div className="px-4 py-3 border-t border-gray-100">
            <div className="flex items-center gap-2 mb-3">
              <Tag className="w-4 h-4 text-[#F5B700]" />
              <span className="text-xs font-bold text-black uppercase tracking-wider">
                Content Tags (required)
              </span>
            </div>
            <p className="text-[11px] text-gray-500 mb-3">
              Tag your content so the feed can surface it to the right people.
            </p>
            <div className="flex flex-wrap gap-2">
              {contentTags.map((tag) => {
                const isSelected = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    onClick={() => toggleTag(tag)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                      isSelected
                        ? 'bg-[#F5B700] text-[#0D0D0D] shadow-md'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {isSelected && '✓ '}{tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Post button */}
          <div className="px-4 py-4 mt-auto">
            <Button
              variant="gold"
              size="lg"
              fullWidth
              onClick={handlePost}
              disabled={!caption.trim() || selectedTags.length === 0 || isPublishing}
            >
              <Send className="w-4 h-4" />
              <span>
                {publishStage === 'uploading'
                  ? (selectedFile?.type.startsWith('video/') ? 'Uploading video…' : 'Uploading photo…')
                  : publishStage === 'saving' || createPost.isPending
                    ? 'Publishing…'
                    : 'Share Post'}
              </span>
            </Button>
          </div>
        </div>
      )}

      <VideoRecorderModal
        open={isRecorderOpen}
        onClose={() => setIsRecorderOpen(false)}
        onRecorded={applySelectedFile}
      />
    </div>
  );
};
