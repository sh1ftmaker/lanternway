// All sound is synthesised here: no samples. Buses: music / sfx / voice, sharing one reverb.
import { clamp, rand, lerp } from '../core/util.js';
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

const TRIM = { music: 2.6, sfx: 0.85, voice: 1.5 }; // bus trims, set by measurement so the tune is not buried under the engines

export const VOICES = {
  tamsin: { f: 205, spread: 0.22, wave: 'sawtooth', rate: 0.074, vow: [[650, 1500], [450, 2000], [380, 1100]], q: 7, g: 0.5 },
  bodkin: { f: 420, spread: 0.45, wave: 'square', rate: 0.058, vow: [[900, 2300], [700, 2700], [1100, 1900]], q: 9, g: 0.26 },
  sill: { f: 330, spread: 0.3, wave: 'sine', rate: 0.105, vow: [[500, 900], [700, 1300], [420, 1500]], q: 3, g: 0.75, fm: 2.01, wet: 0.7 },
  ummo: { f: 74, spread: 0.18, wave: 'sawtooth', rate: 0.125, vow: [[300, 700], [240, 600], [360, 820]], q: 5, g: 1.0 },
  ebb: { f: 112, spread: 0.2, wave: 'sawtooth', rate: 0.1, vow: [[420, 900], [350, 760], [500, 1050]], q: 6, g: 0.7 },
  pip: { f: 310, spread: 0.4, wave: 'sawtooth', rate: 0.06, vow: [[800, 1900], [600, 2300], [900, 1500]], q: 8, g: 0.35 },
  tatter: { f: 150, spread: 0.35, wave: 'square', rate: 0.09, vow: [[600, 1200], [480, 1700], [720, 1050]], q: 8, g: 0.4 },
  exactor: { f: 128, spread: 0.05, wave: 'square', rate: 0.085, vow: [[400, 1700], [420, 1650], [380, 1750]], q: 10, g: 0.42 },
  pell: { f: 180, spread: 0.3, wave: 'triangle', rate: 0.088, vow: [[380, 800], [600, 1000], [450, 1250]], q: 5, g: 0.95 },
  hush: { f: 48, spread: 0.1, wave: 'sine', rate: 0.2, vow: [[120, 300], [160, 380], [100, 260]], q: 2, g: 1.3, fm: 0.5, wet: 1 },
};

// Score. Everything is in 6/8: a slow sailor's lullaby that can turn into a march.
// Tune is [midi, eighths] pairs; null is a rest. Original melody.
const TUNE = [
  [69, 3], [74, 2], [76, 1], [78, 4], [76, 1], [74, 1], [71, 3], [74, 3], [69, 5], [null, 1],
  [69, 3], [74, 2], [76, 1], [78, 3], [81, 3], [79, 2], [78, 1], [76, 2], [74, 1], [76, 5], [null, 1],
  [79, 3], [78, 2], [76, 1], [78, 3], [74, 3], [76, 2], [74, 1], [71, 3], [69, 5], [null, 1],
  [67, 3], [71, 2], [74, 1], [73, 3], [76, 3], [74, 6], [null, 6],
];
const TUNE_CH = [[2, 'M'], [-1, 'm'], [7, 'M'], [9, 'M'], [2, 'M'], [-1, 'm'], [7, 'M'], [9, 's'], [7, 'M'], [2, 'M'], [4, 'm'], [9, 'M'], [7, 'M'], [9, 'M'], [2, 'M'], [2, 'M']]; // roots relative to C
const Q = { M: [0, 4, 7, 12], m: [0, 3, 7, 12], s: [0, 5, 7, 12], l: [0, 6, 7, 11], n: [0, 3, 7, 10], d: [0, 3, 6, 9], o: [0, 7, 12, 14] };
const MOODS = {
  title: { key: 0, ch: TUNE_CH, tune: 1, pad: 0.8, arp: 0.5 },
  dawn: { key: 0, ch: [[2, 'M'], [7, 'M'], [-1, 'm'], [9, 's'], [2, 'l'], [7, 'M'], [4, 'n'], [9, 'M']], pad: 1, arp: 0.8 },
  rust: { key: -2, ch: [[4, 'n'], [4, 'n'], [0, 'M'], [2, 'M'], [4, 'n'], [7, 'M'], [9, 'm'], [11, 'n']], pad: 0.8, arp: 0.9 },
  fog: { key: -4, ch: [[4, 'o'], [0, 'l'], [4, 'o'], [-3, 'm'], [0, 'l'], [2, 'o'], [4, 'o'], [11, 's']], pad: 1.2, arp: 0.35 },
  deep: { key: 1, ch: [[0, 'l'], [2, 'M'], [-3, 'n'], [7, 'M'], [0, 'l'], [4, 'n'], [5, 'l'], [7, 's']], pad: 1.2, arp: 0.6 },
  office: { key: 0, ch: [[0, 'M'], [9, 'd'], [2, 'n'], [7, 'M'], [4, 'd'], [9, 'n'], [2, 'm'], [7, 's']], pad: 0.3, arp: 1.3, stac: 1 },
  sun: { key: 3, ch: [[4, 'n'], [0, 'M'], [2, 'M'], [2, 's'], [4, 'n'], [7, 'M'], [5, 'l'], [11, 'n']], pad: 0.8, arp: 1.1 },
  nest: { key: -1, ch: [[4, 'm'], [5, 'M'], [4, 'm'], [2, 'n'], [0, 'M'], [5, 'l'], [11, 'd'], [11, 'n']], pad: 0.8, arp: 1 },
  hush: { key: -5, ch: [[4, 'o'], [4, 'd'], [5, 'l'], [4, 'o'], [1, 'd'], [4, 'o'], [0, 'l'], [11, 'd']], pad: 1.3, arp: 0.15 },
};

export class AudioEngine {
  constructor() { this.ctx = null; this.vol = { music: 0.7, sfx: 0.85, voice: 0.7 }; this.mood = 'title'; this.heat = 0; this.heatNow = 0; this.engine = null; this.muted = false; this.tuneAsked = 0; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC({ latencyHint: 'interactive' });
    this.master = c.createGain(); this.master.gain.value = 0.9;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
    this.master.connect(comp); comp.connect(c.destination);
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.connect(this.master);
    this.bus = {}; for (const b of ['music', 'sfx', 'voice']) { const g = this.bus[b] = c.createGain(); g.gain.value = this.vol[b] * TRIM[b]; g.connect(b === 'music' ? this.lp : this.master); }
    const len = c.sampleRate * 3.2, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lpv = 0; for (let i = 0; i < len; i++) { const t = i / len; lpv = lerp(lpv, Math.random() * 2 - 1, 0.55 - 0.4 * t); d[i] = lpv * (1 - t) ** 2.6; } }
    const conv = c.createConvolver(); conv.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.55; conv.connect(wet); wet.connect(this.lp); this.verb = conv;
    const nb = this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.startHum(); this.step = 0; this.bar = 0; this.next = c.currentTime + 0.1; this.tunePos = -1;
    this.timer = setInterval(() => this.schedule(), 60);
    document.addEventListener('visibilitychange', () => { document.hidden ? c.suspend() : c.resume(); });
    if (c.state === 'suspended') c.resume();
  }
  setVol(b, v) { this.vol[b] = v; if (this.ctx) this.bus[b].gain.setTargetAtTime(v * TRIM[b], this.ctx.currentTime, 0.05); }
  muffle(on) { if (this.ctx) this.lp.frequency.setTargetAtTime(on ? 500 : 20000, this.ctx.currentTime, on ? 0.08 : 0.25); }

  // ---------- primitives ----------
  out(bus, pan = 0, wet = 0) { const c = this.ctx, g = c.createGain(); const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(this.bus[bus]); if (wet) { const w = c.createGain(); w.gain.value = wet * this.vol[bus]; p.connect(w); w.connect(this.verb); } return g; }
  tone({ f = 440, f2, wave = 'sine', t = 0, a = 0.005, d = 0.3, g = 0.3, bus = 'sfx', pan = 0, wet = 0.2, lp, lp2, det = 0, fm, fmi = 0 }) {
    if (!this.ctx) return; const c = this.ctx, t0 = Math.max(c.currentTime, t || 0) , o = c.createOscillator(); o.type = wave; o.detune.value = det;
    o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(8, f2), t0 + d);
    const e = this.out(bus, pan, wet); e.gain.setValueAtTime(0.0001, t0); e.gain.linearRampToValueAtTime(g, t0 + a); e.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
    let n = o; if (lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(lp, t0); if (lp2) q.frequency.exponentialRampToValueAtTime(lp2, t0 + d); o.connect(q); n = q; }
    if (fm) { const m = c.createOscillator(), mg = c.createGain(); m.frequency.value = f * fm; mg.gain.setValueAtTime(f * fmi, t0); mg.gain.exponentialRampToValueAtTime(0.01, t0 + d); m.connect(mg); mg.connect(o.frequency); m.start(t0); m.stop(t0 + a + d + 0.05); }
    n.connect(e); o.start(t0); o.stop(t0 + a + d + 0.05);
  }
  noise({ t = 0, a = 0.003, d = 0.3, g = 0.3, type = 'lowpass', f = 1200, f2, q = 0.8, bus = 'sfx', pan = 0, wet = 0.2 }) {
    if (!this.ctx) return; const c = this.ctx, t0 = Math.max(c.currentTime, t || 0), s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const fl = c.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t0); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    const e = this.out(bus, pan, wet); e.gain.setValueAtTime(0.0001, t0); e.gain.linearRampToValueAtTime(g, t0 + a); e.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
    s.connect(fl); fl.connect(e); s.start(t0, Math.random()); s.stop(t0 + a + d + 0.05);
  }
  get now() { return this.ctx ? this.ctx.currentTime : 0; }

  startHum() { // the ship's own voice: follows speed and strain
    const c = this.ctx, g = c.createGain(); g.gain.value = 0; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160; f.Q.value = 1.2;
    const os = [41, 61.7, 82.6].map((h, i) => { const o = c.createOscillator(); o.type = i ? 'triangle' : 'sawtooth'; o.frequency.value = h; o.connect(f); o.start(); return o; });
    const n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true; const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 240; nf.Q.value = 0.5; const ng = c.createGain(); ng.gain.value = 0.1; n.connect(nf); nf.connect(ng); ng.connect(g); n.start();
    f.connect(g); g.connect(this.bus.sfx); this.engine = { g, f, os, ng, nf };
  }
  hum(level, speed) { if (!this.ctx) return; const t = this.now, e = this.engine; e.g.gain.setTargetAtTime(level * (0.034 + speed * 0.03), t, 0.2); e.f.frequency.setTargetAtTime(120 + speed * 320, t, 0.3); e.ng.gain.setTargetAtTime(0.05 + speed * 0.35, t, 0.3); e.os.forEach((o, i) => o.detune.setTargetAtTime(speed * 500 + i * 4, t, 0.4)); }

  // ---------- effects ----------
  sfx(name, o = {}) { if (!this.ctx) return; const p = o.pan || 0, t = this.now; const S = this;
    const bell = (m, g = 0.2, d = 1.6, dt = 0) => S.tone({ f: mtof(m), fm: 2.76, fmi: 1.4, d, g, wet: 0.5, pan: p, t: t + dt });
    switch (name) {
      case 'click': S.tone({ f: 620, f2: 380, d: 0.05, g: 0.12, wave: 'triangle', wet: 0 }); S.noise({ f: 3800, type: 'highpass', d: 0.02, g: 0.08, wet: 0 }); break;
      case 'hover': S.tone({ f: 880, d: 0.03, g: 0.03, wet: 0 }); break;
      case 'deny': S.tone({ f: 190, f2: 140, d: 0.1, g: 0.18, wave: 'square', lp: 700, wet: 0 }); break;
      case 'tick': S.tone({ f: 1500, d: 0.03, g: 0.06, wet: 0, wave: 'triangle' }); break;
      case 'ready': S.tone({ f: 1318, d: 0.12, g: 0.06, wet: 0.2 }); S.tone({ f: 1975, d: 0.18, g: 0.05, wet: 0.2, t: t + 0.06 }); break;
      case 'lance': { const k = o.crit ? 1 : 0.75; S.tone({ f: 880, f2: 110, d: 0.38, g: 0.3 * k, wave: 'sawtooth', lp: 5200, lp2: 400 }); S.tone({ f: 1320, f2: 220, d: 0.3, g: 0.14 * k, wave: 'square', lp: 6000, lp2: 700 }); S.tone({ f: 130, f2: 46, d: 0.35, g: 0.5 * k }); S.noise({ f: 6000, f2: 600, d: 0.28, g: 0.2 * k, type: 'bandpass' });
        if (o.crit) { bell(81, 0.16, 1.1); bell(88, 0.1, 1.2, 0.05); } break; }
      case 'hit': S.noise({ f: 2600, f2: 200, d: 0.25, g: 0.3, pan: p, wet: 0.3 }); S.tone({ f: 180, f2: 60, d: 0.2, g: 0.3, pan: p }); break;
      case 'boom': { const k = o.big || 1; S.noise({ f: 1800, f2: 70, d: 1.1 * k, g: 0.75, pan: p, wet: 0.6 }); S.tone({ f: 120, f2: 26, d: 0.9 * k, g: 0.8, pan: p, wet: 0.2 }); S.noise({ f: 5000, f2: 900, type: 'bandpass', d: 0.16, g: 0.35, pan: p }); break; }
      case 'pew': S.tone({ f: 1100, f2: 320, d: 0.14, g: 0.09, wave: 'square', lp: 2600, pan: p }); break;
      case 'windup': S.tone({ f: 160, f2: 900, d: o.d || 1, a: 0.1, g: 0.14, wave: 'sawtooth', lp: 600, lp2: 3400, pan: p }); break;
      case 'heavy': S.tone({ f: 300, f2: 70, d: 0.5, g: 0.4, wave: 'sawtooth', lp: 1800, lp2: 200, pan: p }); S.noise({ f: 900, f2: 200, d: 0.4, g: 0.3, pan: p }); break;
      case 'shield': S.tone({ f: 520, f2: 260, d: 0.3, g: 0.16, wave: 'triangle', wet: 0.4, pan: p }); S.noise({ f: 3000, type: 'bandpass', q: 3, d: 0.2, g: 0.12, pan: p }); break;
      case 'hull': S.noise({ f: 900, f2: 60, d: 0.7, g: 0.8, pan: p, wet: 0.3 }); S.tone({ f: 85, f2: 30, d: 0.55, g: 0.9 }); S.tone({ f: 233, d: 0.5, g: 0.1, wave: 'square', lp: 900, fm: 1.41, fmi: 2, pan: p }); break;
      case 'brace': S.tone({ f: 220, f2: 300, d: 0.16, g: 0.2, wave: 'triangle' }); S.noise({ f: 500, f2: 1500, d: 0.14, g: 0.16, type: 'bandpass' }); break;
      case 'held': [74, 81, 86, 90].forEach((m, i) => bell(m, 0.2 - i * 0.03, 1.8, i * 0.025)); S.tone({ f: 95, f2: 40, d: 0.4, g: 0.6 }); S.noise({ f: 7000, type: 'highpass', d: 0.3, g: 0.1, wet: 0.6 }); break;
      case 'ping': S.tone({ f: 1240, f2: 1180, d: 1.4, a: 0.01, g: 0.22, wet: 0.9, pan: p }); break;
      case 'echo': S.tone({ f: o.f || 930, d: 0.9, a: 0.02, g: 0.2, wet: 1, pan: p }); break;
      case 'scan': for (let i = 0; i < 6; i++) S.tone({ f: 700 + (i % 3) * 180, d: 0.06, g: 0.06, t: t + i * 0.08, wet: 0.3 }); break;
      case 'scanned': bell(79, 0.14, 0.8); bell(83, 0.14, 0.9, 0.09); bell(86, 0.14, 1.2, 0.18); break;
      case 'power': { const m = { engines: 50, lances: 57, shields: 62 }[o.sys] || 55; S.tone({ f: mtof(m), f2: mtof(m + 12), d: 0.35, g: 0.2, wave: 'sawtooth', lp: 400, lp2: 2400 }); S.tone({ f: mtof(m + 19), d: 0.4, g: 0.08, t: t + 0.12 }); break; }
      case 'alert': for (let i = 0; i < 3; i++) { S.tone({ f: 311, f2: 330, d: 0.42, a: 0.05, g: 0.17, wave: 'sawtooth', lp: 1300, t: t + i * 0.62, wet: 0.4 }); S.tone({ f: 466, f2: 494, d: 0.42, a: 0.05, g: 0.1, wave: 'sawtooth', lp: 1500, t: t + i * 0.62, wet: 0.4 }); } break;
      case 'hail': [76, 83, 79, 86].forEach((m, i) => S.tone({ f: mtof(m), d: 0.22, g: 0.12, wave: 'triangle', t: t + i * 0.12, wet: 0.5 })); break;
      case 'shipbell': bell(86, 0.3, 2.4); bell(98, 0.06, 1.6); break;
      case 'purr': for (let i = 0; i < 34; i++) S.noise({ f: 160, d: 0.035, g: 0.35, t: t + i * 0.043, wet: 0 }); break;
      case 'mew': S.tone({ f: 620, f2: 480, d: 0.32, a: 0.08, g: 0.14, wave: 'sawtooth', lp: 1500, lp2: 900, wet: 0.2 }); break;
      case 'hiss': S.noise({ f: 5200, type: 'bandpass', q: 0.7, d: 0.5, a: 0.05, g: 0.16, wet: 0.1 }); break;
      case 'pickup': [72, 76, 79, 84].forEach((m, i) => bell(m, 0.14, 1, i * 0.07)); break;
      case 'spirit': [74, 78, 81, 86].forEach((m, i) => S.tone({ f: mtof(m), d: 0.9, a: 0.02, g: 0.12, wave: 'triangle', t: t + i * 0.09, wet: 0.7 })); break;
      case 'fullbeam': [38, 50, 57, 62, 66, 69, 74].forEach((m, i) => S.tone({ f: mtof(m), d: 3.6, a: 0.25, g: 0.13, wave: 'sawtooth', lp: 900, lp2: 5000, det: (i % 3 - 1) * 9, wet: 0.7, pan: (i % 3 - 1) * 0.5 })); S.noise({ f: 400, f2: 6000, d: 3.2, a: 0.3, g: 0.22, type: 'bandpass', wet: 0.6 }); break;
      case 'lamp': S.tone({ f: 220, f2: 440, d: 1.2, a: 0.2, g: 0.14, wave: 'triangle', wet: 0.7 }); S.noise({ f: 800, f2: 3000, d: 1, a: 0.2, g: 0.08, type: 'bandpass', wet: 0.6 }); break;
      case 'lit': [38, 45, 50, 54, 57, 62, 66, 69, 74, 78, 81].forEach((m, i) => { S.tone({ f: mtof(m), d: 5.5, a: 0.03 + i * 0.05, g: 0.12, wave: i < 5 ? 'sawtooth' : 'triangle', lp: 700 + i * 200, lp2: 3000, wet: 0.9, pan: ((i * 7) % 5 - 2) * 0.3 }); }); S.tone({ f: 55, f2: 36, d: 2, g: 0.6 }); [86, 90, 93, 98].forEach((m, i) => bell(m, 0.12, 2.6, 0.3 + i * 0.12)); break;
      case 'jumpcharge': S.tone({ f: 60, f2: 480, d: 2.2, a: 0.4, g: 0.22, wave: 'sawtooth', lp: 300, lp2: 4000, wet: 0.5 }); S.noise({ f: 200, f2: 5000, d: 2.2, a: 0.6, g: 0.2, type: 'bandpass', wet: 0.5 }); break;
      case 'jump': S.tone({ f: 900, f2: 40, d: 1.6, g: 0.4, wave: 'sawtooth', lp: 7000, lp2: 200, wet: 0.8 }); S.noise({ f: 9000, f2: 200, d: 2.4, g: 0.5, wet: 0.9 }); S.tone({ f: 80, f2: 24, d: 1.8, g: 0.9 }); break;
      case 'arrive': S.noise({ f: 300, f2: 6000, d: 0.5, a: 0.4, g: 0.3 }); S.tone({ f: 200, f2: 50, d: 0.9, g: 0.6, t: t + 0.45 }); S.noise({ f: 4000, f2: 120, d: 1.4, g: 0.4, t: t + 0.45, wet: 0.8 }); break;
      case 'whale': { const b = o.f || 150; S.tone({ f: b, f2: b * rand(1.3, 1.7), d: 2.4, a: 0.5, g: 0.3, wet: 1, pan: p, fm: 1.005, fmi: 0.02 }); S.tone({ f: b * 2.02, f2: b * 1.4, d: 2.6, a: 0.9, g: 0.12, wet: 1, pan: p, t: t + 0.4 }); break; }
      case 'lampkey': { const m = [62, 66, 69, 74][o.i || 0] - (o.low ? 12 : 0); S.tone({ f: mtof(m), d: 0.95, a: 0.03, g: 0.3, wave: 'triangle', wet: 0.8 }); S.tone({ f: mtof(m + 12), d: 0.7, a: 0.03, g: 0.1, wet: 0.8 }); if (o.low) S.tone({ f: mtof(m - 12), d: 1.2, a: 0.08, g: 0.25, wet: 0.9 }); break; }
      case 'wrong': S.tone({ f: 110, f2: 82, d: 0.7, a: 0.04, g: 0.3, wave: 'sawtooth', lp: 500, wet: 0.6 }); break;
      case 'stamp': S.noise({ f: 700, f2: 90, d: 0.14, g: 0.7, wet: 0.3 }); S.tone({ f: 95, f2: 50, d: 0.12, g: 0.7 }); break;
      case 'flare': S.noise({ f: 120, f2: 1400, d: 3.6, a: 1.2, g: 0.65, wet: 0.5 }); S.tone({ f: 38, f2: 64, d: 3.4, a: 0.9, g: 0.5 }); break;
      case 'crack': S.noise({ f: 6500, type: 'highpass', d: 0.09, g: 0.4 }); for (let i = 0; i < 5; i++) S.tone({ f: rand(2400, 5200), d: 0.08, g: 0.07, t: t + 0.03 + i * 0.03 }); break;
      case 'spark': S.noise({ f: 5000, type: 'highpass', d: 0.06, g: 0.16, pan: p }); S.noise({ f: 6000, type: 'highpass', d: 0.05, g: 0.12, pan: p, t: t + 0.08 }); break;
      case 'steam': S.noise({ f: 3400, f2: 1200, type: 'bandpass', q: 0.6, d: 0.9, a: 0.04, g: 0.12, pan: p }); break;
      case 'hushbreath': S.noise({ f: 90, f2: 220, d: 3, a: 1.4, g: 0.6, wet: 1 }); S.tone({ f: 34, f2: 29, d: 3.5, a: 1, g: 0.5, wet: 0.6 }); break;
      case 'choice': S.tone({ f: 587, d: 0.15, g: 0.1, wave: 'triangle' }); S.tone({ f: 880, d: 0.25, g: 0.08, wave: 'triangle', t: t + 0.07 }); break;
      case 'lampscore': bell(74 + (o.i || 0) * 4, 0.25, 1.8); S.noise({ f: 2000, f2: 5000, d: 0.3, g: 0.07, type: 'bandpass' }); break;
      default: console.warn('no sfx', name);
    }
  }
  // Wordless chatter, one blip per syllable or so, with the rhythm of the actual sentence.
  babble(who, text) {
    if (!this.ctx || !VOICES[who]) return; const v = VOICES[who], c = this.ctx; let t = this.now + 0.03; const words = text.split(/\s+/); let n = 0; const ask = /\?/.test(text), shout = /!/.test(text) ? 1.12 : 1;
    for (const w of words) {
      const syl = clamp(Math.round(w.replace(/[^a-z]/gi, '').length / 2.6), 1, 4);
      for (let i = 0; i < syl && n < 34; i++, n++) {
        const last = n / (words.length * 1.7), f = v.f * shout * (1 + (Math.random() - 0.5) * v.spread) * (ask ? 1 + 0.25 * last : 1.06 - 0.14 * last), d = v.rate * rand(0.9, 1.25);
        const o = c.createOscillator(); o.type = v.wave; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * rand(0.88, 1.12), t + d);
        const e = this.out('voice', 0, v.wet || 0.08), vw = v.vow[(Math.random() * v.vow.length) | 0];
        e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(v.g * 0.42, t + d * 0.25); e.gain.linearRampToValueAtTime(0.0001, t + d * 1.05);
        vw.forEach((F, k) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = F * rand(0.92, 1.08); b.Q.value = v.q * 0.5; const g = c.createGain(); g.gain.value = k ? 0.8 : 1.6; o.connect(b); b.connect(g); g.connect(e); });
        if (v.fm) { const m = c.createOscillator(), mg = c.createGain(); m.frequency.value = f * v.fm; mg.gain.value = f * 0.4; m.connect(mg); mg.connect(o.frequency); m.start(t); m.stop(t + d * 1.1); const dry = c.createGain(); dry.gain.value = 0.5; o.connect(dry); dry.connect(e); }
        o.start(t); o.stop(t + d * 1.1); t += d;
      }
      t += v.rate * 0.35; if (/[.!?…,;:—]$/.test(w)) t += v.rate * (/[,;:]$/.test(w) ? 1.2 : 2.6);
      if (n >= 34) break;
    }
  }

  // ---------- score ----------
  setMood(m) { if (this.mood !== m) { this.mood = m; this.bar = 0; this.tunePos = -1; } }
  playTune() { this.tuneAsked = 1; }
  schedule() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.next < this.now - 0.5) this.next = this.now + 0.05;
    while (this.next < this.now + 0.28) {
      if (this.step === 0) { this.heatNow = lerp(this.heatNow, this.heat, 0.65); if (Math.abs(this.heatNow - this.heat) < 0.06) this.heatNow = this.heat; }
      const eighth = lerp(0.35, 0.232, clamp(this.heatNow * 1.15)); this.playStep(this.next, this.step, eighth);
      this.next += eighth; if (++this.step === 6) { this.step = 0; this.bar++; }
    }
  }
  playStep(t, s, e) {
    const M = MOODS[this.mood] || MOODS.dawn, H = this.heatNow; let ch = M.ch, bar = this.bar;
    if (s === 0 && this.tuneAsked && this.tunePos < 0) { this.tunePos = 0; this.tuneAsked = 0; this.tuneBar = this.bar; this.tuneNext = 0; this.tuneLeft = 0; }
    const tuning = this.tunePos >= 0 || (M.tune && ((bar / 16) | 0) % 2 === 0);
    if (M.tune && s === 0 && bar % 32 === 0 && this.tunePos < 0) { this.tunePos = 0; this.tuneBar = bar; this.tuneLeft = 0; }
    if (this.tunePos >= 0) { ch = TUNE_CH; bar = this.bar - this.tuneBar; }
    const key = this.tunePos >= 0 && !M.tune ? 0 : M.key, [root, q] = ch[bar % ch.length], notes = Q[q].map((n) => 48 + key + root + n), bass = 36 + key + (root > 6 ? root - 12 : root);
    const m = (o) => this.tone({ bus: 'music', ...o, t });
    if (s === 0 && M.pad) notes.forEach((n, i) => { for (const det of [-7, 6]) m({ f: mtof(n + (i === 3 ? 0 : 0)), wave: 'sawtooth', det, a: 0.5, d: e * 6 * 1.35, g: 0.034 * M.pad * (1 - H * 0.35), lp: 420 + H * 500 + (i * 90), lp2: 260 + H * 300, wet: 0.5, pan: (i - 1.5) * 0.4 }); });
    if (s === 0 || (s === 3 && H > 0.3)) m({ f: mtof(bass + (s === 3 && bar % 2 ? 7 : 0)), wave: 'triangle', a: 0.02, d: e * (H > 0.3 ? 2.2 : 5), g: 0.2, wet: 0.1 });
    if (H > 0.5 && s !== 0 && s !== 3) m({ f: mtof(bass + 12), wave: 'sawtooth', d: 0.11, g: 0.07 * H, lp: 700, wet: 0.05 });
    // plucked figure
    const pat = [0, 2, 1, 3, 2, 1], arpOn = M.arp * (tuning && this.tunePos >= 0 ? 0.7 : 1);
    if (arpOn > 0.3 || s % 3 === 0) { const n = notes[pat[(s + bar * (M.stac ? 1 : 0)) % 6]] + 12; m({ f: mtof(n), wave: 'triangle', d: M.stac ? 0.14 : 0.55, g: 0.055 * Math.min(1.2, arpOn + H * 0.4), wet: M.stac ? 0.15 : 0.6, pan: ((s % 3) - 1) * 0.5 }); if (M.stac && s % 2 === 0) m({ f: mtof(n + 12), wave: 'square', d: 0.05, g: 0.02, lp: 2500, wet: 0.1 }); }
    // war drums
    if (H > 0.22) { const h = clamp((H - 0.2) * 1.4);
      if (s === 0 || (s === 3 && H > 0.4) || (H > 0.8 && s === 5 && bar % 2)) { m({ f: 118, f2: 42, d: 0.26, g: 0.5 * h, wet: 0.15 }); this.noise({ t, bus: 'music', f: 260, d: 0.09, g: 0.25 * h, wet: 0.2 }); }
      if (s === 2 || s === 5 || H > 0.7) this.noise({ t, bus: 'music', type: 'highpass', f: 6500, d: 0.035, g: (s % 3 === 2 ? 0.06 : 0.03) * h, wet: 0.05 });
      if (s === 3 && H > 0.45) this.noise({ t, bus: 'music', type: 'bandpass', f: 1700, d: 0.12, g: 0.15 * h, wet: 0.3 });
      if (H > 0.6 && s === 0 && bar % 2 === 0) for (const n of [notes[0], notes[2]]) m({ f: mtof(n), wave: 'sawtooth', a: 0.05, d: e * 4.5, g: 0.07 * h, lp: 300, lp2: 1900, wet: 0.4 }); }
    // the tune itself
    if (this.tunePos >= 0) { if (this.tuneLeft <= 0) { const nt = TUNE[this.tunePos++]; if (!nt) { this.tunePos = -1; return; } this.tuneLeft = nt[1]; if (nt[0]) { const f = mtof(nt[0] + (M.tune ? M.key : 0)); m({ f, wave: 'triangle', a: 0.03, d: e * nt[1] * 1.15, g: 0.15, wet: 0.7 }); m({ f: f * 2, wave: 'sine', a: 0.01, d: e * nt[1] * 0.8, g: 0.035, wet: 0.8 }); m({ f, wave: 'sawtooth', det: 5, a: 0.08, d: e * nt[1], g: 0.03, lp: 1200, wet: 0.6 }); } } this.tuneLeft--; }
  }
}
export const audio = new AudioEngine();
