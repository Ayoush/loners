// Road shapes for the journey corridor. The kits carry no path data, so the
// engine keeps one deterministic winding road per country here.
export function windingPoints(seed: number, length: number, bends = 8): [number, number][] {
  let s = seed >>> 0;
  const rnd = (): number => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pts: [number, number][] = [[0, 0]];
  const step = length / bends;
  let x = 0;
  for (let i = 1; i <= bends; i++) {
    x += (rnd() - 0.5) * 130;
    x = Math.max(-160, Math.min(160, x));
    pts.push([Math.round(x), Math.round(i * step)]);
  }
  return pts;
}
