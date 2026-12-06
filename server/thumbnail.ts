import { deflateSync } from "node:zlib";

/** Triangle mesh as replicad's `shape.mesh()` returns it (flat xyz positions, triangle vertex indices). */
export interface ThumbnailMesh {
  positions: ArrayLike<number>;
  indices: ArrayLike<number>;
}

type Vec3 = [number, number, number];

const norm = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Isometric camera from (+X, -Y, +Z), Z up — the same corner the viewer's iso preset looks from.
const EYE = norm([1, -1, 1]);
const RIGHT = norm([1, 1, 0]);
const UP = norm([-1, 1, 2]);
const LIGHT = norm([0.4, -0.7, 1]);
const BASE: Vec3 = [91, 123, 213]; // #5b7bd5, the explorer's part color
const SUPERSAMPLE = 2;

/**
 * Renders a mesh to a square PNG (transparent background) with a z-buffered flat-shaded isometric view.
 * Software rasterizer so it runs in Node without GL. Returns null for an empty mesh.
 */
export function renderThumbnail(mesh: ThumbnailMesh, size = 128): Buffer | null {
  const n = mesh.positions.length / 3;
  if (n === 0 || mesh.indices.length === 0) return null;
  const w = size * SUPERSAMPLE;

  // Project to screen space: x right, y down, depth toward the eye.
  const sx = new Float64Array(n);
  const sy = new Float64Array(n);
  const sz = new Float64Array(n);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    const p: Vec3 = [mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2]];
    sx[i] = dot(p, RIGHT);
    sy[i] = -dot(p, UP);
    sz[i] = dot(p, EYE);
    minX = Math.min(minX, sx[i]); maxX = Math.max(maxX, sx[i]);
    minY = Math.min(minY, sy[i]); maxY = Math.max(maxY, sy[i]);
  }
  const scale = (w * 0.9) / Math.max(maxX - minX, maxY - minY, 1e-9);
  const offX = (w - (maxX - minX) * scale) / 2;
  const offY = (w - (maxY - minY) * scale) / 2;
  for (let i = 0; i < n; i++) {
    sx[i] = (sx[i] - minX) * scale + offX;
    sy[i] = (sy[i] - minY) * scale + offY;
  }

  const depth = new Float64Array(w * w).fill(-Infinity);
  const rgba = new Uint8ClampedArray(w * w * 4);
  for (let t = 0; t + 2 < mesh.indices.length; t += 3) {
    const a = mesh.indices[t], b = mesh.indices[t + 1], c = mesh.indices[t + 2];
    // Face normal from world positions; abs() so inconsistent winding still shades.
    const pa: Vec3 = [mesh.positions[a * 3], mesh.positions[a * 3 + 1], mesh.positions[a * 3 + 2]];
    const e1: Vec3 = [mesh.positions[b * 3] - pa[0], mesh.positions[b * 3 + 1] - pa[1], mesh.positions[b * 3 + 2] - pa[2]];
    const e2: Vec3 = [mesh.positions[c * 3] - pa[0], mesh.positions[c * 3 + 1] - pa[1], mesh.positions[c * 3 + 2] - pa[2]];
    let normal = norm([e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]);
    if (dot(normal, EYE) < 0) normal = [-normal[0], -normal[1], -normal[2]];
    const shade = 0.35 + 0.65 * Math.max(0, dot(normal, LIGHT));
    const r = BASE[0] * shade + 60 * (1 - shade), g = BASE[1] * shade + 60 * (1 - shade), bl = BASE[2] * shade + 70 * (1 - shade);

    const x0 = sx[a], y0 = sy[a], x1 = sx[b], y1 = sy[b], x2 = sx[c], y2 = sy[c];
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(area) < 1e-12) continue;
    const xs = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const xe = Math.min(w - 1, Math.ceil(Math.max(x0, x1, x2)));
    const ys = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const ye = Math.min(w - 1, Math.ceil(Math.max(y0, y1, y2)));
    for (let y = ys; y <= ye; y++) {
      for (let x = xs; x <= xe; x++) {
        const px = x + 0.5, py = y + 0.5;
        const w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / area;
        const w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * sz[a] + w1 * sz[b] + w2 * sz[c];
        const k = y * w + x;
        if (z <= depth[k]) continue;
        depth[k] = z;
        rgba[k * 4] = r;
        rgba[k * 4 + 1] = g;
        rgba[k * 4 + 2] = bl;
        rgba[k * 4 + 3] = 255;
      }
    }
  }

  // Box-filter down to the output size (premultiplied so edges blend into transparency).
  const out = new Uint8Array(size * size * 4);
  const samples = SUPERSAMPLE * SUPERSAMPLE;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, alpha = 0;
      for (let dy = 0; dy < SUPERSAMPLE; dy++) {
        for (let dx = 0; dx < SUPERSAMPLE; dx++) {
          const k = ((y * SUPERSAMPLE + dy) * w + x * SUPERSAMPLE + dx) * 4;
          const al = rgba[k + 3] / 255;
          r += rgba[k] * al; g += rgba[k + 1] * al; b += rgba[k + 2] * al; alpha += al;
        }
      }
      const o = (y * size + x) * 4;
      if (alpha > 0) {
        out[o] = r / alpha; out[o + 1] = g / alpha; out[o + 2] = b / alpha;
      }
      out[o + 3] = Math.round((alpha / samples) * 255);
    }
  }
  return encodePNG(out, size, size);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** Minimal RGBA8 PNG encoder (filter 0 on every row). */
export function encodePNG(rgba: Uint8Array, width: number, height: number): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", new Uint8Array(0)),
  ]);
}
