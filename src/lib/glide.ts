/**
 * Gentle glide for the mouse wheel. Desktop only: phones and tablets already scroll with their own momentum.
 * It moves the real page scroll, so sticky sections, scroll-linked CSS, anchors and the keyboard keep working.
 */
import { calm, onPage } from './motion-page';
/** These scroll (or zoom) on their own. */
const OWN_SCROLL = 'dialog, [role="listbox"], textarea, select, [data-own-scroll]';
export function initGlide(): void {
  onPage((signal) => {
    if (calm() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    void import('lenis').then(({ default: Lenis }) => {
      if (signal.aborted) return;
      const lenis = new Lenis({ autoRaf: true, lerp: 0.11, wheelMultiplier: 1, prevent: (el) => el.matches(OWN_SCROLL) });
      signal.addEventListener('abort', () => lenis.destroy());
    });
  });
}
