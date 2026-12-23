/** Page scripts under view transitions: runs on every page view and aborts the signal (listeners, observers) before the next one. */
export function onPage(init: (signal: AbortSignal) => void): void {
  let ctl: AbortController | null = null;
  document.addEventListener('astro:page-load', () => { ctl?.abort(); ctl = new AbortController(); init(ctl.signal); });
  document.addEventListener('astro:before-swap', () => { ctl?.abort(); ctl = null; });
}
export const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Calls fn at most once per frame while scrolling or resizing, and once at the start. */
export function onScrollFrame(fn: () => void, signal: AbortSignal): void {
  let queued = 0;
  const tick = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; fn(); }); };
  addEventListener('scroll', tick, { passive: true, signal });
  addEventListener('resize', tick, { passive: true, signal });
  signal.addEventListener('abort', () => cancelAnimationFrame(queued));
  tick();
}
/** Horizontal scroll-snap list. Markup: [data-carousel] > [data-track], [data-prev], [data-next], optional [data-dots]. */
export function initCarousels(root: ParentNode, signal: AbortSignal): void {
  root.querySelectorAll<HTMLElement>('[data-carousel]').forEach((el) => {
    const track = el.querySelector<HTMLElement>('[data-track]');
    if (!track) return;
    const prev = el.querySelector<HTMLButtonElement>('[data-prev]'), next = el.querySelector<HTMLButtonElement>('[data-next]'), dots = el.querySelector<HTMLElement>('[data-dots]');
    const step = () => { const [a, b] = track.children as unknown as HTMLElement[]; return b ? b.offsetLeft - a.offsetLeft : track.clientWidth; };
    const move = (dir: number) => track.scrollBy({ left: dir * step() * Math.max(1, Math.floor(track.clientWidth / step()) - 1), behavior: calm() ? 'auto' : 'smooth' });
    let queued = 0;
    const update = () => {
      queued = 0;
      const end = track.scrollWidth - track.clientWidth;
      const off = end < 8;
      for (const [b, stop] of [[prev, track.scrollLeft < 8], [next, track.scrollLeft > end - 8]] as const) if (b) { b.hidden = off; b.setAttribute('aria-disabled', String(stop)); }
      if (dots) {
        const pages = off ? 0 : Math.round(end / step()) + 1;
        if (dots.childElementCount !== pages) dots.replaceChildren(...Array.from({ length: pages }, () => document.createElement('i')));
        const at = Math.round((track.scrollLeft / Math.max(1, end)) * (pages - 1));
        [...dots.children].forEach((d, i) => d.toggleAttribute('data-on', i === at));
      }
    };
    const tick = () => { if (!queued) queued = requestAnimationFrame(update); };
    prev?.addEventListener('click', () => move(-1), { signal });
    next?.addEventListener('click', () => move(1), { signal });
    track.addEventListener('scroll', tick, { passive: true, signal });
    track.addEventListener('keydown', (e) => {
      if (e.target !== track || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
      e.preventDefault(); move(e.key === 'ArrowRight' ? 1 : -1);
    }, { signal });
    const ro = new ResizeObserver(tick);
    ro.observe(track);
    signal.addEventListener('abort', () => { ro.disconnect(); cancelAnimationFrame(queued); });
    update();
  });
}
