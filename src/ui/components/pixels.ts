// 픽셀 버퍼를 dataURL로 바꾸는 조회(AppQueries의 icon·itemIcon·portrait 모양).
import type { AppQueries } from '@/app/contract';
import type { ArtLibrary, Look, PixelBuf, Sprite } from '@/core/contracts';

/** 최근접으로 정수배 키워 PNG dataURL로 */
export function bufToUrl(buf: PixelBuf, scale = 1): string {
  const k = Math.max(1, Math.round(scale)), src = document.createElement('canvas'), out = document.createElement('canvas');
  src.width = buf.w;
  src.height = buf.h;
  src.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(buf.data), buf.w, buf.h), 0, 0);
  if (k === 1) return src.toDataURL();
  out.width = buf.w * k;
  out.height = buf.h * k;
  const g = out.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(src, 0, 0, out.width, out.height);
  return out.toDataURL();
}

/** 같은 그림을 다시 만들지 않는다. limit을 넘으면 오래된 것부터 버린다 */
export function createIconQueries(art: ArtLibrary & { portrait(look: Look): Sprite }, limit = 1200): Pick<AppQueries, 'icon' | 'itemIcon' | 'portrait'> {
  const cache = new Map<string, string>();
  const keep = (key: string, make: () => PixelBuf, scale: number): string => {
    const id = `${key}@${scale}`;
    let url = cache.get(id);
    if (url === undefined) {
      url = bufToUrl(make(), scale);
      if (cache.size >= limit) cache.delete(cache.keys().next().value as string);
      cache.set(id, url);
    }
    return url;
  };
  return {
    icon: (id, scale = 1) => keep(id, () => art.get(id).frames[0], scale),
    itemIcon: (item, scale = 1) => keep(`item|${item.base}|${item.quality}|${item.unique ?? ''}|${item.setPiece ?? ''}|${item.runeword ?? ''}`, () => art.itemIcon(item).frames[0], scale),
    portrait: (look, scale = 1) => keep(`look|${look.skin},${look.hair},${look.hairColor},${look.top},${look.bottom}`, () => art.portrait(look).frames[0], scale),
  };
}
