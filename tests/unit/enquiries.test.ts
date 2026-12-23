import { createServer, type Server } from 'node:net';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { dateIn, makeActivity, makePackage, request, staff, useDatabase } from './helpers';
import { Enquiry } from '@/server/models';
import { flushNotifications } from '@/server/notifications';
import { enquiryMail } from '@/server/notifications/template';
import { settingDefaults } from '@/lib/settings';
import { POST } from '@/pages/api/enquiries';
import { GET as LIST } from '@/pages/api/admin/enquiries/index';
import { GET as ONE, PATCH } from '@/pages/api/admin/enquiries/[id]';
import { GET as EXPORT } from '@/pages/api/admin/enquiries/export';
import { GET as STATS } from '@/pages/api/admin/stats';

useDatabase('enquiries');
beforeAll(async () => { await makeActivity(); await makeActivity({ slug: 'kayaking', name: 'Kayaking', status: 'draft' }); await makePackage(); });
beforeEach(async () => { await Enquiry.deleteMany({}); });
afterEach(async () => { await flushNotifications(); vi.unstubAllEnvs(); });

const input = (o: object = {}) => ({ kind: 'activity', name: 'Asha Rawat', phone: '98765 43210', activity: 'river-rafting', preferredDate: dateIn(10), participants: 4, ...o });
const post = (o: object = {}, extra: object = {}) => request(POST, { body: input(o), ...extra });

test('stores an enquiry with the published name and a short reference', async () => {
  const r = await post({ email: 'Asha@Example.com', message: 'Two of us cannot swim', activityName: 'Free trip' });
  expect(r.status).toBe(200);
  expect(r.data).toEqual({ ok: true, reference: expect.stringMatching(/^ML-[A-HJKMNP-Z2-9]{6}$/) });
  const e = await Enquiry.findOne({ reference: r.data.reference }).lean();
  expect(e).toMatchObject({ name: 'Asha Rawat', phone: '+919876543210', email: 'asha@example.com', activitySlug: 'river-rafting', activityName: 'River Rafting', participants: 4, status: 'new' });
  await flushNotifications();
  expect((await Enquiry.findOne({ reference: r.data.reference }).lean())!.notified).toBe('skipped');
});
test.each([
  ['phone', { phone: '12345' }], ['activity', { activity: '' }], ['preferredDate', { preferredDate: dateIn(-1) }], ['preferredDate', { preferredDate: '2027-02-30' }], ['participants', { participants: 0 }], ['name', { name: ' ' }], ['email', { email: 'nope' }],
])('refuses a bad %s', async (field, bad) => {
  const r = await post(bad);
  expect(r.status).toBe(422);
  expect(Object.keys(r.data.error.fields)).toContain(field);
  expect(await Enquiry.countDocuments()).toBe(0);
});
test('an unknown or unpublished activity or package is refused on its own field', async () => {
  for (const activity of ['skydiving', 'kayaking']) expect((await post({ activity })).data.error.fields).toHaveProperty('activity');
  const r = await post({ kind: 'package', activity: undefined, package: 'nothing' });
  expect([r.status, Object.keys(r.data.error.fields)]).toEqual([422, ['package']]);
  expect((await post({ kind: 'package', activity: undefined, package: 'raft-and-camp' })).status).toBe(200);
});
test('the same request again gives the same reference and keeps the corrected details', async () => {
  const [a, b] = await Promise.all([post(), post()]);
  const c = await post({ participants: 6, message: 'Six now' });
  expect(new Set([a, b, c].map((r) => r.data.reference)).size).toBe(1);
  expect(await Enquiry.find().lean()).toMatchObject([{ participants: 6, message: 'Six now' }]);
  expect((await post({ preferredDate: dateIn(11) })).data.reference).not.toBe(a.data.reference);
  expect((await post({ phone: '9876500000' })).data.reference).not.toBe(a.data.reference);
  await Enquiry.updateMany({}, { $set: { createdAt: new Date(Date.now() - 3 * 60_000) } }, { timestamps: false, overwriteImmutable: true });
  expect((await post()).data.reference).not.toBe(a.data.reference);
});
test('a filled honeypot looks like success and stores nothing', async () => {
  const r = await post({ website: 'http://spam.example' });
  expect([r.status, r.data.ok]).toEqual([200, true]);
  expect(await Enquiry.countDocuments()).toBe(0);
});
test('one address can send eight enquiries in a quarter of an hour', async () => {
  const codes: number[] = [];
  for (let i = 0; i < 9; i++) codes.push((await post({ phone: `987654321${i}` }, { ip: '203.0.113.9' })).status);
  expect(codes).toEqual([...Array(8).fill(200), 429]);
});
test('another website cannot post here', async () => {
  expect((await post({}, { headers: { origin: 'https://evil.example' } })).status).toBe(403);
  expect((await post({}, { headers: { origin: 'http://localhost:4324' } })).status).toBe(200);
});

test('the alert is escaped, and a mail failure is recorded without failing the enquiry', async () => {
  const seen: string[] = [];
  const server: Server = createServer((s) => {
    let data = false, buf = '';
    s.write('220 test\r\n');
    s.on('error', () => undefined);
    s.on('data', (d) => {
      const text = d.toString();
      if (data) { buf += text; if (buf.endsWith('\r\n.\r\n')) { data = false; seen.push(buf); s.write('250 ok\r\n'); } return; }
      for (const line of text.split('\r\n').filter(Boolean)) { if (/^DATA/i.test(line)) { data = true; s.write('354 go\r\n'); } else if (/^QUIT/i.test(line)) s.end('221 bye\r\n'); else s.write('250 ok\r\n'); }
    });
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  vi.stubEnv('SMTP_HOST', '127.0.0.1'); vi.stubEnv('SMTP_PORT', String((server.address() as AddressInfo).port)); vi.stubEnv('MAIL_FROM', 'site@example.com'); vi.stubEnv('NOTIFY_EMAIL', 'desk@example.com');
  const sent = await post({ name: 'Eve <img src=x>' });
  await flushNotifications();
  expect((await Enquiry.findOne({ reference: sent.data.reference }).lean())!.notified).toBe('sent');
  expect(seen).toHaveLength(1);
  server.close();
  vi.stubEnv('SMTP_PORT', '1');
  const failed = await post({ phone: '9876511111' });
  expect(failed.status).toBe(200);
  await flushNotifications();
  const row = (await Enquiry.findOne({ reference: failed.data.reference }).lean())!;
  expect(row.notified).toBe('failed');
  const mail = enquiryMail({ ...row, name: 'Eve\r\nBcc: x@y.z <script>', message: '<b>"hi"</b>' } as never, settingDefaults.business, 'http://localhost/admin');
  expect(mail.html).not.toMatch(/<script>|<b>/);
  expect(mail.subject).not.toMatch(/[\r\n]/);
});

test('staff can find, move and annotate enquiries; stale changes are refused', async () => {
  const { data } = await post({ message: 'Call after six' });
  await post({ phone: '9811111111', name: 'Bela', kind: 'general', activity: undefined, preferredDate: '' });
  const user = staff('manager');
  const find = async (q: string) => (await request(LIST, { method: 'GET', url: `/api/admin/enquiries?${q}`, user })).data;
  expect((await find('')).total).toBe(2);
  for (const q of ['q=98765%2043210', 'q=after%20six', `q=${data.reference}`, 'activity=river-rafting', `by=visit&from=${dateIn(10)}&to=${dateIn(10)}`]) expect((await find(q)).items.map((e: { reference: string }) => e.reference), q).toEqual([data.reference]);
  expect((await find(`from=${dateIn(0)}&to=${dateIn(0)}&status=new`)).total).toBe(2);
  expect((await find('status=confirmed')).total).toBe(0);
  const row = (await find(`q=${data.reference}`)).items[0], params = { id: row.id };
  const moved = await request(PATCH, { method: 'PATCH', user, params, body: { status: 'confirmed', note: 'Agreed on the phone', version: row.version } });
  expect(moved.data).toMatchObject({ status: 'confirmed', notes: [{ text: 'Agreed on the phone', by: 'manager@example.com' }], history: [{ from: 'new', to: 'confirmed', by: 'manager@example.com' }] });
  expect((await request(PATCH, { method: 'PATCH', user, params, body: { status: 'cancelled', version: row.version } })).data.error.code).toBe('conflict');
  expect((await request(PATCH, { method: 'PATCH', user, params, body: { status: 'paid', version: moved.data.version } })).status).toBe(422);
  expect((await request(ONE, { method: 'GET', user, params })).data.status).toBe('confirmed');
  expect((await request(ONE, { method: 'GET', user, params: { id: 'nope' } })).status).toBe(404);

  const s = (await request(STATS, { method: 'GET', user })).data;
  expect(s.enquiries).toMatchObject({ total: 2, new: 1, confirmed: 1, thisMonth: 2, lastMonth: 0, activities: [{ slug: 'river-rafting', name: 'River Rafting', enquiries: 1, confirmed: 1 }] });
  expect(s.enquiries.months).toHaveLength(12);
  expect(s.enquiries.months.at(-1).value).toBe(2);
  expect((await request(STATS, { method: 'GET', user: staff('editor') })).data.enquiries).toBeNull();
});
test('the export cannot run formulas in a spreadsheet', async () => {
  await post({ name: '=HYPERLINK("http://evil","x")', message: '@SUM(1)\nsecond "line"', company: ' -2+3' });
  const r = await request(EXPORT, { method: 'GET', url: '/api/admin/enquiries/export?status=new', user: staff('manager') });
  const text = r.bytes!.toString('utf8');
  expect(r.headers.get('content-disposition')).toMatch(/^attachment; filename="enquiries-\d{4}-\d{2}-\d{2}\.csv"$/);
  expect(text.startsWith('\uFEFF"Reference"')).toBe(true);
  expect(text).toContain(`"'=HYPERLINK(""http://evil"",""x"")"`);
  expect(text).toContain(`"'@SUM(1)\nsecond ""line"""`);
  expect(text).toContain(`"'+919876543210"`);
  expect(text).not.toMatch(/(^|,)"\s*[=+@-]/m);
});
