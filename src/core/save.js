// Progress and settings, kept in this browser. Everything still works if storage is unavailable.
const KEY = 'lanternway.v1';
const fresh = () => ({ lamps: {}, refits: [], flags: {}, best: 0, watch: 0, seenIntro: false, settings: { music: 0.7, sfx: 0.85, voice: 0.7, assist: true, invert: false, shake: 1, mode: 'steady', quality: 'auto' } });
export const save = {
  data: fresh(),
  load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) { const f = fresh(); this.data = { ...f, ...d, settings: { ...f.settings, ...d.settings } }; } } catch { /* private mode */ } return this.data; },
  store() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* private mode */ } },
  wipe() { const s = this.data.settings; Object.assign(this.data, fresh(), { settings: s }); this.store(); },
  get s() { return this.data.settings; },
};
