/** Combinations from the owner's design. Prices and group minimums there were placeholders, so none are published. */
import { img } from './images';
import type { PackageSeed } from './types';
export const packageRows: PackageSeed[] = [
  {
    slug: 'rafting-and-camping', name: 'Rafting + Camping', order: 1, featured: true, badge: '', status: 'published', activities: ['river-rafting', 'camping'], duration: '2 days / 1 night',
    tagline: 'A night by the river, a morning on it', summary: 'Arrive in the afternoon, camp for the night and take the rapids the next morning.',
    description: 'The trip most people picture when they think of Rishikesh. Day one is slow: settle in, walk to the river, stay up late. Day two starts with paddles.\n\nWe suggest the rafting stretch and the camp to fit your group and the river that week.',
    inclusions: ['One night of camping', 'One rafting trip on the Ganga', 'Help choosing the stretch and the camp'],
    hero: img('camping-2'), images: [img('river'), img('rafting-3')],
    seo: { title: 'Rafting and Camping Package in Rishikesh, 2 days', description: 'Two days in Rishikesh with one night of camping and a rafting trip on the Ganga. See how it runs and ask for dates and a price.' },
  },
  {
    slug: 'bungee-and-giant-swing', name: 'Bungee + Giant Swing', order: 2, featured: false, badge: '', status: 'published', activities: ['bungee-jumping', 'giant-swing'], duration: '1 day',
    tagline: 'Two ways to leave the edge', summary: 'One straight drop and one long arc, on the same day.',
    description: 'Do the jump first while your nerves are fresh, then let the swing feel like a reward. Both have age, weight and health rules, which we confirm before you travel.',
    inclusions: ['One bungee jump', 'One giant swing', 'Rules and timings confirmed before you travel'],
    hero: img('bungee-2'), images: [img('giant-swing-2')],
    seo: { title: 'Bungee and Giant Swing Package in Rishikesh, 1 day', description: 'Bungee jumping and the giant swing in Rishikesh on the same day. See who can take part and ask for slots and a price.' },
  },
  {
    slug: 'adventure-camp', name: 'Adventure Camp', order: 3, featured: false, badge: '', status: 'published', activities: ['camping', 'zipline'], duration: '2 days / 1 night',
    tagline: 'Fly by day, camp by night', summary: 'A camp stay with an easy adventure for mixed groups.',
    description: 'For groups where not everyone wants the biggest thrill. The zipline gets everybody off the ground, and the evening belongs to the camp.',
    inclusions: ['One night of camping', 'One zipline ride', 'Option to add rafting'],
    hero: img('camping-3'), images: [img('zipline-2'), img('camping')],
    seo: { title: 'Adventure Camp in Rishikesh: camping and zipline', description: 'A two-day adventure camp in Rishikesh with a night of camping and a zipline ride. Good for mixed groups. Ask for dates and a price.' },
  },
];
