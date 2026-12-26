// Playtest bot. Injected by tools/playtest.cjs; plays through the public surface a person has (orders, choices, lamps).
window.startBot = ({ skill = 0.8, speed = 6, choice = 0, react = 0.5 } = {}) => {
  const L = window.lanternway, g = L.game, h = L.hud, heard = []; const glow = h.glowLamp.bind(h); h.glowLamp = (i, ms) => { if (h.lampBusy) heard.push(i); glow(i, ms); }; const wait = h.lampWait.bind(h); h.lampWait = (w) => { if (w) heard.length = 0; wait(w); };
  const st = { minHull: 1, crises: 0, log: [], lastGoal: '', maxGap: 0, t0: 0 }; let press = 0, plan = null, lampT = 0, choiceT = 0, busyFor = 0; const up = g.update.bind(g);
  const think = (dt) => {
    const s = g.ship; st.minHull = Math.min(st.minHull, s.hull / s.hullMax); const goal = document.querySelector('#goal b').textContent; if (goal !== st.lastGoal && !document.querySelector('#goal').hidden) { st.log.push(Math.round(g.dir.time - st.t0) + 's ' + goal); st.lastGoal = goal; }
    if (h.choosing) { if ((choiceT += dt) > 0.7) { choiceT = 0; if (g.crisis) st.crises++; h.pickChoice(g.crisis ? (Math.random() * 2) | 0 : Math.min(choice, h.choosing.n - 1)); } return; } choiceT = 0;
    if (h.lampKeys && !h.lampBusy && heard.length) { if ((lampT += dt) > 0.35) { lampT = 0; h.pressLamp(heard.shift()); } return; }
    if (g.ctx && (press += dt) > 1) { press = 0; g.order('context'); } if (g.speaking && Math.random() < dt * 0.25) g.skipLine();
    const hv = g.bolts.find((b) => b.heavy); if (hv) { if (hv.plan === undefined) hv.plan = Math.random() < skill ? g.braceWin * (0.25 + Math.random() * 0.5) : g.braceWin * (1.4 + Math.random()); if (hv.d - hv.t < hv.plan && !hv.done2) { hv.done2 = true; g.order('brace'); } }
    if (g.target && s.charge >= 1 && s.lanceLock <= 0 && g.allow.fire) { if (!plan) plan = { off: (Math.random() - 0.5) * 2 * (1 - skill) * 0.42, wait: Math.random() * react }; plan.wait -= dt; if (plan.wait <= 0 && Math.abs(g.phase - g.mark - plan.off) * g.period < 0.025) { g.order('fire'); plan = null; } }
    if (s.spirit >= 100 && (g.enemies.length || goal.startsWith('Full beam')) && g.beaming <= 0) g.order('beam'); if (g.allow.scan && Math.random() < dt * 0.6 && !g.scan && (g.pingFn || g.things.some((t) => t.scan && !t.scanned))) g.order('scan');
    if (g.allow.power) { const want = L.bot.want ? L.bot.want(g) : g.enemies.length ? (s.shield < 35 ? 'shields' : s.shield > 80 ? 'lances' : s.focus) : goal.includes('Run from') || goal.includes('lifeboat') || goal.includes('engines') ? 'engines' : null; if (want !== s.focus && (busyFor -= dt) < 0) { busyFor = 1.5; const k = { engines: '1', lances: '2', shields: '3' }[want || s.focus]; if (k) g.order(k); } }
  };
  g.update = (raw) => { const n = speed; for (let i = 0; i < n; i++) { if (g.running && !g.paused) think(1 / 60); up(1 / 60); if (g.paused) break; } }; L.bot = st; return st;
};
