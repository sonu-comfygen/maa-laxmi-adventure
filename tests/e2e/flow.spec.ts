import { expect, test, type Page } from '@playwright/test';
const inDays = (n: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(Date.now() + n * 864e5));
const long = (iso: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
async function signIn(page: Page) {
  await page.goto('/admin/login');
  await page.getByLabel(/^Email/).fill('admin@example.com');
  await page.getByLabel(/^Password/).fill('e2e-only-password-1');
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/admin\/?$/);
}
async function pickDate(page: Page, iso: string) {
  await page.getByRole('button', { name: /Preferred date/i }).click();
  const cal = page.getByRole('dialog', { name: 'Choose a date' });
  if (iso.slice(0, 7) !== inDays(0).slice(0, 7)) await cal.getByRole('button', { name: 'Next month' }).click();
  await cal.getByRole('button', { name: new RegExp(`(^|\\D)${long(iso)}`) }).click();
}

for (const [device, viewport] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]] as const) {
  test(`home booking panel to admin (${device})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const date = inDays(9), who = `Panel ${device}`;
    await page.getByRole('button', { name: /Select activity/i }).click();
    await page.getByRole('option', { name: /Zipline/ }).click();
    await pickDate(page, date);
    await page.getByRole('button', { name: /Find Your Adventure/ }).click();
    await page.getByRole('button', { name: /Send Enquiry/ }).click();
    await expect(page.getByLabel('Full name')).toHaveAttribute('aria-invalid', 'true');
    await page.getByLabel('Full name').fill(who);
    await page.getByLabel('Mobile number').fill(device === 'phone' ? '98765 43211' : '98765 43210');
    await page.getByRole('button', { name: /Send Enquiry/ }).click();
    const result = page.locator('[data-result]');
    await expect(result).toContainText(/ML-[A-Z0-9]{6}/);
    await expect(result).toContainText('Nothing is booked until');
    const ref = (await result.innerText()).match(/ML-[A-Z0-9]{6}/)![0];
    await expect(page.locator(`a[href*="wa.me/919870843577"][href*="Zipline"][href*="${ref}"]`)).toBeVisible();
    await signIn(page);
    await page.goto(`/admin/enquiries?q=${ref}`);
    await expect(page.getByText(who).first()).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: who })).toContainText('Zipline');
  });
}
test('group enquiry from the panel', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: /Group/ }).click();
  await page.getByLabel('Company or group').fill('Test Office');
  await page.getByLabel('Participants').fill('35');
  await pickDate(page, inDays(12));
  await page.getByRole('button', { name: /Find Your Adventure/ }).click();
  await page.getByLabel('Full name').fill('Group Person');
  await page.getByLabel('Mobile number').fill('9876543212');
  await page.getByRole('button', { name: /Send Enquiry/ }).click();
  await expect(page.locator('[data-result]')).toContainText(/ML-[A-Z0-9]{6}/);
});
test('booking page: prefill, validation, send', async ({ page }) => {
  await page.goto(`/book?package=rafting-and-camping&date=${inDays(20)}&participants=4`);
  const form = page.locator('main form').first();
  await expect(form.locator('input[name=package][value=rafting-and-camping]')).toBeChecked();
  await form.getByRole('button', { name: /Send request/ }).click();
  await expect(page.getByText('Enter your full name')).toBeVisible();
  await form.getByLabel('Full name').fill('Form Person');
  await form.getByLabel('Mobile number').fill('12345');
  await form.getByRole('button', { name: /Send request/ }).click();
  await expect(page.getByText(/10-digit mobile number/)).toBeVisible();
  await form.getByLabel('Mobile number').fill('+91 98765 43213');
  await form.getByRole('button', { name: /Send request/ }).click();
  await expect(page.locator('main')).toContainText(/ML-[A-Z0-9]{6}/);
});
test('API refuses past dates, unknown activities and other origins', async ({ request }) => {
  const body = { kind: 'activity', name: 'Api Person', phone: '9876543214', activity: 'river-rafting', preferredDate: inDays(5), participants: 2 };
  expect((await request.post('/api/enquiries', { data: { ...body, preferredDate: inDays(-1) } })).status()).toBe(422);
  expect((await request.post('/api/enquiries', { data: { ...body, activity: 'kayaking' } })).status()).toBe(422);
  expect((await request.post('/api/enquiries', { data: body, headers: { origin: 'https://evil.example' } })).status()).toBe(403);
});
test('admin is closed to visitors, every section opens for the admin', async ({ page, request }) => {
  expect((await request.get('/api/admin/enquiries')).status()).toBe(401);
  await page.goto('/admin/enquiries');
  await expect(page).toHaveURL(/\/admin\/login\?next=/);
  await signIn(page);
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
  for (const p of ['', '/enquiries', '/activities', '/packages', '/gallery', '/reviews', '/homepage', '/faqs', '/settings', '/seo', '/users', '/audit', '/account']) {
    await page.goto(`/admin${p}`);
    await expect(page.locator('h1')).toHaveCount(1);
    for (const width of [390, 1440]) { await page.setViewportSize({ width, height: 900 }); expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${p} at ${width}`).toBeLessThanOrEqual(0); }
    await page.waitForLoadState('networkidle');
  }
  expect(problems).toEqual([]);
});
test('a price set in the admin appears on the site', async ({ page }) => {
  await signIn(page);
  const list = await (await page.request.get('/api/admin/activities?q=Camping')).json();
  const item = await (await page.request.get(`/api/admin/activities/${list.items.find((a: { slug: string }) => a.slug === 'camping').id}`)).json();
  const res = await page.request.patch(`/api/admin/activities/${item.id}`, { data: { version: item.updatedAt, pricePaise: 123400 }, headers: { origin: 'http://localhost:4410' } });
  expect(res.status()).toBe(200);
  await page.goto('/activities/camping');
  await expect(page.locator('main')).toContainText('₹1,234');
});
test('story opens and closes by keyboard, phone menu works', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /See the Story/ }).click();
  await expect(page.locator('dialog[open]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: /menu/i }).first().click();
  await page.getByRole('link', { name: 'Gallery' }).locator('visible=true').first().click();
  await expect(page).toHaveURL(/\/gallery/);
});
