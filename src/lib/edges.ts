/** Section edges, drawn once from seeded noise so server output never changes. Each path fills the lower part of a 1440 x 160 box. */
export type EdgeShape = 'rapids' | 'ridge' | 'pines' | 'torn' | 'bank';
const W = 1440, H = 160;
const rand = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const f = (n: number) => String(Math.round(n * 10) / 10);
const close = (d: string) => `${d}V${H + 1}H0Z`;
const line = (p: [number, number][]) => close(`M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`);
/** Smooth curve through points (quadratic midpoints). */
const soft = (p: [number, number][]) => close(`M${f(p[0]![0])} ${f(p[0]![1])}${p.slice(1, -1).map(([x, y], i) => { const n = p[i + 2]!; return `Q${f(x)} ${f(y)} ${f((x + n[0]) / 2)} ${f((y + n[1]) / 2)}`; }).join('')}L${f(p.at(-1)![0])} ${f(p.at(-1)![1])}`);
const wave = (x: number, parts: [number, number, number][]) => parts.reduce((s, [amp, len, ph]) => s + amp * Math.sin((x / len) * Math.PI * 2 + ph), 0);

/** Alpine profile: uneven peaks with a steep and a long side, then two rounds of small breaks. */
function ridge(seed: number, base: number, amp: number): string {
  const r = rand(seed); let pts: [number, number][] = [[-30, base - amp * 0.3]], x = -30;
  while (x < W) {
    const up = 50 + r() * 110, down = 45 + r() * 90, h = amp * (0.34 + r() * 0.66);
    pts.push([x + up, base - h], [x + up + down, base - h * (0.12 + r() * 0.3)]); x += up + down;
  }
  for (let k = 0, d = 0.42; k < 3; k++, d *= 0.75) pts = pts.flatMap((p, i) => { const n = pts[i + 1]; if (!n) return [p]; const t = 0.3 + r() * 0.4; return [p, [p[0] + (n[0] - p[0]) * t, p[1] + (n[1] - p[1]) * t + (r() - 0.5) * d * (Math.abs(n[1] - p[1]) + 14)] as [number, number]]; });
  return line(pts);
}
function pines(seed: number, base: number, tall: number): string {
  const r = rand(seed); let x = -6, d = `M0 ${f(base)}`;
  while (x < W + 10) {
    const g = base + wave(x, [[9, 900, 1], [5, 310, 2]]), h = tall * (0.38 + r() * 0.62) * (0.72 + 0.28 * Math.sin(x / 170 + seed)), w = h * (0.2 + r() * 0.07), c = x + w;
    // Four boughs on each side, narrowing to the tip.
    for (let i = 0; i < 4; i++) d += `L${f(c - w * (1 - i / 4))} ${f(g - h * (i * 0.24))}L${f(c - w * (0.5 - i * 0.12))} ${f(g - h * (0.1 + i * 0.24))}`;
    d += `L${f(c)} ${f(g - h)}`;
    for (let i = 3; i >= 0; i--) d += `L${f(c + w * (0.5 - i * 0.12))} ${f(g - h * (0.1 + i * 0.24))}L${f(c + w * (1 - i / 4))} ${f(g - h * (i * 0.24))}`;
    x += w * (1.25 + r() * (r() > 0.82 ? 3.4 : 0.7));
  }
  return `${d}V${H + 1}H0Z`;
}
function rapids(seed: number, base: number, amp: number): string {
  const r = rand(seed), p: [number, number][] = [];
  for (let x = -20; x <= W + 20; x += 17 + r() * 21) { const crest = Math.max(0, wave(x, [[0.7, 520, seed], [0.5, 230, 1]])); p.push([x, base + wave(x, [[amp * 0.55, 760, seed], [amp * 0.25, 300, 2]]) - crest * amp * (p.length % 2 ? 0.15 : 0.75) * (0.5 + r())]); }
  return soft(p);
}
function rough(seed: number, base: number, amp: number, grain: number, step: number, tilt = 0): string {
  const r = rand(seed), p: [number, number][] = []; let drift = 0;
  for (let x = 0; x < W; x += step * (0.35 + r())) { drift = drift * 0.86 + (r() - 0.5) * grain; p.push([x, base + tilt * (x / W - 0.5) + wave(x, [[amp, 1100, seed], [amp * 0.4, 390, 2]]) + drift + (r() - 0.5) * grain * 0.5]); }
  return line([...p, [W, p.at(-1)![1]]]);
}
/** Back to front. The last one is solid, the ones behind it are tints of the same colour. */
export const EDGES: Record<EdgeShape, { d: string; o: number }[]> = {
  rapids: [{ d: rapids(7, 54, 40), o: 0.28 }, { d: rapids(11, 80, 34), o: 0.5 }, { d: rapids(5, 108, 28), o: 1 }],
  ridge: [{ d: ridge(4127, 126, 96), o: 0.22 }, { d: ridge(9721, 142, 84), o: 0.45 }, { d: ridge(2311, 154, 76), o: 1 }],
  pines: [{ d: pines(31, 128, 104), o: 0.35 }, { d: pines(77, 142, 84), o: 1 }],
  torn: [{ d: rough(13, 78, 15, 10, 9, -22), o: 0.4 }, { d: rough(29, 98, 13, 8, 7, -30), o: 1 }],
  bank: [{ d: 'M0 34C230 10 420 40 640 92C880 148 1160 140 1440 60V161H0Z', o: 0.35 }, { d: 'M0 62C250 34 470 74 700 116C940 158 1200 150 1440 96V161H0Z', o: 1 }],
};
