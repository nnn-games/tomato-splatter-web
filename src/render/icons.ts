// 그림 → dataURL 캐시: 아이콘·아이템·초상. 화면(DOM)이 <img>로 쓴다. 정수배로 키우고, 같은 그림은 다시 만들지 않는다.
import type { ItemInstance, Look, PixelBuf } from '@/core/contracts';
import type { Art } from '@/art';

export interface IconQueries {
  /** 그림 id의 첫 프레임 */
  icon(id: string, scale?: number): string;
  itemIcon(item: ItemInstance, scale?: number): string;
  /** 24×24 얼굴 */
  portrait(look: Look, scale?: number): string;
}
export interface IconOptions {
  /** 기억할 주소 수. 넘치면 가장 오래 쓰지 않은 것부터 버린다 */
  limit?: number;
  /** 버퍼 → 주소. 기본은 캔버스가 있으면 캔버스, 없으면 직접 PNG를 만든다 */
  encode?: (buf: PixelBuf, scale: number) => string;
}

const MAX_SCALE = 8;
export const iconScale = (scale: number | undefined): number => Math.max(1, Math.min(MAX_SCALE, Math.round(scale ?? 1) || 1));

export function createIcons(art: Pick<Art, 'get' | 'itemIcon' | 'portrait'>, opts: IconOptions = {}): IconQueries {
  const limit = opts.limit ?? 1500, encode = opts.encode ?? defaultEncoder(), cache = new Map<string, string>();
  const keep = (key: string, scale: number | undefined, make: () => PixelBuf): string => {
    const k = iconScale(scale), id = `${key}@${k}`;
    let url = cache.get(id);
    if (url !== undefined) {
      // 최근에 쓴 것을 뒤로 옮긴다
      cache.delete(id);
      cache.set(id, url);
      return url;
    }
    url = encode(make(), k);
    if (cache.size >= limit) cache.delete(cache.keys().next().value as string);
    cache.set(id, url);
    return url;
  };
  return {
    icon: (id, scale) => keep(`id|${id}`, scale, () => art.get(id).frames[0]),
    itemIcon: (item, scale) =>
      keep(`item|${item.base}|${item.quality}|${item.unique ?? ''}|${item.setPiece ?? ''}|${item.runeword ?? ''}`, scale, () => art.itemIcon(item).frames[0]),
    portrait: (look, scale) => keep(`look|${look.skin}|${look.hair}|${look.hairColor}|${look.top}|${look.bottom}`, scale, () => art.portrait(look).frames[0]),
  };
}

/* ───────────── 부호화 ───────────── */

function defaultEncoder(): (buf: PixelBuf, scale: number) => string {
  if (typeof document === 'undefined') return encodePng;
  let probe: HTMLCanvasElement | null = null;
  return (buf, scale) => {
    probe ??= document.createElement('canvas');
    const c = probe;
    c.width = buf.w * scale;
    c.height = buf.h * scale;
    const g = c.getContext('2d');
    if (!g) return encodePng(buf, scale);
    const img = g.createImageData(c.width, c.height);
    upscaleInto(buf, scale, img.data);
    g.putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  };
}
/** 가장 가까운 점으로 정수배 키운다 */
export function upscaleInto(buf: PixelBuf, k: number, out: Uint8ClampedArray | Uint8Array): void {
  const W = buf.w * k, src = buf.data;
  for (let y = 0; y < buf.h; y++)
    for (let x = 0; x < buf.w; x++) {
      const i = (y * buf.w + x) * 4, r = src[i], g = src[i + 1], b = src[i + 2], a = src[i + 3];
      for (let dy = 0; dy < k; dy++) {
        let o = ((y * k + dy) * W + x * k) * 4;
        for (let dx = 0; dx < k; dx++, o += 4) { out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = a; }
      }
    }
}

let crcTable: Uint32Array | null = null;
function crc32(bytes: Uint8Array, from: number, to: number): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = from; i < to; i++) c = crcTable[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
/** 캔버스가 없는 곳(시험·작업 도구)에서 쓰는 PNG. 압축하지 않은 deflate 블록으로 담는다 */
export function encodePng(buf: PixelBuf, scale = 1): string {
  const k = iconScale(scale), w = buf.w * k, h = buf.h * k, rgba = new Uint8Array(w * h * 4);
  upscaleInto(buf, k, rgba);
  const rowLen = w * 4 + 1, raw = new Uint8Array(rowLen * h);
  for (let y = 0; y < h; y++) raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * rowLen + 1);
  const blocks = Math.max(1, Math.ceil(raw.length / 65535)), zlen = 2 + raw.length + blocks * 5 + 4, z = new Uint8Array(zlen);
  z[0] = 0x78; z[1] = 0x01;
  let p = 2;
  for (let b = 0; b < blocks; b++) {
    const start = b * 65535, len = Math.min(65535, raw.length - start);
    z[p++] = b === blocks - 1 ? 1 : 0;
    z[p++] = len & 255; z[p++] = len >>> 8; z[p++] = ~len & 255; z[p++] = (~len >>> 8) & 255;
    z.set(raw.subarray(start, start + len), p);
    p += len;
  }
  let a = 1, bsum = 0;
  for (let i = 0; i < raw.length; i++) { a = (a + raw[i]) % 65521; bsum = (bsum + a) % 65521; }
  const adler = ((bsum << 16) | a) >>> 0;
  z[p++] = adler >>> 24; z[p++] = (adler >>> 16) & 255; z[p++] = (adler >>> 8) & 255; z[p++] = adler & 255;

  const chunks: [string, Uint8Array][] = [['IHDR', ihdr(w, h)], ['IDAT', z], ['IEND', new Uint8Array(0)]];
  let size = 8;
  for (const [, d] of chunks) size += 12 + d.length;
  const png = new Uint8Array(size);
  png.set([137, 80, 78, 71, 13, 10, 26, 10], 0);
  let o = 8;
  for (const [type, d] of chunks) {
    put32(png, o, d.length);
    for (let i = 0; i < 4; i++) png[o + 4 + i] = type.charCodeAt(i);
    png.set(d, o + 8);
    put32(png, o + 8 + d.length, crc32(png, o + 4, o + 8 + d.length));
    o += 12 + d.length;
  }
  return `data:image/png;base64,${base64(png)}`;
}
function ihdr(w: number, h: number): Uint8Array {
  const d = new Uint8Array(13);
  put32(d, 0, w);
  put32(d, 4, h);
  d[8] = 8; d[9] = 6; d[10] = 0; d[11] = 0; d[12] = 0;
  return d;
}
function put32(b: Uint8Array, o: number, v: number): void { b[o] = v >>> 24; b[o + 1] = (v >>> 16) & 255; b[o + 2] = (v >>> 8) & 255; b[o + 3] = v & 255; }
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function base64(b: Uint8Array): string {
  let out = '';
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    out += B64[(n >>> 18) & 63] + B64[(n >>> 12) & 63] + (i + 1 < b.length ? B64[(n >>> 6) & 63] : '=') + (i + 2 < b.length ? B64[n & 63] : '=');
  }
  return out;
}
