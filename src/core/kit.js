// Kit: build models from many small coloured parts, then merge them into a handful of draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

const ih = (x, y, z) => { let n = Math.imul(x, 1597334673) ^ Math.imul(y, 3812015801 | 0) ^ Math.imul(z, 2798796415 | 0); n = Math.imul(n ^ (n >>> 15), 2654435769 | 0); n ^= n >>> 13; return (n >>> 0) / 4294967296; };
function vnoise(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z), L = (a, b, t) => a + (b - a) * t; return L(L(L(ih(X, Y, Z), ih(X + 1, Y, Z), u), L(ih(X, Y + 1, Z), ih(X + 1, Y + 1, Z), u), v), L(L(ih(X, Y, Z + 1), ih(X + 1, Y, Z + 1), u), L(ih(X, Y + 1, Z + 1), ih(X + 1, Y + 1, Z + 1), u), v), w); }

export const MATS = {
  paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.0 }),
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.0 }),
  gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.0 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.95 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true }),
};

export const G = {
  box: (w, h, d, r = 0.02, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)),
  cube: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (rt, rb, h, seg = 20, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open),
  cone: (r, h, seg = 16) => new THREE.ConeGeometry(r, h, seg),
  sph: (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h),
  dome: (r, w = 24, h = 10, cut = Math.PI / 2) => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, cut),
  tor: (r, t, seg = 32, arc = Math.PI * 2, ts = 10) => new THREE.TorusGeometry(r, t, ts, seg, arc),
  cap: (r, h, seg = 12) => new THREE.CapsuleGeometry(r, h, 6, seg),
  lathe: (pts, seg = 32) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg),
  tube: (pts, r, seg = 24, rs = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, rs),
  disc: (r, seg = 32) => new THREE.CircleGeometry(r, seg),
  ring: (a, b, seg = 48) => new THREE.RingGeometry(a, b, seg),
  plate: (pts, depth, bevel = 0.02) => { // extruded polygon in XY
    const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
    g.translate(0, 0, -depth / 2); return g;
  },
  rock: (r, detail = 2, rough = 0.28, seed = 1) => {
    const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const n = v.clone().normalize();
      let k = (vnoise(n.x * 1.5 + seed * 3.7, n.y * 1.5 + 9, n.z * 1.5 - seed) - 0.5) * 2.2 + (vnoise(n.x * 3.4 - seed, n.y * 3.4, n.z * 3.4 + seed * 2) - 0.5) * 0.9; if (detail > 2) k += (vnoise(n.x * 8 + seed, n.y * 8, n.z * 8) - 0.5) * 0.34;
      for (let c = 0; c < 4 && detail > 3; c++) { const a = seed * 2.4 + c * 2.1, cy = Math.sin(seed + c * 1.9) * 0.8, cr = Math.sqrt(1 - cy * cy), d = Math.acos(Math.min(1, Math.max(-1, n.x * Math.cos(a) * cr + n.y * cy + n.z * Math.sin(a) * cr))), w = 0.34 + 0.1 * (c % 3); if (d < w * 1.35) k += d < w ? -0.42 * (1 - (d / w) ** 3) + 0.1 : 0.1 * (1 - (d / w - 1) / 0.35); }
      v.multiplyScalar(1 + k * rough); p.setXYZ(i, v.x, v.y, v.z);
    }
    // icosahedra come unwelded, so average normals by position for a smooth pebble
    g.computeVertexNormals(); const N = g.attributes.normal, acc = new Map(), key = (i) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    for (let i = 0; i < p.count; i++) { const k = key(i), a = acc.get(k) || acc.set(k, new THREE.Vector3()).get(k); a.x += N.getX(i); a.y += N.getY(i); a.z += N.getZ(i); }
    for (let i = 0; i < p.count; i++) { const a = v.copy(acc.get(key(i))).normalize(); N.setXYZ(i, a.x, a.y, a.z); }
    return g;
  },
};

export class Kit {
  constructor() { this.parts = new Map(); }
  add(mat, geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = 1) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    g.morphAttributes = {};
    _e.set(rot[0], rot[1], rot[2]); _q.setFromEuler(_e); _p.set(...pos);
    typeof scl === 'number' ? _s.set(scl, scl, scl) : _s.set(...scl);
    g.applyMatrix4(_m.compose(_p, _q, _s));
    if (_s.x * _s.y * _s.z < 0) { // mirrored: flip winding
      for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k], n = a.itemSize; for (let i = 0; i < a.count; i += 3) for (let c = 0; c < n; c++) { const t = a.array[(i + 1) * n + c]; a.array[(i + 1) * n + c] = a.array[(i + 2) * n + c]; a.array[(i + 2) * n + c] = t; } }
    }
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    let boost = 1; if (Array.isArray(color)) { boost = color[1]; color = color[0]; }
    _c.set(color).multiplyScalar(boost);
    for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g); return this;
  }
  build({ cast = true, receive = true, mats = MATS } = {}) {
    const group = new THREE.Group();
    for (const [name, list] of this.parts) {
      const geo = mergeGeometries(list, false); list.forEach((g) => g.dispose());
      const m = new THREE.Mesh(geo, mats[name] || MATS[name]);
      m.castShadow = cast && name !== 'glow'; m.receiveShadow = receive && name !== 'glow'; m.name = name;
      group.add(m);
    }
    this.parts.clear(); return group;
  }
}
export const group = (...kids) => { const g = new THREE.Group(); if (kids.length) g.add(...kids); return g; };
export function disposeTree(o) { o.traverse((c) => { if (c.geometry && !c.geometry.userData.shared) c.geometry.dispose(); }); o.removeFromParent(); }
