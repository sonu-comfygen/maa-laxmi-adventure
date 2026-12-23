import { api } from '@/server/http';
import { newEnquiryCount } from '@/server/admin/ops';
/** For the badge in the menu. */
export const GET = api({ auth: 'enquiries.write' }, async () => ({ count: await newEnquiryCount() }));
