/**
 * The drawn valley on the home page. Cut-paper layers, made here from a few hand-placed points and seeded noise, so the server always draws the same valley.
 * An illustration: positions say nothing about real places or distances.
 * `wide` is 1440 x 820 for screens from 640px (smaller ones see its right-hand part). `tall` is its own drawing, 390 x 700, for phones.
 */
export type P = [x: number, y: number];
export type Kind = 'wide' | 'tall';
export type Rig = 'raft' | 'drop' | 'swing' | 'cable' | 'camp' | 'bridge' | 'ghat' | 'desk';
export const SIZE: Record<Kind, P> = { wide: [1440, 820], tall: [390, 700] };
/** Where things stand. The script reads the same numbers, so movement always fits the drawing. */
export const SCENE = {
  wide: {
    drop: { x: 1052, y: 318, fall: 216, hang: 146 },
    swing: { x: 742, y: 348, len: 140 },
    cable: { from: [1352, 100] as P, to: [560, 234] as P, sag: 58, k: 1, rest: 0.56 },
    raft: { path: [[968, 470], [1010, 500], [972, 538], [872, 574], [800, 622], [800, 676]] as P[], from: 0.34, k: 1.12 },
    camp: { x: 1130, y: 672, k: 1.1 }, desk: { x: 1332, y: 622, k: 1.05 }, bridge: { x: 926, y: 410, w: 172 }, ghat: { x: 640, y: 590, k: 1 },
  },
  tall: {
    drop: { x: 246, y: 212, fall: 156, hang: 106 },
    swing: { x: 126, y: 276, len: 84 },
    cable: { from: [366, 72] as P, to: [30, 142] as P, sag: 36, k: 0.84, rest: 0.27 },
    raft: { path: [[186, 318], [212, 350], [206, 392], [178, 432], [176, 480], [186, 520]] as P[], from: 0.4, k: 0.76 },
    camp: { x: 318, y: 508, k: 0.64 }, desk: { x: 314, y: 630, k: 0.74 }, bridge: { x: 172, y: 264, w: 92 }, ghat: { x: 70, y: 482, k: 0.72 },
  },
} as const;
/** Marker positions (the label hangs from here) and the side the label sits on. */
export const SPOT: Record<Kind, Record<Rig, { at: P; side: 'l' | 'r' | 't' | 'b' }>> = {
  wide: { drop: { at: [1146, 300], side: 'r' }, swing: { at: [692, 396], side: 'l' }, cable: { at: [1328, 84], side: 'l' }, raft: { at: [872, 640], side: 'r' }, camp: { at: [1118, 730], side: 'b' }, bridge: { at: [926, 356], side: 't' }, ghat: { at: [596, 648], side: 'b' }, desk: { at: [1338, 672], side: 'b' } },
  tall: { drop: { at: [308, 244], side: 'b' }, swing: { at: [70, 368], side: 'b' }, cable: { at: [348, 52], side: 'l' }, raft: { at: [194, 556], side: 'b' }, camp: { at: [312, 534], side: 'b' }, bridge: { at: [172, 232], side: 't' }, ghat: { at: [66, 516], side: 'b' }, desk: { at: [320, 662], side: 'b' } },
};

export const rand = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const f = (n: number) => String(Math.round(n * 10) / 10);
export const poly = (p: readonly P[], shut = false): string => `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}${shut ? 'Z' : ''}`;
/** Breaks a line of points into rock: each piece is split and pushed sideways, less every round. */
export function crag(points: readonly P[], seed: number, jag = 0.16, rounds = 3): P[] {
  const r = rand(seed); let p = [...points] as P[];
  for (let k = 0, d = jag; k < rounds; k++, d *= 0.72) p = p.flatMap((a, i) => {
    const b = p[i + 1]; if (!b) return [a];
    const t = 0.36 + r() * 0.28, dx = b[0] - a[0], dy = b[1] - a[1], o = (r() - 0.5) * d;
    return [a, [a[0] + dx * t - dy * o, a[1] + dy * t + dx * o] as P];
  });
  return p;
}
/** A smooth line through points (Catmull-Rom as cubics). */
export function soft(p: readonly P[], move = true): string {
  let d = move ? `M${f(p[0]![0])} ${f(p[0]![1])}` : `L${f(p[0]![0])} ${f(p[0]![1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i]!, b = p[i]!, c = p[i + 1]!, e = p[i + 2] ?? c;
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d;
}
/** One deodar: four boughs a side, narrowing to the tip, on a short trunk. Same cut as the tree line between sections. */
export function pine(x: number, y: number, h: number, lean = 0): string {
  const w = h * 0.23; let d = `M${f(x - w * 0.12)} ${f(y + h * 0.06)}V${f(y)}`;
  for (let i = 0; i < 4; i++) d += `L${f(x - w * (1 - i / 4) + lean * i)} ${f(y - h * i * 0.23)}L${f(x - w * (0.46 - i * 0.11) + lean * i)} ${f(y - h * (0.13 + i * 0.23))}`;
  d += `L${f(x + lean * 4)} ${f(y - h)}`;
  for (let i = 3; i >= 0; i--) d += `L${f(x + w * (0.46 - i * 0.11) + lean * i)} ${f(y - h * (0.13 + i * 0.23))}L${f(x + w * (1 - i / 4) + lean * i)} ${f(y - h * i * 0.23)}`;
  return `${d}L${f(x + w * 0.12)} ${f(y)}V${f(y + h * 0.06)}Z`;
}
/** Height of a line at x. */
export function on(line: readonly P[], x: number): number {
  for (let i = 0; i < line.length - 1; i++) { const a = line[i]!, b = line[i + 1]!; if ((a[0] <= x && b[0] >= x) || (b[0] <= x && a[0] >= x)) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1); }
  return line.at(-1)![1];
}
/** Pines along a ground line, in loose groups. */
export function wood(line: readonly P[], from: number, to: number, seed: number, tall: number, gap = 0.36): string {
  const r = rand(seed); let d = '';
  for (let x = from; x < to;) { const h = tall * (0.5 + r() * 0.5); d += pine(x, on(line, x) + h * 0.07, h); x += h * gap * (0.7 + r() * 0.9) + (r() > 0.8 ? tall * (0.5 + r()) : 0); }
  return d;
}
/** Point on the hanging cable, t from 0 to 1. */
export const onCable = (c: { from: P; to: P; sag: number }, t: number): P => [c.from[0] + (c.to[0] - c.from[0]) * t, c.from[1] + (c.to[1] - c.from[1]) * t + 4 * c.sag * t * (1 - t)];
/** Point on a chain of points, t from 0 to 1, rounded between them. */
export function along(p: readonly P[], t: number): P {
  const n = p.length - 1, i = Math.min(n - 1, Math.floor(t * n)), u = t * n - i, g = (k: number) => p[Math.max(0, Math.min(n, k))]!;
  const q = (j: 0 | 1) => { const [a, b, c, e] = [g(i - 1)[j], g(i)[j], g(i + 1)[j], g(i + 2)[j]]; return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - e) * u * u + (3 * b - a - 3 * c + e) * u * u * u); };
  return [q(0), q(1)];
}
