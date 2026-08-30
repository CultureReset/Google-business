import { NextResponse } from 'next/server';
import { readLocalFile } from '@/lib/storage';

export const runtime = 'nodejs';

/**
 * Serves a locally stored upload. Only reachable when Supabase Storage is not
 * configured; with it, media URLs point straight at Supabase.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const file = await readLocalFile(decodeURIComponent(id));
  if (!file) return new NextResponse('Not found', { status: 404 });

  return new NextResponse(new Uint8Array(file.bytes), {
    headers: {
      'Content-Type': file.mimeType,
      'Content-Length': String(file.bytes.length),
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
