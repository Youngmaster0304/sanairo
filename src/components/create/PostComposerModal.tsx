import React, { useState, useRef } from 'react';
import { X, Camera, Video, Tag, Send, Plus, Loader2 } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { useCreatePost } from '../../hooks/useSupabase';
import { useAuthStore } from '../../stores/useAuthStore';
import { uploadPostMedia } from '../../lib/storage';
import { supabase } from '../../lib/supabase';
import { useQueryClient } from '@tanstack/react-query';
import { capturePhoto } from '../../lib/camera';
import { extractVideoFrames } from '../../lib/videoFrames';
import { VideoRecorderModal } from './VideoRecorderModal';
import { contentTags } from '../../constants/theme';
import { Button } from '../ui/Button';

export const PostComposerModal: React.FC = () => {
  const { isComposerOpen, setComposerOpen, isDarkMode, showToast } = useUIStore();
  const createPost = useCreatePost();
  const queryClient = useQueryClient();
  const currentUserId = useAuthStore((s) => s.user?.id);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [caption, setCaption] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [previewIndex, setPreviewIndex] = useState(0);
  const selectedFile = selectedFiles[0] ?? null;
  const previewUrl = previews[previewIndex] ?? null;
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

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const soft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';
  const hairline = isDarkMode ? 'border-white/10' : 'border-gray-100';
  const chipIdle = isDarkMode ? 'bg-white/10 text-[#B9B9B9] hover:bg-white/15' : 'bg-gray-100 text-gray-600 hover:bg-gray-200';
  const fieldCls = isDarkMode ? 'bg-white/5 text-[#F5F5F5] placeholder-[#6E6E6E]' : 'bg-gray-50 text-black placeholder-gray-400';
  const errorCls = isDarkMode
    ? 'bg-[#FF3040]/15 border border-[#FF3040]/40 text-[#FF8A94]'
    : 'bg-red-50 border border-red-200 text-red-700';

  if (!isComposerOpen) return null;

  const applySelectedFiles = (files: File[]) => {
    setSelectedFiles(files);
    setPreviews(files.map((f) => URL.createObjectURL(f)));
    setPreviewIndex(0);
    setError(null);
    setStep('compose');
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (picked.length === 0) return;
    if (picked.some((f) => f.type.startsWith('video/'))) {
      // Carousels are for photos; a video post is a single clip.
      applySelectedFiles([picked[0]]);
      setError('Video posts use a single clip — pick photos only for a carousel.');
      return;
    }
    applySelectedFiles(picked.slice(0, 10));
  };

  const handleTakePhoto = async () => {
    setIsCapturing(true);
    setError(null);
    try {
      const file = await capturePhoto();
      if (!file) return;
      applySelectedFiles([file]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open the camera.');
    } finally {
      setIsCapturing(false);
    }
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const addCustomTag = () => {
    const cleaned = customTagInput.trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, 24);
    if (!cleaned) return;
    if (selectedTags.length >= 10) {
      setError('You can add up to 10 tags.');
      return;
    }
    if (selectedTags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setCustomTagInput('');
      return;
    }
    setSelectedTags((prev) => [...prev, cleaned]);
    setCustomTagInput('');
    setError(null);
  };

  const removeTag = (tag: string) => setSelectedTags((prev) => prev.filter((t) => t !== tag));

  const customTags = selectedTags.filter((t) => !(contentTags as readonly string[]).includes(t));

  const isPublishing = publishStage !== 'idle';

  const handlePost = async () => {
    if (createPost.isPending || publishLock.current) return;
    publishLock.current = true;
    setError(null);
    setPublishStage('uploading');
    try {
      // Upload every selected file first (Cloudinary recompresses at ingest)
      let mediaUrl: string | undefined;
      let frameUrls: string[] = [];
      let uploadedUrls: string[] = [];
      if (selectedFiles.length > 0 && currentUserId) {
        uploadedUrls = await Promise.all(selectedFiles.map((f) => uploadPostMedia(f, currentUserId)));
        mediaUrl = uploadedUrls[0];
        // Videos are moderated through extracted frames (soft-porn detection).
        // Frame extraction can fail on some device codecs; publishing must not
        // fail with it — the server derives frames from the video URL itself.
        if (selectedFiles[0].type.startsWith('video/')) {
          try {
            const frames = await extractVideoFrames(selectedFiles[0], 5);
            const uploaded = await Promise.all(
              frames.map((frame) => uploadPostMedia(frame, currentUserId))
            );
            frameUrls = uploaded.filter((u): u is string => typeof u === 'string' && !!u);
          } catch {
            frameUrls = [];
          }
        }
      } else if (previews[0]) {
        mediaUrl = previews[0];
      }
      setPublishStage('saving');
      const created = await createPost.mutateAsync({
        caption: caption.trim(),
        contentTags: selectedTags,
        mediaUrl,
        frameUrls,
        mediaType: selectedFiles[0]
          ? selectedFiles[0].type.startsWith('video/')
            ? 'video'
            : 'image'
          : mediaUrl
            ? 'image'
            : 'text',
      });
      if (uploadedUrls.length > 1) {
        try {
          await supabase.from('post_media').insert(
            uploadedUrls.map((url, i) => ({
              post_id: created.post.id,
              url,
              media_type: selectedFiles[i].type.startsWith('video/') ? 'video' : 'image',
              sort_order: i,
            }))
          );
          queryClient.invalidateQueries({ queryKey: ['posts'] });
        } catch {
          // The post itself is live with its first media item either way.
        }
      }
      handleClose();
      showToast('Post shared');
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
    setCustomTagInput('');
    setPreviews([]);
    setSelectedFiles([]);
    setPreviewIndex(0);
    setStep('select');
    setError(null);
    setComposerOpen(false);
  };

  return (
    <div className={`fixed inset-0 z-50 flex flex-col animate-fade-in ${isDarkMode ? 'bg-[#0D0D0D]' : 'bg-white'} lg:inset-y-6 lg:left-1/2 lg:right-auto lg:w-[640px] lg:-translate-x-1/2 lg:overflow-hidden lg:rounded-2xl lg:border ${hairline} lg:shadow-2xl`}>
      {/* Header */}
      <div className={`flex items-center justify-between px-4 py-3 border-b ${hairline}`}>
        <button onClick={handleClose} className={`${ink} p-1`} aria-label="Close composer">
          <X className="w-7 h-7 stroke-[1.5]" />
        </button>
        <h2 className={`text-base font-bold ${ink}`}>New Post</h2>
        {step === 'compose' && (
          <button
            onClick={handlePost}
            disabled={isPublishing}
            aria-label="Share post"
            className="text-[#0095F6] font-bold text-sm disabled:opacity-40"
          >
            {publishStage === 'uploading' ? 'Uploading…' : publishStage === 'saving' || createPost.isPending ? 'Sharing…' : 'Share'}
          </button>
        )}
        {step === 'select' && <div className="w-10" />}
      </div>

      {/* Step 1: Select media */}
      {step === 'select' && (
        <div className="flex-1 flex flex-col items-center justify-center px-6">
          <div className="w-28 h-28 rounded-full bg-gradient-to-tr from-[#FF2E88] to-[#0095F6] flex items-center justify-center mb-8 shadow-xl">
            <Camera className="w-14 h-14 text-white stroke-[1.5]" />
          </div>

          <h2 className={`text-3xl font-bold mb-3 font-display ${ink}`}>
            Share a moment
          </h2>
          <p className={`${soft} text-center mb-10 px-4`}>
            Take a photo, record a video, or choose a file from your library
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            multiple
            onChange={handleFileSelect}
            className="hidden"
          />

          <div className="w-full max-w-sm space-y-3">
            {error && (
              <div className={`${errorCls} text-xs rounded-xl px-4 py-3`} role="alert">
                {error}
              </div>
            )}
            <button
              onClick={handleTakePhoto}
              disabled={isCapturing}
              className="ripple-host w-full flex items-center justify-center gap-2 brand-gradient hover:brightness-110 text-white font-bold py-4 rounded-2xl shadow-[0_16px_34px_-16px_rgba(0,149,246,0.95)] ring-1 ring-white/15 transition-all active:scale-[0.98] disabled:opacity-60"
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
              className={`w-full border font-bold py-4 rounded-xl transition-colors active:scale-[0.98] ${isDarkMode ? 'bg-white/5 border-white/15 text-[#F5F5F5] hover:bg-white/10' : 'bg-white border-gray-300 text-black hover:bg-gray-50'}`}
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
            <div className={`mx-4 mt-3 ${errorCls} text-xs rounded-xl px-4 py-3`} role="alert">
              {error}
            </div>
          )}

          {/* Media preview */}
          {previewUrl && (
            <>
              <div className={`relative w-full shrink-0 aspect-square max-h-[40vh] lg:max-h-[380px] ${isDarkMode ? 'bg-[#161616]' : 'bg-gray-100'}`}>
                {selectedFiles[previewIndex]?.type.startsWith('video/') ? (
                  <video
                    src={previewUrl}
                    className="h-full w-full object-cover"
                    controls
                    playsInline
                    muted
                  />
                ) : (
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="h-full w-full object-cover"
                  />
                )}
                {selectedFiles.length > 1 && (
                  <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white">
                    {previewIndex + 1}/{selectedFiles.length}
                  </span>
                )}
                <button
                  aria-label="Remove media"
                  onClick={() => { setPreviews([]); setSelectedFiles([]); setPreviewIndex(0); setStep('select'); }}
                  className="absolute left-3 top-3 rounded-full bg-black/60 p-1.5 text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {selectedFiles.length > 1 && (
                <div className="no-scrollbar flex shrink-0 items-center gap-2 overflow-x-auto px-4 py-2.5">
                  {previews.map((p, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setPreviewIndex(i)}
                      aria-label={`Show photo ${i + 1}`}
                      aria-pressed={previewIndex === i}
                      className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-lg ${previewIndex === i ? 'ring-2 ring-[#0095F6]' : 'opacity-70'}`}
                    >
                      <img src={p} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Caption */}
          <div className="px-4 py-3">
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a caption… (optional)"
              className={`w-full text-sm resize-none outline-none min-h-[80px] bg-transparent ${ink} placeholder-gray-400`}
              maxLength={2200}
            />
            <div className={`text-right text-[10px] ${soft}`}>
              {caption.length}/2200
            </div>
          </div>

          {/* Content Tags */}
          <div className={`px-4 py-3 border-t ${hairline}`}>
            <div className="flex items-center gap-2 mb-3">
              <Tag className="w-4 h-4 text-[#0095F6]" />
              <span className={`text-xs font-bold uppercase tracking-wider ${ink}`}>
                Content Tags
              </span>
            </div>
            <p className={`text-[11px] mb-3 ${soft}`}>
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
                        ? 'bg-[#0095F6] text-white shadow-md'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {isSelected && '✓ '}{tag}
                  </button>
                );
              })}
            </div>

            {/* Your own tags */}
            <div className="mt-3 flex items-center gap-2">
              <input
                value={customTagInput}
                onChange={(e) => setCustomTagInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustomTag(); } }}
                placeholder="Add your own tag…"
                maxLength={24}
                aria-label="Custom tag"
                className={`min-w-0 flex-1 rounded-full border-none px-4 py-2 text-xs outline-none focus:ring-2 focus:ring-[#0095F6] ${fieldCls}`}
              />
              <button
                type="button"
                onClick={addCustomTag}
                disabled={!customTagInput.trim()}
                aria-label="Add custom tag"
                className="flex shrink-0 items-center gap-1 rounded-full bg-[#0095F6] px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
            {customTags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {customTags.map((tag) => (
                  <span key={tag} className="flex items-center gap-1 rounded-full bg-[#0095F6]/20 px-3 py-1.5 text-xs font-semibold text-[#0095F6]">
                    {tag}
                    <button type="button" onClick={() => removeTag(tag)} aria-label={`Remove tag ${tag}`} className="rounded-full p-0.5">
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <p className={`mt-2 text-[10px] ${soft}`}>Caption and tags are optional — a photo or video posts on its own.</p>
          </div>

          {/* Post button */}
          <div className="px-4 py-4 mt-auto">
            <Button
              variant="gold"
              size="lg"
              fullWidth
              onClick={handlePost}
              disabled={isPublishing}
              aria-label="Share post"
            >
              {isPublishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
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
        onRecorded={(f) => applySelectedFiles([f])}
      />
    </div>
  );
};
