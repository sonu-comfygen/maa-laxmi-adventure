/** Email content. Pure: every value that came from a person goes through esc(). */
import { TIME_LABEL } from '@/lib/constants';
import { KIND_LABEL } from '@/lib/admin-schemas';
import { day } from '@/lib/format';
import type { Business } from '@/lib/settings';
import type { EnquiryRow } from '../models';

export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Header values must stay on one line. */
const line = (s: string) => s.replace(/[\r\n\t]+/g, ' ').slice(0, 180);

export function enquiryMail(e: EnquiryRow, business: Business, url: string): { subject: string; html: string; text: string } {
  const about = e.packageName || e.activityName || KIND_LABEL[e.kind];
  const subject = line(`New enquiry ${e.reference}: ${about}, ${e.name}`);
  const rows = ([
    ['Reference', e.reference], ['Name', e.name], ['Phone', e.phone], ['Email', e.email], ['Type', KIND_LABEL[e.kind]], ['Company or group', e.company], ['Activity', e.activityName], ['Package', e.packageName],
    ['Preferred date', e.preferredDate && day(e.preferredDate)], ['Preferred time', TIME_LABEL[e.preferredTime]], ['People', String(e.participants)],
  ] as [string, string][]).filter(([, v]) => v);
  const cell = 'padding:10px 0;border-bottom:1px solid #d9e2e2;font-size:14px';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#eef2f3;font-family:Arial,Helvetica,sans-serif;color:#101c2c">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td style="background:#042829;padding:18px 28px;color:#ffffff;font-size:17px;font-weight:bold">${esc(business.name)}</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3">New enquiry from ${esc(e.name)}</h1>
${e.message ? `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;white-space:pre-line">${esc(e.message)}</p>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;border-top:1px solid #d9e2e2">${rows.map(([k, v]) => `<tr><td style="${cell};color:#4b5966;padding-right:12px">${esc(k)}</td><td style="${cell};font-weight:bold;text-align:right">${esc(v)}</td></tr>`).join('')}</table>
<a href="${esc(url)}" style="display:inline-block;background:#ff5b35;color:#101c2c;text-decoration:none;font-weight:bold;font-size:15px;padding:13px 22px;border-radius:8px">Open in the admin</a>
</td></tr></table></td></tr></table></body></html>`;
  const text = [`New enquiry from ${e.name}`, '', ...(e.message ? [e.message, ''] : []), ...rows.map(([k, v]) => `${k}: ${v}`), '', `Open in the admin: ${url}`].join('\n');
  return { subject, html, text };
}
