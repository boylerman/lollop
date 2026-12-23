// Everything you hear is synthesised here: an ever-changing little kalimba tune plus effects.
const hz = m => 440 * 2 ** ((m - 69) / 12);
const CH = [[50, 57, 66, 69], [47, 54, 62, 69], [43, 50, 59, 66], [45, 52, 61, 64]], PENT = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83];
export class Sound {
  constructor() { this.on = true; this.fever = 0; this.play = 0; this.step = 0; this.note = 5; }
  start() {
    if (this.a) { this.a.resume(); return; }
    const A = this.a = new (window.AudioContext || window.webkitAudioContext)(), G = v => { const g = A.createGain(); g.gain.value = v; return g; };
    this.out = G(this.on ? .8 : 0); const cp = A.createDynamicsCompressor(); this.out.connect(cp).connect(A.destination);
    this.mus = G(.5); this.mus.connect(this.out); this.sfx = G(.7); this.sfx.connect(this.out);
    const b = this.nb = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = A.createBuffer(2, A.sampleRate * 2, A.sampleRate); for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3; }
    const rv = A.createConvolver(); rv.buffer = ir; this.rev = G(.35); this.rev.connect(rv).connect(this.out);
    const w = A.createBufferSource(); w.buffer = b; w.loop = true; this.wf = A.createBiquadFilter(); this.wf.type = 'bandpass'; this.wf.Q.value = .7; this.wg = G(0); w.connect(this.wf).connect(this.wg).connect(this.out); w.start();
    const w2 = A.createBufferSource(), lp = A.createBiquadFilter(); w2.buffer = b; w2.loop = true; w2.playbackRate.value = .5; lp.type = 'lowpass'; lp.frequency.value = 260; this.sg = G(0); w2.connect(lp).connect(this.sg).connect(this.out); w2.start();
    this.next = A.currentTime + .1; setInterval(() => this._sched(), 60);
  }
  mute() { this.on = !this.on; if (this.a) this.out.gain.setTargetAtTime(this.on ? .8 : 0, this.a.currentTime, .05); return this.on; }
  tone(f, t, len, v, type = 'sine', dest = this.sfx, slide = 0, rev = true) { const A = this.a; if (!A) return; const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0004, t + len); o.connect(g); g.connect(dest); if (rev) g.connect(this.rev); o.start(t); o.stop(t + len + .02); }
  hiss(t, len, v, f0, f1, dest = this.sfx) { const A = this.a; if (!A) return; const n = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); n.buffer = this.nb; f.type = 'bandpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + len); n.connect(f).connect(g).connect(dest); n.start(t, Math.random()); n.stop(t + len); }
  kal(m, t, v) { this.tone(hz(m), t, .9, v, 'sine', this.mus); this.tone(hz(m) * 3.01, t, .16, v * .3, 'sine', this.mus); }
  _sched() { const A = this.a; if (A.state !== 'running' || document.hidden) { this.next = A.currentTime + .1; return; } const d = 60 / (this.fever ? 124 : 108) / 4;
    while (this.next < A.currentTime + .2) { const t = this.next + (this.step % 2 ? d * .14 : 0), n = this.step % 16, bar = this.step >> 4, ch = CH[bar % 4];
      if (n === 0) for (const m of ch.slice(1)) { this.tone(hz(m), t, d * 17, .045, 'triangle', this.mus); }
      if (n === 0 || n === 6 || n === 10) this.tone(hz(ch[0] - 12), t, .5, .2, 'triangle', this.mus, 0, false);
      if (n % 2 === 0 && Math.random() < (n % 4 ? .5 : .85)) { this.note = Math.max(0, Math.min(9, this.note + Math.round((Math.random() - .5) * 5))); this.kal(PENT[this.note], t, .13); }
      if (this.play) { if (n % 4 === 2) this.hiss(t, .05, .07, 7000, 8000, this.mus); if (n % 8 === 0) this.tone(105, t, .16, .32, 'sine', this.mus, .42, false); if (n % 8 === 4) this.hiss(t, .09, .1, 1900, 1200, this.mus); }
      if (this.fever) this.kal(ch[1 + n % 3] + 24, t, .06);
      this.next += d; this.step++; } }
  wind(v, k) { if (!this.a) return; const t = this.a.currentTime; this.wg.gain.setTargetAtTime(k * Math.min(.3, (v / 80) ** 2 * .3), t, .15); this.wf.frequency.setTargetAtTime(260 + v * 17, t, .15); }
  now() { return this.a ? this.a.currentTime : 0; }
  berry(n) { const t = this.now(); this.kal(PENT[n % 10] + 12, t, .5); }
  perfect(n) { const t = this.now(); [0, 2, 4].forEach((k, i) => this.kal(PENT[Math.min(9, k + Math.min(n, 5))], t + i * .055, .5)); this.hiss(t, .4, .3, 600, 4200); }
  // The bird's own voice: little sliding whistles, more of them the better it is doing.
  cheer(level) { const t = this.now() + .03, n = Math.min(1 + level, 5), key = (this.voice || 1) * (1 + Math.random() * .1); for (let i = 0; i < n; i++) { const f = (1150 + i * 210) * key, last = i === n - 1 && level > 0, len = last ? .2 : .085, at = t + i * .1; this.tone(f, at, len, .26, 'triangle', this.sfx, last ? 1.75 : 1.4); this.tone(f * 2, at, len * .7, .06, 'sine', this.sfx, 1.5); }
    if (level > 1) { const a = t + n * .1 + .12; this.tone(2500 * key, a, .16, .17, 'triangle', this.sfx, .72); this.tone(2100 * key, a + .13, .22, .17, 'triangle', this.sfx, 1.5); } }
  peeps(n) { const t = this.now(); for (let i = 0; i < Math.min(n, 5); i++) this.tone(2300 + Math.random() * 900, t + .34 + i * .07 + Math.random() * .05, .07, .07, 'triangle', this.sfx, 1.35); }
  boost() { const t = this.now(); this.hiss(t, .9, .6, 350, 5200); this.tone(220, t, .6, .25, 'triangle', this.sfx, 3.5); [74, 78, 81, 86].forEach((m, i) => this.kal(m, t + i * .05, .4)); }
  patter(n) { const t = this.now(); this.tone(n % 2 ? 330 : 270, t, .06, .1, 'triangle', this.sfx, .6, false); this.hiss(t, .05, .07, 1500, 700); }
  fizzle() { this.tone(520, this.now(), .4, .16, 'triangle', this.sfx, .4); }
  storm(k) { if (this.a) this.sg.gain.setTargetAtTime(k, this.a.currentTime, .2); }
  rumble() { const t = this.now(); this.tone(62, t, 1.7, .5, 'triangle', this.sfx, .6); this.hiss(t, 1.8, .5, 160, 700); }
  gust() { this.hiss(this.now(), 1.5, .5, 300, 1900); }
  rough() { const t = this.now(); this.tone(170, t, .2, .45, 'sine', this.sfx, .45); this.hiss(t, .12, .2, 500, 250); }
  whee() { const t = this.now(); this.tone(880, t, .16, .1, 'triangle', this.sfx, 1.6); this.tone(1250, t + .12, .2, .1, 'triangle', this.sfx, 1.35); }
  chick() { const t = this.now(); for (let i = 0; i < 4; i++) this.tone(1800 + i * 160, t + i * .08, .09, .13, 'triangle', this.sfx, 1.4); }
  puff() { this.hiss(this.now(), .7, .5, 900, 5200); }
  splash() { this.hiss(this.now(), .7, .6, 1600, 350); }
  whale() { const t = this.now(); this.tone(120, t, 1, .4, 'sine', this.sfx, 2.1); this.tone(180, t + .2, .9, .18, 'sine', this.sfx, 1.7); }
  fanfare() { const t = this.now(); [62, 66, 69, 74, 78].forEach((m, i) => this.kal(m, t + i * .09, .45)); }
  over() { const t = this.now(); [74, 71, 69, 66, 62].forEach((m, i) => this.kal(m, t + i * .2, .45)); }
}
