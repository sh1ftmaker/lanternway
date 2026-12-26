// Director: lets missions be written as plain async functions that run on the game clock.
// Aborting a mission just forgets its pending waits, so the abandoned script never resumes.
export class Director {
  constructor() { this.time = 0; this.pending = []; this.epoch = 0; }
  reset() { this.pending = []; this.epoch++; }
  wait(sec) { return new Promise((res) => this.pending.push({ at: this.time + sec, res, epoch: this.epoch })); }
  // Resolves true when fn() becomes truthy, or false on timeout.
  until(fn, timeout = Infinity) { return new Promise((res) => this.pending.push({ fn, end: this.time + timeout, res, epoch: this.epoch })); }
  // Runs fn(dt, elapsed) every tick until it returns true.
  each(fn) { const t0 = this.time; return new Promise((res) => this.pending.push({ tick: (dt) => fn(dt, this.time - t0), res, epoch: this.epoch })); }
  // Wrap an outside promise so it never resumes a script from an older epoch.
  guard(p) { const e = this.epoch; return new Promise((res) => p.then((v) => { if (e === this.epoch) res(v); })); }
  update(dt) {
    this.time += dt;
    const list = this.pending; if (!list.length) return;
    this.pending = [];
    const keep = [], epoch = this.epoch;
    for (const w of list) {
      if (w.epoch !== this.epoch) continue;
      if (w.tick) { if (w.tick(dt)) w.res(true); else keep.push(w); }
      else if (w.fn) { if (w.fn()) w.res(true); else if (this.time >= w.end) w.res(false); else keep.push(w); }
      else if (this.time >= w.at) w.res(true); else keep.push(w);
    }
    if (epoch === this.epoch) this.pending = keep.concat(this.pending);
  }
}
