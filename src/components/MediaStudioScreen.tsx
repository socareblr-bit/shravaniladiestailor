import React, { useRef, useState } from 'react';
import { Upload, Trash2, Video, Image as ImageIcon, CheckCircle2, Globe, Lock } from 'lucide-react';
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { CATEGORIES } from '../data/seedCatalog';
import { UserMediaRecord } from '../types';

interface MediaStudioScreenProps {
  uid?: string;
  displayName: string;
  isAdmin: boolean;
  mediaItems: UserMediaRecord[];
  onRequireAuth: () => void;
  onAddToCatalog: (item: UserMediaRecord) => void;
}

export const MediaStudioScreen: React.FC<MediaStudioScreenProps> = ({
  uid,
  displayName,
  isAdmin,
  mediaItems,
  onRequireAuth,
  onAddToCatalog,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Blouses');
  const [caption, setCaption] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const pickFile = (file: File | null) => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!file) return;
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      setErrorMsg('Please choose a photo (JPG/PNG/WebP/GIF) or video (MP4/WebM/MOV).');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setErrorMsg('Maximum file size is 50 MB.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    if (!title) {
      setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 60));
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid) {
      onRequireAuth();
      return;
    }
    if (!selectedFile) {
      setErrorMsg('Select a photo or video to upload first.');
      return;
    }
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg('Please add a title for your upload.');
      return;
    }

    setUploading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = (await res.json()) as {
        url?: string;
        sizeBytes?: number;
        mediaType?: 'image' | 'video';
        error?: string;
      };
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Upload failed.');
      }

      const mediaType = data.mediaType === 'video' ? 'video' : 'image';
      await addDoc(collection(db, 'userMedia'), {
        ownerId: uid,
        ownerName: (displayName || 'Customer').slice(0, 80),
        title: cleanTitle.slice(0, 100),
        category,
        mediaType,
        mediaUrl: data.url,
        caption: caption.trim().slice(0, 400),
        sizeBytes: Number(data.sizeBytes || selectedFile.size),
        isPublic,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (isPublic) {
        await addDoc(collection(db, 'garments'), {
          ownerId: uid,
          title: cleanTitle.slice(0, 100),
          category,
          size: 'Custom',
          color: 'Gold',
          brand: 'Customer Showcase',
          fabric: 'Silk',
          priceINR: 0,
          mediaUrl: data.url,
          mediaType,
          description: caption.trim().slice(0, 500) || `Uploaded by ${displayName}`,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setSelectedFile(null);
      setTitle('');
      setCaption('');
      setStatusMsg('Uploaded successfully and added to your gallery.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const toggleVisibility = async (item: UserMediaRecord) => {
    try {
      await updateDoc(doc(db, 'userMedia', item.id), {
        isPublic: !item.isPublic,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `userMedia/${item.id}`);
    }
  };

  const handleDelete = async (item: UserMediaRecord) => {
    try {
      await deleteDoc(doc(db, 'userMedia', item.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `userMedia/${item.id}`);
    }
  };

  return (
    <div className="space-y-8 pb-8">
      <div>
        <p className="text-xs font-semibold tracking-widest text-brand uppercase">
          High-Resolution Media Studio
        </p>
        <h1 className="mt-1 font-serif text-3xl font-bold text-ink md:text-4xl">
          Upload Photos &amp; Videos
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Share garment references, blouse sketches, fabric drape videos, and finished outfit showcases (up to 50 MB each).
        </p>
      </div>

      {/* Upload Composer */}
      <form
        onSubmit={handleUpload}
        className="grid gap-6 rounded-3xl border border-border bg-surface p-6 shadow-sm lg:grid-cols-12"
      >
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            pickFile(e.dataTransfer.files?.[0] || null);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`flex min-h-[240px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition lg:col-span-5 ${
            dragActive
              ? 'border-brand bg-brand-soft/60'
              : 'border-border-strong bg-surface-elevated hover:border-brand'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={(e) => pickFile(e.target.files?.[0] || null)}
          />
          {previewUrl && selectedFile ? (
            selectedFile.type.startsWith('video/') ? (
              <video src={previewUrl} controls className="max-h-56 w-full rounded-xl object-cover" />
            ) : (
              <img src={previewUrl} alt="Upload preview" className="max-h-56 w-full rounded-xl object-cover" />
            )
          ) : (
            <>
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                <Upload className="h-6 w-6" />
              </div>
              <p className="text-sm font-bold text-ink">Drop high-res photo or video here</p>
              <p className="mt-1 text-xs text-ink-muted">or tap to browse from phone/computer · Max 50 MB</p>
            </>
          )}
        </div>

        <div className="flex flex-col justify-between gap-4 lg:col-span-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-xs font-semibold text-ink-secondary">
              <span>Design Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="e.g., Gold Bridal Sleeve Work"
                className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-ink-secondary">
              <span>Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
              >
                {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="space-y-1.5 text-xs font-semibold text-ink-secondary">
            <span>Notes / Measurements / Fabric Details</span>
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Add neckline notes, preferred colors, or occasion date..."
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </label>

          <label className="flex items-center gap-2 text-xs font-semibold text-ink-secondary">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-brand"
            />
            <span>Publish to the community boutique catalog</span>
          </label>

          {errorMsg && <p className="rounded-xl bg-danger/10 px-3 py-2 text-xs text-danger">{errorMsg}</p>}
          {statusMsg && (
            <p className="flex items-center gap-2 rounded-xl bg-teal/10 px-3 py-2 text-xs font-semibold text-teal">
              <CheckCircle2 className="h-4 w-4" /> {statusMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-hover disabled:opacity-60"
          >
            <Upload className="h-4 w-4" />
            <span>{uid ? (uploading ? 'Uploading High-Res Media…' : 'Upload & Publish') : 'Sign in to Upload'}</span>
          </button>
        </div>
      </form>

      {/* Uploaded Media Library */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-bold text-ink">Uploaded Gallery</h2>
          <span className="text-xs font-medium text-ink-muted tabular-nums">
            {mediaItems.length} item{mediaItems.length === 1 ? '' : 's'}
          </span>
        </div>

        {mediaItems.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-10 text-center">
            <p className="font-serif text-lg font-bold text-ink">No customer uploads yet</p>
            <p className="mt-1 text-sm text-ink-muted">
              Be the first to share a reference photo or video clip with the studio.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {mediaItems.map((item) => {
              const canManage = uid && (item.ownerId === uid || isAdmin);
              return (
                <article
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm"
                >
                  <div className="relative aspect-[4/3] bg-surface-muted">
                    {item.mediaType === 'video' ? (
                      <video
                        src={item.mediaUrl}
                        controls
                        playsInline
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <img
                        src={item.mediaUrl}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-md bg-ink/80 px-2 py-1 text-[11px] font-semibold text-white">
                      {item.mediaType === 'video' ? <Video className="h-3 w-3" /> : <ImageIcon className="h-3 w-3" />}
                      {item.mediaType === 'video' ? 'Video' : 'Photo'}
                    </span>
                  </div>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-brand">{item.category}</p>
                        <h3 className="font-serif text-base font-bold text-ink">{item.title}</h3>
                      </div>
                      <span className="text-[11px] text-ink-muted tabular-nums">
                        {(item.sizeBytes / (1024 * 1024)).toFixed(1)} MB
                      </span>
                    </div>
                    {item.caption && (
                      <p className="mt-1.5 text-xs text-ink-secondary">{item.caption}</p>
                    )}
                    <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-xs text-ink-muted">
                      <span>By {item.ownerName}</span>
                      <div className="flex items-center gap-2">
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => toggleVisibility(item)}
                              title={item.isPublic ? 'Make Private' : 'Make Public'}
                              className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] font-semibold text-ink hover:border-brand"
                            >
                              {item.isPublic ? <Globe className="h-3 w-3 text-teal" /> : <Lock className="h-3 w-3 text-ink-muted" />}
                              {item.isPublic ? 'Public' : 'Private'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              aria-label="Delete media"
                              className="rounded-md p-1 text-ink-muted hover:text-danger"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => onAddToCatalog(item)}
                          className="font-semibold text-brand hover:underline"
                        >
                          View
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
