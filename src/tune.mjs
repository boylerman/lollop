import { Course } from './course.js'; import { Sim, WINTER, LANDING, pilot } from './sim.js'; import { plan } from './plan.js';
const planner = lagN => { let p = null, i = 0, n = 0; const q = Array(lagN).fill(false); return s => { if (!p || n % 12 === 0) { if (n % 48 === 0) { const j = { ...LANDING }; Object.assign(LANDING, tight); p = plan(s, !!s.held, 3.2, 16); Object.assign(LANDING, j); i = 1; } else i++; } n++; q.push(p[Math.min(i, p.length - 1)].hold); return q.shift(); }; };
let nL = 0, nS = 0;
const wide = { ...LANDING }, tight = { perfect: [-0.14, 0.31], good: [0.06, 0.62] }, w = { ...WINTER }; // compares landing margins
const t0 = Date.now(); { const s = new Sim(new Course(3)); for (let i = 0; i < 10; i++) plan(s); print('plan ms', (Date.now() - t0) / 10); }
for (const [wn, j] of [['tight', tight], ['wide', wide]]) for (const [n, mk] of [['weak', () => { const q = Array(26).fill(false); return s => { q.push(pilot(s, 6)); return q.shift(); }; }], ['strong', () => planner(0)], ['strong+60ms', () => planner(7)], ['strong+150ms', () => planner(18)]]) {
  Object.assign(LANDING, j); const r = []; nL = nS = 0;
  for (let k = 1; k <= 5; k++) { const s = new Sim(new Course(k * 11)), f = mk(); let gu = 0, wh = 0, bo = 0;
    while (!s.dead && s.t < 420) { s.held = f(s); s.step(1 / 120, s.held); for (const e of s.ev) if (e.t === 'island') s.frost -= 22 * w.berry + w.chick; for (const e of s.ev) { gu += e.t === 'gust'; wh += e.t === 'splash'; if (e.t === 'land') { nL++; nS += e.q === 'perfect'; } bo += e.t === 'boost'; } s.ev = []; }
    r.push(`g${gu} w${wh} b${bo} ${s.t | 0}s i${s.isle + 1} ${s.s | 0}m v${(s.s / s.t).toFixed(0)}${s.dead ? '' : ' ALIVE'}`); }
  print(wn, n.padEnd(13), `smooth ${(100 * nS / nL).toFixed(0)}%`, r.join(' | '));
}
