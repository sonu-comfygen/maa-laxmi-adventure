import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PAGES = ['/', '/activities', '/activities/river-rafting', '/activities/bungee-jumping', '/activities/giant-swing', '/activities/zipline', '/activities/camping', '/packages', '/packages/rafting-and-camping', '/packages/bungee-and-giant-swing', '/packages/adventure-camp', '/experiences', '/gallery', '/about', '/contact', '/book', '/faqs', '/privacy', '/terms', '/photo-credits'];
const WIDTHS = [320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440];

for (const path of PAGES) {
  test(`${path}: loads cleanly, fits every width, is accessible`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    expect((await page.title()).length).toBeGreaterThan(15);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `http://localhost:4410${path === '/' ? '/' : path}`);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 850 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `overflow at ${width}`).toBeLessThanOrEqual(0);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const height = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < height; y += 700) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(30); }
    await page.waitForTimeout(300);
    const broken = await page.$$eval('img', (l) => l.filter((i) => i.complete && i.src && !i.naturalWidth).map((i) => i.src));
    expect(broken).toEqual([]);
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
    expect(problems).toEqual([]);
  });
}

test('every internal link works and titles are unique', async ({ page, request }) => {
  const links = new Set<string>(); const titles: string[] = [];
  for (const p of PAGES) {
    await page.goto(p); titles.push(await page.title());
    for (const h of await page.$$eval('a[href^="/"]', (a) => a.map((x) => x.getAttribute('href')!.split('#')[0]!))) if (h) links.add(h);
  }
  expect(new Set(titles).size).toBe(titles.length);
  for (const l of links) expect((await request.get(l)).status(), l).toBe(200);
});
test('seo files, structured data and 404', async ({ page, request }) => {
  const map = await (await request.get('/sitemap.xml')).text();
  for (const p of ['/activities/river-rafting', '/packages/rafting-and-camping']) expect(map).toContain(p);
  expect(map).not.toContain('/admin');
  expect(map).not.toContain('kayaking');
  expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /admin');
  await page.goto('/');
  const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(ld).toContain('30.1210421'); expect(ld).not.toContain('aggregateRating');
  expect((await request.get('/activities/kayaking')).status()).toBe(404);
  expect((await request.get('/nope')).status()).toBe(404);
});
test('call, WhatsApp and directions use the listing data', async ({ page }) => {
  await page.goto('/contact');
  await expect(page.locator('a[href="tel:+919870843577"]').first()).toBeAttached();
  await expect(page.locator('a[href*="wa.me/919870843577"]').first()).toBeAttached();
  await expect(page.locator('a[href*="30.1210421"]').first()).toBeAttached();
  expect(await page.locator('iframe[src*="google.com/maps"]').count()).toBe(0);
  await page.getByRole('button', { name: /show the map/i }).first().click();
  await expect(page.locator('iframe[src*="google.com/maps"]')).toHaveCount(1);
});
