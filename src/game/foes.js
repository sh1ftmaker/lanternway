// Things that shoot at you, or bump into you. They prefer to do it where you can see them.
import * as THREE from 'three';
import { rand, clamp, damp, pick, TAU } from '../core/util.js';
import * as M from '../space/models.js';
import { audio } from '../audio/audio.js';
import { disposeTree } from '../core/kit.js';
const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0);

export class Thing { // anything with a place in the world
  constructor(g, mesh, { name = '', r = 10, hp = 0, pos } = {}) { this.g = g; this.mesh = mesh; this.name = name; this.r = r; this.hp = this.hpMax = hp; this.vel = new THREE.Vector3(); if (pos) mesh.position.copy(pos); this.pos = mesh.position; this.dead = false; this.flash = 0; this.rel = new THREE.Vector3(); this.scanned = false; this.t = rand(50); g.world.scene.add(mesh); g.things.push(this); g.ship.toLocal(this.pos, this.rel); this.dist = this.rel.length(); /* true from birth: scripts may look before the first update */ }
  update(dt) { this.t += dt; this.g.ship.toLocal(this.pos, this.rel); this.dist = this.rel.length(); }
  hit(dmg, opts) { if (this.dead || !this.hpMax) return; this.hp -= dmg; this.flash = 1; this.onHit?.(dmg, opts); if (this.hp <= 0) this.kill(opts); }
  kill(o) { if (this.dead) return; this.dead = true; this.onDeath?.(o); this.remove(); }
  remove() { this.dead = true; this.gone = true; disposeTree(this.mesh); }
}
export class Rock extends Thing {
  constructor(g, pos, r, { hp = 0, vel, color } = {}) { super(g, M.rock(r, (Math.random() * 100) | 0, color), { name: 'Rock', r: r * 0.95, hp, pos }); this.spin = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(6 / (r + 12)); if (vel) this.vel.copy(vel); this.mesh.rotation.set(rand(TAU), rand(TAU), 0); this.solid = true; this.isTarget = hp > 0; }
  update(dt) { super.update(dt); this.pos.addScaledVector(this.vel, dt); this.mesh.rotation.x += this.spin.x * dt; this.mesh.rotation.y += this.spin.y * dt; }
  kill(o) { if (!this.dead) { this.g.fx.explode(this.pos, clamp(this.r / 11, 0.6, 3), this.vel); audio.sfx('boom', { big: clamp(this.r / 16, 0.7, 1.3), pan: this.g.pan(this.pos) }); } super.kill(o); }
}
export class Foe extends Thing {
  constructor(g, kind, pos, o = {}) {
    const S = { skiff: { mesh: () => M.skiff((Math.random() * 99) | 0), name: 'Magpie skiff', r: 8, hp: 105, speed: 62, near: 80, far: 190, light: [1.7, 3], heavy: 0, dmg: 10 }, cutter: { mesh: () => M.cutter((Math.random() * 99) | 0), name: 'Magpie cutter', r: 18, hp: 370, speed: 34, near: 150, far: 260, light: [2.2, 3.6], heavy: 4.4, dmg: 11 }, hushling: { mesh: () => M.hushling(), name: 'Shard of the Hush', r: 9, hp: 105, speed: 54, near: 60, far: 170, light: [1.8, 3.2], heavy: 0, dmg: 11, dark: 1 } }[kind];
    super(g, S.mesh(), { name: o.name || S.name, r: S.r, hp: (o.hp || S.hp) * (o.mul || 1), pos }); Object.assign(this, { kind, S, wp: new THREE.Vector3(), wpT: 0, lightT: rand(...S.light) + 1.5, heavyT: S.heavy ? rand(1.2, 2.2) : Infinity, isTarget: true, hostile: true, bank: 0 }); if (o.scale) this.mesh.scale.setScalar(o.scale); this.pickWay(true); g.enemies.push(this);
  }
  pickWay(first) { const g = this.g, s = g.ship, side = Math.random(); const d = rand(this.S.near, this.S.far); if (side < 0.82 || first) this.local = new THREE.Vector3(rand(-0.62, 0.62), rand(-0.12, 0.4), -1).normalize().multiplyScalar(d); else this.local = new THREE.Vector3(pick([-1, 1]) * rand(0.8, 1.2), rand(-0.2, 0.4), rand(-0.6, 0.3)).normalize().multiplyScalar(d * 0.8); this.wpT = rand(2.6, 5.2) * (this.kind === 'cutter' ? 1.7 : 1); this.anchorYaw = s.yaw; this.anchorPitch = s.pitch * 0.7; }
  update(dt) {
    super.update(dt); const g = this.g, s = g.ship; if ((this.wpT -= dt) < 0) this.pickWay(); if (this.flee) { this.pos.addScaledVector(this.vel, dt); this.vel.multiplyScalar(1 + dt * 0.9); if (this.dist > 1800) this.remove(); this.face(dt, this.vel); return; }
    _v.copy(this.local).applyEuler(_e.set(this.anchorPitch, this.anchorYaw, 0, 'YXZ')).add(s.pos).addScaledVector(s.vel, 0.6); _d.copy(_v).sub(this.pos); const L = _d.length(); _d.multiplyScalar(Math.min(this.S.speed, L * 0.8) / (L || 1)).add(s.vel);
    for (const o of g.enemies) if (o !== this && !o.dead) { const dd = _v.copy(this.pos).sub(o.pos).length(); if (dd < 34) _d.addScaledVector(_v, 22 / (dd + 1)); } if (this.dist < 42 + this.r) _d.addScaledVector(_v.copy(this.pos).sub(s.pos).normalize(), 70);
    this.vel.lerp(_d, 1 - Math.exp(-1.5 * dt)); this.pos.addScaledVector(this.vel, dt); _v.copy(this.vel).sub(s.vel); const toP = _d.copy(s.pos).sub(this.pos).normalize(); _v.normalize().lerp(toP, this.kind === 'skiff' ? 0.45 : 0.8); this.face(dt, _v); this.flash = damp(this.flash, 0, 9, dt);
    if (this.kind === 'hushling') { this.mesh.userData.m.material.uniforms.t.value = this.t; this.mesh.userData.m.material.uniforms.hurt.value = this.flash; } if (g.ceasefire || s.evade > 0) return;
    if ((this.lightT -= dt) < 0) { this.lightT = rand(...this.S.light) / g.mode.foe; if (this.dist < 420) g.shootLight(this, this.S.dmg); } if ((this.heavyT -= dt) < 0) { if (this.dist < 460 && this.rel.z < -30 && g.askHeavy(this)) this.heavyT = this.S.heavy * rand(0.85, 1.25) / g.mode.foe; else this.heavyT = 0.7; }
  }
  face(dt, dir) { _m.lookAt(ZERO, dir, Y); _q.setFromRotationMatrix(_m); this.mesh.quaternion.slerp(_q, 1 - Math.exp(-2.6 * dt)); }
  kill(o) { if (this.dead) return; const g = this.g, dark = this.kind === 'hushling'; if (dark) { g.fx.burst(this.pos, 40, 46, ['#8a7aff', '#ffd9a0'], 5, 1, this.vel, 2); g.fx.ring(this.pos, 50, 0.7, '#a89aff'); audio.sfx('echo', { f: rand(300, 500), pan: g.pan(this.pos) }); } else { g.fx.explode(this.pos, this.kind === 'cutter' ? 2 : 1, this.vel); audio.sfx('boom', { big: this.kind === 'cutter' ? 1.25 : 0.85, pan: g.pan(this.pos) }); g.pods(this.pos, this.vel, this.kind === 'cutter' ? 3 : 1); } g.onFoeDown(this); super.kill(o); }
}
const _e = new THREE.Euler(), ZERO = new THREE.Vector3();
