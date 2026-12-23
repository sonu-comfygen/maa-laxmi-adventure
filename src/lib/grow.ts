/**
 * The photo card you click grows into the hero of its activity page. Mark the card (the element that clips the photo) with data-grow and the hero with data-grow-to.
 * Only the clicked card gets a name, only for that one navigation. Without a match, with reduced motion or in browsers without view transitions, pages change as before.
 */
import { calm } from './motion-page';
type Prep = Event & { sourceElement?: Element };
type Swap = Event & { newDocument: Document; viewTransition: { finished: Promise<void> } };
let card: HTMLElement | null = null;
const named = (doc: ParentNode, on: boolean) => { for (const [sel, name] of [['[data-header]', 'site-header'], ['.dock[data-float]', 'site-dock']] as const) { const el = doc.querySelector<HTMLElement>(sel); if (el) el.style.viewTransitionName = on ? name : ''; } };
const release = () => { if (card) { card.style.viewTransitionName = ''; delete card.dataset.growing; } card = null; named(document, false); document.documentElement.classList.remove('growing'); };
export function initGrow(): void {
  document.addEventListener('astro:before-preparation', (e) => {
    release();
    const el = (e as Prep).sourceElement?.closest<HTMLElement>('[data-grow]');
    if (!el || calm()) return;
    const b = el.getBoundingClientRect();
    if (b.bottom < 80 || b.top > innerHeight - 40) return;
    card = el; el.style.viewTransitionName = 'activity-hero'; el.dataset.growing = ''; named(document, true);
  });
  document.addEventListener('astro:before-swap', (e) => {
    const { newDocument, viewTransition } = e as Swap;
    if (!card) return;
    const hero = newDocument.querySelector<HTMLElement>('[data-grow-to]');
    if (hero) { hero.style.viewTransitionName = 'activity-hero'; newDocument.documentElement.classList.add('growing'); }
    named(newDocument, true);
    card = null;
    const done = () => { if (hero) hero.style.viewTransitionName = ''; release(); };
    viewTransition.finished.then(done, done);
  });
}
