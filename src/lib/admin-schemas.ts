/** Browser-safe schemas and words used only by the admin. */
import { z } from 'zod';
import { password } from './api-types';
import type { EnquiryKind, Layout, Role } from './constants';

export const passwordChangeSchema = z.strictObject({ current: z.string().min(1, 'Enter your current password').max(128), next: password }).refine((v) => v.current !== v.next, { path: ['next'], message: 'Choose a password you are not using now' });

export const KIND_LABEL: Record<EnquiryKind, string> = { activity: 'Activity', package: 'Package', group: 'Group or company', general: 'General' };
export const LAYOUT_LABEL: Record<Layout, string> = { river: 'River (rafting)', drop: 'Drop (bungee)', night: 'Night (camping)', swing: 'Swing', cable: 'Cable (zipline, flying fox)', paddle: 'Paddle (kayaking)' };
export const ROLE_LABEL: Record<Role, string> = { editor: 'Editor', manager: 'Manager', admin: 'Admin' };
export const ROLE_TEXT: Record<Role, string> = {
  editor: 'Activities, packages, gallery, reviews and page text. Cannot see enquiries.',
  manager: 'Everything an editor can do, plus customer enquiries.',
  admin: 'Everything, including business settings, staff accounts and the audit log.',
};
/** Digits for wa.me and tel links. Ten digits are an Indian mobile number. */
export const intlDigits = (phone: string): string => { const d = phone.replace(/\D/g, ''); return d.length === 10 ? `91${d}` : d; };
/** Where to go after sign-in. Only paths inside /admin are accepted, so the link cannot send staff to another site. */
export const safeNext = (raw: string | null): string => (raw && /^\/admin(\/[\w\-/]*)?(\?[\w\-=&%.+]*)?$/.test(raw) && !/^\/admin\/(login|offline)/.test(raw) ? raw : '/admin');
