// Chooses how many pixels to draw per screen point. Starts sharp and only gives ground when doing so really helps.
// A steady slow rate that does not improve with fewer pixels is a cap (Low Power Mode, a 30 Hz limit), so sharpness is put back.
export class Quality {
  constructor(max, min) { Object.assign(this, { max, min, r: max, sum: 0, n: 0, prev: 0, good: 0, calm: 5, capped: 0 }); }
  // Feed every frame's milliseconds; returns true when the ratio has changed.
  tick(ms) {
    if (ms > 200) { this.sum = this.n = 0; return false; }
    this.sum += ms; if (++this.n < 75) return false;
    const avg = this.sum / this.n, was = this.r; this.sum = this.n = 0;
    if (this.prev) { // fewer pixels last time: did that help? Screens show frames in whole ticks, so one step may not be enough to tell.
      const p = this.prev; this.prev = 0;
      if (avg >= p.avg * .93) {
        if (this.r > this.min) { this.r = this.min; this.prev = p; return true; }
        this.r = p.r; this.capped = avg * 1.12; return true; // even the lowest setting is no faster: it is a cap, so stay sharp
      }
    }
    const slow = avg > Math.max(21, this.capped);
    if (slow) { this.good = 0; if (this.r > this.min) { this.prev = { avg, r: this.r }; this.r = Math.max(this.min, this.r * .8); if (this.raised) { this.calm = Math.min(this.calm * 3, 90); this.raised = false; } } }
    else if (this.r < this.max && ++this.good >= this.calm) { this.good = 0; this.raised = true; this.r = Math.min(this.max, this.r * 1.25); }
    return this.r !== was;
  }
}
