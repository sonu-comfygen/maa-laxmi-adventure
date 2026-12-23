# Maa Laxmi Adventure

Website and admin for an adventure activities company in Rishikesh. Astro 7 (server rendered), React islands, Tailwind 4, MongoDB.

The public site works without a database: content comes from `scripts/data` and enquiries go to WhatsApp. With `MONGODB_URI` set, enquiries are stored and `/admin` opens.

## Setup

Node 22.

```sh
npm install
cp .env.example .env
npm run db:dev          # local MongoDB on port 27028, keep it running (first run downloads it)
npm run seed            # in a second terminal
npm run create-admin    # asks for email and password; an empty password makes a random one
npm run dev             # http://localhost:4324, admin at /admin
```

To run without a database, leave `MONGODB_URI` empty.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Development server, production build, production server |
| `npm run seed` | Adds missing activities, packages, photos and page texts. Never changes a row that exists. A deleted seeded row comes back, so archive instead of deleting if you seed again. |
| `npm run seed -- --reset` | Overwrites those rows with the data files. Admin edits to them are lost. |
| `npm run create-admin` | Creates an admin, or resets one. Also reads `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`. There is no default password. |
| `npm run check` / `lint` / `test` | Types, ESLint, unit and API tests. Tests start their own throwaway database. |

## Environment

All variables are explained in `.env.example`. The ones that matter in production are `SITE_URL`, `MONGODB_URI`, `UPLOAD_DIR`, `SMTP_*` with `MAIL_FROM`, `NOTIFY_EMAIL` and `TRUST_PROXY`.

## Structure

| Path | Contents |
|---|---|
| `src/pages`, `src/components/{site,home,ui}` | Public pages |
| `src/pages/admin`, `src/components/admin` | Admin |
| `src/pages/api` | JSON API. Every route goes through `api()` in `src/server/http.ts`: origin check, rate limit, role, validation, errors |
| `src/server` | Database, models, sessions, uploads, email, public queries (`catalog.ts`) |
| `src/lib` | Code that also runs in the browser: schemas, settings defaults, formatting |
| `scripts/data` | Starting content and photo credits |
| `docs` | Design contract, deployment, business facts |

## Admin roles

| Role | Can do |
|---|---|
| Editor | Activities, packages, gallery, reviews, homepage, FAQs, SEO |
| Manager | The same, plus enquiries and CSV export |
| Admin | Everything, plus business settings, users and the audit log |

An enquiry is a request. Staff mark it confirmed after agreeing the date and price with the customer; the site never does that by itself.

## What the owner must confirm

Nothing below is stated as fact on the site until it is answered. Facts already confirmed are in `docs/BUSINESS-VERIFICATION.md`.

- [ ] Which activities are really offered. Flying Fox and Kayaking are drafts until then.
- [ ] Which packages are really offered, and what each includes and excludes.
- [ ] Prices for every activity, option and package. Empty shows "Price on request".
- [ ] Minimum group size for each package.
- [ ] Age, weight and health limits, from the operator of each activity.
- [ ] Who operates each activity, and the permit or licence details that may be shown.
- [ ] Email address for the site and for enquiry alerts.
- [ ] Instagram, Facebook and YouTube links.
- [ ] That 98708 43577 is also the WhatsApp number.
- [ ] Own photos and a short video. The current photos are licensed pictures, not the company's trips.
- [ ] Real reviews to publish, with the place each was written.
- [ ] Brand spelling. Google says "Ma laxmi adventure"; the site says "Maa Laxmi Adventure".
- [ ] Privacy policy and terms, read and approved.
