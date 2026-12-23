/** Example text for admin fields, by label. Field uses it when no placeholder is given; anything unlisted gets "Enter <label>". */
const EXAMPLES: Record<string, string> = {
  Email: 'name@example.com', 'Full name': 'First and last name', Phone: '10-digit mobile number', Name: 'For example: River Rafting', 'Web address': 'river-rafting', Location: 'Ganga, upstream of Rishikesh', Tagline: 'One short line', Badge: 'For example: New',
  'Short summary': 'One or two sentences for cards and lists', Description: 'Describe it in plain words', Duration: 'For example: 2 hours', Season: 'For example: late September to June', 'Group size': 'For example: from 4 people',
  'Price per person in rupees': 'For example 1500', 'Price note': 'For example: with transport from the desk', 'Position in lists': 'For example 10', 'Fact name': 'River', Fact: 'Ganga', 'Option name': 'Shivpuri to Rishikesh', 'Short fact': 'About 16 km', 'Option description': 'One or two sentences',
  Highlights: 'One highlight per line', Included: 'One item per line', 'Not included': 'One item per line', 'Who can join and what to know': 'One point per line',
  Question: 'What would a customer ask?', Answer: 'Answer in plain words', 'Describe this photo': 'A raft going through white water', 'Describe this clip': 'A raft going through white water', 'Description of the photo': 'A raft going through white water', 'Focus point': '50% 50%', 'Photo credit': 'Photographer or source', 'Credit link': 'https://',
  'Reviewer name': 'Name shown on the review', 'Review text': 'Paste the review word for word', 'Where it was written': 'Google', 'Link to the review': 'https://',
  'Search title': 'Title shown in Google results', 'Search description': 'Two sentences shown in Google results', 'Used by any page without its own description': 'Two sentences about the business',
  'Phone number for calls': '+91 and 10 digits', 'Phone number as shown': '+91 and the number with spaces', 'WhatsApp number': '91 and the 10-digit number', Address: 'Street, town, state and PIN', 'Google Maps link': 'https://', 'Checked in': 'Month and year',
  Instagram: 'https://www.instagram.com/', Facebook: 'https://www.facebook.com/', YouTube: 'https://www.youtube.com/', 'Add a note': 'For example: called, will confirm on Friday',
};
export function placeholderFor(label: string): string {
  const typed = /^Type (\S+) to confirm$/.exec(label);
  return typed ? typed[1]! : EXAMPLES[label] ?? `Enter ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
}
