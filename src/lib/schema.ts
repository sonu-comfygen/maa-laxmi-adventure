/** JSON-LD builders. Each describes only what the page shows. Pages pass the results to Base `schema`, which adds @context. */
import { env } from '@/server/env';
import type { ActivityView, PackageView } from '@/server/catalog';
import type { Business } from './settings';

export type Crumb = { label: string; href?: string };
const BRAND = 'Maa Laxmi Adventure';
const abs = (path: string): string => new URL(path, env.siteUrl).href;
const businessId = (): string => abs('/#business');
const providerRef = (b: Business) => ({ '@type': 'LocalBusiness', '@id': businessId(), name: b.name, url: abs('/'), telephone: b.phone });

/** Titles in the data are written without the brand. */
export const brandTitle = (t: string): string => (t.includes(BRAND) ? t : `${t} | ${BRAND}`);

/** No aggregateRating: ratings from Google must not be marked up as the site's own. */
export const businessSchema = (b: Business) => ({
  '@type': ['LocalBusiness', 'SportsActivityLocation'], '@id': businessId(), name: b.name, url: abs('/'), description: b.intro, image: abs('/images/og.jpg'),
  telephone: b.phone, email: b.email || undefined,
  address: { '@type': 'PostalAddress', streetAddress: b.address.split(`, ${b.locality}`)[0], addressLocality: b.locality, addressRegion: b.region, postalCode: b.postalCode, addressCountry: 'IN' },
  geo: { '@type': 'GeoCoordinates', latitude: b.lat, longitude: b.lng },
  hasMap: b.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${b.lat},${b.lng}`,
  ...(/24 hours/i.test(b.hours) ? { openingHoursSpecification: { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: '00:00', closes: '23:59' } } : {}),
  sameAs: [b.mapsUrl, ...Object.values(b.social)].filter(Boolean),
});
export const websiteSchema = () => ({ '@type': 'WebSite', '@id': abs('/#website'), name: BRAND, url: abs('/'), inLanguage: 'en-IN', publisher: { '@id': businessId() } });

/** The last crumb is the current page and may omit href. */
export const breadcrumbSchema = (crumbs: Crumb[], current: string) => ({
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.label, item: abs(c.href ?? current) })),
});
const offer = (pricePaise: number | null, url: string) => (pricePaise != null ? { offers: { '@type': 'Offer', url, price: (pricePaise / 100).toFixed(2), priceCurrency: 'INR' } } : {});

/** An offer appears only when a price is published. */
export function serviceSchema(a: ActivityView, b: Business) {
  const url = abs(`/activities/${a.slug}`);
  return { '@type': 'Service', '@id': `${url}#service`, name: `${a.name} in Rishikesh`, serviceType: a.name, description: a.summary, url, image: a.hero ? abs(a.hero.src) : undefined, areaServed: { '@type': 'City', name: b.locality }, provider: providerRef(b), ...offer(a.pricePaise, url) };
}
export function packageSchema(p: PackageView, b: Business) {
  const url = abs(`/packages/${p.slug}`);
  return { '@type': 'Service', '@id': `${url}#service`, name: `${p.name} package in Rishikesh`, serviceType: 'Adventure package', description: p.summary, url, image: p.hero ? abs(p.hero.src) : undefined, areaServed: { '@type': 'City', name: b.locality }, provider: providerRef(b), ...offer(p.pricePaise, url) };
}
export const faqSchema = (faqs: { q: string; a: string }[]) => ({
  '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});
export const itemListSchema = (name: string, items: { name: string; path: string }[]) => ({
  '@type': 'ItemList', name, numberOfItems: items.length,
  itemListElement: items.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, url: abs(t.path) })),
});
