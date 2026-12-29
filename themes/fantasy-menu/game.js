// game.js - the "menu screen" layer: original generated jazz per page, sound effects, XP / levels / daily quests / badges, game-style menu + journal.
// Everything is generated in the browser (Web Audio). Progress lives in localStorage on this device only.
(() => {
  'use strict';
  if (window.__gameLayer) return;
  window.__gameLayer = true;

  const KEY = 'dinedesk.game.v1';
  const q = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PAGE = /^\/cashier/.test(location.pathname) ? 'cashier' : /^\/kitchen/.test(location.pathname) ? 'kitchen' : /^\/admin/.test(location.pathname) ? 'admin' : 'login';

  // ================= state =================
  const DEF = { xp: 0, sound: true, day: '', quests: {}, done: {}, ach: {}, pending: [], stats: {} };
  let S;
  try { S = Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { S = Object.assign({}, DEF); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
  const today = () => new Date().toISOString().slice(0, 10);
  function rollDay() { if (S.day !== today()) { S.day = today(); S.quests = {}; S.done = {}; save(); } }
  rollDay();

  const need = (lv) => 80 + 40 * (lv - 1);
  function levelInfo(xp) { let lv = 1, rem = xp; while (rem >= need(lv)) { rem -= need(lv); lv++; } return { lv, rem, next: need(lv) }; }
  const RANKS = ['Rookie Server', 'Line Cook', 'Table Captain', 'Floor Manager', 'Head Chef', "Maitre d'", 'Restaurateur', 'Legend'];
  const rankOf = (lv) => RANKS[Math.min(RANKS.length - 1, Math.floor((lv - 1) / 2))];

  const QUESTS = [
    { id: 'orders', text: 'Open 3 orders', need: 3, ev: 'order' },
    { id: 'pay', text: 'Take 2 payments', need: 2, ev: 'pay' },
    { id: 'serve', text: 'Advance 5 kitchen dishes', need: 5, ev: 'serve' },
    { id: 'dish', text: 'Add 4 dishes to orders', need: 4, ev: 'item' },
    { id: 'menu', text: 'Create or edit a menu item', need: 1, ev: 'menu' },
    { id: 'photo', text: 'Upload one image', need: 1, ev: 'upload' },
  ];
  const st = (k) => (S.stats[k] || 0);
  const ACH = [
    { id: 'login', name: 'Awakening', desc: 'Log in for the first time', ok: () => st('logins') >= 1 },
    { id: 'o1', name: 'First Reservation', desc: 'Open an order', ok: () => st('orders') >= 1 },
    { id: 'o10', name: 'Regular Hours', desc: 'Open 10 orders', ok: () => st('orders') >= 10 },
    { id: 'p1', name: 'Cha-Ching', desc: 'Take a payment', ok: () => st('pay') >= 1 },
    { id: 'p10', name: 'Cashier Ace', desc: 'Take 10 payments', ok: () => st('pay') >= 10 },
    { id: 's10', name: 'Flame Keeper', desc: 'Advance 10 dishes', ok: () => st('served') >= 10 },
    { id: 'm1', name: "Chef's Pen", desc: 'Create or edit a menu item', ok: () => st('menu') >= 1 },
    { id: 'u1', name: 'Picture Perfect', desc: 'Upload an image', ok: () => st('uploads') >= 1 },
    { id: 'qr', name: 'Scan Me', desc: 'Upload the payment QR', ok: () => st('qr') >= 1 },
    { id: 'l5', name: 'Rising Star', desc: 'Reach level 5', ok: () => levelInfo(S.xp).lv >= 5 },
    { id: 'all', name: 'Daily Grind', desc: 'Clear every daily quest', ok: () => QUESTS.every((x) => S.done[x.id]) },
  ];

  // ================= audio =================
  let ctx = null, master, lp, musBus, sfxBus, drumBus, verb, noiseBuf;
  let playing = false, timer = null, nextT = 0, step = 0, song = null, stepDur = 0.2, walkNotes = [], mel = { idx: 4, count: 0, restUntil: 0 };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function initAudio() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0.5;
    master.connect(comp); comp.connect(ctx.destination);
    musBus = ctx.createGain(); musBus.gain.value = 0.5; musBus.connect(lp); lp.connect(master);
    drumBus = ctx.createGain(); drumBus.gain.value = 0.9; drumBus.connect(musBus);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.55; sfxBus.connect(master);
    verb = ctx.createConvolver();
    const n = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
    verb.buffer = ir;
    const vg = ctx.createGain(); vg.gain.value = 0.3; verb.connect(vg); vg.connect(lp);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    return ctx;
  }
  function env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(t, midi, type, dur, vel, bus, a) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = mtof(midi); o.connect(g); env(g, t, a || 0.01, dur, vel); g.connect(bus || musBus);
    o.start(t); o.stop(t + dur + (a || 0.01) + 0.05);
  }
  function rhodes(t, midi, dur, vel) {
    const f = mtof(midi), car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    car.frequency.value = f; mod.frequency.value = f * 2;
    mg.gain.setValueAtTime(f * 1.3, t); mg.gain.exponentialRampToValueAtTime(f * 0.04, t + dur * 0.9);
    mod.connect(mg); mg.connect(car.frequency); car.connect(g); env(g, t, 0.008, dur, vel);
    g.connect(musBus); g.connect(verb);
    car.start(t); mod.start(t); car.stop(t + dur + 0.1); mod.stop(t + dur + 0.1);
  }
  function vibes(t, midi, dur, vel) {
    const g = ctx.createGain(); env(g, t, 0.006, dur, vel); g.connect(musBus); g.connect(verb);
    [[1, 1], [4, 0.18]].forEach(([m, a]) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = mtof(midi) * m; og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.1); });
  }
  function bass(t, midi) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = mtof(midi); f.type = 'lowpass'; f.frequency.setValueAtTime(950, t); f.frequency.exponentialRampToValueAtTime(240, t + 0.4);
    o.connect(f); f.connect(g); env(g, t, 0.012, 0.42, 0.34); g.connect(musBus); o.start(t); o.stop(t + 0.5);
  }
  function noise(t, dur, type, freq, qv, vel, bus) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = qv; s.connect(f); f.connect(g); env(g, t, 0.003, dur, vel); g.connect(bus || drumBus);
    s.start(t, Math.random() * 0.8); s.stop(t + dur + 0.05);
  }
  function kick(t, vel) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.13); o.connect(g); env(g, t, 0.004, 0.2, vel); g.connect(drumBus); o.start(t); o.stop(t + 0.3);
  }

  // One original tune per page: same swing and sound, different key, tempo and mood.
  const SONGS = {
    login:   { bpm: 80,  chords: [{ r: 38, m: 1, v: [53, 57, 60, 64] }, { r: 43, m: 0, v: [59, 64, 65, 69] }, { r: 36, m: 0, v: [55, 59, 62, 64] }, { r: 45, m: 1, v: [60, 64, 67, 71] }], scale: [60, 62, 64, 67, 69, 72, 74, 76, 79, 81] },
    cashier: { bpm: 96,  chords: [{ r: 43, m: 1, v: [58, 62, 65, 69] }, { r: 36, m: 0, v: [62, 64, 69, 70] }, { r: 41, m: 0, v: [57, 60, 64, 67] }, { r: 38, m: 1, v: [53, 57, 60, 64] }], scale: [65, 67, 69, 72, 74, 77, 79, 81, 84] },
    kitchen: { bpm: 112, chords: [{ r: 36, m: 1, v: [51, 55, 58, 62] }, { r: 41, m: 0, v: [57, 60, 63, 67] }, { r: 46, m: 0, v: [50, 53, 57, 60] }, { r: 43, m: 0, v: [59, 65, 70, 74] }], scale: [70, 72, 74, 77, 79, 82, 84, 86] },
    admin:   { bpm: 72,  chords: [{ r: 39, m: 0, v: [55, 58, 62, 65] }, { r: 36, m: 1, v: [51, 55, 58, 62] }, { r: 41, m: 1, v: [56, 60, 63, 67] }, { r: 46, m: 0, v: [62, 67, 68, 72] }], scale: [63, 65, 67, 70, 72, 75, 77, 79, 82] },
  };
  const fit = (m) => { while (m > 50) m -= 12; while (m < 36) m += 12; return m; };
  function makeWalk(bar) {
    const c = song.chords[bar], nx = song.chords[(bar + 1) % 4], r = fit(c.r), nr = fit(nx.r);
    return [r, r + (c.m ? 3 : 4), r + 7, nr + (Math.random() < 0.5 ? -1 : 1)];
  }
  function playStep(n, t) {
    const bar = Math.floor(n / 12) % 4, s = n % 12, beat = Math.floor(s / 3), sub = s % 3, beatDur = stepDur * 3, ch = song.chords[bar];
    if (s === 0) walkNotes = makeWalk(bar);
    if (sub === 0 || (sub === 2 && (beat === 1 || beat === 3))) noise(t, sub === 0 ? 0.5 : 0.3, 'highpass', 7200, 0.4, sub === 0 ? (beat % 2 ? 0.07 : 0.05) : 0.04);
    if (sub === 0 && (beat === 1 || beat === 3)) { noise(t, 0.06, 'highpass', 9500, 0.8, 0.06); noise(t, 0.26, 'bandpass', 2600, 0.6, 0.05); }
    if (sub === 2 && beat === 2 && Math.random() < 0.4) noise(t, 0.12, 'bandpass', 3000, 0.8, 0.045);
    if (sub === 0 && beat === 0 && bar % 2 === 0) kick(t, 0.2);
    if (sub === 0 && beat === 2 && Math.random() < 0.35) kick(t, 0.1);
    if (sub === 0) bass(t, walkNotes[beat]);
    const stab = (dur, vel) => ch.v.forEach((m, i) => rhodes(t + i * 0.011, m, dur, vel));
    if (s === 0 && Math.random() < 0.92) stab(beatDur * 1.9, 0.12);
    else if (beat === 1 && sub === 2 && Math.random() < 0.65) stab(beatDur * 0.55, 0.09);
    else if (beat === 3 && sub === 0 && Math.random() < 0.4) stab(beatDur * 0.55, 0.08);
    else if (beat === 2 && sub === 2 && Math.random() < 0.3) stab(beatDur * 0.5, 0.07);
    if ((sub === 0 || sub === 2) && t >= mel.restUntil && Math.random() < (sub === 0 ? 0.26 : 0.2)) {
      const sc = song.scale, steps = [-2, -1, -1, 0, 1, 1, 2];
      mel.idx = Math.max(0, Math.min(sc.length - 1, mel.idx + steps[Math.floor(Math.random() * steps.length)]));
      vibes(t, sc[mel.idx], beatDur * (0.8 + Math.random() * 1.4), 0.1);
      if (++mel.count >= 4 + Math.floor(Math.random() * 3)) { mel.count = 0; mel.restUntil = t + stepDur * (12 + Math.floor(Math.random() * 12)); }
    }
  }
  function tick() { while (nextT < ctx.currentTime + 0.14) { playStep(step, nextT); nextT += stepDur; step++; } }
  function startMusic() {
    if (!ctx || playing || !S.sound || ctx.state !== 'running') return;
    song = SONGS[PAGE]; stepDur = 60 / song.bpm / 3; step = 0; nextT = ctx.currentTime + 0.15; mel = { idx: 4, count: 0, restUntil: nextT + stepDur * 12 };
    playing = true; master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.9);
    timer = setInterval(tick, 25); setHint(false);
  }
  function stopMusic() {
    if (!ctx || !playing) return;
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    clearInterval(timer); playing = false;
  }

  // sound effects
  function sfx(name) {
    if (!S.sound || !ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime, T = (m, type, d, v, dt) => tone(t + (dt || 0), m, type, d, v, sfxBus, 0.004);
    if (name === 'blip') T(88, 'triangle', 0.05, 0.05);
    else if (name === 'move') T(79, 'triangle', 0.07, 0.08);
    else if (name === 'confirm') { T(79, 'sine', 0.1, 0.13); T(86, 'sine', 0.18, 0.13, 0.07); }
    else if (name === 'back') { T(72, 'sine', 0.09, 0.1); T(67, 'sine', 0.14, 0.1, 0.06); }
    else if (name === 'xp') { T(91, 'triangle', 0.1, 0.09); T(96, 'triangle', 0.16, 0.09, 0.07); }
    else if (name === 'coin') { T(95, 'square', 0.07, 0.05); T(100, 'square', 0.22, 0.05, 0.07); T(107, 'sine', 0.3, 0.07, 0.07); }
    else if (name === 'level') [72, 76, 79, 84, 88].forEach((m, i) => { T(m, 'triangle', 0.35, 0.13, i * 0.09); T(m - 12, 'sine', 0.35, 0.09, i * 0.09); });
    else if (name === 'ach') { [76, 83, 88].forEach((m, i) => T(m, 'sine', 0.4, 0.12, i * 0.1)); }
  }
  let lastHover = null, lastHoverT = 0;
  document.addEventListener('mouseover', (e) => {
    const t = e.target.closest && e.target.closest('button, a, .tile, .item, tbody tr, .gm-item');
    if (!t || t === lastHover || performance.now() - lastHoverT < 70) return;
    lastHover = t; lastHoverT = performance.now(); sfx('blip');
  });
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('button') && !e.target.closest('[data-a="music"]')) sfx('confirm'); });

  // ================= UI: notices =================
  let toasts, hint;
  function toast(title, sub, kind) {
    if (!toasts) { toasts = el('div', 'gm-toasts'); document.body.appendChild(toasts); }
    const t = el('div', 'gm-toast ' + (kind || 'xp'), `<b>${esc(title)}</b><span>${esc(sub || '')}</span>`);
    toasts.appendChild(t);
    while (toasts.children.length > 4) toasts.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 450); }, 3300);
  }
  function levelSplash(lv) {
    const d = el('div', 'gm-levelup', `<div class="gm-lu-slab"><small>Level up</small><b>LV ${lv}</b><em>${esc(rankOf(lv))}</em></div>`);
    d.addEventListener('click', () => d.remove());
    document.body.appendChild(d); setTimeout(() => d.classList.add('out'), 2300); setTimeout(() => d.remove(), 2800);
  }
  function setHint(on) { if (hint) hint.hidden = !on; }

  // ================= XP engine =================
  let defer = false;
  function notify(title, sub, kind) { if (defer) { S.pending.push([title, sub, kind]); } else toast(title, sub, kind); }
  function addXp(n, label) {
    const before = levelInfo(S.xp).lv; S.xp += n;
    notify('+' + n + ' XP', label, 'xp');
    const after = levelInfo(S.xp).lv;
    if (after > before) { if (defer) notify('LEVEL UP', 'You are now level ' + after, 'quest'); else { levelSplash(after); sfx('level'); } }
    else if (!defer) sfx('xp');
  }
  function checkAch() {
    ACH.forEach((a) => { if (!S.ach[a.id] && a.ok()) { S.ach[a.id] = today(); notify('BADGE', a.name, 'ach'); if (!defer) sfx('ach'); addXp(30, 'Badge: ' + a.name); } });
  }
  function fire(ev, xp, label) {
    rollDay(); defer = ev === 'login';
    const k = { order: 'orders', item: 'items', pay: 'pay', serve: 'served', menu: 'menu', upload: 'uploads', qr: 'qr', login: 'logins', user: 'users' }[ev];
    if (k) S.stats[k] = st(k) + 1;
    let gain = xp;
    QUESTS.filter((x) => x.ev === ev && !S.done[x.id]).forEach((x) => {
      S.quests[x.id] = (S.quests[x.id] || 0) + 1;
      if (S.quests[x.id] >= x.need) { S.done[x.id] = true; gain += 40; notify('QUEST CLEAR', x.text, 'quest'); }
    });
    if (ev === 'pay') sfx('coin');
    addXp(gain, label); checkAch(); save(); refreshHud(); defer = false;
  }
  function onApi(m, u, r) {
    if (!r || r.status < 200 || r.status >= 300) return;
    u = String(u).split('?')[0];
    if (m === 'POST' && u === '/api/auth/login') return fire('login', 15, 'Welcome back');
    if (m === 'POST' && u === '/api/orders') return fire('order', 20, 'Order opened');
    if (m === 'POST' && /^\/api\/orders\/\d+\/items$/.test(u)) return fire('item', 5, 'Dish added');
    if (m === 'POST' && /^\/api\/orders\/\d+\/checkout$/.test(u)) return fire('pay', 50, 'Payment complete');
    if (m === 'PATCH' && /^\/api\/kitchen\/items\/\d+\/advance$/.test(u)) return fire('serve', 12, 'Dish advanced');
    if (m === 'POST' && u === '/api/menu') return fire('menu', 25, 'New dish on the menu');
    if (m === 'PUT' && /^\/api\/menu\/\d+$/.test(u)) return fire('menu', 10, 'Menu updated');
    if (m === 'POST' && u === '/api/uploads/image') return fire('upload', 15, 'Image uploaded');
    if (m === 'POST' && u === '/api/uploads/qr') return fire('qr', 30, 'QR code ready');
    if (m === 'POST' && u === '/api/users') return fire('user', 20, 'Teammate recruited');
    if (m !== 'GET' && !/logout/.test(u)) fire('misc', 3, 'Action complete');
  }
  if (typeof window.api === 'function') {
    const orig = window.api;
    window.api = async function () { const r = await orig.apply(this, arguments); try { onApi(arguments[0], arguments[1], r); } catch (e) { /* never break the app */ } return r; };
  }

  // ================= UI: HUD, bar, menu, journal =================
  let hud = null;
  function refreshHud() {
    const i = levelInfo(S.xp);
    if (hud) { q('.lv b', hud).textContent = i.lv; q('.xpbar i', hud).style.width = Math.round(i.rem / i.next * 100) + '%'; q('.rank', hud).textContent = rankOf(i.lv); }
    const jp = q('.gm-journal'); if (jp) renderJournal(jp);
  }
  function buildHud() {
    const h = q('header');
    if (PAGE === 'login' || !h) return;
    hud = el('div', 'hud', '<span class="lv">LV <b>1</b></span><div class="xpbar"><i></i></div><span class="rank"></span>');
    hud.title = 'Open the journal (J)'; hud.addEventListener('click', openJournal);
    h.insertBefore(hud, document.getElementById('me'));
  }
  let bar;
  function buildBar() {
    bar = el('div', 'gm-bar', '<span class="gm-hint" hidden>Click or press any key to start the music</span>' +
      '<button type="button" data-a="menu"><i class="k">M</i>Menu</button><button type="button" data-a="journal"><i class="k">J</i>Journal</button>' +
      '<button type="button" data-a="music"><i class="k">N</i><span>Music</span></button>');
    hint = q('.gm-hint', bar);
    bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a; if (a === 'menu') openMenu(); else if (a === 'journal') openJournal(); else toggleSound(); });
    document.body.appendChild(bar); labelMusic();
  }
  function labelMusic() { const b = q('[data-a="music"] span', bar); if (b) b.textContent = 'Music ' + (S.sound ? 'on' : 'off'); q('[data-a="music"]', bar).classList.toggle('off', !S.sound); }
  function toggleSound() {
    if (S.sound) { sfx('back'); S.sound = false; stopMusic(); setHint(false); }
    else { S.sound = true; unlock(true); }
    save(); labelMusic();
  }

  let menuEl = null, menuOpen = false, sel = 0, entries = [], leaving = false;
  const SUBS = { Cashier: 'Take orders and payments', Kitchen: 'Fire the tickets', Admin: 'Run the house' };
  function go(href) { if (leaving) return; leaving = true; sfx('confirm'); document.documentElement.classList.add('leaving'); setTimeout(() => { location.href = href; }, 430); }
  function menuEntries() {
    const pages = [...document.querySelectorAll('#nav a')].map((a) => ({ label: a.textContent.trim(), sub: SUBS[a.textContent.trim()] || 'Go', run: () => { closeMenu(true); go(a.getAttribute('href')); } }));
    const out = pages.concat([{ label: 'Journal', sub: 'Level, quests and badges', run: () => { closeMenu(true); openJournal(); } }, { label: 'Music', sub: S.sound ? 'On - tap to mute' : 'Off - tap to play', keep: true, run: toggleSound }]);
    const lo = document.getElementById('logoutBtn'); if (lo) out.push({ label: 'System', sub: 'Log out', run: () => { closeMenu(true); lo.click(); } });
    return out;
  }
  function select(i) { if (!menuEl) return; sel = (i + entries.length) % entries.length; menuEl.querySelectorAll('.gm-item').forEach((n, k) => n.classList.toggle('sel', k === sel)); }
  function openMenu() {
    if (menuOpen) return; closeJournal(); menuOpen = true; entries = menuEntries(); sel = 0;
    const i = levelInfo(S.xp), qd = QUESTS.filter((x) => S.done[x.id]).length;
    menuEl = el('div', 'gm-menu', '<div class="gm-bg"></div><div class="gm-splat"></div><ul class="gm-list">' +
      entries.map((e, k) => `<li class="gm-item${k === 0 ? ' sel' : ''}" style="--i:${k}" data-i="${k}"><span class="gm-word">${esc(e.label)}</span><em class="gm-sub">${esc(e.sub)}</em></li>`).join('') + '</ul>' +
      `<div class="gm-side"><div class="gm-stat"><small>Level</small><b>${i.lv}</b></div><div class="gm-stat"><small>Total XP</small><b>${S.xp}</b></div><div class="gm-stat"><small>Quests</small><b>${qd}/${QUESTS.length}</b></div></div>` +
      '<button type="button" class="gm-close"><i class="k">Esc</i>Back</button>');
    menuEl.addEventListener('click', (e) => { const it = e.target.closest('.gm-item'); if (it) activate(+it.dataset.i); else if (e.target.closest('.gm-close') || e.target.classList.contains('gm-bg')) closeMenu(); });
    menuEl.addEventListener('mouseover', (e) => { const it = e.target.closest('.gm-item'); if (it && +it.dataset.i !== sel) select(+it.dataset.i); });
    document.body.appendChild(menuEl); document.documentElement.classList.add('gm-lock'); sfx('confirm');
    if (lp) lp.frequency.setTargetAtTime(9000, ctx.currentTime, 0.15);
  }
  function activate(i) {
    const e = entries[i]; if (!e) return; e.run();
    if (e.keep && menuEl) { entries = menuEntries(); const n = menuEl.querySelectorAll('.gm-item')[i]; if (n) q('.gm-sub', n).textContent = entries[i].sub; }
  }
  function closeMenu(silent) {
    if (!menuOpen) return; menuOpen = false; const m = menuEl; m.classList.add('out'); setTimeout(() => m.remove(), 380);
    document.documentElement.classList.remove('gm-lock'); if (!silent) sfx('back');
    if (lp) lp.frequency.setTargetAtTime(2600, ctx.currentTime, 0.3);
  }

  let jEl = null;
  function renderJournal(box) {
    const i = levelInfo(S.xp);
    box.innerHTML = `<div class="gm-card"><button type="button" class="gm-x"><i class="k">Esc</i>Close</button>
      <div class="gm-jt">Journal</div>
      <div class="gm-top"><div class="gm-lvbig"><small>LV</small>${i.lv}</div><div class="gm-xpcol"><div class="gm-rankbig">${esc(rankOf(i.lv))}</div><div class="xpbar big"><i style="width:${Math.round(i.rem / i.next * 100)}%"></i></div><small>${i.rem} / ${i.next} XP to the next level</small></div></div>
      <div class="gm-h">Daily quests</div><ul class="gm-quests">${QUESTS.map((x) => { const p = Math.min(S.quests[x.id] || 0, x.need), d = S.done[x.id]; return `<li class="${d ? 'done' : ''}"><span>${esc(x.text)}</span><div class="xpbar"><i style="width:${Math.round(p / x.need * 100)}%"></i></div><em>${d ? 'CLEAR' : p + '/' + x.need}</em></li>`; }).join('')}</ul>
      <div class="gm-h">Badges</div><div class="gm-badges">${ACH.map((a) => `<div class="gm-badge ${S.ach[a.id] ? 'on' : ''}"><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></div>`).join('')}</div></div>`;
    q('.gm-x', box).addEventListener('click', closeJournal);
  }
  function openJournal() { if (jEl) return; closeMenu(true); jEl = el('div', 'gm-journal'); renderJournal(jEl); jEl.addEventListener('click', (e) => { if (e.target === jEl) closeJournal(); }); document.body.appendChild(jEl); document.documentElement.classList.add('gm-lock'); sfx('confirm'); }
  function closeJournal() { if (!jEl) return; const j = jEl; jEl = null; j.classList.add('out'); setTimeout(() => j.remove(), 350); document.documentElement.classList.remove('gm-lock'); sfx('back'); }

  // ================= wiring =================
  document.addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (menuOpen) {
      if (k === 'escape' || k === 'm') closeMenu();
      else if (k === 'arrowdown' || k === 's') { select(sel + 1); sfx('move'); }
      else if (k === 'arrowup' || k === 'w') { select(sel - 1); sfx('move'); }
      else if (k === 'enter' || k === ' ') activate(sel); else return;
      e.preventDefault(); return;
    }
    if (jEl) { if (k === 'escape' || k === 'j') { closeJournal(); e.preventDefault(); } return; }
    if (k === 'm') openMenu(); else if (k === 'j') openJournal(); else if (k === 'n') toggleSound();
  });
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname === location.pathname) return;
    e.preventDefault(); go(u.pathname + u.search);
  });
  function unlock(force) {
    if (!S.sound && !force) return;
    if (!initAudio()) return;
    const go2 = () => { if (ctx.state === 'running') { startMusic(); if (playing) { removeEventListener('pointerdown', unlockEv, true); removeEventListener('keydown', unlockEv, true); } } };
    if (ctx.state === 'suspended') ctx.resume().then(go2).catch(() => {}); else go2();
  }
  const unlockEv = () => unlock(false);
  addEventListener('pointerdown', unlockEv, true); addEventListener('keydown', unlockEv, true);
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (S.sound) ctx.resume(); });

  function init() {
    buildBar(); buildHud(); refreshHud(); setHint(S.sound);
    if (S.pending.length) { const p = S.pending.splice(0); save(); p.forEach((t, k) => setTimeout(() => toast(t[0], t[1], t[2]), 1500 + k * 450)); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.__game = { fire, onApi, levelInfo, state: () => S };   // handy for testing
})();
