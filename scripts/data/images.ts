/** Looks a photo up in photos.json, so its description, focal point and credit are written once. */
import photos from './photos.json';
import type { Img } from './types';
type Photo = { src: string; width: number; height: number; alt: string; position?: string; avg?: string; author: string; licence: string; licenceUrl: string; source: string; title: string; inRishikesh: boolean };
export const allPhotos = photos as unknown as Record<string, Photo>;
export function img(key: string): Img {
  const p = allPhotos[key];
  if (!p) return { src: `/images/${key}.webp`, alt: '' };
  return { src: p.src, alt: p.alt, position: p.position, credit: `${p.author}, ${p.licence}`, creditUrl: p.source };
}
/** For settings that store only a path. */
export const bySrc = (src: string): Photo | undefined => Object.values(allPhotos).find((p) => p.src === src);
