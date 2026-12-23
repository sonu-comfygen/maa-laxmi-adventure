/**
 * Activities named in the owner's brief and design. Texts describe the activity and the area, not this company's record.
 * Prices, heights, equipment and operator details are unverified, so they are left out. See docs/BUSINESS-VERIFICATION.md.
 */
import { img } from './images';
import type { ActivitySeed } from './types';

export const activityRows: ActivitySeed[] = [
  {
    slug: 'river-rafting', name: 'River Rafting', category: 'water', layout: 'river', order: 1, featured: true, status: 'published',
    tagline: 'Ride the rapids of the Ganga',
    summary: 'Paddle through named rapids and long green pools on the river that made Rishikesh famous.',
    description: 'You start with a paddle, a helmet and a short lesson on the bank. Then the river does the talking. Between the rapids there are slow stretches where the hills close in and the only sound is water under the raft.\n\nThere are four well-known stretches, from a short first run to a long day with bigger water. Tell us who is coming and we will suggest one.',
    highlights: ['Named rapids such as Roller Coaster, Golf Course and Club House', 'Four stretches, from first-timer friendly to full day', 'Quiet pools between the rapids with hills on both sides', 'Works for friends, families with teenagers and teams'],
    facts: [{ label: 'River', value: 'Ganga' }, { label: 'On the water', value: '1 to 6 hours, by stretch' }, { label: 'Season', value: 'Late September to June' }, { label: 'Good for', value: 'First-timers and groups' }],
    options: [
      { name: 'Brahmpuri to Rishikesh', meta: 'About 9 km', detail: 'The short run. A good first time on the river.' },
      { name: 'Shivpuri to Rishikesh', meta: 'About 16 km', detail: 'The classic. Most of the famous rapids in one trip.' },
      { name: 'Marine Drive to Rishikesh', meta: 'About 25 km', detail: 'A longer day with bigger water early on.' },
      { name: 'Kaudiyala to Rishikesh', meta: 'About 35 km', detail: 'The full day. Best if you have rafted before.' },
    ],
    requirements: ['Rafting operators in Rishikesh usually set a minimum age of 14. Ask us about your group.', 'Tell us about heart, back or breathing problems, pregnancy or recent surgery before you book.', 'Wear quick-drying clothes and shoes or sandals that strap on.', 'No alcohol before the river.', 'Trips can be moved or stopped when the river or the weather is unsafe.'],
    location: 'Ganga, upstream of Rishikesh', duration: '1 to 6 hours', season: 'Late September to June',
    hero: img('rafting'), images: [img('rafting-2'), img('rafting-3'), img('rafting-4'), img('river')],
    faqs: [
      { q: 'Which rafting stretch should I choose?', a: 'For a first trip or a short visit, ask about Brahmpuri or Shivpuri. For a longer day with bigger rapids, ask about Marine Drive or Kaudiyala. The river level on the day matters too, so we will advise you when you enquire.' },
      { q: 'Is rafting open during the monsoon?', a: 'Usually not. Rafting on the Ganga normally stops in July and August and starts again in September, when the water is lower. Ask us for the current dates.' },
      { q: 'Can I raft if I cannot swim?', a: 'Many people who raft here cannot swim. Life jackets are worn on the river. Tell us in advance so we can suggest a gentler stretch.' },
      { q: 'What should I bring?', a: 'Quick-drying clothes, shoes that strap on, a towel and a dry set of clothes for afterwards. Leave jewellery and loose glasses behind.' },
    ],
    seo: { title: 'River Rafting in Rishikesh: stretches, season and booking', description: 'River rafting in Rishikesh on the Ganga. Compare the Brahmpuri, Shivpuri, Marine Drive and Kaudiyala stretches, see the season and ask for a price.' },
  },
  {
    slug: 'bungee-jumping', name: 'Bungee Jumping', category: 'air', layout: 'drop', order: 2, featured: true, status: 'published',
    tagline: 'Take the ultimate leap of faith',
    summary: 'A platform above a valley, a countdown, and a few seconds that feel much longer.',
    description: 'Nobody forgets the walk to the edge. You are weighed, harnessed and briefed, and then there is only open air and a river bed far below.\n\nJump sites near Rishikesh have their own weight, age and health rules. We share the current rules, slots and price when you enquire.',
    highlights: ['Open valley views from the platform', 'A few seconds of free fall, then the rebound', 'Solo, or cheer each other on as a group', 'Easy to pair with the giant swing'],
    facts: [{ label: 'Free fall', value: 'A few seconds' }, { label: 'Time to keep free', value: 'About half a day' }, { label: 'Setting', value: 'Valley outside Rishikesh' }, { label: 'Good for', value: 'Solo jumpers and friends' }],
    requirements: ['Jump sites set limits for age and body weight. We confirm them before you travel.', 'Not suitable with heart or blood pressure problems, epilepsy, back or neck injury, pregnancy or recent surgery.', 'Wear fitted clothes and closed shoes. Empty your pockets.', 'No alcohol before the jump.', 'Jumping depends on wind and weather.'],
    location: 'Outside Rishikesh', duration: 'About half a day with travel', season: 'Most of the year, weather permitting',
    hero: img('bungee'), images: [img('bungee-2'), img('river-2')],
    faqs: [
      { q: 'How high is the jump?', a: 'It depends on the site. We tell you the site and the height when we confirm availability.' },
      { q: 'Is there a weight limit?', a: 'Yes, every jump site sets a minimum and a maximum weight. Share your weight when you enquire and we will check it.' },
      { q: 'Can I get a video of my jump?', a: 'Many sites sell photos and videos separately. Ask us and we will check for your date.' },
    ],
    seo: { title: 'Bungee Jumping in Rishikesh: what to expect and how to book', description: 'Bungee jumping in Rishikesh: how the day works, who can jump, what to wear and how to ask for slots and the current price.' },
  },
  {
    slug: 'giant-swing', name: 'Giant Swing', category: 'air', layout: 'swing', order: 3, featured: true, status: 'published',
    tagline: 'Feel the giant adrenaline rush',
    summary: 'Step off, drop, and then sweep across the valley in one long arc.',
    description: 'The first second is a fall. After that it becomes a flight: a wide swing out over the valley and back again, until it slows and you can look around.\n\nIt suits people who want the drop without the rebound of a bungee. Some sites let two people swing together.',
    highlights: ['A free fall that turns into a long arc', 'Smoother than a bungee rebound', 'Ask about swinging in pairs', 'Fits in the same outing as a bungee jump'],
    facts: [{ label: 'Feels like', value: 'A drop, then a flight' }, { label: 'Time to keep free', value: 'About half a day' }, { label: 'Setting', value: 'Valley outside Rishikesh' }, { label: 'Good for', value: 'Pairs and friends' }],
    requirements: ['Age and weight limits are set by the site. We confirm them before you travel.', 'Not suitable with heart, back or neck problems, epilepsy, pregnancy or recent surgery.', 'Wear fitted clothes and closed shoes.', 'No alcohol before the swing.', 'Depends on wind and weather.'],
    location: 'Outside Rishikesh', duration: 'About half a day with travel', season: 'Most of the year, weather permitting',
    hero: img('giant-swing'), images: [img('giant-swing-2'), img('forest-dark')],
    faqs: [
      { q: 'Giant swing or bungee: which should I pick?', a: 'The bungee has a longer drop and a rebound. The swing turns the drop into a wide arc and feels smoother. Many people do both on the same day.' },
      { q: 'Can two people swing together?', a: 'Some sites allow it, within a combined weight limit. Tell us when you enquire and we will check.' },
    ],
    seo: { title: 'Giant Swing in Rishikesh: the drop, the arc and booking', description: 'Giant swing in Rishikesh: how it differs from bungee jumping, who it suits, what to wear and how to ask for dates and prices.' },
  },
  {
    slug: 'zipline', name: 'Zipline', category: 'air', layout: 'cable', order: 4, featured: true, status: 'published',
    tagline: 'Fly across the Himalayan foothills',
    summary: 'Clip in, let go and cross the view instead of looking at it.',
    description: 'A zipline is the friendliest way to leave the ground. There is no jump and nothing to learn. You sit into the harness, lift your feet and the valley starts to move.\n\nIt works well for mixed groups, where some people want a thrill and others want the view.',
    highlights: ['No jump and no experience needed', 'Wide views of the valley and the river', 'Good for mixed groups', 'Short enough to combine with rafting'],
    facts: [{ label: 'Skill needed', value: 'None' }, { label: 'Time to keep free', value: '1 to 2 hours' }, { label: 'Setting', value: 'Around Rishikesh' }, { label: 'Good for', value: 'Mixed groups' }],
    requirements: ['Age and weight limits are set by the site. We confirm them before you travel.', 'Tell us about back, neck or heart problems before you book.', 'Tie long hair back and wear closed shoes.', 'Depends on wind and weather.'],
    location: 'Around Rishikesh', duration: '1 to 2 hours', season: 'Most of the year, weather permitting',
    hero: img('zipline-2'), images: [img('river-2'), img('forest-dark')],
    faqs: [
      { q: 'Is the zipline scary?', a: 'The first step is the hardest part. After that it is steady and the view takes over. It is a good choice if you are unsure about bungee.' },
      { q: 'Can I combine the zipline and rafting?', a: 'Yes, they fit in one day. Tell us your date and we will suggest an order.' },
    ],
    seo: { title: 'Zipline in Rishikesh: views, who can ride and booking', description: 'Zipline in Rishikesh for first-timers and mixed groups. See what to expect, what to wear and how to ask for a slot and price.' },
  },
  {
    slug: 'camping', name: 'Camping', category: 'camping', layout: 'night', order: 5, featured: true, status: 'published',
    tagline: 'Relax by the river, under the stars',
    summary: 'Put the phone away, hear the river and stay up later than you planned.',
    description: 'Camp days have their own clock. Tea when you wake up, the river before lunch, a long evening outside and a sky you do not get in the city.\n\nMost guests add rafting the next morning. Camps differ in location, tents and meals, so we share the options for your date.',
    highlights: ['A night outdoors near Rishikesh', 'Pairs naturally with a morning on the river', 'Good for couples, friends and teams', 'Ask for the camp that suits your group'],
    facts: [{ label: 'Stay', value: '1 night or more' }, { label: 'Best months', value: 'October to April' }, { label: 'Pairs with', value: 'River rafting' }, { label: 'Good for', value: 'Couples, friends, teams' }],
    requirements: ['Every guest needs a valid photo ID at check-in.', 'Bring a warm layer. Nights near the river are cold from November to February.', 'Carry a torch and any medicine you need.', 'Meals, bonfire and music depend on the camp and local rules. Ask us what is included.'],
    location: 'Near Rishikesh', duration: '1 night or more', season: 'October to April is best',
    hero: img('camping'), images: [img('camping-2'), img('camping-3'), img('forest-dark')],
    faqs: [
      { q: 'What is included in a camp stay?', a: 'It depends on the camp. We send you the list of what is included, such as meals and tent type, together with the price.' },
      { q: 'Is it cold at night?', a: 'From November to February it is, so bring a jacket. March, April and October are milder.' },
      { q: 'Can we camp and raft on the same trip?', a: 'Yes. Most people arrive in the afternoon, camp for the night and raft the next morning.' },
    ],
    seo: { title: 'Camping in Rishikesh: riverside nights and rafting stays', description: 'Camping in Rishikesh with the river close by. See the best months, what to pack and how to combine a camp night with rafting.' },
  },
  {
    slug: 'flying-fox', name: 'Flying Fox', category: 'air', layout: 'cable', order: 6, featured: false, status: 'draft',
    tagline: 'Head first over the valley', summary: 'Fly face down along a cable with the valley under you.', description: 'Confirm that this activity is offered before publishing.',
    highlights: [], facts: [], requirements: [], location: 'Outside Rishikesh', duration: '', season: '', hero: img('flying-fox'), images: [], faqs: [],
    seo: { title: 'Flying Fox in Rishikesh', description: 'Flying fox in Rishikesh.' },
  },
  {
    slug: 'kayaking', name: 'Kayaking', category: 'water', layout: 'paddle', order: 7, featured: false, status: 'draft',
    tagline: 'Just you, a paddle and the river', summary: 'Learn to read the river from a boat of your own.', description: 'Confirm that this activity is offered before publishing.',
    highlights: [], facts: [], requirements: [], location: 'Ganga, near Rishikesh', duration: '', season: '', hero: img('kayaking'), images: [img('kayaking-2')], faqs: [],
    seo: { title: 'Kayaking in Rishikesh', description: 'Kayaking in Rishikesh.' },
  },
];
