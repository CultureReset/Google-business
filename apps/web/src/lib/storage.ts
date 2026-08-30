import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@gbp/core';
import { SUPABASE_URL } from '@/lib/env';

/**
 * Where uploaded files go.
 *
 * With a service-role key configured, files go to Supabase Storage, which is
 * what a deployment uses. Without one -- the Docker-free local stack has no
 * storage service -- they go to a directory on disk and are served back through
 * an API route, so photo upload works end to end in development too.
 */
const BUCKET = 'location-media';
const LOCAL_DIR = process.env.GBP_UPLOAD_DIR ?? path.join(process.cwd(), '..', '..', '.uploads');
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

export const usingSupabaseStorage = serviceKey.length > 0;

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export const ALLOWED_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif',
  'video/mp4', 'video/quicktime', 'video/webm',
]);

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif',
  'image/gif': 'gif', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm',
};

export interface StoredFile {
  storagePath: string;
  url: string;
  bytes: number;
  mimeType: string;
}

export async function storeFile(locationId: string, file: File): Promise<StoredFile> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error(`${file.type || 'That file type'} is not supported. Use a JPEG, PNG, WebP or MP4.`);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`Files must be under ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB.`);
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const extension = EXTENSIONS[file.type] ?? 'bin';
  const id = randomUUID();
  const storagePath = `${locationId}/${id}.${extension}`;

  if (usingSupabaseStorage) {
    const admin = createClient<Database>(SUPABASE_URL, serviceKey, { auth: { persistSession: false } });
    const { error } = await admin.storage.from(BUCKET).upload(storagePath, bytes, {
      contentType: file.type,
      upsert: false,
    });
    if (error) throw new Error(`Upload failed: ${error.message}`);
    const { data } = admin.storage.from(BUCKET).getPublicUrl(storagePath);
    return { storagePath, url: data.publicUrl, bytes: bytes.length, mimeType: file.type };
  }

  const destination = path.join(LOCAL_DIR, storagePath);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
  return { storagePath, url: `/api/media/${encodeURIComponent(storagePath)}`, bytes: bytes.length, mimeType: file.type };
}

/** Reads a locally stored file back. Only used when Supabase Storage is absent. */
export async function readLocalFile(storagePath: string): Promise<{ bytes: Buffer; mimeType: string } | null> {
  // The path comes from a URL, so refuse anything that tries to climb out.
  const resolved = path.resolve(LOCAL_DIR, storagePath);
  if (!resolved.startsWith(path.resolve(LOCAL_DIR) + path.sep)) return null;
  try {
    await stat(resolved);
  } catch {
    return null;
  }
  const extension = path.extname(resolved).slice(1);
  const mimeType =
    Object.entries(EXTENSIONS).find(([, e]) => e === extension)?.[0] ?? 'application/octet-stream';
  return { bytes: await readFile(resolved), mimeType };
}

/** Deterministic dimensions are not worth a decoder here; the client sends them. */
export function checksum(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex').slice(0, 16);
}
