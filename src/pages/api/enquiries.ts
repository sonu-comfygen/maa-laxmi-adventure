import { enquirySchema, type EnquiryResponse } from '@/lib/api-types';
import { createEnquiry, newReference } from '@/server/enquiries';
import { api } from '@/server/http';

export const POST = api({ body: enquirySchema, limit: { name: 'enquiry', max: 8, windowSec: 900 } }, async ({ body }): Promise<EnquiryResponse> => {
  // Honeypot: only bots fill this in. Say yes, keep nothing.
  if (body.website) return { ok: true, reference: newReference() };
  return { ok: true, reference: await createEnquiry(body) };
});
