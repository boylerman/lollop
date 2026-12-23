// Finds a near-ideal hold/release pattern from any moment of flight (beam search over the real physics).
import { Sim } from './sim.js';
const KEYS = ['s', 'y', 'vs', 'vy', 'u', 'vu', 'air', 'ground', 'streak', 'isle', 'frost', 'warmth', 't', 'mode', 'wt', 'dead', 'top', 'boost', 'boostT', 'gustI', 'gustT', 'free'];
const DT = 0.1, SUB = 6;
const copy = a => { const b = Object.create(Sim.prototype); b.c = a.c; for (const k of KEYS) b[k] = a[k]; b.ev = []; b.gn = 0; return b; };
const worth = n => n.q.s + 2.2 * Math.sqrt(Math.max(0, n.q.vs ** 2 + n.q.vy ** 2 + 42 * Math.max(n.q.y, 0))) - n.cost - (n.q.mode === 'whale' ? 1e4 : 0);
export function plan(sim, hold = false, secs = 5.5, width = 36) {
  const q0 = copy(sim); q0.vu = 0;
  let beam = [{ q: q0, hold, run: 9, cost: 0, prev: null }];
  for (let i = 0; i < secs / DT; i++) {
    const next = [];
    for (const n of beam) for (const h of [false, true]) {
      if (h !== n.hold && n.run < 3 && !n.q.overSea) continue;              // no superhuman tapping
      if (h && n.q.overSea && n.q.s < n.q.c.island(n.q.c.at(n.q.s) + (n.q.s > n.q.c.island(n.q.c.at(n.q.s)).start ? 1 : 0)).start - 25) continue; // glide over water
      const q = copy(n.q); q.frost = -1e9; q.warmth = 1;
      for (let k = 0; k < SUB; k++) q.step(DT / SUB, h, 0);
      const m = { q, hold: h, run: h === n.hold ? n.run + 1 : 1, cost: n.cost + (h === n.hold ? 0 : 2.5), prev: n }; m.v = worth(m); next.push(m);
    }
    next.sort((a, b) => b.v - a.v);
    const seen = new Map(); beam = [];                       // keep variety, not 36 copies of one idea
    for (const m of next) { const k = `${Math.round(m.q.s / 4)},${Math.round(m.q.vy / 6)},${m.hold}`; const c = seen.get(k) || 0; if (c > 1) continue; seen.set(k, c + 1); beam.push(m); if (beam.length >= width) break; }
  }
  const out = []; for (let n = beam[0]; n; n = n.prev) out.push({ s: n.q.s, y: n.q.y, vs: n.q.vs, hold: n.hold, q: n.q });
  return out.reverse();                                      // node i+1's hold is what to press between i and i+1
}
