# Maa Laxmi Adventure: design and build contract

**Target:** `docs/reference.png` (owner's mock-up; left = top half of the home page, right = bottom half). Match its mood, layout and richness, then go further where the written brief asks for it. The mock-up's prices, names, review quotes and "5,000+" are placeholders and must never appear.

## Look
- **Colour:** teal `teal` #073B3B (deep `teal-deep`), `ink` #101C2C, `flame` #FF5B35, `ivory` #F7F5EF page, `stone` #E9E6DF, white, `lime` as a rare spark. Orange text on light = `ember`. Text on flame = `ink` (white fails contrast). No other colours, no decorative gradients.
- **Type:** `.t-campaign` Playfair italic for hero and banner lines, with exactly one `.t-script` brush word (orange, slightly rotated, hand-drawn underline). `.t-section` Syne for section titles. Manrope for all else. Do not put the brush font in body text or small labels.
- **Shape language:** slanted photo cards (`.slant` > `.unslant`), organic photo masks (`.mask-lake|ridge|pebble|swell`), section edges (`<Edge>`: rapids, ridge, pines, torn, bank; two neighbouring joins never use the same one), thin contour lines. One idea per section, never all together.
- **Rhythm:** no two neighbouring sections share a layout, height or ground. Asymmetric grids, overlaps, full-bleed photos next to quiet ivory space. No rows of three identical cards, no icon-in-a-circle cards, no centred everything.
- **Icons:** Lucide line icons, or small custom inline SVG drawn in the same 1.75 stroke. No emoji.
- **Eyebrows:** at most every second section.

## Motion
One strong moment per section at most. Transform, opacity and clip-path only. Tools: `data-reveal="up|left|right|clip"` (+ `data-reveal-group` on the parent for stagger), `.drift` on photos, `onPage()`, `onScrollFrame()`, `initCarousels()` from `src/lib/motion-page.ts`, and `motion` (`import { animate, stagger, scroll, inView } from 'motion'`) in Astro `<script>`s. View transitions are on (`ClientRouter`): init inside `onPage((signal) => …)` and clean up through the signal. Respect `prefers-reduced-motion`; content must be readable with JS off. Scroll-linked CSS must be written `--timeline: view(); animation-timeline: var(--timeline);` or the production minifier breaks it. Never write `animation: linear both` without a name (the fill mode is lost). Frames around scroll-linked elements use `overflow: clip`: `hidden` makes the frame its own scroller and the animation never moves.

## Truth
Never publish an invented price, review, rating, statistic, licence, certification, height, guarantee, team member or year. Facts available: `src/lib/settings.ts` (from Google) and `scripts/data`. No price = show "Price on request". An enquiry is a request, never "booked" or "confirmed". Photos are licensed pictures, not the company's own: never caption them as "our team" or "our guests".

## Copy
Plain, short, warm English. No exclamation marks, no em dashes, no hype words (ultimate, unparalleled, elevate, seamless). Buttons say what happens. Owner's fixed lines in settings stay as they are.

## Quality bar
- Mobile is its own composition (320 to 430px), not a squeezed desktop. No horizontal overflow at 320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440.
- 44px targets, visible labels, focus states, keyboard use, AA contrast (check text over photos), one h1, ordered headings.
- Photos only through `src/components/ui/Photo.astro` with correct `sizes`. Only the first-screen photo is `eager`. Pass `position` from the data.
- React only where state needs it; otherwise Astro + small scripts. Islands below the fold use `client:visible`.

## Contract
- Data: `src/server/catalog.ts` (`listActivities`, `getActivity`, `listPackages`, `getPackage`, `listReviews`, `listGallery`), `getSetting('business'|'home'|'faqs'|'seo')` from `src/server/settings.ts`. Works with and without a database.
- `POST /api/enquiries` with `EnquiryInput` (`src/lib/api-types.ts`) -> `{ ok, reference }`; errors `{ error: { message, code, fields? } }`; use `call()` from `src/lib/api-client.ts`. Code `offline` (503) = no database: offer the WhatsApp hand-off instead.
- WhatsApp text: `waLink(business.whatsapp, { subject, date, participants, ... })` from `src/lib/whatsapp.ts`. Calls: `tel:${business.phone}`.
- Shared booking component: `src/components/site/EnquiryForm.tsx` (inner-pages agent) with props `{ activities: {slug,name}[]; packages: {slug,name}[]; whatsapp: string; phone: string; phoneLabel: string; initial?: { kind?, activity?, package?, date?, participants?, time? } ; compact?: boolean }`.
- `/book?activity=slug|package=slug&date=YYYY-MM-DD&participants=N&kind=group&name=&phone=` prefills it. The home booking panel is its own component and posts to the same API.
- Routes: `/`, `/activities`, `/activities/[slug]`, `/packages`, `/packages/[slug]`, `/experiences`, `/gallery`, `/about`, `/contact`, `/book`, `/faqs`, `/privacy`, `/terms`, `/photo-credits`, `/admin/*`.

## Scrolling
- `src/lib/glide.ts` (Lenis) eases the mouse wheel on desktop only. It never loads on touch devices or with reduced motion. Anything with its own scroll area needs `data-own-scroll` (dialogs and listboxes are already covered).
- Keep scrolling cheap: move things with scroll-linked CSS `transform`, not by writing a CSS variable from a scroll listener, and do not use `backdrop-filter` or large `filter: blur()` over moving photos.
