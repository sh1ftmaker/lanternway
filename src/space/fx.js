// Sparks, explosions, beams, bolts, shield ripples. Everything pooled.
import * as THREE from 'three';
import { rand, TAU, damp, clamp } from '../core/util.js';
const _v = new THREE.Vector3(), _c = new THREE.Color(), _q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(0.6, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
export const glowSprite = (color, size, k = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.scale.setScalar(size); return s; };

export class FX {
  constructor(world) {
    this.world = world; this.scene = world.scene; const N = this.N = world.low ? 900 : 2200;
    this.p = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.c = new Float32Array(N * 4); this.s = new Float32Array(N); this.life = new Float32Array(N); this.max = new Float32Array(N); this.col = new Float32Array(N * 3); this.sz = new Float32Array(N); this.drag = new Float32Array(N); this.head = 0;
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('s', new THREE.BufferAttribute(this.s, 1));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { h: { value: 800 }, map: { value: glowTex } }, vertexShader: 'attribute vec4 c;attribute float s;varying vec4 vC;uniform float h;void main(){vC=c;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(s*h/max(1.,-m.z),260.);}', fragmentShader: 'varying vec4 vC;uniform sampler2D map;void main(){gl_FragColor=vec4(vC.rgb*vC.a*texture2D(map,gl_PointCoord).a,1.);}' });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.scene.add(this.points);
    this.rings = []; for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 64), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; this.scene.add(m); this.rings.push({ m, t: 0, d: 1 }); }
    this.beams = []; const bg = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true); bg.translate(0, 0.5, 0);
    // The Full beam is a volume of light, summed along its length for every pixel. A plain cone looks like a paper wedge when you sit behind it.
    { const col = new THREE.Color(), m = new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, uniforms: { c: { value: col }, t: { value: 0 }, A: { value: new THREE.Vector3() }, B: { value: new THREE.Vector3() }, R: { value: 1 } },
      vertexShader: 'uniform vec3 A,B;varying vec3 r,a,b;void main(){r=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);a=(viewMatrix*vec4(A,1.)).xyz;b=(viewMatrix*vec4(B,1.)).xyz;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'uniform vec3 c;uniform float t,R;varying vec3 r,a,b;void main(){vec3 d=normalize(r);float g=0.;for(int i=0;i<22;i++){float u=(float(i)+.5)/22.,k=(exp(4.2*u)-1.)/(exp(4.2)-1.);vec3 p=mix(a,b,k);float q=dot(p,d);if(q<0.)continue;float w=R*mix(.1,1.,k),e=length(p-d*q)/w;g+=exp(-e*e*2.2)*(.72+.28*sin(u*46.-t*24.))*(1.-smoothstep(.8,1.,u)*.7);}g*=.2;gl_FragColor=vec4(c*g+vec3(1.,.8,.48)*g*g*.55,1.);}' });
      m.color = col; const a = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), b = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); a.frustumCulled = false; b.visible = false; a.renderOrder = 20; const gr = new THREE.Group(); gr.add(a, b); gr.visible = false; this.scene.add(gr); this.big = { gr, a, b, t: 0, d: 1, r: 1, big: m.uniforms }; }
    for (let i = 0; i < 10; i++) { const gr = new THREE.Group(), mk = () => new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); const a = mk(), b = mk(); gr.add(a, b); gr.visible = false; this.scene.add(gr); this.beams.push({ gr, a, b, t: 0, d: 1, r: 1 }); } this.pool = this.beams.slice(); this.beams.push(this.big);
    this.bi = 0; this.ri = 0; this.makeShield();
  }
  spark(pos, vel, color, size, life, k = 1, drag = 0.6) { const i = this.head; this.head = (i + 1) % this.N; this.p[i * 3] = pos.x; this.p[i * 3 + 1] = pos.y; this.p[i * 3 + 2] = pos.z; this.v[i * 3] = vel.x; this.v[i * 3 + 1] = vel.y; this.v[i * 3 + 2] = vel.z; _c.set(color); this.col[i * 3] = _c.r * k; this.col[i * 3 + 1] = _c.g * k; this.col[i * 3 + 2] = _c.b * k; this.sz[i] = size; this.life[i] = this.max[i] = life; this.drag[i] = drag; }
  burst(pos, n, speed, colors, size, life, base, k = 1.5) { for (let i = 0; i < n; i++) { const z = rand(-1, 1), t = rand(TAU), s = Math.sqrt(1 - z * z), sp = speed * rand(0.2, 1); _v.set(s * Math.cos(t) * sp, z * sp, s * Math.sin(t) * sp); if (base) _v.add(base); this.spark(pos, _v, colors[(Math.random() * colors.length) | 0], size * rand(0.5, 1.3), life * rand(0.5, 1.2), k); } }
  explode(pos, size = 1, vel) {
    const z = new THREE.Vector3(); this.burst(pos, 26 + size * 8, 26 * size, ['#ffd27a', '#ff8a3c', '#fff3d0'], 5 * size, 0.9, vel, 2.4); this.burst(pos, 16, 12 * size, ['#e8503a', '#8a2a3a'], 11 * size, 1.5, vel, 0.9); this.burst(pos, 14, 60 * size, ['#fff6dc'], 1.6 * size, 1.1, vel, 3);
    this.spark(pos, vel || z, '#fff0c8', 46 * size, 0.32, 3); this.spark(pos, vel || z, '#ff9a4a', 80 * size, 0.5, 0.9); this.ring(pos, 34 * size, 0.7, '#ffc58a'); this.world.boom(pos, '#ffb870', 900 * size);
  }
  ring(pos, size, dur, color, normal) { const r = this.rings[this.ri++ % this.rings.length]; r.m.position.copy(pos); r.m.material.color.set(color).multiplyScalar(1.8); r.t = 0; r.d = dur; r.size = size; r.face = !normal; if (normal) r.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal); r.m.visible = true; }
  beam(getA, getB, { r = 0.7, d = 0.28, color = '#ffc24a', core = '#fff4d8', k = 3, hold = false } = {}) { const b = r > 9 ? this.big : this.pool[this.bi++ % this.pool.length]; Object.assign(b, { getA, getB, r, d, t: 0, hold, k }); b.a.material.color.set(core).multiplyScalar(k); b.b.material.color.set(color).multiplyScalar(k * 0.4); b.c0 = b.a.material.color.clone(); b.c1 = b.b.material.color.clone(); b.gr.visible = true; b.live = true; return b; }
  endBeam(b) { if (b && b.live) { b.hold = false; b.t = b.d * 0.4; } }
  makeShield() {
    this.shMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { hits: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -1, 9)) }, cols: { value: [0, 1, 2, 3].map(() => new THREE.Color('#5fe0cf')) } },
      vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;uniform vec4 hits[4];uniform vec3 cols[4];
      float hex(vec2 q){q*=9.;vec2 r=vec2(1.,1.732),h=r*.5;vec2 a=mod(q,r)-h,b=mod(q-h,r)-h;vec2 g=dot(a,a)<dot(b,b)?a:b;g=abs(g);return smoothstep(.42,.5,max(dot(g,normalize(vec2(1.,1.732))),g.x));}
      void main(){vec3 c=vec3(0.);float hx=hex(vec2(atan(p.x,-p.z)*1.2,p.y*1.3));
       for(int i=0;i<4;i++){float a=acos(clamp(dot(p,normalize(hits[i].xyz)),-1.,1.)),t=hits[i].w;if(t<1.){float w=exp(-pow(max(0.,(a-t*2.1)*4.5),2.));float cr=exp(-a*2.6)*(1.-t);c+=cols[i]*(w*(.05+.5*hx)+cr*(.05+.75*hx))*(1.-t)*(1.-t)*.9;}}
       gl_FragColor=vec4(c,1.);}` });
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(14, 40, 28), this.shMat); this.shield.frustumCulled = false; this.shield.renderOrder = 20; this.scene.add(this.shield); this.shi = 0;
  }
  shieldHit(localDir, color = '#5fe0cf') { const u = this.shMat.uniforms, i = this.shi++ % 4; u.hits.value[i].set(localDir.x, localDir.y, localDir.z, 0); u.cols.value[i].set(color); }
  update(dt, ship) {
    const { p, v, c, life, max, col, sz, s, drag } = this; let any = false;
    for (let i = 0; i < this.N; i++) { if (life[i] <= 0) { if (s[i]) { s[i] = 0; c[i * 4 + 3] = 0; any = true; } continue; } any = true; life[i] -= dt; const j = i * 3, k = Math.exp(-drag[i] * dt); v[j] *= k; v[j + 1] *= k; v[j + 2] *= k; p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt; const f = clamp(life[i] / max[i]); c[i * 4] = col[j]; c[i * 4 + 1] = col[j + 1] * (0.4 + 0.6 * f); c[i * 4 + 2] = col[j + 2] * (0.25 + 0.75 * f); c[i * 4 + 3] = f * f; s[i] = sz[i] * (1.25 - 0.4 * f); }
    if (any) { this.geo.attributes.position.needsUpdate = this.geo.attributes.c.needsUpdate = this.geo.attributes.s.needsUpdate = true; }
    const cam = this.world.camera;
    for (const r of this.rings) if (r.m.visible) { r.t += dt / r.d; if (r.t >= 1) { r.m.visible = false; continue; } r.m.scale.setScalar(r.size * (1 - (1 - r.t) ** 3)); r.m.material.opacity = (1 - r.t) ** 2; if (r.face) r.m.quaternion.copy(cam.quaternion); }
    for (const b of this.beams) if (b.live) { if (!b.hold) b.t += dt; if (b.t >= b.d) { b.live = false; b.gr.visible = false; continue; } const A = b.getA(), B = b.getB(); if (!A || !B) { b.live = false; b.gr.visible = false; continue; } if (b.big) { b.big.t.value += dt; b.big.A.value.copy(A); b.big.B.value.copy(B); b.big.R.value = b.r; } _v.copy(B).sub(A); const L = _v.length(); b.gr.position.copy(A); b.gr.quaternion.setFromUnitVectors(UP, _v.divideScalar(L || 1)); const f = b.hold ? 0.85 + 0.15 * Math.sin(performance.now() * 0.03) : 1 - b.t / b.d, w = b.r * (0.25 + 0.75 * f); b.a.scale.set(w * 0.28, L, w * 0.28); b.b.scale.set(w, L, w); b.a.material.color.copy(b.c0).multiplyScalar(f); b.b.material.color.copy(b.c1).multiplyScalar(f); }
    for (const h of this.shMat.uniforms.hits.value) h.w = Math.min(9, h.w + dt * 1.5);
    this.shield.position.copy(ship.pos); this.shield.quaternion.copy(ship.quat);
  }
}
