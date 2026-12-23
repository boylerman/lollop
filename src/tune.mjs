import { Course } from './course.js'; import { Sim, WINTER, pilot } from './sim.js'; import { plan } from './plan.js';
const planner = lagN => { let p = null, i = 0, n = 0; const q = Array(lagN).fill(false); return s => { if (!p || n % 12 === 0) { if (n % 48 === 0) { p = plan(s, !!s.held, 3.2, 16); i = 1; } else i++; } n++; q.push(p[Math.min(i, p.length - 1)].hold); return q.shift(); }; };
const neu = { ...WINTER }, old = { ...WINTER, speed: i => 27 + 3.5 * Math.min(i, 9) + 1.8 * Math.max(i - 9, 0), lead: i => Math.max(270 - i * 14, 130), island: 25, berry: 1, chick: 15 };
const t0 = Date.now(); { const s = new Sim(new Course(3)); for (let i = 0; i < 10; i++) plan(s); print('plan ms', (Date.now() - t0) / 10); }
for (const [wn, w] of [['old', old], ['new', neu]]) for (const [n, mk] of [['weak', () => { const q = Array(26).fill(false); return s => { q.push(pilot(s, 6)); return q.shift(); }; }], ['strong', () => planner(0)], ['strong+60ms', () => planner(7)], ['strong+150ms', () => planner(18)]]) {
  Object.assign(WINTER, w); const r = [];
  for (let k = 1; k <= 5; k++) { const s = new Sim(new Course(k * 11)), f = mk(); let gu = 0, wh = 0, bo = 0;
    while (!s.dead && s.t < 420) { s.held = f(s); s.step(1 / 120, s.held); for (const e of s.ev) if (e.t === 'island') s.frost -= 22 * w.berry + w.chick; for (const e of s.ev) { gu += e.t === 'gust'; wh += e.t === 'splash'; bo += e.t === 'boost'; } s.ev = []; }
    r.push(`g${gu} w${wh} b${bo} ${s.t | 0}s i${s.isle + 1} ${s.s | 0}m v${(s.s / s.t).toFixed(0)}${s.dead ? '' : ' ALIVE'}`); }
  print(wn, n.padEnd(13), r.join(' | '));
}
