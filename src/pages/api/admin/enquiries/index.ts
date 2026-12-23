import { api } from '@/server/http';
import { enquiryQuery, listEnquiries, readQuery } from '@/server/admin/ops';
export const GET = api({ auth: 'enquiries.write' }, ({ ctx }) => listEnquiries(readQuery(ctx, enquiryQuery)));
