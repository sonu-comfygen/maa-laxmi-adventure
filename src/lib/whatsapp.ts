/** Builds WhatsApp links with a ready-made message. Safe in browser and server. */
import { day } from './format';
import { TIME_LABEL, type TimeSlot } from './constants';

export type WaContext = { subject?: string; date?: string; participants?: number; time?: TimeSlot; name?: string; reference?: string; company?: string; message?: string };
export function waText(c: WaContext = {}): string {
  const people = c.participants ? ` for ${c.participants} ${c.participants === 1 ? 'participant' : 'participants'}` : '';
  const when = c.date ? ` on ${day(c.date, { day: 'numeric', month: 'long', year: 'numeric' })}${c.time && c.time !== 'any' ? ` (${TIME_LABEL[c.time].toLowerCase()})` : ''}` : '';
  const about = c.subject ? `I am interested in ${c.subject}${people}${when}.` : people || when ? `I would like to plan an adventure${people}${when}.` : 'I would like to plan an adventure in Rishikesh.';
  return [
    `Hello Maa Laxmi Adventure, ${about} Please share availability and package details.`,
    c.name && `Name: ${c.name}`, c.company && `Company or group: ${c.company}`, c.message && `Note: ${c.message}`, c.reference && `Enquiry reference: ${c.reference}`,
  ].filter(Boolean).join('\n');
}
export const waLink = (number: string, c: WaContext = {}): string => `https://wa.me/${number}?text=${encodeURIComponent(waText(c))}`;
