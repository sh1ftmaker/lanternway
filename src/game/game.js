// Game: owns the ship, the orders, the fight, the talk. Missions drive it through a small vocabulary.
import * as THREE from 'three';
import { clamp, damp, rand, pick, lerp } from '../core/util.js';
import { Director } from '../core/director.js';
import { save } from '../core/save.js';
import { audio } from '../audio/audio.js';
import { Ship, MODES } from './ship.js';
import { Foe, Rock, Thing } from './foes.js';
import { CRISES } from './crises.js';
import * as M from '../space/models.js';
import { disposeTree } from '../core/kit.js';
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
export const NAMES = { tamsin: 'Tamsin Roe · Helm', bodkin: 'Bodkin · Gunnery', sill: 'Professor Sill · Science', ummo: 'Ummo · Engines', ebb: 'Harbourmaster Ebb', pip: 'Pip, a Magpie', tatter: 'Mother Tatter', exactor: 'The Exactor, Tithe Office', pell: 'Captain Pell, Ample Margin', hush: 'The Hush' };

export class Game {
  constructor({ world, fx, bridge, input, hud }) {
    Object.assign(this, { world, fx, bridge, input, hud }); this.dir = new Director(); this.ship = new Ship(); this.things = []; this.enemies = []; this.bolts = []; this.extras = []; this.time = 0; this.scale = 1; this.hitstop = 0; this.running = false; this.view = 'bridge'; this.stats = {}; this.shakeK = 1; this.resetState();
  }
  get mode() { return MODES[save.s.mode] || MODES.steady; }
  resetState() { this.alert = false; this.helm = null; this.target = null; this.scan = null; this.scanP = 0; this.ctx = null; this.phase = 0; this.heavyCd = 0; this.heavyBusy = 0; this.ceasefire = false; this.beaming = 0; this.crisis = null; this.crisisAt = Infinity; this.crisisOn = false; this.usedCrises = new Set(); this.allow = { steer: true, fire: true, brace: true, scan: true, power: true, beam: true }; this.shade = 1; this.markers = []; this.slow = 1; this.slowTo = 1; this.stats = { shots: 0, dead: 0, held: 0, heavies: 0, foes: 0, hurt: 0, t: 0, streak: 0, best: 0, by: {} }; this.flags = {}; this.onScan = null; this.noDeath = false; this.speaking = null; this.queue = []; this.powerCut = 0; this.pingFn = null; this.onBeam = null; this.banked = 0; this.record = false; this.lens = 0; this.podList = []; this.keep = {}; this.manualUntil = 0; this.ease = 1; }
  clear() { this.dir.reset(); for (const t of this.things) if (!t.gone) t.remove(); for (const b of this.bolts) b.mesh.removeFromParent(); for (const e of this.extras) disposeTree(e); for (const b of this.fx.beams) { b.hold = false; b.live = false; b.gr.visible = false; } this.things = []; this.enemies = []; this.bolts = []; this.extras = []; this.world.clearPlanets(); this.bridge.closeComm(); this.hud.clear(); this.bridge.cracks = 0; this.bridge.powerTo = 1; this.lampBeam = null; this.world.tunMat.uniforms.amt.value = 0; this.view = 'bridge'; this.cine = null; this.bridge.crew.sill.setMood('#59d8d0'); this.resetState(); }
  // Shots still in the air when a fight ends must not land in the middle of the talking.
  clearBolts() { for (const b of this.bolts) b.mesh.removeFromParent(); this.bolts = []; this.heavyBusy = 0; }
  pan(p) { this.ship.toLocal(p, _v); return clamp(_v.x / (Math.abs(_v.z) + Math.abs(_v.x) + 1)); }
  add(o) { this.world.scene.add(o); this.extras.push(o); return o; }

  // ---------- vocabulary for missions ----------
  wait(s) { return this.dir.wait(s); } until(f, t) { return this.dir.until(f, t); } each(f) { return this.dir.each(f); }
  // Speech queues up so the bridge never talks over itself. Resolves when the line has had time to be read.
  say(who, text, o = {}) { return this.dir.guard(new Promise((res) => { this.queue.push({ who, text, o, res }); })); }
  // A remark that is only worth making if nobody else is talking.
  quip(who, lines, chance = 1) { if (this.queue.length || this.speaking || Math.random() > chance || this.time < (this.quipAt || 0)) return; this.quipAt = this.time + 5; this.queue.push({ who, text: Array.isArray(lines) ? pick(lines) : lines, o: { quick: true }, res: () => {} }); }
  hush() { for (const q of this.queue) q.res(); this.queue = []; if (this.speaking) this.speaking.t = 0; }
  skipLine() { if (this.speaking && this.speaking.age > 0.25) { this.speaking.t = 0; return true; } return false; }
  choose(prompt, options, o) { audio.sfx('choice'); return this.dir.guard(this.hud.choose(prompt, options, o)); }
  goal(text, sub) { this.hud.goal(text, sub); }
  call(who, bg, bad) { audio.sfx('hail'); this.bridge.openComm(who, bg, bad); return this.wait(0.7); }
  endCall() { this.bridge.closeComm(); return this.wait(0.3); }
  setAlert(on) { if (on && !this.alert) { audio.sfx('alert'); this.bridge.cat.scare(); } this.alert = on; if (!on) this.clearBolts(); this.hud.alert(on); audio.heat = on ? 0.8 : 0; }
  button(label, icon, fn, o = {}) { this.ctx = label ? { label, icon, fn, ...o } : null; this.hud.context(this.ctx); }
  spawn(kind, pos, o) { return new Foe(this, kind, pos, o); }
  rock(pos, r, o) { return new Rock(this, pos, r, o); }
  thing(mesh, o) { return new Thing(this, mesh, o); }
  wave(list, dist = 420) { return list.map((k, i) => { const a = (i - (list.length - 1) / 2) * 0.34; const f = this.spawn(k, this.ship.ahead(dist, Math.sin(a) * dist, rand(0, 70))); this.fx.ring(f.pos, 50, 0.6, k === 'hushling' ? '#8a7aff' : '#7dffe0'); return f; }); }
  cleared() { return this.until(() => !this.enemies.some((e) => !e.dead && !e.flee)); }
  beacon(pos, seed = 1) { const m = M.beacon(seed); const t = this.thing(m, { name: 'Dead beacon', r: 48, pos }); t.isBeacon = true; t.lit = 0; t.solid = true; t.lampAt = () => _w.copy(m.position).add({ x: 0, y: 45.5 * m.scale.y, z: 0 }).clone(); t.update2 = (dt) => { const u = m.userData; u.halo.material.opacity = t.lit; u.core.visible = t.lit > 0.02; u.bm.uniforms.a.value = t.lit; u.beams.rotation.y += dt * 0.5; }; return t; }

  // Hold the great lamp on a beacon until it catches. The warmest thing in the game.
  async lightBeacon(b, { range = 330, secs = 3.6, line } = {}) {
    this.helm = b.lampAt(); this.markers = [{ pos: b.pos, label: 'Beacon' }]; this.goal('Bring her in close to the beacon'); this.ship.throttle = Math.max(1, this.ship.throttle); await this.until(() => b.dist < range); this.markers = [{ pos: b.lampAt() }]; let armed = false, holding = true; this.each(() => { if (holding) this.ship.throttle = b.dist > range * 0.72 ? 0.3 : 0; return !holding; }); this.goal('Light the lamp'); this.button('Light the lamp', 'lamp', () => { armed = true; }, { pulse: true }); await this.until(() => armed); this.button(null); this.setAlert(false); audio.sfx('lamp');
    this.lampBeam = this.fx.beam(() => this.muzzle(0), () => b.lampAt(), { r: 2.2, color: '#ffb648', core: '#fff0cc', k: 2.4, hold: true }); this.goal('Hold her steady'); let p = 0;
    await this.each((dt) => { const ok = this.ship.angleTo(b.lampAt()) < 0.5; p = clamp(p + (ok ? dt : -dt * 0.5) / secs); b.lit = p * 0.35; this.hud.progress(p, ok ? 'The wick is catching' : 'Keep her nose on the beacon'); return p >= 1; });
    holding = false; this.markers = []; this.hud.progress(null); this.fx.endBeam(this.lampBeam); this.lampBeam = null; audio.sfx('lit'); audio.playTune(); b.name = 'Beacon'; this.world.boom(b.lampAt(), '#ffd08a', 6000); this.fx.ring(b.lampAt(), 420, 2.2, '#ffd08a'); this.fx.burst(b.lampAt(), 90, 90, ['#ffd08a', '#fff4d8', '#ffb050'], 5, 2.6, null, 2.4); this.bridge.flash('#ffd9a0', 90); this.goal(null);
    this.ship.focus = null; this.ship.throttle = 0; this.cinematic(b); const t0 = this.dir.time; await this.each((dt) => { b.lit = Math.min(1, b.lit + dt * 0.7); return this.dir.time - t0 > 6.4; }); this.cinematic(null); this.helm = null; this.ship.throttle = 0.08; if (line) await this.say(...line);
  }
  cinematic(b) { this.cine = b ? { b, t: 0 } : null; this.hud.letterbox(!!b); }

  // ---------- orders ----------
  order(k) {
    if (!this.running) return; const a = this.allow;
    if (this.hud.choosing) { if (/^[1-4]$/.test(k)) this.hud.pickChoice(+k - 1); return; } if (this.hud.lampKeys && /^[1-4]$/.test(k)) return this.hud.pressLamp(+k - 1);
    if (k === ' ' || k === 'fire') a.fire && this.fire(); else if (k === 'shift' || k === 'f' || k === 'brace') a.brace && this.brace(); else if (k === 'e' || k === 'scan') a.scan && this.startScan(); else if (k === 'q' || k === 'context') this.ctx && this.ctx.fn(); else if (k === 'r' || k === 'beam') a.beam && this.fullBeam();
    else if (k === '1') a.power && this.power('engines'); else if (k === '2') a.power && this.power('lances'); else if (k === '3') a.power && this.power('shields'); else if (k === 'tab') this.cycle(); else if (k === 'enter') this.skipLine(); else if (k === 'c') this.toggleView();
  }
  toggleView() { this.view = this.view === 'bridge' ? 'chase' : 'bridge'; audio.sfx('click'); }
  power(sys) { const s = this.ship; s.focus = s.focus === sys ? null : sys; audio.sfx('power', { sys: s.focus || 'x' }); this.bridge.crew.ummo.hop = 1; this.hud.pulsePower(); this.lastPower = sys; this.quip('ummo', s.focus ? { engines: ['Engines. Yes.', 'Go fast now.', 'Hold on to things.'], lances: ['Lances. Hot.', 'Feeding the lamp.', 'Good and bright.'], shields: ['Shields. Thick.', 'Be like rock.', 'Now we are a wall.'] }[sys] : ['Even keel.', 'All the same. Good.'], 0.4); }
  targets() { return this.things.filter((t) => t.isTarget && !t.dead && t.rel.z < 0 && t.dist < 620); }
  aimAngle(t) { return Math.atan2(Math.hypot(t.rel.x, t.rel.y), -t.rel.z); }
  pickTarget() { const L = this.targets(); if (this.time < this.manualUntil && L.includes(this.target) && this.aimAngle(this.target) < 0.8) return; let best = null, bs = 1e9; for (const t of L) { const a = this.aimAngle(t); if (a > 0.8) continue; const s = a + t.dist / 1500 - (t === this.target ? 0.22 : 0) - (t.hostile ? 0.1 : 0) - (t.prio || 0); if (s < bs) { bs = s; best = t; } } if (best !== this.target) { this.target = best; if (best) this.phase = 0; } }
  cycle() { const L = this.targets().filter((t) => this.aimAngle(t) < 0.8).sort((a, b) => a.rel.x - b.rel.x); if (!L.length) return; this.target = L[(L.indexOf(this.target) + 1) % L.length]; this.manualUntil = this.time + 7; this.phase = 0; audio.sfx('tick'); }
  muzzle(i) { const s = this.ship; return _w.set(i * 5, this.view === 'chase' ? 0 : -5.5, -9).applyQuaternion(s.quat).add(s.pos).clone(); }
  get period() { return 0.92; } get mark() { return 0.72; }
  // How well was that called? 1 is dead on the mark, 0 is a glance.
  markQuality() { const d = Math.abs(this.phase - this.mark) * this.period, w = 0.085 * this.mode.window * (this.ship.refits.has('lens') ? 1.4 : 1); return d < w ? 1 : d < w * 2.3 ? 0.5 : 0; }
  fire() {
    const s = this.ship, t = this.target; if (this.beaming > 0) return; if (s.lanceLock > 0) { audio.sfx('deny'); this.quip('bodkin', 'Still cooling! Still very much cooling!'); return; }
    if (!t || t.dead) { audio.sfx('deny'); this.quip('bodkin', ['Nothing in front of us, Captain.', 'At what? With respect. At what?'], 0.7); return; } if (s.charge < 1) { audio.sfx('deny'); this.hud.nudge('fire'); return; }
    const q = this.markQuality(), crit = q === 1; s.charge = 0; this.stats.shots++; this.hud.press('fire'); let dmg = (crit ? 54 : q ? 30 : 15) * s.f.dmg * (t.scanned ? 1.25 : 1) * (s.reveal > 0 ? 1.4 : 1); if (s.hot > 0) { dmg *= 3; s.hot = 0; s.lanceLock = 5; }
    const end = t.pos.clone(), live = () => (t.gone ? end : end.copy(t.pos)); for (const i of [-1, 1]) this.fx.beam(() => this.muzzle(i), live, { r: crit ? 1.5 : 0.8, d: crit ? 0.42 : 0.26, color: crit ? '#ffb030' : '#ff8a4a', k: crit ? 4 : 2.6 }); this.world.boom(this.muzzle(0), '#ffc070', 160); this.bridge.flash('#ffc070', crit ? 16 : 8);
    audio.sfx('lance', { crit }); audio.sfx('hit', { pan: this.pan(t.pos) }); this.fx.burst(t.pos, crit ? 26 : 10, 30, ['#ffd27a', '#fff3d0', '#ff8a3c'], 3, 0.7, t.vel, 2.4); this.hud.callout(t, crit ? 'Dead on!' : q ? 'Good' : 'Glancing', crit ? 2 : q);
    if (crit) { this.stats.dead++; this.stats.streak++; this.stats.best = Math.max(this.stats.best, this.stats.streak); this.hitstop = 0.055; this.bridge.jolt(0, 0.25, 0.5); this.cheer(8 + Math.min(4, this.stats.streak * 0.7)); this.fx.ring(t.pos, t.r * 3, 0.4, '#ffd27a'); this.quip('bodkin', ['Dead on! Ha! I mean: hit, Captain.', 'Oh, that was *tidy*.', 'Textbook. I wrote the textbook.', 'I felt that one in my crest.'], 0.3); if (s.refits.has('prism')) { const o = this.enemies.find((e) => e !== t && !e.dead && e.pos.distanceTo(t.pos) < 260); if (o) { const a = t.pos.clone(); this.fx.beam(() => a, () => o.pos, { r: 0.8, d: 0.35, color: '#7de8d6', k: 3 }); o.hit(dmg * 0.6, {}); } } } else { if (!q) this.stats.streak = 0; this.cheer(q ? 4 : 1); this.bridge.jolt(0, 0.1, 0.25); }
    t.hit(dmg, { crit, q });
  }
  brace() { const s = this.ship; if (s.braceCd > 0) return; const knees = s.refits.has('knees'); s.braceT = 0; s.braceCd = knees ? 0.65 : 0.95; audio.sfx('brace'); this.hud.press('brace'); this.bridge.state.lurch += 8; this.bridge.kickV.y -= 0.5; }
  get braceWin() { return 0.34 * this.mode.window * (this.ship.refits.has('knees') ? 1.35 : 1); }
  startScan() {
    if (this.scan) return; const c = this.things.filter((t) => t.scan && !t.scanned && !t.dead && t.rel.z < 0 && t.dist < (t.scanRange || 900) && this.aimAngle(t) < 0.75).sort((a, b) => (a.prio || 0) !== (b.prio || 0) ? (b.prio || 0) - (a.prio || 0) : this.aimAngle(a) - this.aimAngle(b)); this.hud.press('scan'); this.bridge.crew.sill.hop = 1;
    if (this.pingFn) { this.pingFn(); return; } const t = c[0] || this.enemies.find((e) => !e.dead && !e.scanned && e.rel.z < 0 && this.aimAngle(e) < 0.7); if (!t) { audio.sfx('deny'); this.quip('sill', 'I see nothing that wishes to be known.', 0.6); return; } this.scan = { t, p: 0 }; audio.sfx('scan');
  }
  cheer(n) { const s = this.ship; if (!this.allow.beam) return; const was = s.spirit; s.spirit = clamp(s.spirit + n * (s.refits.has('cocoa') ? 1.35 : 1), 0, 100); if (was < 100 && s.spirit >= 100) { audio.sfx('spirit'); if (!save.data.seenBeam && this.enemies.length && !this.crisis) { save.data.seenBeam = true; this.slowTo = 0.22; this.hush(); this.say('ummo', 'Spirit is full. Press *Full beam*, Captain, and sweep it across them.', { quick: true }); this.dir.wait(0.9).then(() => { if (!this.crisis && !this.over) this.slowTo = 1; }); return; } this.quip('ummo', ['Lamp is full. Lamp wants OUT.', 'Big light ready.']); } }
  fullBeam() {
    const s = this.ship; if (s.spirit < 100 || this.beaming > 0) { audio.sfx('deny'); return; } s.spirit = 0; this.beaming = 3.6; if (!this.crisis) this.slowTo = 1; save.data.seenBeam = true; audio.sfx('fullbeam'); this.hud.banner('Full beam!'); this.hush(); this.quip('tamsin', 'Sweep her across them, Captain!'); s.shield = Math.min(s.shieldMax, s.shield + 40); this.stats.beams = (this.stats.beams || 0) + 1;
    this.bigBeam = this.fx.beam(() => this.muzzle(0), () => s.ahead(620), { r: 58, color: '#ff9a30', core: '#ff9a2a', k: 1.35, hold: true });
  }

  // ---------- incoming ----------
  shootLight(from, dmg) { const s = this.ship, dodge = clamp(0.12 + s.speed / 260 + Math.abs(s.yawV) * 0.35, 0, 0.72), miss = Math.random() < dodge, m = new THREE.Mesh(BOLT, from.S?.dark ? BOLT_D : BOLT_L); m.scale.set(0.5, 0.5, 5); this.world.scene.add(m); const off = miss ? new THREE.Vector3(rand(-1, 1), rand(-1, 1), 0).normalize().multiplyScalar(rand(20, 36)) : new THREE.Vector3(rand(-3, 3), rand(-3, 1), 0); this.bolts.push({ mesh: m, a: from.pos.clone(), off, t: 0, d: 0.75, dmg, miss, from }); audio.sfx('pew', { pan: this.pan(from.pos) }); }
  askHeavy(from, force) { if (!force && (this.heavyCd > 0 || this.heavyBusy > 0 || this.crisis || this.beaming > 0)) return false; this.heavyBusy++; const wind = 0.95; audio.sfx('windup', { d: wind, pan: this.pan(from.pos) }); from.winding = this.dir.time + wind; this.stats.heavies++; const glow = from.shot ? from.shot() : M_glow(from.S?.dark ? '#a08aff' : '#ff6a3a'); this.world.scene.add(glow); this.bolts.push({ charge: true, mesh: glow, from, t: 0, d: wind, dmg: from.heavyDmg || 44 }); return true; }
  hurt(amt, dirLocal, { heavy, pierce, bump } = {}) {
    const s = this.ship; if (!this.running || this.over) return; amt *= this.mode.taken * s.f.taken * this.ease; const why = heavy ? 'heavy' : bump ? 'bump' : pierce ? 'burn' : 'light'; this.stats.by[why] = (this.stats.by[why] || 0) + amt; s.sinceHit = 0; let toHull = pierce ? amt : 0; if (!pierce) { const a = Math.min(s.shield, amt); s.shield -= a; toHull = amt - a; if (a > 0) { this.fx.shieldHit(dirLocal, '#5fe0cf'); audio.sfx('shield', { pan: dirLocal.x }); } } const k = clamp(amt / 26, 0.18, 1.6); this.bridge.jolt(-dirLocal.x * 0.9, rand(-0.3, 0.3) * k, k);
    if (toHull > 0.5) { s.hull -= toHull; this.stats.hurt += toHull; audio.sfx('hull', { pan: dirLocal.x }); const st = pick(['tamsin', 'bodkin', 'sill', 'ummo']); this.bridge.sparks(this.bridge.station(st), 14 + toHull); audio.sfx('spark', { pan: dirLocal.x }); this.bridge.flicker = 0.35; this.hud.hurt(clamp(toHull / 24, 0.25, 1)); const fr = s.hull / s.hullMax, c = fr < 0.22 ? 3 : fr < 0.45 ? 2 : fr < 0.7 ? 1 : 0; if (c > this.bridge.cracks) audio.sfx('crack'); this.bridge.cracks = c; if (toHull > 9) this.quip('ummo', ['Ow. Ship says ow.', 'Hull. Hurting.', 'I am holding this wall.', 'That was a good plank.'], 0.5); if (s.hull <= 0) { if (this.noDeath) s.hull = 1; else this.lose(); } }
  }
  lose() { if (this.over) return; this.over = 'lost'; this.dir.reset(); this.queue = []; this.speaking = null; this.ceasefire = true; this.crisisOn = false; this.onBeam = null; this.hud.clear(); s_hull(this.ship); this.onLost?.(); }
  onFoeDown(e) { this.stats.foes++; this.cheer(e.kind === 'cutter' ? 12 : 4); if (e === this.target) this.target = null; }
  pods(pos, vel, n) { for (let i = 0; i < n; i++) { const m = M.mirrorPod(); m.position.copy(pos); const v = _v.set(rand(-1, 1), rand(0.2, 1), rand(-1, 1)).normalize().multiplyScalar(26).add(vel || _w.set(0, 0, 0)).clone(); this.add(m); m.userData.v = v; m.userData.t = 0; m.scale.setScalar(1.3); (this.podList ||= []).push(m); } this.quip('bodkin', ['Pod away. Nobody hurt. Oh, good.', 'They bailed out. They always bail out.'], 0.18); }

  // ---------- crises ----------
  async runCrisis() { const L = CRISES.filter((c) => !this.usedCrises.has(c.id) && (!c.when || c.when(this))); if (!L.length) { this.crisisAt = Infinity; return; } const c = pick(L); this.usedCrises.add(c.id); this.crisis = c; this.slowTo = 0.12; audio.muffle(true); this.bridge.crew[c.who] && (this.bridge.crew[c.who].attend = true); audio.babble(c.who, c.text); this.bridge.crew[c.who]?.speak(2); const i = await this.choose({ who: c.who, text: c.text }, c.options.map((o, i) => ({ text: o.text, note: o.note + (i ? ' · if you say nothing' : '') })), { timer: 14 }); this.slowTo = 1; audio.muffle(false); if (this.bridge.crew[c.who]) this.bridge.crew[c.who].attend = false; const o = c.options[i]; const line = o.run(this); this.crisis = null; this.stats.calls = (this.stats.calls || 0) + 1; this.crisisAt = this.time + rand(20, 30); if (line) this.say(line[0], line[1], { quick: true }); }

  // ---------- frame ----------
  update(raw) {
    this.slow = damp(this.slow, this.slowTo, 9, raw); if (this.hitstop > 0) { this.hitstop -= raw; raw *= 0.06; } const dt = raw * this.slow * this.scale; this.time += dt; this.stats.t += dt; this.dt = dt; const s = this.ship;
    this.input.update(save.s.invert); this.speech(raw * this.scale); this.dir.update(dt); if (!this.allow.steer) { this.input.steer.x = this.input.steer.y = 0; this.input.steer.active = false; }
    if (this.cine) { this.input.steer.x = this.input.steer.y = 0; } s.update(dt, this.input.steer, this.lookout(), save.s.assist || this.cine);
    for (const t of this.things) if (!t.gone) { t.update(dt); t.update2?.(dt); } this.things = this.things.filter((t) => !t.gone); this.enemies = this.enemies.filter((e) => !e.gone); for (const m of (this.podList || [])) { m.position.addScaledVector(m.userData.v, dt); m.rotation.y += dt; m.userData.t += dt; } if (this.podList?.length && this.podList[0].userData.t > 14) disposeTree(this.podList.shift());
    this.pickTarget(); const prev = this.phase; if (this.target && s.charge >= 1) { this.phase += dt / this.period; if (prev < this.mark && this.phase >= this.mark) audio.sfx('tick'); if (this.phase >= 1) this.phase -= 1; } else this.phase = 0; if (s.charge >= 1 && !this.wasReady) audio.sfx('ready'); this.wasReady = s.charge >= 1;
    this.collide(dt); this.updateBolts(dt); this.heavyCd = Math.max(0, this.heavyCd - dt);
    if (this.scan) { const c = this.scan, bad = c.t.dead || c.t.rel.z > 0 || this.aimAngle(c.t) > 0.95; if (bad) { this.scan = null; this.quip('sill', 'I have lost its thread.'); } else { c.p += dt / (s.refits.has('echo') ? 1.1 : 2.2); this.scanP = c.p; if (c.p >= 1) { c.t.scanned = true; this.scan = null; this.scanP = 0; audio.sfx('scanned'); this.cheer(9); const h = c.t.scan; if (typeof h === 'function') h(c.t); else this.say('sill', typeof h === 'string' ? h : pick(['Its plating is thin beneath the left wing. Strike there.', 'It is mostly glue and bravado, Captain.', 'Found it. A seam. It hums when nervous.']), { quick: true }); } } }
    if (this.beaming > 0) { this.beaming -= dt; this.bridge.shake = Math.max(this.bridge.shake, 0.22); this.bridge.flash('#ffc870', 10); for (const e of [...this.things]) if (e.isTarget && !e.dead && e.rel.z < 0 && this.aimAngle(e) < 0.13 + e.r / Math.max(60, e.dist)) { e.hit(76 * dt * (e.beamMul || 1), { beam: true }); if (Math.random() < 0.4) this.fx.burst(e.pos, 2, 40, ['#fff3d0', '#ffd27a'], 4, 0.5, e.vel, 3); } this.onBeam?.(dt); if (this.beaming <= 0) { this.fx.endBeam(this.bigBeam); this.bigBeam = null; } }
    if (this.crisisOn && !this.crisis && this.time > this.crisisAt && this.enemies.some((e) => !e.dead) && !this.hud.choosing && !this.cine && !this.over) this.runCrisis();
    if (this.powerCut > 0) { this.powerCut -= dt; this.bridge.powerTo = this.powerCut > 0 ? 0.12 : 1; }
    this.world.update(dt, s.vel); this.fx.update(dt, s); this.camera(raw); audio.hum(this.running ? 1 : 0.4, clamp(s.speed / 80)); this.hud.update(raw, this);
  }
  // The lookout. The ship must never blunder into something big while the captain is reading, talking or shooting:
  // ease off for anything large dead ahead, and (with helm assist) steer round whatever is not where we are going.
  lookout() {
    const s = this.ship, helm = this.helm && (this.helm.pos || this.helm); s.brake = 1; let near = null, ng = 60 + s.speed * 2.2;
    for (const t of this.things) {
      if (!t.solid || t.dead || t.shelter || t.rel.z > 0) continue; const gap = t.dist - t.r - 9, side = Math.hypot(t.rel.x, t.rel.y); const stand = t.isBeacon ? 120 : 24; if (gap > stand + 146 || side > t.r + 16) continue;
      if (t.r >= 40) { const b = clamp((gap - stand) / 110); if (b < s.brake) { s.brake = b; if (b < 0.45 && this.enemies.length && this.time > (this.easeAt || 0)) { this.easeAt = this.time + 25; this.quip('tamsin', t.isBeacon ? 'Easing off! That is the lighthouse, and we *need* it.' : 'Easing off, Captain. Something large ahead.'); } } }
      if (gap < ng && !(helm && helm.distanceTo(t.pos) < t.r + 60)) { ng = gap; near = t; }
    }
    if (!near || s.throttle < 0.1) return helm; const L = Math.hypot(near.rel.x, near.rel.y), k = near.r + 50, x = L < 1 ? 1 : -near.rel.x / L, y = L < 1 ? 0 : -near.rel.y / L;
    return (this.avoidP ||= new THREE.Vector3()).set(x * k, y * k, 0).applyQuaternion(s.quat).add(near.pos);
  }
  collide() { const s = this.ship; for (const t of this.things) { if (!t.solid || t.dead) continue; const R = t.r + 9; if (t.dist < R) { const n = _v.copy(s.pos).sub(t.pos); if (t.isBeacon) n.y *= 0.4; n.normalize(); s.pos.copy(t.pos).addScaledVector(n, R + 0.5); s.drift.addScaledVector(n, 26); if (this.time > (this.bumpAt || 0)) { this.bumpAt = this.time + 2.5; const l = t.rel.clone().normalize(), braced = s.braceT < 0.6; this.hurt(braced ? 3 : 14, l, { bump: true }); audio.sfx('heavy', { pan: l.x }); if (t.hp > 0) t.hit(60, {}); this.quip('tamsin', t.isBeacon ? ['We are meant to *light* it, not ring it.', 'Sorry, lighthouse!'] : t.r > 60 ? ['That was a whole ship. Sorry, whole ship.'] : ['Found a rock.', 'That was there on purpose, I swear.', 'Paint. We can fix paint.'], 0.8); } } } }
  updateBolts(dt) {
    const s = this.ship, keep = [], landed = []; for (const b of this.bolts) {
      b.t += dt; const k = b.t / b.d;
      if (b.charge) { if (b.from.dead) { b.mesh.removeFromParent(); this.heavyBusy--; continue; } b.mesh.position.copy(b.from.pos).addScaledVector(_v.copy(s.pos).sub(b.from.pos).normalize(), b.from.r + 4); b.mesh.scale.setScalar((6 + 26 * k) * (0.9 + Math.random() * 0.2)); if (k >= 1) { b.charge = false; b.heavy = true; b.t = 0; b.d = 1.5; b.a = b.mesh.position.clone(); b.c = b.a.clone().lerp(s.pos, 0.4).add(new THREE.Vector3(rand(-70, 70), rand(-8, 24), 0).applyQuaternion(s.quat)); audio.sfx('heavy', { pan: this.pan(b.a) }); } keep.push(b); continue; }
      if (b.heavy) { const u = clamp(k), e = _w.copy(s.pos).addScaledVector(s.fwd, 12); b.mesh.position.set(0, 0, 0).addScaledVector(b.a, (1 - u) ** 2).addScaledVector(b.c, 2 * u * (1 - u)).addScaledVector(e, u * u); b.mesh.scale.setScalar(26 + Math.random() * 8); if (Math.random() < 0.7) this.fx.spark(b.mesh.position, _v.set(rand(-4, 4), rand(-4, 4), rand(-4, 4)), '#ff8a4a', 8, 0.5, 1.5); b.left = b.d - b.t; if (k >= 1) { b.mesh.removeFromParent(); this.heavyBusy--; landed.push(b); continue; } keep.push(b); continue; }
      const e = _w.copy(b.off).applyQuaternion(s.quat).add(s.pos).addScaledVector(s.fwd, b.miss ? -60 * clamp(k - 0.6) : 10); b.mesh.position.lerpVectors(b.a, e, Math.min(k, 1.3)); b.mesh.lookAt(e); if (k >= 1 && !b.done) { b.done = true; if (!b.miss) { const l = s.toLocal(b.a, _v).normalize().clone(); this.hurt(b.dmg, l); } b.mesh.removeFromParent(); continue; } keep.push(b);
    } this.bolts = keep; for (const b of landed) this.heavyHit(b);
  }
  heavyHit(b) {
    const s = this.ship, since = s.braceT, l = s.toLocal(b.a, _v).normalize().clone(); this.heavyCd = 2.2 / this.mode.foe; const W = this.braceWin;
    if (since < W) { this.stats.held++; audio.sfx('held'); this.fx.shieldHit(l, '#ffd27a'); this.fx.shieldHit(l, '#7de8d6'); this.hud.banner('Held!', 'teal'); this.cheer(14); s.charge = 1; s.braceCd = 0; this.hitstop = 0.09; this.bridge.jolt(-l.x * 0.4, -0.3, 0.7); this.bridge.flash('#bff5e8', 18); this.world.boom(s.ahead(40), '#8ff0da', 500); if (!b.from.dead && b.from.hit && s.refits.has('mirror')) { const f = b.from; this.fx.beam(() => this.muzzle(0), () => f.pos, { r: 1.6, d: 0.5, color: '#6fe0d0', k: 3.5 }); f.hit(50, {}); } this.quip('tamsin', ['HELD! Is everyone still where they were?', 'Ha! Rang like a bell.', 'That tickled.'], 0.35); }
    else { this.fx.explode(s.ahead(30), 0.7); audio.sfx('boom', { big: 1 }); this.hurt(since < W + 0.4 ? b.dmg * 0.5 : b.dmg, l, { heavy: true }); this.bridge.flash('#ff7a4a', 26); this.quip('tamsin', since < 1.3 ? ['Too soon! Wait for the ring!'] : ['Call the brace, Captain! Any time!', 'We are meant to hold on for those!'], 0.5); }
  }
  camera(raw) {
    const c = this.world.camera, s = this.ship, b = this.bridge; if (this.cine) { const k = this.cine; k.t += raw * this.scale; const L = k.b.lampAt ? k.b.lampAt() : k.b.pos, a = k.t * 0.09 + 0.5; const away = _v.copy(s.pos).sub(L).setY(0).normalize(), side = _w.set(-away.z, 0, away.x); const D = clamp(s.pos.distanceTo(L), 150, 300); if (c.aspect < 1) { c.position.copy(s.pos).addScaledVector(away, 96 + k.t * 3).addScaledVector(side, 40 + k.t * 2).add({ x: 0, y: 22 + k.t, z: 0 }); c.up.set(0, 1, 0); c.lookAt(L.lerp(s.pos, 0.42)); this.showShip(true); return; } c.position.copy(L).addScaledVector(away, D * 1.12).addScaledVector(side, (118 + k.t * 11) * Math.cos(a * 0.4)).add({ x: 0, y: 24 + k.t * 5, z: 0 }); c.up.set(0, 1, 0); c.lookAt(L.lerp(s.pos, 0.42)); this.showShip(true); return; }
    if (this.view === 'chase') { this.chP ||= new THREE.Vector3(); c.quaternion.copy(s.quat); c.rotateZ(s.yawV * 0.12); c.rotateX(-0.1); this.chP.set(0, 17, 58).applyQuaternion(s.quat).add(s.pos); c.position.copy(this.chP); const j = b.shake * 1.4; c.position.x += rand(-j, j); c.position.y += rand(-j, j); this.showShip(true); return; }
    this.showShip(false); c.position.copy(s.pos); c.quaternion.copy(s.quat).multiply(b.camera.quaternion);
  }
  showShip(v) { if (!this.hero) { this.hero = M.marigold(); this.world.scene.add(this.hero); } this.hero.visible = v; if (v) { const s = this.ship; this.hero.position.copy(s.pos); this.hero.quaternion.copy(s.quat); this.hero.rotateZ(s.yawV * 0.6); this.hero.userData.trail.scale.setScalar(9 + s.speed * 0.22 + Math.random() * 2); } this.outside = v; }
  speech(dt) { // one voice at a time
    const c = this.speaking; if (c) { c.t -= dt; c.age += dt; if (c.t <= 0) { this.speaking = null; this.hud.bubble(null); for (const k in this.bridge.crew) this.bridge.crew[k].attend = false; this.bridge.glance = 0; c.res(); } return; } const q = this.queue.shift(); if (!q) return; const { who, text, o } = q, d = o.t || clamp(text.length * (o.quick ? 0.042 : 0.052) + 1.1, 1.5, 9); this.speaking = { ...q, t: d, age: 0 }; const off = this.bridge.crew[who]; if (off) { off.speak(Math.min(d - 0.5, text.length * 0.045)); off.attend = true; this.bridge.glance = off.root.position.x * 0.035; } else if (this.bridge.commWho === who) this.bridge.commTalk = Math.min(d - 0.4, text.length * 0.05); audio.babble(who, text); this.hud.bubble(who, text, off ? who : 'comm');
  }
}
const s_hull = (s) => { s.hull = 0; };
const BOLT = new THREE.SphereGeometry(1, 8, 6), BOLT_L = new THREE.MeshBasicMaterial({ color: new THREE.Color('#5ff5d8').multiplyScalar(2.6), fog: false }), BOLT_D = new THREE.MeshBasicMaterial({ color: new THREE.Color('#9a86ff').multiplyScalar(2.6), fog: false });
import { glowSprite } from '../space/fx.js';
const M_glow = (c) => glowSprite(c, 10, 3.2);
