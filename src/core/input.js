// Steering by drag (mouse or finger), keyboard or gamepad; taps on the view; key bindings for orders.
import { clamp } from './util.js';
export class Input {
  constructor(el) {
    this.el = el; this.keys = new Set(); this.steer = { x: 0, y: 0, active: false }; this.drag = null; this.pointer = { x: 0, y: 0 };
    this.onOrder = () => {}; this.onTap = () => {}; this.enabled = true; this.pad = {}; this.inMenu = () => false; this.onMenu = () => {};
    el.addEventListener('pointerdown', (e) => { if (this.drag) return; try { el.setPointerCapture(e.pointerId); } catch { /* synthetic */ } this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, t: performance.now(), moved: 0 }; });
    el.addEventListener('pointermove', (e) => {
      this.pointer.x = (e.clientX / innerWidth) * 2 - 1; this.pointer.y = (e.clientY / innerHeight) * 2 - 1;
      const d = this.drag; if (!d || d.id !== e.pointerId) return;
      d.cx = e.clientX; d.cy = e.clientY; d.moved = Math.max(d.moved, Math.hypot(d.cx - d.x, d.cy - d.y));
      const R = this.radius, dx = d.cx - d.x, dy = d.cy - d.y, L = Math.hypot(dx, dy);
      if (L > R * 1.35) { d.x = d.cx - (dx / L) * R * 1.35; d.y = d.cy - (dy / L) * R * 1.35; } // the stick follows your thumb
    });
    const up = (e) => { const d = this.drag; if (!d || d.id !== e.pointerId) return; this.drag = null; if (d.moved < 9 && performance.now() - d.t < 350) this.onTap(e.clientX, e.clientY); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { this.drag = null; });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase(); if (this.inMenu()) { if (k === 'escape' || (k === 'p' && !e.repeat)) { e.preventDefault(); this.onOrder(k, e); } else if (k.startsWith('arrow') && !e.target.closest?.('input')) { e.preventDefault(); this.onMenu(k === 'arrowup' || k === 'arrowleft' ? -1 : 1); } return; }
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
      if (e.repeat) return; this.keys.add(k); this.onOrder(k, e);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => { this.keys.clear(); this.drag = null; });
  }
  // Gamepad buttons are read every frame, paused or not, so a pad can work the menus as well as the ship.
  pollPad() {
    const gp = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find((g) => g && g.connected); if (!gp) return;
    const map = { 7: ' ', 0: ' ', 6: 'shift', 1: 'shift', 2: 'e', 3: 'q', 5: 'r', 4: 'tab', 8: 'c', 9: 'escape', 12: '3', 13: 'enter', 14: '1', 15: '2' };
    for (const i in map) { const on = !!(gp.buttons[i] && gp.buttons[i].pressed); if (on && !this.pad[i]) { const step = { 12: -1, 14: -1, 13: 1, 15: 1 }[i]; if (this.inMenu(true) && i !== '9') { if (step) this.onMenu(step); else if (i === '0') this.onMenu(0); } else this.onOrder(map[i], null); } this.pad[i] = on; }
  }
  get radius() { return clamp(Math.min(innerWidth, innerHeight) * 0.16, 56, 120); }
  update(invert) {
    let x = 0, y = 0; const k = this.keys;
    if (k.has('a') || k.has('arrowleft')) x -= 1; if (k.has('d') || k.has('arrowright')) x += 1;
    if (k.has('w') || k.has('arrowup')) y += 1; if (k.has('s') || k.has('arrowdown')) y -= 1;
    const d = this.drag;
    if (d && d.moved > 6) { const R = this.radius; x += clamp((d.cx - d.x) / R, -1, 1); y -= clamp((d.cy - d.y) / R, -1, 1); }
    const gp = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find((g) => g && g.connected);
    if (gp) {
      const dz = (v) => (Math.abs(v) < 0.16 ? 0 : v); x += dz(gp.axes[0] || 0); y -= dz(gp.axes[1] || 0);
    }
    if (invert) y = -y;
    this.steer.x = clamp(x, -1, 1); this.steer.y = clamp(y, -1, 1); this.steer.active = Math.abs(x) + Math.abs(y) > 0.05;
  }
}
