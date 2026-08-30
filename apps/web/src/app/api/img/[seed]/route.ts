import { NextResponse } from 'next/server';

/**
 * Deterministic SVG placeholder.
 *
 * Demo photos point here rather than at an external CDN, so the whole product
 * renders with no network access and no binary assets in the repository. The
 * same seed always produces the same image.
 */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ seed: string }> },
) {
  const { seed } = await params;
  const url = new URL(request.url);
  const w = Math.min(2000, Math.max(16, Number(url.searchParams.get('w') ?? 800)));
  const h = Math.min(2000, Math.max(16, Number(url.searchParams.get('h') ?? 600)));
  const label = url.searchParams.get('label') ?? '';

  const n = hash(seed);
  const hue = n % 360;
  const hue2 = (hue + 40 + (n % 60)) % 360;
  const dark = 18 + (n % 12);

  // A few soft blobs so photo grids do not read as flat colour swatches.
  const blobs = Array.from({ length: 3 }, (_, i) => {
    const m = hash(`${seed}:${i}`);
    return `<circle cx="${m % w}" cy="${(m >> 3) % h}" r="${Math.min(w, h) * (0.18 + ((m >> 7) % 20) / 100)}"
             fill="hsl(${(hue + i * 55) % 360} 60% ${dark + 14}%)" opacity="0.55"/>`;
  }).join('');

  const fontSize = Math.max(12, Math.round(Math.min(w, h) / 12));
  const text = label
    ? `<text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle"
         font-family="Inter, system-ui, sans-serif" font-size="${fontSize}" font-weight="700"
         fill="rgba(255,255,255,0.92)">${escapeXml(label)}</text>`
    : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeXml(label || seed)}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="hsl(${hue} 55% ${dark}%)"/>
    <stop offset="100%" stop-color="hsl(${hue2} 60% ${dark + 20}%)"/>
  </linearGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#g)"/>
  ${blobs}
  ${text}
</svg>`;

  return new NextResponse(svg, {
    headers: {
      'Content-Type': 'image/svg+xml',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}

function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, (c) =>
    ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c] ?? c,
  );
}
