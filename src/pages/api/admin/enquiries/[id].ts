import { api, ApiError, audit } from '@/server/http';
import { idOf } from '@/server/admin/content';
import { enquiryPatch, getEnquiry, updateEnquiry } from '@/server/admin/ops';
export const GET = api({ auth: 'enquiries.write' }, async ({ ctx }) => {
  const e = await getEnquiry(idOf(ctx));
  if (!e) throw new ApiError(404, 'We could not find that enquiry.', 'not_found');
  return e;
});
export const PATCH = api({ auth: 'enquiries.write', body: enquiryPatch }, async ({ ctx, body, user }) => {
  const { after, from } = await updateEnquiry(idOf(ctx), body, user!.email);
  // Notes can hold personal details, so the log says only that one was added.
  await audit(ctx, 'enquiry.update', 'enquiry', after.id, { reference: after.reference, ...(from !== after.status ? { status: { from, to: after.status } } : {}), ...(body.note ? { note: true } : {}) });
  return after;
});
