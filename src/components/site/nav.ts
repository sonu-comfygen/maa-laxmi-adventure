/** Main navigation, shared by the header, the phone menu and the footer. */
export const NAV = [
  { href: '/', label: 'Home' },
  { href: '/activities', label: 'Activities' },
  { href: '/packages', label: 'Packages' },
  { href: '/experiences', label: 'Experiences' },
  { href: '/gallery', label: 'Gallery' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
] as const;
export const isCurrent = (href: string, path: string): boolean => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`));
export const directions = (b: { lat: number; lng: number }): string => `https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}`;
