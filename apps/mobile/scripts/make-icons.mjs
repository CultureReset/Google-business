// Generates the launcher, adaptive and splash artwork from one vector description,
// so the marks stay identical across every density Android and iOS ask for.
// Run: node scripts/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const assets = join(here, '..', 'assets');
mkdirSync(assets, { recursive: true });

const INK = [0x1b, 0x5e, 0x8c]; // ordnance blue — the accent used across the product
const PAPER = [0xff, 0xff, 0xff];

// ---- PNG writer -------------------------------------------------------------
const crcTable = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
const crc32 = (buf) => {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};
function writePng(path, width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 6;   // truecolour + alpha
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) {
    const o = y * (width * 4 + 1);
    raw[o] = 0; // filter: none
    rgba.copy(raw, o + 1, y * width * 4, (y + 1) * width * 4);
  }
  writeFileSync(path, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]));
}

// ---- the mark ---------------------------------------------------------------
// Coordinates are in a unit box; `scale` shrinks the mark inside the canvas so
// the adaptive icon keeps Android's 66% safe zone.
const rect = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const disc = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;

function markAt(x, y) {
  // Awning: a band whose lower edge is scalloped into four touching bays.
  const awningTop = 0.300, awningBase = 0.420;
  const left = 0.185, right = 0.815, bays = 4;
  const bayW = (right - left) / bays;
  if (rect(x, y, left, awningTop, right, awningBase)) return true;
  for (let i = 0; i < bays; i++) {
    if (disc(x, y, left + bayW * (i + 0.5), awningBase, bayW * 0.54)) return true;
  }
  // Shopfront body, with a centred doorway and a window either side cut out.
  if (rect(x, y, 0.245, 0.470, 0.755, 0.790)) {
    if (rect(x, y, 0.452, 0.600, 0.548, 0.790)) return false; // door
    if (rect(x, y, 0.300, 0.545, 0.398, 0.660)) return false; // left window
    if (rect(x, y, 0.602, 0.545, 0.700, 0.660)) return false; // right window
    return true;
  }
  // Pavement.
  if (rect(x, y, 0.155, 0.812, 0.845, 0.858)) return true;
  return false;
}

function render({ size, ss = 4, background, foreground, scale = 1 }) {
  const out = Buffer.alloc(size * size * 4);
  const n = size * ss;
  const inv = 1 / (ss * ss);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let hits = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const ux = (px * ss + sx + 0.5) / n;
          const uy = (py * ss + sy + 0.5) / n;
          // scale about the centre
          const mx = (ux - 0.5) / scale + 0.5;
          const my = (uy - 0.5) / scale + 0.5;
          if (mx >= 0 && mx <= 1 && my >= 0 && my <= 1 && markAt(mx, my)) hits++;
        }
      }
      const a = hits * inv;
      const o = (py * size + px) * 4;
      const bg = background ?? [0, 0, 0];
      const bgA = background ? 1 : 0;
      const outA = a + bgA * (1 - a);
      for (let c = 0; c < 3; c++) {
        const v = outA === 0 ? 0 : (foreground[c] * a + bg[c] * bgA * (1 - a)) / outA;
        out[o + c] = Math.round(v);
      }
      out[o + 3] = Math.round(outA * 255);
    }
  }
  return out;
}

const jobs = [
  // Store/legacy launcher icon and iOS app icon: opaque, mark at full size.
  { file: 'icon.png', size: 1024, background: INK, foreground: PAPER, scale: 0.78 },
  // Android adaptive foreground: transparent, mark inside the 66% safe zone.
  { file: 'adaptive-icon.png', size: 1024, background: null, foreground: PAPER, scale: 0.56 },
  // Splash: transparent mark, the plugin paints the ground behind it.
  { file: 'splash-icon.png', size: 1024, background: null, foreground: PAPER, scale: 0.62 },
  // Web/PWA favicon.
  { file: 'favicon.png', size: 96, ss: 8, background: INK, foreground: PAPER, scale: 0.78 },
  // Android status-bar notification icon: white-on-transparent, no detail.
  { file: 'notification-icon.png', size: 192, ss: 8, background: null, foreground: PAPER, scale: 0.72 },
];

for (const job of jobs) {
  const rgba = render(job);
  writePng(join(assets, job.file), job.size, job.size, rgba);
  console.log(`assets/${job.file}  ${job.size}×${job.size}`);
}
