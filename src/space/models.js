// Exterior models. Units are roughly metres. Everything faces -Z.
import * as THREE from 'three';
import { Kit, G, group, MATS } from '../core/kit.js';
import { glowSprite } from './fx.js';
import { rng, TAU } from '../core/util.js';
import { NOISE } from './world.js';
const C = { mari: '#f2a31b', cream: '#f4e7cf', coral: '#e8503a', plum: '#2a1830', brass: '#c9963e', teal: '#2f7f78', walnut: '#6b3f2a', black: '#17131c', bone: '#ece6da', glow: '#ffcf7a' };

// The light-vessel Marigold: a tubby tug with a great lamp for a nose and three sails for shedding heat.
export function marigold() {
  const k = new Kit(), L = (p, s) => G.lathe(p, s || 36);
  const hull = [[0, -13], [2.6, -12.8], [4.1, -11.6], [4.4, -9], [5.6, -5], [6.1, 0], [5.7, 5], [4.4, 9], [2.6, 11.5], [0, 12]];
  k.add('paint', L(hull), C.mari, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 0.92]);
  k.add('paint', L([[6.13, -1.2], [6.2, 0], [6.1, 1.2]].map((p) => [p[0] * 1.004, p[1]])), C.coral, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 0.92]);
  k.add('paint', G.box(7.4, 2.6, 12, 1), C.cream, [0, 4.8, 1]); k.add('paint', G.box(5.4, 1.8, 7, 0.8), C.cream, [0, 6.6, 2.4]);
  k.add('metal', G.tor(4.75, 0.5, 48), C.brass, [0, 0, -12.2]); k.add('metal', G.tor(5.4, 0.22, 48), C.brass, [0, 0, -10.6]);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.add('metal', G.cyl(0.16, 0.16, 3.4, 8), C.brass, [Math.cos(a) * 5.1, Math.sin(a) * 5.1, -11.6], [Math.PI / 2, 0, 0]); }
  [4, 3, 2, 1].forEach((r, i) => k.add('glow', G.tor(r, 0.24, 40), [C.glow, 1.5 + i * 0.5], [0, 0, -13 - i * 0.28])); k.add('glow', G.sph(0.8), ['#fff4d8', 4], [0, 0, -14]);
  // wheelhouse: a lighthouse lantern-room on the foredeck
  k.add('paint', G.cyl(2.6, 2.9, 1.2, 10), C.teal, [0, 6.8, -4]); k.add('glow', G.cyl(2.3, 2.3, 2, 10), ['#ffb95e', 1.25], [0, 8.3, -4]); k.add('paint', G.cone(3.1, 1.6, 10), C.coral, [0, 10.1, -4]); k.add('metal', G.sph(0.4), C.brass, [0, 11.1, -4]);
  for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * TAU; k.add('metal', G.cyl(0.09, 0.09, 2.1, 6), C.brass, [Math.cos(a) * 2.4, 8.3, -4 + Math.sin(a) * 2.4]); }
  for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) { k.add('metal', G.tor(0.52, 0.12, 20), C.brass, [s * 5.5 * (1 - Math.abs(i - 2) * 0.03), 1.6, -5 + i * 2.6], [0, Math.PI / 2, 0]); k.add('glow', G.sph(0.44, 12, 8), ['#ffc772', 1.6], [s * 5.32, 1.6, -5 + i * 2.6], [0, 0, 0], [0.4, 1, 1]); }
    k.add('paint', G.tor(0.9, 0.3, 20), C.coral, [s * 3.8, 5, -2], [0, Math.PI / 2, 0]); k.add('paint', G.tor(0.9, 0.31, 20, 0.5), C.cream, [s * 3.8, 5, -2], [0, Math.PI / 2, 0]); }
  k.add('metal', G.cyl(0.12, 0.2, 7, 8), C.brass, [0, 11, 5]); k.add('metal', G.cyl(0.08, 0.08, 4, 8), C.brass, [0, 13, 5], [0, 0, Math.PI / 2]); k.add('glow', G.sph(0.3), ['#ff6a4a', 3], [0, 14.6, 5]);
  const sail = [[0, 0], [1.5, 6], [5, 8.5], [8.2, 7.4], [7, 3], [6.5, 0]];
  const g = k.build();
  for (const a of [0, 2.2, -2.2]) { const s = new Kit(); s.add('paint', G.plate(sail, 0.16, 0.06), C.coral, [0, 0, 0], [0, -Math.PI / 2, 0]); for (let i = 1; i < 5; i++) s.add('metal', G.cyl(0.1, 0.1, 6.6, 6), C.brass, [0, 3.6, i * 1.45 + 0.6], [0.14, 0, 0]); const sg = s.build(); sg.position.set(-Math.sin(a) * 5, Math.cos(a) * 4.6, 3.5); sg.rotation.z = a; g.add(sg); }
  const e = new Kit(); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + Math.PI / 6, x = Math.cos(a) * 2.2, y = Math.sin(a) * 2.2; e.add('metal', G.lathe([[0.7, 0], [1, 0.8], [1.7, 2.8], [1.5, 2.8], [0.6, 0.6]], 24), '#8c6a48', [x, y, 10.4], [Math.PI / 2, 0, 0]); e.add('glow', G.disc(1.3, 24), ['#ffb04a', 2.6], [x, y, 12.8]); } g.add(e.build());
  const trail = glowSprite('#ffae4a', 16, 1.4); trail.position.z = 15; g.add(trail); g.userData.trail = trail;
  const lamp = glowSprite('#ffd58a', 20, 1.2); lamp.position.z = -15; g.add(lamp); g.userData.lamp = lamp;
  return g;
}

// Magpies fly patched-up black-and-white beaks hung with stolen glitter.
export function skiff(seed = 1) {
  const k = new Kit(), R = rng(seed * 77), w = 0.8 + R() * 0.4;
  k.add('paint', G.lathe([[0, -8], [0.5, -7], [1.7, -2], [2, 1], [1.4, 4], [0.7, 5.5], [0, 5.6]], 9), C.black, [0, 0, 0], [Math.PI / 2, 0, 0], [1.1, 1, 0.8]);
  k.add('paint', G.cone(1.1, 5, 7), C.bone, [0, 0.1, -7.2], [-Math.PI / 2, 0, 0], [1, 1, 0.7]); k.add('gloss', G.sph(1.1, 12, 8), ['#2fa5a0', 1], [0, 1.1, -1.4], [0, 0, 0], [0.8, 0.8, 1.6]);
  const wing = [[0, -2], [5.5 * w, -0.4], [9 * w, 2.6], [7.6 * w, 3.1], [6.6 * w, 2.4], [5.6 * w, 3.7], [4.2 * w, 2.7], [2.8, 3.6], [0, 2.4]];
  for (const s of [-1, 1]) { k.add('paint', G.plate(wing, 0.25, 0.06), C.black, [s * 1.2, 0.2, 0.5], [Math.PI / 2, 0, 0], [s, 1, 1]); k.add('paint', G.plate(wing.map(([x, y]) => [x * 0.55, y * 0.62]), 0.34, 0.05), C.bone, [s * 1.25, 0.24, 0.3], [Math.PI / 2, 0, 0], [s, 1, 1]); k.add('glow', G.sph(0.34, 10, 8), [R() < 0.5 ? '#7dffe0' : '#ffd36a', 2.2], [s * 0.85, 0.55, -4.4]); k.add('metal', G.cyl(0.3, 0.5, 1.6, 8), '#776a80', [s * 1.1, 0, 5], [Math.PI / 2, 0, 0]); k.add('glow', G.disc(0.42, 12), ['#5fe0cf', 3], [s * 1.1, 0, 5.85]); }
  k.add('paint', G.plate([[0, 0], [1, 3.4], [2.6, 4], [2.8, 0]], 0.2, 0.04), C.bone, [0, 0.9, 2.2], [0, -Math.PI / 2, 0]); k.add('metal', G.tor(0.6, 0.12, 14), '#ffd36a', [0.6, -1.5, 1]); return k.build({ cast: false, receive: false });
}
export function cutter(seed = 1) {
  const k = new Kit(), R = rng(seed * 31);
  k.add('paint', G.lathe([[0, -20], [1.4, -17], [4, -8], [5.2, 2], [4.4, 11], [2.6, 16], [0, 17]], 10), C.black, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 0.8]);
  k.add('paint', G.tube([[0, 1, -13], [0, 1.4, -21], [0, -0.6, -27], [0, -3.6, -29]], 1.5, 20, 8), C.bone); k.add('paint', G.box(5.5, 4, 9, 1), C.bone, [0, 4.4, 4]); k.add('gloss', G.box(5.7, 1, 4, 0.4), '#2fa5a0', [0, 5.4, 1.4]);
  const wing = [[0, -5], [11, -3], [18, 3], [15, 4.6], [13, 3.4], [11.5, 6], [8.6, 4.4], [6, 7], [0, 6]];
  for (const s of [-1, 1]) { k.add('paint', G.plate(wing, 0.5, 0.1), C.black, [s * 3.4, 0.4, 1], [Math.PI / 2, 0, s * 0.18], [s, 1, 1]); k.add('paint', G.plate(wing.map(([x, y]) => [x * 0.56, y * 0.62]), 0.7, 0.08), C.bone, [s * 3.5, 0.5, 0.6], [Math.PI / 2, 0, s * 0.18], [s, 1, 1]);
    k.add('metal', G.cyl(0.9, 1.2, 7, 10), '#6a5d74', [s * 5.6, -1.2, -4], [Math.PI / 2, 0, 0]); k.add('glow', G.disc(0.7, 12), ['#ff7a5a', 1.4], [s * 5.6, -1.2, -7.6], [0, Math.PI, 0]); k.add('glow', G.sph(0.8, 12, 8), ['#ffd36a', 2.4], [s * 2, 2.1, -13]); k.add('metal', G.lathe([[0.9, 0], [1.5, 1.4], [2.2, 4], [2, 4]], 14), '#6a5d74', [s * 2.6, 0, 15], [Math.PI / 2, 0, 0]); k.add('glow', G.disc(1.8, 16), ['#5fe0cf', 2.6], [s * 2.6, 0, 18.7]); }
  for (let i = 0; i < 9; i++) { const z = -8 + i * 2.6, x = (R() - 0.5) * 5; k.add('metal', G.cyl(0.05, 0.05, 2.4, 4), '#6a5d74', [x, -4.4, z]); k.add(i % 3 ? 'metal' : 'glow', i % 2 ? G.sph(0.6, 10, 8) : G.tor(0.6, 0.16, 14), i % 3 ? '#ffd36a' : ['#ffcf7a', 1.8], [x, -5.8, z]); }
  k.add('metal', G.cyl(0.2, 0.3, 9, 6), C.walnut, [0, 9.6, 5]); k.add('paint', G.plate([[0, 0], [5, 0.8], [3.8, 2], [5, 3.4], [0, 3.6]], 0.08, 0), C.coral, [0, 10, 5], [0, -Math.PI / 2, 0]);
  return k.build({ cast: false, receive: false });
}
// Mother Tatter's flagship: a real nest, woven of wrecks, with stolen beacon lenses set in the rim.
export function nestShip() {
  const k = new Kit(), R = rng(404), g = new THREE.Group();
  for (let i = 0; i < 90; i++) { const a = R() * TAU, r = 62 + (R() - 0.5) * 26, y = (R() - 0.5) * 24 - Math.abs(r - 62) * 0.3, l = 24 + R() * 42, cols = [C.black, '#3b2f3d', '#54404a', C.walnut, C.bone, '#7a5a3a']; k.add(R() < 0.25 ? 'metal' : 'paint', R() < 0.5 ? G.box(2 + R() * 4, 2 + R() * 3, l, 0.5) : G.cyl(1 + R() * 1.6, 1 + R() * 2, l, 8), cols[(R() * 6) | 0], [Math.cos(a) * r, y, Math.sin(a) * r], [(R() - 0.5) * 0.7, -a + (R() - 0.5) * 0.8, R() < 0.5 ? Math.PI / 2 : (R() - 0.5)]); }
  k.add('paint', G.lathe([[0, -14], [30, -12], [54, -4], [58, 2], [50, 0], [28, -7], [0, -9]], 28), '#2b2130');
  for (let i = 0; i < 60; i++) { const a = R() * TAU, r = R() * 44; k.add(i % 4 ? 'metal' : 'glow', i % 3 ? G.sph(1 + R() * 1.4, 8, 6) : G.box(2, 2, 3, 0.2), i % 4 ? ['#ffd36a', 1] : [['#7dffe0', '#ffcf7a', '#ff9a8a'][i % 3], 1.8], [Math.cos(a) * r, -6 + R() * 2, Math.sin(a) * r]); }
  g.add(k.build({ cast: false, receive: false }));
  const bird = cutter(9); bird.scale.setScalar(2.1); bird.position.y = 12; g.add(bird); g.userData.bird = bird; return g;
}
export function lensMount() { const k = new Kit(); k.add('metal', G.tor(9, 1.3, 32), C.brass); [7, 5, 3.2].forEach((r, i) => k.add('glow', G.tor(r, 0.6, 32), ['#ffcf7a', 1.3 + i * 0.5], [0, 0, -i * 0.8])); k.add('glow', G.sph(1.6), ['#fff4d8', 3], [0, 0, -2]); k.add('metal', G.cyl(1.4, 2.4, 14, 10), '#5a4858', [0, 0, 7], [Math.PI / 2, 0, 0]); return k.build({ cast: false, receive: false }); }

// The Tithe Office vessel Final Notice: an enormous filing cabinet that has come for its money.
export function finalNotice() {
  const k = new Kit(), g = new THREE.Group(), gray = '#8d879c', dark = '#5b5569', lt = '#cfc8dc';
  k.add('paint', G.box(70, 150, 60, 3), gray); k.add('paint', G.box(82, 12, 72, 3), dark, [0, 78, 0]); k.add('paint', G.box(82, 10, 72, 3), dark, [0, -78, 0]); k.add('paint', G.box(40, 16, 40, 2), lt, [0, 91, 0]); k.add('metal', G.cyl(9, 13, 20, 8), C.brass, [0, 108, 0]); k.add('paint', G.cyl(16, 16, 7, 24), C.coral, [0, 121, 0]);
  for (const s of [-1, 1]) for (let r = 0; r < 12; r++) for (let c = 0; c < 6; c++) if ((r * 7 + c * 3) % 5) k.add('glow', G.cube(0.5, 5, 4), [(r + c) % 4 ? '#d9c8ff' : '#fff2c8', 1.1], [s * 35.2, -62 + r * 11, -22 + c * 9]);
  k.add('metal', G.box(60, 14, 24, 3), '#6f687e', [0, -40, 36]); for (let i = 0; i < 4; i++) k.add('glow', G.disc(5, 20), ['#c9a8ff', 2.4], [-21 + i * 14, -40, 48.6]);
  g.add(k.build({ cast: false, receive: false })); g.userData.drawers = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) { const d = new Kit(); d.add('paint', G.box(29, 28, 12, 1.4), lt); d.add('metal', G.box(12, 2.4, 3, 0.6), C.brass, [0, -4, -7.4]); d.add('paint', G.box(12, 6, 1, 0.3), C.cream, [0, 6, -6.2]); d.add('metal', G.cyl(2.6, 2.6, 9, 12), '#444', [-7, 0, -1], [Math.PI / 2, 0, 0]); d.add('metal', G.cyl(2.6, 2.6, 9, 12), '#444', [7, 0, -1], [Math.PI / 2, 0, 0]); const m = d.build({ cast: false, receive: false }); m.position.set(c ? 16.5 : -16.5, 50 - r * 33, -27); g.add(m); g.userData.drawers.push(m); }
  return g;
}
export function freighter() { const k = new Kit(), R = rng(8), cols = ['#b5573a', '#3f7f7a', '#c99a3e', '#7a5a7a', '#8a8f86']; k.add('paint', G.box(9, 7, 74, 1), '#4c4650'); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) for (const v of [-1, 1]) if (R() > 0.15) k.add('paint', G.box(9, 8, 10, 0.5), cols[(R() * 5) | 0], [s * 9, v * 5, -24 + i * 11]); k.add('paint', G.box(18, 14, 12, 2), C.cream, [0, 6, -40]); k.add('glow', G.box(14, 2.4, 1, 0.3), ['#ffd98a', 1.8], [0, 9, -46.2]); for (const s of [-1, 1]) { k.add('metal', G.cyl(3, 4.4, 9, 16), '#6a5d60', [s * 6, 0, 41], [Math.PI / 2, 0, 0]); k.add('glow', G.disc(3.6, 20), ['#ffb04a', 2.2], [s * 6, 0, 45.6]); } return k.build({ cast: false, receive: false }); }
export function lifeboat() { const k = new Kit(); k.add('paint', G.cap(2.2, 4.4, 16), '#f0673a', [0, 0, 0], [Math.PI / 2, 0, 0]); k.add('paint', G.cyl(2.28, 2.28, 1.2, 20), C.cream, [0, 0, 0], [Math.PI / 2, 0, 0]); k.add('glow', G.sph(0.8, 12, 8), ['#ffe9b8', 2], [0, 1.6, -2.4]); k.add('metal', G.cyl(0.1, 0.1, 3, 6), '#ddd', [0, 3, 1]); const g = k.build({ cast: false, receive: false }); const b = glowSprite('#ff7a4a', 16, 2.2); b.position.y = 4.8; g.add(b); g.userData.blink = b; return g; }
export function buoy() { const k = new Kit(); k.add('metal', G.tor(24, 0.9, 56), C.brass); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; k.add('glow', G.sph(1.1, 10, 8), ['#ffd98a', 2.2], [Math.cos(a) * 24, Math.sin(a) * 24, 0]); } return k.build({ cast: false, receive: false }); }
export function mirrorPod() { const k = new Kit(); k.add('paint', G.sph(1, 14, 10), '#fff'); k.add('paint', G.cone(2, 1.8, 12), C.bone, [0, 2.4, 0]); return k.build({ cast: false, receive: false }); }

// A beacon of the Lanternway: a lighthouse on its own small rock.
export function beacon(seed = 1) {
  const k = new Kit(), g = new THREE.Group();
  k.add('matte', G.rock(40, 3, 0.2, seed * 3.3), '#6a5a66', [0, -52, 0], [0, seed, 0], [1.3, 0.75, 1.1]); k.add('matte', G.rock(16, 2, 0.25, seed), '#57495a', [34, -40, 12]);
  k.add('paint', G.lathe([[17, -30], [15.5, -26], [12.5, -8], [10.4, 14], [9.4, 34], [9.8, 36]], 28), C.cream); [[-19, 14.6], [2, 11.8], [23, 10.1]].forEach(([y, r]) => k.add('paint', G.cyl(r * 0.985, r * 1.05, 9, 28), C.coral, [0, y, 0]));
  k.add('metal', G.cyl(14, 13, 2, 28), C.brass, [0, 37, 0]); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; k.add('metal', G.cyl(0.22, 0.22, 4, 6), C.brass, [Math.cos(a) * 13.4, 40, Math.sin(a) * 13.4]); k.add('metal', G.cyl(0.4, 0.4, 15, 6), C.brass, [Math.cos(a) * 8.6, 45.5, Math.sin(a) * 8.6]); } k.add('metal', G.tor(13.4, 0.3, 40), C.brass, [0, 42, 0], [Math.PI / 2, 0, 0]);
  k.add('paint', G.lathe([[0, 12], [2, 9.5], [7, 5], [10.6, 0.6], [10.6, 0]], 28), C.coral, [0, 53, 0]); k.add('metal', G.sph(1.7), C.brass, [0, 66, 0]);
  for (let i = 0; i < 6; i++) { const a = i * 1.7; k.add('glow', G.box(1.6, 3, 0.8, 0.2), ['#ffcf7a', 1.4], [Math.sin(a) * (14.7 - i * 0.85), -20 + i * 8.4, Math.cos(a) * (14.7 - i * 0.85)], [0, a, 0]); }
  g.add(k.build({ cast: false, receive: false }));
  const lens = new Kit(); lens.add('gloss', G.lathe([[3, -5.5], [5.4, -3], [6.4, 0], [5.4, 3], [3, 5.5]], 24), '#7a6a70'); for (let i = -2; i <= 2; i++) lens.add('metal', G.tor(6.4 - Math.abs(i) * 0.8, 0.3, 30), C.brass, [0, i * 2, 0], [Math.PI / 2, 0, 0]); const dark = lens.build({ cast: false, receive: false }); dark.position.y = 45.5; g.add(dark);
  const core = new THREE.Mesh(new THREE.SphereGeometry(5.6, 20, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd98a').multiplyScalar(6), fog: false })); core.position.y = 45.5; core.visible = false; g.add(core);
  const halo = glowSprite('#ffc66a', 190, 1.5); halo.position.y = 45.5; halo.material.opacity = 0; g.add(halo);
  const beams = new THREE.Group(); beams.position.y = 45.5; const bg = new THREE.CylinderGeometry(3, 60, 900, 24, 1, true); bg.translate(0, -450, 0);
  const bm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 }, col: { value: new THREE.Color('#ffc870') } }, vertexShader: 'varying float y;varying vec3 n,v;void main(){y=-position.y/900.;n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float y;varying vec3 n,v;uniform float a;uniform vec3 col;void main(){float f=pow(max(0.,abs(dot(n,v))),1.6);gl_FragColor=vec4(col*f*a*pow(max(0.,1.-y),1.7)*.9,1.);}' });
  for (const s of [0, Math.PI]) { const m = new THREE.Mesh(bg, bm); m.rotation.set(Math.PI / 2, 0, s); m.rotation.order = 'YXZ'; m.rotation.y = s; m.rotation.z = 0; m.frustumCulled = false; beams.add(m); } g.add(beams);
  g.userData = { core, halo, beams, bm, lampY: 45.5, seed }; return g;
}

// Hollowbacks: vast, gentle, and lit from inside. The body bends on the CPU, cheaply.
export function hollowback(scale = 1, tint = '#6f7fe8') {
  const g = new THREE.Group(), L = 150, geo = new THREE.CylinderGeometry(1, 1, L, 26, 44, true); geo.rotateX(Math.PI / 2);
  const p = geo.attributes.position, base = new Float32Array(p.count * 3), rib = new Float32Array(p.count);
  const prof = (t) => { const nose = Math.sqrt(Math.max(0, 1 - ((t < 0.16 ? 0.16 - t : 0) / 0.16) ** 2)), tail = t < 0.3 ? 1 : Math.pow(Math.max(0, 1 - (t - 0.3) / 0.7), 1.25) * 0.96 + 0.04; return 21 * nose * tail; };
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i), t = z / L + 0.5, r = prof(t), a = Math.atan2(p.getY(i), p.getX(i)); const flat = Math.sin(a) < 0 ? 0.72 : 0.95, w = 1.08; base.set([Math.cos(a) * r * w, Math.sin(a) * r * flat, z], i * 3); rib[i] = t; }
  geo.setAttribute('t', new THREE.BufferAttribute(rib, 1));
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { time: { value: 0 }, col: { value: new THREE.Color(tint) }, song: { value: new THREE.Color('#59d8d0') }, amt: { value: 0.35 }, sd: { value: new THREE.Vector3(0, 1, 0) }, dim: { value: 1 } },
    vertexShader: 'attribute float t;varying float vT;varying vec3 n,v,o;void main(){vT=t;o=position;n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);v=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying float vT;varying vec3 n,v,o;uniform float time,amt,dim;uniform vec3 col,song,sd;${NOISE}
    void main(){vec3 N=normalize(n);float up=N.y*.5+.5;float sp=n3(o*.22)*.6+n3(o*.7)*.4;vec3 base=mix(col*.75+vec3(.22,.2,.26),col*.22,up*.85);base*=.55+.75*sp;
     float l=max(dot(N,sd),0.);float rim=pow(max(0.,1.-abs(dot(N,normalize(v)))),2.5);vec3 c=base*(.32+.85*l)+song*rim*.38;
     float ribs=pow(max(0.,.5+.5*sin(vT*78.)),10.)*smoothstep(.1,.2,vT)*smoothstep(.75,.4,vT)*smoothstep(-.75,-.1,N.y)*smoothstep(.85,.25,N.y);float wave=.55+.45*sin(time*2.2-vT*16.);
     float dots=smoothstep(.72,.8,n3(vec3(o.x*.5,o.y*.5,o.z*.35)))*smoothstep(.2,-.4,N.y);
     c+=song*(ribs*wave*(1.+amt*5.)+dots*(.5+amt*2.));c+=song*amt*.22;gl_FragColor=vec4(c*dim,1.);}` });
  const body = new THREE.Mesh(geo, mat); body.frustumCulled = false; g.add(body);
  const fin = (s) => { const shp = [[0, -9], [22, 2], [46, 22], [38, 24], [18, 15], [0, 11]]; const m = new THREE.Mesh(G.plate(shp, 1.6, 0.8), mat); const n = m.geometry.attributes.position.count; m.geometry.setAttribute('t', new THREE.BufferAttribute(new Float32Array(n).fill(0.02), 1)); m.rotation.x = Math.PI / 2; m.scale.x = s; const h = new THREE.Group(); h.position.set(s * 17, -7, -28); h.add(m); g.add(h); return h; };
  const fins = [fin(-1), fin(1)]; const fl = new THREE.Mesh(G.plate([[0, -8], [16, 2], [34, 18], [20, 16], [0, 6], [-20, 16], [-34, 18], [-16, 2]], 1.4, 0.6), mat); fl.geometry.setAttribute('t', new THREE.BufferAttribute(new Float32Array(fl.geometry.attributes.position.count).fill(0.02), 1)); fl.rotation.x = Math.PI / 2; const fluke = new THREE.Group(); fluke.add(fl); g.add(fluke);
  const eyes = new Kit(); for (const s of [-1, 1]) { eyes.add('gloss', G.sph(2.3, 20, 14), '#120c1c', [s * 19.4, -1.5, -46]); eyes.add('glow', G.sph(0.75, 10, 8), ['#fff', 1.7], [s * 21, -0.4, -47.2]); eyes.add('matte', G.tor(2.7, 0.7, 24), tint, [s * 19.6, -1.5, -46], [0, Math.PI / 2, 0]); } g.add(eyes.build({ cast: false, receive: false }));
  g.scale.setScalar(scale); let tick = 0;
  g.userData = { mat, swim(time, amp = 1) { mat.uniforms.time.value = time; const w = time * 0.9; const bend = (z) => { const t = z / L + 0.5; return Math.sin(w - t * 3.4) * 15 * Math.pow(Math.max(0, t - 0.12), 1.5) * amp * 1.3; }; for (let i = 0; i < p.count; i++) { const z = base[i * 3 + 2]; p.array[i * 3] = base[i * 3]; p.array[i * 3 + 1] = base[i * 3 + 1] + bend(z); p.array[i * 3 + 2] = z; } p.needsUpdate = true; if (tick++ % 3 === 0) geo.computeVertexNormals(); fluke.position.set(0, bend(L / 2), L / 2 - 4); fluke.rotation.x = Math.cos(w - 3.4) * 0.45 * amp; fins.forEach((f, i) => { f.rotation.z = (i ? 1 : -1) * (Math.sin(w * 0.8) * 0.28 - 0.22) * amp; }); } };
  g.userData.swim(0); return g;
}

// The Hush. Not a monster so much as an absence with an outline.
export function hush(r = 260) {
  const g = new THREE.Group(), mk = (rad, det, k) => new THREE.Mesh(new THREE.IcosahedronGeometry(rad, det * 2), new THREE.ShaderMaterial({ transparent: k > 0, depthWrite: k === 0, side: THREE.FrontSide, blending: k ? THREE.NormalBlending : THREE.NoBlending, uniforms: { t: { value: 0 }, calm: { value: 0 }, hurt: { value: 0 }, op: { value: 1 }, song: { value: new THREE.Color('#000') } },
    vertexShader: `uniform float t,calm;varying vec3 n,v,o;varying float d;${NOISE.replace('i<6', 'i<3')}
     float f(vec3 p){return fbm(p*.0085+vec3(0.,t*.1,t*.06))*1.75+.1*n3(p*.03-t*.3);}
     void main(){vec3 N=normalize(position);d=f(position);vec3 q=position+N*(d-.8)*${(rad * 0.62).toFixed(1)}*mix(1.,.35,calm);o=q;n=normalize(mat3(modelMatrix)*N);vec4 w=modelMatrix*vec4(q,1.);v=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 n,v,o;varying float d;uniform float t,calm,hurt,op;uniform vec3 song;${NOISE}
     void main(){vec3 N=normalize(cross(dFdx(o),dFdy(o)));float rim=pow(max(0.,1.-abs(dot(N,normalize(v)))),3.);float e=pow(max(0.,1.-max(dot(normalize(n),normalize(v)),0.)),4.);
      float vein=pow(max(0.,1.-abs(fbm(o*.02+t*.1)*2.-1.)),9.);vec3 c=vec3(.004,.003,.008);c+=vec3(.16,.13,.34)*(rim*.2+e*.55);c+=vec3(1.,.42,.2)*vein*hurt*1.8;c+=song*(vein*3.+e*1.4);
      vec3 star=vec3(1.,.93,.8)*step(.9965,h31(floor(o*.32)))*calm*4.;c+=star+vec3(.35,.25,.75)*calm*vein*.9;${k ? 'float a=smoothstep(.0,.8,e)*.0+pow(max(0.,max(dot(normalize(n),normalize(v)),0.)),2.)*.55*op;gl_FragColor=vec4(c,a);' : 'gl_FragColor=vec4(c,1.);'}}` }));
  const core = mk(r, 24, 0), veil = mk(r * 1.28, 16, 1); core.frustumCulled = veil.frustumCulled = false; g.add(core, veil);
  g.userData = { core, veil, set(k, v) { for (const m of [core, veil]) m.material.uniforms[k].value = v; }, song(c, a) { for (const m of [core, veil]) m.material.uniforms.song.value.set(c).multiplyScalar(a); } }; return g;
}
export function hushling() { const g = new THREE.Group(), m = new THREE.Mesh(G.rock(7, 2, 0.5, 5), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, hurt: { value: 0 } }, vertexShader: `uniform float t;varying vec3 n,v;${NOISE} void main(){vec3 q=position*(1.+.45*(n3(position*.25+t*1.6)-.4));n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(q,1.);v=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: 'varying vec3 n,v;uniform float hurt;void main(){float e=pow(max(0.,1.-max(dot(normalize(n),v),0.)),2.5);gl_FragColor=vec4(vec3(.005,.004,.01)+vec3(.42,.32,1.)*e*1.25+vec3(1.,.5,.2)*hurt,1.);}' })); g.add(m); for (const s of [-1, 1]) { const e = glowSprite('#cbbcff', 4.4, 2.4); e.position.set(s * 2.4, 1, -7.4); g.add(e); } g.userData.m = m; return g; }

const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
const rockGeos = {}; export function rock(r, seed = 1, color = '#7a6672') { const key = (seed | 0) % 5 + color; if (!rockGeos[key]) { const g = new Kit().add('matte', G.rock(1, 5, 0.34, (seed | 0) % 5 * 2.3 + 1), color).build().children[0].geometry; g.userData.shared = true; rockGeos[key] = g; } const m = new THREE.Mesh(rockGeos[key], rockMat); m.scale.set(r, r * (0.7 + ((seed * 0.37) % 0.5)), r); return group(m); }
export { MATS };
