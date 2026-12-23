// Pure course maths: no three.js here, so it can be simulated headlessly.
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// The course winds gently: world x of the centre line at distance s (mirrored in GLSL, see materials.js)
export const cx = s => 38 * Math.sin(s / 310) + 22 * Math.sin(s / 173 + 1.3);
export const cxd = s => (38 / 310) * Math.cos(s / 310) + (22 / 173) * Math.cos(s / 173 + 1.3);
export const SEABED = -9;
export const CORRIDOR = 11; // the bird can steer this far either side

export class Course {
  constructor(seed = 1) { this.seed = seed; this.islands = []; this.last = 0; }
  island(i) { while (this.islands.length <= i) this._gen(this.islands.length); return this.islands[i]; }
  _gen(i) {
    const r = rng(this.seed * 7919 + i * 131 + 17);
    const prev = this.islands[i - 1];
    const gap = 160 + Math.min(i, 10) * 6;
    const S = prev ? prev.crestEnd + gap : 0;
    const wild = Math.min(i / 8, 1);
    const p = [[S - 46, SEABED], [S, i ? 21 : 18]];
    let s = S;
    const n = 11 + Math.min(i, 5);
    for (let k = 0; k < n; k++) {
      s += 32 + r() * (12 + wild * 10);
      p.push([s, 2.8 + r() * 3.2]);
      s += 32 + r() * (12 + wild * 10);
      p.push([s, 12.5 + r() * (6 + wild * 5)]);
    }
    s += 44; p.push([s, 2.4]);
    s += 46; p.push([s, 27]);          // the big take-off ramp
    const crestEnd = s;
    s += 40; p.push([s, SEABED]);
    this.islands.push({ i, start: S, crestEnd, s0: S - 46, s1: s, pts: p, gapTo: 0 });
  }
  at(s) { // index of the island that contains, or comes next after, s
    let i = this.last;
    while (i > 0 && s < this.island(i - 1).s1) i--;
    while (s >= this.island(i).s1) i++;
    return (this.last = i);
  }
  _seg(s) {
    const I = this.island(this.at(s));
    if (s <= I.s0) return null;
    const p = I.pts; let a = 0, b = p.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (p[m][0] <= s) a = m; else b = m; }
    return [p[a], p[b]];
  }
  h(s) {
    const g = this._seg(s); if (!g) return SEABED;
    const [a, b] = g, t = (s - a[0]) / (b[0] - a[0]);
    return a[1] + (b[1] - a[1]) * (1 - Math.cos(Math.PI * t)) / 2;
  }
  slope(s) {
    const g = this._seg(s); if (!g) return 0;
    const [a, b] = g, L = b[0] - a[0], t = (s - a[0]) / L;
    return (b[1] - a[1]) * Math.PI * Math.sin(Math.PI * t) / (2 * L);
  }
  // Full 3D landscape. Inside the corridor it equals h(s) exactly.
  h3(s, u) {
    const a = Math.abs(u), k = smooth(13, 55, a), i = this.at(s), I = this.island(i);
    const s2 = s + k * (17 * Math.sin(u * 0.045 + i) + 11 * Math.sin(s * 0.021 + u * 0.03));
    let y = this.h(clamp(s2, I.s0, I.s1 - 0.01));
    y += k * (4 * Math.sin(s * 0.043 + u * 0.05 + i * 2) + 3 * Math.sin(u * 0.11 - s * 0.017));
    const ends = 0.6 + 0.4 * smooth(0, 150, Math.min(s - I.s0, I.s1 - s));
    const W = Math.max(50, (70 + 17 * Math.sin(s * 0.011 + i) + 8 * Math.sin(s * 0.037)) * ends);
    return lerp(y, SEABED, smooth(W - 33, W, a)); 
  }
}
