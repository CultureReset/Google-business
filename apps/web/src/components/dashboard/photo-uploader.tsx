'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { media as mediaApi } from '@gbp/core';
import { Icon } from '@/components/ui/icon';

const CATEGORIES = mediaApi.MEDIA_CATEGORY_ORDER.filter((c) => c !== 'video' && c !== 'profile');

/**
 * Drag-and-drop or pick a file. Uploads go through the server so they are
 * authorised the same way every other write is.
 */
export function PhotoUploader({
  locationId, source = 'owner', defaultCategory = 'additional', compact = false,
}: {
  locationId: string;
  source?: 'owner' | 'customer';
  defaultCategory?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState(defaultCategory);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(0);

  async function upload(files: FileList | File[]) {
    const list = Array.from(files);
    if (list.length === 0) return;
    setBusy(true);
    setError(null);
    let uploaded = 0;

    for (const file of list) {
      const form = new FormData();
      form.set('location_id', locationId);
      form.set('category', category);
      form.set('source', source);
      if (caption) form.set('caption', caption);
      form.set('file', file);

      // Measuring in the browser saves decoding the image on the server.
      const size = await imageSize(file).catch(() => null);
      if (size) {
        form.set('width', String(size.width));
        form.set('height', String(size.height));
      }

      const response = await fetch('/api/media/upload', { method: 'POST', body: form });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setError(body.error ?? 'That upload failed.');
        break;
      }
      uploaded++;
      setDone(uploaded);
    }

    setBusy(false);
    setCaption('');
    if (uploaded > 0) router.refresh();
  }

  return (
    <div>
      {!compact ? (
        <div className="mb-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="upload-category">Category</label>
            <select id="upload-category" className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{mediaApi.MEDIA_CATEGORY_LABEL[c]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="upload-caption">Caption (optional)</label>
            <input id="upload-caption" className="input" value={caption} onChange={(e) => setCaption(e.target.value)} />
          </div>
        </div>
      ) : null}

      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); void upload(e.dataTransfer.files); }}
        className={`flex flex-col items-center justify-center rounded-[12px] border-2 border-dashed px-6 py-8 text-center transition-colors ${
          dragging ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]' : 'border-[var(--color-line-strong)]'
        }`}
      >
        <span className="text-[var(--color-ink-3)]"><Icon name="camera" size={26} /></span>
        <p className="mt-2 text-sm font-semibold">Drag photos here</p>
        <p className="muted mt-0.5 text-xs">JPEG, PNG, WebP or MP4, up to 25 MB each</p>
        <button type="button" className="btn btn-secondary btn-sm mt-3" disabled={busy} onClick={() => inputRef.current?.click()}>
          {busy ? `Uploading… ${done}` : 'Choose files'}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*,video/mp4,video/quicktime,video/webm"
          multiple
          className="sr-only"
          onChange={(e) => { if (e.target.files) void upload(e.target.files); e.target.value = ''; }}
        />
      </div>

      {error ? <p role="alert" className="mt-2 text-sm text-[var(--color-danger)]">{error}</p> : null}
    </div>
  );
}

function imageSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('not an image'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('could not read')); };
    img.src = url;
  });
}
