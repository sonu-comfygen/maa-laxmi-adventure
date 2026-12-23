/** Shared scroll reveal. Add data-reveal="up|left|right|clip"; data-reveal-group staggers its [data-reveal] children. */
export function initReveal(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-reveal-group]').forEach((g) => g.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el, i) => el.style.setProperty('--i', String(Math.min(i, 8)))));
  const els = root.querySelectorAll<HTMLElement>('[data-reveal]:not(.in)');
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0 });
  els.forEach((el) => io.observe(el));
}
