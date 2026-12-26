// The Marigold: heavy, forgiving, and only ever one order away from doing what you want.
import * as THREE from 'three';
import { clamp, damp, wrapAngle } from '../core/util.js';
const FOCUS = {
  none:    { speed: 1.0, turn: 1.0, charge: 1.0, regen: 1.0, taken: 1.0, dmg: 1.0 },
  engines: { speed: 1.9, turn: 1.45, charge: 0.55, regen: 0.4, taken: 1.0, dmg: 1.0 },
  lances:  { speed: 0.7, turn: 0.9, charge: 1.75, regen: 0.4, taken: 1.0, dmg: 1.25 },
  shields: { speed: 0.7, turn: 0.9, charge: 0.6, regen: 3.6, taken: 0.55, dmg: 1.0 },
};
export const MODES = { calm: { name: 'Calm seas', taken: 0.5, window: 1.6, foe: 0.8 }, steady: { name: 'Steady', taken: 0.9, window: 1.15, foe: 1 }, storm: { name: 'Storm', taken: 1.5, window: 0.85, foe: 1.3 } };
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

export class Ship {
  constructor() { this.pos = new THREE.Vector3(); this.quat = new THREE.Quaternion(); this.vel = new THREE.Vector3(); this.fwd = new THREE.Vector3(0, 0, -1); this.reset(); }
  reset(refits = []) {
    this.refits = new Set(refits); const has = (r) => this.refits.has(r); this.pos.set(0, 0, 0); this.yaw = this.pitch = this.roll = 0; this.yawV = this.pitchV = 0; this.speed = 0; this.throttle = 1; this.base = 34; this.focus = null;
    this.hullMax = has('ribs') ? 140 : 100; this.hull = this.hullMax; this.shieldMax = has('glass') ? 140 : 100; this.shield = this.shieldMax; this.charge = 1; this.spirit = has('cocoa') ? 40 : 0; this.sinceHit = 9; this.braceT = 9; this.braceCd = 0; this.lanceLock = 0; this.hot = 0; this.engineLock = 0; this.shieldLock = 0; this.reveal = 0; this.evade = 0; this.drift = new THREE.Vector3(); this.vel.set(0, 0, 0); this.idle = 9; this.sync();
  }
  get f() { return FOCUS[this.focus || 'none']; }
  sync() { this.quat.setFromEuler(_e.set(this.pitch, this.yaw, 0, 'YXZ')); this.fwd.set(0, 0, -1).applyQuaternion(this.quat); }
  update(dt, steer, helm, assist) {
    const f = this.f; let tx = steer.x, ty = steer.y; this.idle = steer.active ? 0 : this.idle + dt;
    // the helm officer brings her round gently when the captain has no opinion
    if (assist && helm && this.idle > 0.55) { _v.copy(helm).sub(this.pos); const d = _v.length(); if (d > 6) { const ey = wrapAngle(Math.atan2(-_v.x, -_v.z) - this.yaw), ep = Math.asin(clamp(_v.y / d, -1, 1)) - this.pitch, ease = clamp((this.idle - 0.55) * 1.4); tx = clamp(-ey * 2.6, -0.8, 0.8) * ease; ty = clamp(ep * 2.6, -0.8, 0.8) * ease; } }
    const turn = 0.62 * f.turn * (this.refits.has('rudder') ? 1.3 : 1) * (this.engineLock > 0 ? 0.5 : 1);
    this.yawV = damp(this.yawV, -tx * turn, 2.6, dt); this.pitchV = damp(this.pitchV, ty * turn * 0.75, 2.8, dt);
    this.yaw += this.yawV * dt; this.pitch = clamp(this.pitch + this.pitchV * dt, -1.15, 1.15); if (Math.abs(this.pitch) >= 1.15) this.pitchV = 0; this.roll = damp(this.roll, this.yawV * 0.42, 2.4, dt); this.sync();
    const br = this.throttle > 0 ? this.brake ?? 1 : 1, want = this.base * this.throttle * f.speed * (this.refits.has('bellows') ? 1.2 : 1) * (this.engineLock > 0 ? 0.25 : 1) * br; this.speed = damp(this.speed, want, br < 1 ? 2.4 : 1.1, dt); this.vel.copy(this.fwd).multiplyScalar(this.speed).add(this.drift); this.drift.multiplyScalar(Math.exp(-0.9 * dt)); this.pos.addScaledVector(this.vel, dt);
    this.sinceHit += dt; this.braceT += dt; for (const k of ['braceCd', 'lanceLock', 'engineLock', 'shieldLock', 'reveal', 'evade', 'hot']) this[k] = Math.max(0, this[k] - dt);
    if (this.lanceLock <= 0) this.charge = Math.min(1, this.charge + (dt / 1.7) * f.charge * (this.refits.has('wicks') ? 1.25 : 1));
    if (this.shieldLock > 0) this.shield = Math.max(0, this.shield - 60 * dt); else if (this.sinceHit > (this.focus === 'shields' ? 1 : 3.2)) this.shield = Math.min(this.shieldMax, this.shield + 4 * f.regen * dt);
    if (this.refits.has('moss') && this.hull < this.hullMax && this.hull > 0) this.hull = Math.min(this.hullMax, this.hull + 0.5 * dt);
  }
  toLocal(p, out = new THREE.Vector3()) { return out.copy(p).sub(this.pos).applyQuaternion(_q.copy(this.quat).invert()); }
  angleTo(p) { _v.copy(p).sub(this.pos).normalize(); return Math.acos(clamp(_v.dot(this.fwd), -1, 1)); }
  ahead(d, x = 0, y = 0) { return new THREE.Vector3(x, y, -d).applyQuaternion(this.quat).add(this.pos); }
}

export const REFITS = {
  wicks:   { name: 'Trimmed wicks', who: 'bodkin', text: 'Lances recharge a quarter faster.' },
  lens:    { name: 'Second lens', who: 'bodkin', text: 'A wider mark: "Dead on" is easier to call.' },
  prism:   { name: 'Splitting prism', who: 'sill', text: 'Dead-on shots arc to a second target.' },
  knees:   { name: 'Brass knees', who: 'ummo', text: 'A longer brace window, and it resets faster.' },
  glass:   { name: 'Thicker glass', who: 'ummo', text: 'Forty more points of shield.' },
  ribs:    { name: 'Oak ribs', who: 'ummo', text: 'Forty more points of hull.' },
  moss:    { name: 'Moss poultice', who: 'ummo', text: 'The hull slowly grows back.' },
  bellows: { name: 'Big bellows', who: 'tamsin', text: 'A fifth more speed at any setting.' },
  rudder:  { name: 'Feathered rudder', who: 'tamsin', text: 'She turns like something half her size.' },
  echo:    { name: 'Echo chamber', who: 'sill', text: 'Scans finish in half the time and cut deeper.' },
  mirror:  { name: 'Returning mirror', who: 'sill', text: 'A perfect brace throws the shot back.' },
  cocoa:   { name: 'Better cocoa', who: 'tamsin', text: 'Start every voyage with spirits up, and raise them faster.' },
};
