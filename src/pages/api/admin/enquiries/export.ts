import { api, audit } from '@/server/http';
import { enquiryQuery, exportEnquiries, readQuery } from '@/server/admin/ops';
import { todayIST } from '@/lib/format';
/** The same filters as the list. */
export const GET = api({ auth: 'enquiries.write', limit: { name: 'export', max: 30, windowSec: 600 } }, async ({ ctx }) => {
  const filters = readQuery(ctx, enquiryQuery);
  const { file, count } = await exportEnquiries(filters);
  await audit(ctx, 'enquiry.export', 'enquiry', '', { filters, count });
  return new Response(file, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="enquiries-${todayIST()}.csv"`, 'cache-control': 'no-store' } });
});
