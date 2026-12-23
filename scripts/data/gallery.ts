import type { GalleryCategory } from '../../src/lib/constants';
import { img } from './images';
import type { GallerySeed } from './types';
const list: [string, GalleryCategory][] = [
  ['rafting-2', 'rafting'], ['camping', 'camping'], ['rishikesh-bridge', 'experiences'], ['bungee', 'adventure'], ['rafting-3', 'rafting'], ['rishikesh-ghat', 'experiences'], ['bungee-2', 'adventure'], ['camping-2', 'camping'],
  ['river-2', 'experiences'], ['giant-swing', 'adventure'], ['rafting-4', 'rafting'], ['camping-3', 'camping'], ['rishikesh-waterfall', 'experiences'], ['rafting', 'rafting'], ['rishikesh-hills', 'experiences'], ['zipline-2', 'adventure'],
];
export const galleryRows: GallerySeed[] = list.map(([k, category], order) => ({ image: img(k), category, order, published: true }));
