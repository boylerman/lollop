import { clamp, CORRIDOR, lerp } from './course.js';
export const G_SOAR = 21, G_DIVE = 74, G_SEA = 9.5, V_MAX = 82, FEVER = 3;

// How hard winter chases. It never stops speeding up, and its longest possible lag shrinks.
export const WINTER = {
  speed: i => 29.5 + 6.6 * Math.min(i, 6) + 4.4 * Math.max(i - 6, 0),
  lead: i => Math.max(235 - i * 22, 80),
  island: 15, berry: 0.8, chick: 12,
};

// Three smooth landings in a row light the boost: a burst, then a steady push until a bad landing.
export const BOOST = { secs: 1.2, burst: 22, push: 5 };

// How closely the flight must match the slope: max slope that counts, and max angle between them (radians).
export const LANDING = { perfect: [-0.11, 0.39], good: [0.09, 0.72] };

// Wind at the end of an island: slowest speed it will lift, flying speed it blows birds up to, metres/second² forwards and up, least and longest seconds.
export const GUST = { need: 16, speed: 50, push: 45, lift: 32, least: .22, secs: 3.6 };
// Gliding between islands: gravity, how firmly the air may steer down, up, and up in the wind, and the height above the first crest to aim for.
export const CROSS = { g: 10, down: 40, up: 4, wind: 44, arrive: 13 };

export class Sim {
  constructor(course) { this.c = course; this.reset(); }
  reset() {
    const I = this.c.island(0);
    Object.assign(this, { s: I.start + 3, vs: 13, vy: 0, u: 0, vu: 0, air: 0, ground: true, streak: 0, isle: 0,
      frost: -90, warmth: 1, t: 0, mode: 'fly', wt: 0, boost: false, boostT: 0, gustI: -1, gustT: 0, free: 1, dead: false, ev: [], top: 0 });
    this.y = this.c.h(this.s);
  }
  get speed() { return Math.hypot(this.vs, this.vy); }
  get overSea() { const c = this.c, i = c.at(this.s), I = c.island(i); return (i > 0 && this.s < I.start) || this.s > I.crestEnd - 26; }
  // The next island's first crest: how far off it is, and the height to cross it at.
  _goal() { const c = this.c, i = c.at(this.s), N = c.island(this.s > c.island(i).start ? i + 1 : i); return { d: N.start - this.s, y: c.h(N.start) + CROSS.arrive }; }
  // The climb rate that, from here, makes a gentle arc arriving exactly there.
  _climb() { const { d, y } = this._goal(), T = Math.max(d, 1) / Math.max(this.vs * 0.98, 1); return (y - this.y) / T + CROSS.g * T / 2; }
  // Between islands the air guides every launch, fast or slow, onto that arc: no sailing high over the first hills.
  // It pushes down as firmly as needed, but only the end-of-island wind can lift a bird that is well short.
  get crossing() { const c = this.c, i = c.at(this.s), I = c.island(i); return this.air > 0 && (this.gustT > 0 || this.s > I.crestEnd || (i > 0 && this.s < I.start)); }
  g(hold) {
    if (hold || !this.crossing) return this._g(hold);
    return this._goal().d < 22 ? CROSS.g : CROSS.g - clamp((this._climb() - this.vy) * 4, -CROSS.down, this.gustT > 0 ? CROSS.wind : CROSS.up);
  }
  _g(hold) { return hold ? G_DIVE : this.overSea ? lerp(G_SEA, G_SOAR, clamp((this.vy - 10) / 20, 0, 1)) : G_SOAR; }
  frostSpeed() { return WINTER.speed(this.isle); }
  static judge(vs, vy, m) {
    const dev = Math.atan(m) - Math.atan2(vy, vs);
    if (m < LANDING.perfect[0] && dev < LANDING.perfect[1]) return 'perfect';
    if (m < LANDING.good[0] && dev < LANDING.good[1]) return 'good';
    return 'rough';
  }
  // Where would we touch down if the player dived right now?
  predict() {
    let { s, y, vs, vy } = this; const dt = 1 / 50;
    for (let i = 0; i < 260; i++) {
      vy -= G_DIVE * dt; s += vs * dt; y += vy * dt;
      const h = this.c.h(s);
      if (h > 0 && y <= h) return { s, h, m: this.c.slope(s), q: Sim.judge(vs, vy, this.c.slope(s)) };
      if (y < 0) return null;
    }
    return null;
  }
  shove(v) { const k = (this.speed + v) / Math.max(this.speed, 1); this.vs *= k; this.vy *= k; }
  // Would simply gliding from here reach the next island?
  clears() { return this.vy > this._climb() - 1; }
  // The updraft on the last ramp lifts every bird that arrives with some speed and lets go, rolling or flying, and carries on until the
  // crossing is safe. Diving through it, or crawling into it, still meets the whale.
  _gust(dt, hold) {
    this.free = hold ? 0 : this.free + dt;
    if (this.gustT > 0) {
      this.gustT -= dt; if (hold) return; // diving spills the wind, but letting go catches it again
      this.vs += clamp((GUST.speed - this.vs) * 2.5, 3, GUST.push) * dt; // slow birds need the help, fast ones only feel a nudge
      if (this.air === 0) this.vy += GUST.lift * dt; this.gn = (this.gn || 0) + 1;
      if (this.gn % 8 === 0 && this.gustT < GUST.secs - GUST.least && !this.ground && this.s > this.c.island(this.gustI).crestEnd && this.clears()) this.gustT = 0;
      return;
    }
    const i = this.c.at(this.s), I = this.c.island(i);
    if (this.gustI === i || this.s < I.crestEnd - 32 || this.s > I.crestEnd + (this.ground ? 0 : 34)) return;
    if (!hold && this.speed > GUST.need) { this.gustI = i; this.gustT = GUST.secs; this.ev.push({ t: 'gust' }); }
  }
  step(dt, hold, steer = 0) {
    if (this.dead) return;
    this.t += dt;
    const c = this.c;
    this.frost = Math.max(this.frost + this.frostSpeed() * dt * (this.mode === 'whale' ? 0.3 : 1), this.s - WINTER.lead(this.isle));
    if (this.frost > this.s) this.warmth -= dt / 5.5; else this.warmth = Math.min(1, this.warmth + dt / 4);
    if (this.warmth <= 0) { this.dead = true; this.ev.push({ t: 'dead' }); return; }
    this.vu += (steer * 85 - this.vu * 6) * dt;
    this.u += this.vu * dt;
    if (Math.abs(this.u) > CORRIDOR) { this.u = clamp(this.u, -CORRIDOR, CORRIDOR); this.vu = 0; }

    if (this.mode === 'whale') return this._whale(dt);

    this.vy -= this.g(hold) * dt;
    this._gust(dt, hold);
    if (this.boost) { this.boostT = Math.max(0, this.boostT - dt); const k = (this.boostT > 0 ? BOOST.burst : BOOST.push) * dt / Math.max(this.speed, 8); this.vs += this.vs * k; this.vy += this.vy * k * 0.5; }
    if (this.vs > V_MAX) this.vs -= (this.vs - V_MAX) * 2 * dt;
    const drag = this.ground ? 0.075 : 0.02;
    this.vs *= 1 - drag * dt;
    this.s += this.vs * dt; this.y += this.vy * dt;
    const h = c.h(this.s);
    if (this.y <= 0 && h < 0.3) {
      this.mode = 'whale'; this.wt = 0; this.streak = 0; this._endBoost(); this.ev.push({ t: 'splash' }); return;
    }
    if (this.y <= h) {
      const m = c.slope(this.s), L = Math.hypot(1, m), sp = this.speed;
      let vt = (this.vs + this.vy * m) / L; const vn = (this.vy - this.vs * m) / L;
      let up = 0;
      if (this.air > 0.38) {
        const q = Sim.judge(this.vs, this.vy, m);
        if (q === 'perfect') { this.streak++; if (this.streak >= FEVER && !this.boost) { this.boost = true; this.boostT = BOOST.secs; this.ev.push({ t: 'boost' }); } vt = sp + 3 + Math.min(this.streak, 6) * 0.8; }
        else if (q === 'good') vt = lerp(vt, sp, 0.6);
        else { vt = lerp(Math.max(vt, 0), sp, 0.3); up = hold ? 0 : Math.min(-vn * 0.3, 9); }
        this.ev.push({ t: 'land', q, v: sp, air: this.air, top: this.top, streak: this.streak });
        if (q === 'rough') { this.streak = 0; this._endBoost(); }
      } else vt = lerp(vt, sp, 0.93);
      const vmin = 13; if (vt < vmin) vt = Math.min(vmin, Math.max(vt, 4) + 30 * dt);
      this.y = h;
      this.vs = (vt - up * m) / L; this.vy = (vt * m + up) / L;
      this.air = 0; this.ground = true; this.top = 0;
    } else {
      this.air += dt; this.top = Math.max(this.top, this.y - Math.max(h, 0));
      if (this.ground && this.air > 0.1) { this.ground = false; this.ev.push({ t: 'launch', v: this.speed }); }
    }
    this._isle();
  }
  _endBoost() { if (this.boost) { this.boost = false; this.boostT = 0; this.ev.push({ t: 'boostEnd' }); } }
  _isle() {
    const i = this.c.at(this.s);
    if (i > this.isle && this.s > this.c.island(i).start - 20) { this.isle = i; this.frost -= WINTER.island; this.ev.push({ t: 'island', i }); }
  }
  // Friendly whale: carries the bird up, then spouts it to the next island.
  _whale(dt) {
    this.wt += dt; this.s += 6 * dt;
    const k = clamp(this.wt / 0.9, 0, 1);
    this.y = -1.2 + 5.4 * k * k * (3 - 2 * k);
    this.vs = 6; this.vy = 0; this.ground = true;
    if (this.wt > 1.25) {
      let i = this.c.at(this.s); if (this.s > this.c.island(i).start) i++;
      const I = this.c.island(i), sT = I.start + 13, yT = this.c.h(sT), T = 2.5;
      // Integrates the switch from sea-breeze to normal gravity well enough to clear the first crest.
      this.vs = (sT - this.s) / T; this.vy = (yT + 3 - this.y + 0.5 * G_SEA * T * T) / T;
      this.mode = 'fly'; this.air = 0.2; this.ground = false; this.ev.push({ t: 'spout' });
    }
  }
}
// Simple pilot, used for tuning and for ?auto demo mode
export function pilot(sim, sloppy = 0) {
  if (sim.ground) return sim.c.slope(sim.s) < -0.06 && !sim.overSea;
  if (sim.overSea) { const p = sim.predict(); return !!p && p.s > sim.c.island(sim.isle).crestEnd + 60 && p.q === 'perfect'; }
  if (sim.held) return true;
  const p = sim.predict(); return !!p && p.q !== 'rough' && sim.vy < 14 - sloppy && (p.q === 'perfect' || sloppy > 0);
}
