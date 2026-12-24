// Decides how much to draw. Sharpness comes first: the least noticeable things go before any pixels do, and pixels go a little at a time.
// r: pixels per screen point, grass: share of the grass drawn, aa: edge smoothing samples.
export function steps(max, touch) {
  const low = Math.min(max, touch ? 1.3 : .9), L = [{ r: max, grass: 1, aa: 4 }, { r: max, grass: .6, aa: 4 }, { r: max, grass: .5, aa: 2 }];
  for (let r = max * .87; r > low * 1.05; r *= .87) L.push({ r, grass: .5, aa: r > 1.9 ? 2 : 4 });
  L.push({ r: low, grass: .4, aa: 4 }); return L;
}
// When frames run late it tries a little less; if that is not enough it looks at the lowest step for a second and homes in on the
// sharpest one that keeps up. A slow rate that nothing improves is a cap (Low Power Mode, a 30 Hz limit), so sharpness is put back.
export class Quality {
  constructor(list) { Object.assign(this, { list, k: 0, t: [], from: null, lo: -1, hi: -1, good: 0, calm: 6, capped: 0, raised: false }); }
  get now() { return this.list[this.k]; }
  // Feed every frame's milliseconds; returns true when the step has changed.
  tick(ms) {
    if (ms > 200) { this.t.length = 0; return false; }
    this.t.push(ms); if (this.t.length < 60) return false;
    // The middle half of the frames: a stray hiccup says nothing about how hard the drawing is.
    const m = this.t.sort((a, b) => a - b).slice(15, 45), avg = m.reduce((a, b) => a + b) / m.length, was = this.k; this.t = [];
    this._judge(avg, avg > Math.max(this.now.r < 2 ? 25 : 20, this.capped)); // below two pixels per point is visibly soft: only a real struggle goes there
    return this.k !== was;
  }
  _judge(avg, slow) {
    const end = this.list.length - 1;
    if (this.hi >= 0) { if (slow) this.lo = this.k; else this.hi = this.k; if (this.hi - this.lo < 2) { this.k = this.hi; this.hi = -1; this.good = 0; } else this.k = (this.lo + this.hi) >> 1; return; }
    if (slow) {
      this.good = 0;
      if (this.raised) { this.raised = false; this.k++; this.calm = Math.min(this.calm * 3, 100); return; } // went up a step too soon
      if (this.k === end) { if (this.from && avg >= this.from.avg * .93) { this.k = this.from.k; this.capped = avg * 1.12; } this.from = null; return; }
      this.from ||= { avg, k: this.k }; this.lo = this.k; this.k = this.k < 2 ? 2 : this.k < 3 ? 3 : end; return;
    }
    if (this.from) { this.from = null; if (this.k === end && end - this.lo > 1) { this.hi = end; this.k = (this.lo + end) >> 1; return; } }
    this.raised = false;
    if (this.k > 0 && ++this.good >= this.calm) { this.good = 0; this.raised = true; this.k--; }
  }
}
