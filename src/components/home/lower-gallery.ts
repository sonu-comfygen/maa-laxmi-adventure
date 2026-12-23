/** Grid areas (row / column / row / column) for 1 to 8 visible photos: 12 columns on desktop, 2 on phones. Used on the server and when a category is chosen. */
const WIDE: Record<number, string[]> = {
  1: ['1/1/7/13'],
  2: ['1/1/7/8', '1/8/7/13'],
  3: ['1/1/7/7', '1/7/4/13', '4/7/7/13'],
  4: ['1/1/7/6', '1/6/4/10', '1/10/7/13', '4/6/7/10'],
  5: ['1/1/7/6', '1/6/4/10', '1/10/4/13', '4/6/7/9', '4/9/7/13'],
  6: ['1/1/6/5', '1/5/4/10', '1/10/5/13', '4/5/9/10', '6/1/9/5', '5/10/9/13'],
  7: ['1/1/6/6', '1/6/4/10', '1/10/5/13', '4/6/10/10', '6/1/10/4', '6/4/10/6', '5/10/10/13'],
  8: ['1/1/6/6', '1/6/4/10', '1/10/5/13', '4/6/7/10', '6/1/10/4', '6/4/10/6', '5/10/10/13', '7/6/10/10'],
};
export const MAX_TILES = 8;
/** Phones show the first five. The full gallery is one tap away. */
export const MAX_PHONE = 5;
function phone(n: number): string[] {
  const out: string[] = [];
  let r = 1;
  const wide = () => { out.push(`${r}/1/${r + 5}/3`); r += 5; };
  while (out.length < n) {
    const left = n - out.length;
    if (left === 1 || left === 3 || left >= 5) wide();
    if (left === 1) break;
    if (left === 2 || left === 3) { out.push(`${r}/1/${r + 5}/2`, `${r}/2/${r + 5}/3`); r += 5; } else { out.push(`${r}/1/${r + 6}/2`, `${r}/2/${r + 4}/3`, `${r + 4}/2/${r + 10}/3`, `${r + 6}/1/${r + 10}/2`); r += 10; }
  }
  return out;
}
export const tiles = (n: number): { wide: string; /** Empty: not shown on phones. */ phone: string }[] => { const p = phone(Math.min(n, MAX_PHONE)); return (WIDE[n] ?? []).map((wide, i) => ({ wide, phone: p[i] ?? '' })); };
