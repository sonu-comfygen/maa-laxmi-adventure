/** Stores what visitors send from the website. */
import { randomInt } from 'node:crypto';
import type { z } from 'zod';
import type { enquirySchema } from '@/lib/api-types';
import { sha256 } from './auth';
import { connect } from './db';
import { ApiError } from './http';
import { withLock } from './lock';
import { Activity, Enquiry, Package, type EnquiryRow } from './models';
import { notifyEnquiry } from './notifications';

type Input = z.output<typeof enquirySchema>;
/** Without 0, O, 1, I and L, which get mixed up on the phone. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newReference = (): string => `ML-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;
const REPEAT_MS = 2 * 60_000;

/** The name comes from our own record, never from the visitor. */
async function publishedName(field: 'activity' | 'package', slug: string | undefined): Promise<string> {
  if (!slug) return '';
  const query = { slug, status: 'published' } as const;
  const row = await (field === 'activity' ? Activity.findOne(query).select('name').lean() : Package.findOne(query).select('name').lean());
  if (!row) throw new ApiError(422, `This ${field} is not available right now. Please choose another one.`, 'validation', { [field]: `Choose ${field === 'activity' ? 'an activity' : 'a package'} from the list` });
  return row.name;
}
/** Returns the reference. The same person asking for the same thing again within two minutes gets the reference they already have. */
export async function createEnquiry(i: Input): Promise<string> {
  await connect();
  const [activityName, packageName] = await Promise.all([publishedName('activity', i.activity), publishedName('package', i.package)]);
  const same = { kind: i.kind, phone: i.phone, activitySlug: i.activity ?? '', packageSlug: i.package ?? '', preferredDate: i.preferredDate ?? '' };
  const details = { name: i.name, email: i.email ?? '', company: i.company ?? '', preferredTime: i.preferredTime, participants: i.participants, message: i.message ?? '' };
  // The lock makes a double click wait for the first request, instead of both finding nothing.
  return withLock(`enquiry:${sha256(JSON.stringify(same))}`, async () => {
    const earlier = await Enquiry.findOne({ ...same, status: 'new', createdAt: { $gte: new Date(Date.now() - REPEAT_MS) } }).sort({ createdAt: -1 }).select('reference').lean();
    // Corrected details replace the first ones, so nothing the visitor typed is lost.
    if (earlier) { await Enquiry.updateOne({ _id: earlier._id }, { $set: details }); return earlier.reference; }
    for (let attempt = 0; ; attempt++) {
      try {
        const doc = await Enquiry.create({ ...same, ...details, activityName, packageName, page: i.page ?? '', reference: newReference() });
        notifyEnquiry(doc.toObject() as unknown as EnquiryRow);
        return doc.reference;
      } catch (e) { if ((e as { code?: number }).code !== 11000 || attempt >= 4) throw e; }
    }
  });
}
