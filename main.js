'use strict';
// Bildschirme, Eingabe, Speicherstand
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
let sc = 1, dpr = 1;
function fit() {
  dpr = window.devicePixelRatio || 1; sc = Math.min(innerWidth / W, innerHeight / H);
  cv.style.width = W * sc + 'px'; cv.style.height = H * sc + 'px';
  cv.width = Math.round(W * sc * dpr); cv.height = Math.round(H * sc * dpr);
  ctx.setTransform(sc * dpr, 0, 0, sc * dpr, 0, 0);
  BG = makeBG(sc * dpr); VIG = makeVig(sc * dpr);
}
addEventListener('resize', fit); fit();

// ---------- Speicherstand ----------
const KEY = 'turmduell.v1';
function newSave() { return { coins: 300, trophies: 0, unlocked: START_DECK.slice(), deck: START_DECK.slice(), wins: 0, losses: 0, mute: false, hist: [] }; }
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && !Array.isArray(s.hist)) s.hist = [];
    if (s && Array.isArray(s.deck) && s.deck.length === 8 && s.deck.every(id => CARD[id]) && Array.isArray(s.unlocked) && s.deck.every(id => s.unlocked.includes(id))) return s;
  } catch (e) { }
  return newSave();
}
let sv = loadSave();
function save() { try { localStorage.setItem(KEY, JSON.stringify(sv)); } catch (e) { } }

// ---------- Ton ----------
let AC = null, lastHit = 0;
function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
function tone(f, d, type, vol, slide, delay) {
  if (sv.mute || !AC) return; const a = AC, t0 = a.currentTime + (delay || 0);
  const o = a.createOscillator(), gn = a.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t0 + d);
  gn.gain.setValueAtTime(vol || .08, t0); gn.gain.exponentialRampToValueAtTime(.001, t0 + d); o.connect(gn); gn.connect(a.destination); o.start(t0); o.stop(t0 + d + .02);
}
function sfx(k) {
  const now = performance.now();
  if (k === 'hit') { if (now - lastHit < 70) return; lastHit = now; tone(180, .07, 'square', .035, .5); }
  else if (k === 'card') { tone(520, .09, 'triangle', .09, 1.6); }
  else if (k === 'boom') { tone(140, .35, 'sawtooth', .11, .3); }
  else if (k === 'death') { tone(300, .12, 'triangle', .05, .5); }
  else if (k === 'tower') { tone(90, .6, 'sawtooth', .16, .3); tone(60, .7, 'square', .1, .5, .05); }
  else if (k === 'sieg') { [523, 659, 784, 1047].forEach((f, i) => tone(f, .35, 'triangle', .1, 1, i * .13)); }
  else if (k === 'niederlage') { [392, 349, 311, 262].forEach((f, i) => tone(f, .4, 'sawtooth', .07, 1, i * .18)); }
  else if (k === 'ui') { tone(660, .06, 'triangle', .07, 1.2); }
  else if (k === 'unlock') { [660, 880, 1320].forEach((f, i) => tone(f, .18, 'triangle', .09, 1, i * .08)); }
}

// ---------- Zustand ----------
let scr = 'menu', g = null, tNow = 0;
const ui = { btns: [], sel: -1, drag: null, ptr: null, press: null, auto: false, conf: [], toast: null, toastT: 0, collSel: null, slotSel: 0, scroll: 0, scrollMax: 0, intro: 0 };
let overlayDone = false, reward = null;

function aiDeck() {
  const all = CARDS.slice();
  for (let n = 0; n < 200; n++) {
    const d = shuffle(all.slice()).slice(0, 8);
    const avg = d.reduce((a, c) => a + c.c, 0) / 8, sp = d.filter(c => c.kind === 'spell').length, tr = d.filter(c => c.kind === 'troop').length;
    if (avg >= 3 && avg <= 4.4 && sp <= 2 && tr >= 4) return d.map(c => c.id);
  }
  return START_DECK.slice();
}
function startBattle() {
  ME = 0; PSIGN = 1; g = createGame(sv.deck, aiDeck()); scr = 'kampf'; ui.pending = []; ui.marks = []; ui.sel = -1; ui.drag = null; ui.intro = 0; overlayDone = false; reward = null; ui.conf = [];
}
function toast(msg) { ui.toast = msg; ui.toastT = 1.6; }

// ---------- Hilfsfunktionen Zeichnen ----------
function btn(c, id, x, y, w, h, label, ca, cb, size, disabled) {
  ui.btns.push({ id, x, y, w, h, disabled });
  const pr = ui.press === id && !disabled;
  c.save(); c.translate(x + w / 2, y + h / 2); if (pr) c.scale(.97, .97); c.translate(-w / 2, -h / 2);
  c.fillStyle = 'rgba(0,0,0,.55)'; rr(c, 1, 4, w, h, 8); c.fill();
  const gr = c.createLinearGradient(0, 0, 0, h);
  if (disabled) { gr.addColorStop(0, '#4a4f58'); gr.addColorStop(1, '#25282d'); } else { gr.addColorStop(0, shade(mute(ca), -.05)); gr.addColorStop(.5, shade(mute(cb), -.3)); gr.addColorStop(1, shade(mute(cb), -.6)); }
  c.fillStyle = gr; rr(c, 0, 0, w, h, 8); c.fill();
  c.strokeStyle = disabled ? '#5c616a' : '#c9a44c'; c.lineWidth = 2.4; rr(c, 0, 0, w, h, 8); c.stroke();
  c.strokeStyle = disabled ? 'rgba(255,255,255,.08)' : 'rgba(255,225,150,.28)'; c.lineWidth = 1; rr(c, 3.5, 3.5, w - 7, h - 7, 6); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.09)'; rr(c, 4, 3, w - 8, h * .36, 5); c.fill();
  otext(c, label, w / 2, h / 2 + (size || 22) * .34, size || 22, disabled ? '#9aa0aa' : '#f4e6c0', '#0a0a0c', 'center', w - 16);
  c.restore();
}
function coinIcon(c, x, y, r) { const g2 = c.createRadialGradient(x - r * .3, y - r * .3, 1, x, y, r); g2.addColorStop(0, '#fff2a0'); g2.addColorStop(1, '#e0a010'); c.fillStyle = g2; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = '#7a5208'; c.lineWidth = 1.4; c.stroke(); c.strokeStyle = 'rgba(122,82,8,.6)'; c.beginPath(); c.arc(x, y, r * .6, 0, 7); c.stroke(); }
function trophyIcon(c, x, y, s) { c.fillStyle = '#ffcf3a'; c.beginPath(); c.moveTo(x - s * .7, y - s * .8); c.lineTo(x + s * .7, y - s * .8); c.quadraticCurveTo(x + s * .7, y + s * .4, x, y + s * .5); c.quadraticCurveTo(x - s * .7, y + s * .4, x - s * .7, y - s * .8); c.fill(); c.strokeStyle = '#8a5f10'; c.lineWidth = 1.4; c.stroke(); c.fillRect(x - s * .12, y + s * .45, s * .24, s * .3); c.fillRect(x - s * .5, y + s * .72, s, s * .2); c.strokeStyle = '#ffcf3a'; c.lineWidth = 2; c.beginPath(); c.arc(x - s * .75, y - s * .35, s * .3, Math.PI * .5, Math.PI * 1.5); c.arc(x + s * .75, y - s * .35, s * .3, -Math.PI * .5, Math.PI * .5); c.stroke(); }
function crownIcon(c, x, y, s, on, col) {
  c.save(); c.translate(x, y); c.fillStyle = on ? (col || '#ffd84a') : 'rgba(30,38,56,.7)'; c.beginPath(); c.moveTo(-s, s * .6); c.lineTo(-s, -s * .5); c.lineTo(-s * .5, 0); c.lineTo(0, -s * .9); c.lineTo(s * .5, 0); c.lineTo(s, -s * .5); c.lineTo(s, s * .6); c.closePath(); c.fill();
  c.strokeStyle = on ? '#8a5f10' : '#10151f'; c.lineWidth = 1.6; c.stroke(); c.restore();
}
function wrap(c, txt, x, y, mw, lh, size, col) {
  c.font = '600 ' + size + 'px system-ui,"Segoe UI",sans-serif'; c.fillStyle = col || '#dfe8f5'; c.textAlign = 'left';
  let line = '', yy = y; for (const w of txt.split(' ')) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > mw && line) { c.fillText(line, x, yy); line = w; yy += lh; } else line = t; }
  c.fillText(line, x, yy); return yy;
}
function pill(c, x, y, w, h) { c.fillStyle = 'rgba(0,0,0,.45)'; rr(c, x, y, w, h, h / 2); c.fill(); c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1.4; c.stroke(); }

// ---------- Ligen ----------
const LIGEN = [['Holzliga', 0, '#b07a44'], ['Bronzeliga', 100, '#cd7f32'], ['Silberliga', 300, '#c9d2de'], ['Goldliga', 600, '#ffd84a'], ['Diamantliga', 1000, '#6ad7ff'], ['Meisterliga', 1500, '#d46aff']];
function ligaOf(t) { let i = 0; for (let k = 0; k < LIGEN.length; k++) if (t >= LIGEN[k][1]) i = k; return i; }

function drawMenuScene(c, t) {
  const sk = c.createLinearGradient(0, 0, 0, H); sk.addColorStop(0, '#05070f'); sk.addColorStop(.2, '#121729'); sk.addColorStop(.38, '#3b2a3a'); sk.addColorStop(.46, '#8a4c2c'); sk.addColorStop(.472, '#120f0e'); sk.addColorStop(1, '#060607');
  c.fillStyle = sk; c.fillRect(0, 0, W, H);
  const R = rng32(3); for (let i = 0; i < 80; i++) { const x = R() * W, y = R() * 250, tw = .35 + .65 * Math.abs(Math.sin(t * 1.3 + i)); c.fillStyle = 'rgba(255,255,255,' + tw * .75 + ')'; c.fillRect(x, y, 1.3, 1.3); }
  const mg = c.createRadialGradient(290, 100, 3, 290, 100, 90); mg.addColorStop(0, 'rgba(255,248,222,1)'); mg.addColorStop(.17, 'rgba(255,244,210,.95)'); mg.addColorStop(.18, 'rgba(230,210,170,.3)'); mg.addColorStop(1, 'rgba(230,210,170,0)'); c.fillStyle = mg; c.beginPath(); c.arc(290, 100, 90, 0, 7); c.fill();
  const HZ = 330;
  const ridge = (base, amp, col, seed) => { const Rr = rng32(seed); c.fillStyle = col; c.beginPath(); c.moveTo(0, HZ); let y = base; for (let x = 0; x <= W + 20; x += 20) { y = base - Rr() * amp; c.lineTo(x, y); } c.lineTo(W, HZ); c.closePath(); c.fill(); };
  ridge(285, 70, '#1b1824', 21); ridge(305, 40, '#12111a', 8);
  // Burg
  c.fillStyle = '#0a0b12';
  const tower = (x, w, top, roof) => { c.fillRect(x, top, w, HZ - top); for (let i = 0; i < Math.floor(w / 9); i++) c.fillRect(x + i * 9 + 1, top - 7, 5, 7); if (roof) { c.beginPath(); c.moveTo(x - 3, top); c.lineTo(x + w / 2, top - roof); c.lineTo(x + w + 3, top); c.fill(); } };
  tower(96, 36, 215, 34); tower(232, 36, 205, 38); tower(140, 92, 238, 0); tower(166, 40, 180, 46); tower(64, 22, 262, 0); tower(270, 24, 258, 0);
  for (const [x, y] of [[111, 245], [247, 240], [182, 205], [182, 262], [150, 270], [206, 270], [74, 280], [279, 278]]) { const fl = .7 + .3 * Math.sin(t * 7 + x); c.fillStyle = 'rgba(255,190,80,' + fl + ')'; c.fillRect(x - 2, y - 4, 4, 8); const g2 = c.createRadialGradient(x, y, 0, x, y, 14); g2.addColorStop(0, 'rgba(255,170,60,' + .35 * fl + ')'); g2.addColorStop(1, 'rgba(255,170,60,0)'); c.fillStyle = g2; c.fillRect(x - 14, y - 14, 28, 28); }
  // Nebel
  for (let i = 0; i < 3; i++) { const y = HZ - 30 + i * 18, off = (t * (6 + i * 4) + i * 80) % W, g3 = c.createLinearGradient(0, y - 20, 0, y + 20); g3.addColorStop(0, 'rgba(120,120,140,0)'); g3.addColorStop(.5, 'rgba(120,120,140,.16)'); g3.addColorStop(1, 'rgba(120,120,140,0)'); c.fillStyle = g3; c.fillRect(-off, y - 20, W * 2, 40); c.fillRect(W - off, y - 20, W * 2, 40); }
  // Glut
  for (let i = 0; i < 26; i++) { const x = (i * 47 + Math.sin(t + i) * 14 + i * 13) % W, y = H - ((t * 26 + i * 61) % (H - 200)); const a = .35 + .5 * Math.abs(Math.sin(t * 3 + i)); c.fillStyle = 'rgba(255,150,60,' + a + ')'; c.beginPath(); c.arc(x, y, 1.1 + (i % 3) * .4, 0, 7); c.fill(); }
  const vg = c.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 480); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
}

// ---------- Menü ----------
function drawMenu(c, t) {
  drawMenuScene(c, t);
  // Titel
  const y0 = 92 + Math.sin(t * 2) * 2; crownIcon(c, W / 2, y0 - 36, 20, true);
  c.save(); c.translate(W / 2, y0 + 20); c.rotate(-.03); { const tg = c.createLinearGradient(0, -36, 0, 8); tg.addColorStop(0, '#fff0b8'); tg.addColorStop(.5, '#e0b04a'); tg.addColorStop(1, '#8a5c14'); otext(c, 'TURMDUELL', 0, 0, 46, tg, '#1a0e00', 'center', 330); } c.restore();
  otext(c, 'DIE SCHLACHT UM DIE TÜRME', W / 2, y0 + 52, 12, '#cdb98a', '#0a0a0c');
  // Helden-Podest
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(W / 2, 285, 150, 26, 0, 0, 7); c.fill();
  const pod = [['funkenmagier', 90, -1], ['huene', 180, 1], ['axtmaid', 270, 1]];
  const sorted = pod.slice().sort((a, b) => a[1] - b[1]);
  for (const [id, x, f] of [['funkenmagier', 96, 1], ['axtmaid', 264, -1], ['huene', 180, 1]]) {
    const r = id === 'huene' ? 21 : 24; drawActor(c, CARD[id], x, id === 'huene' ? 232 : 252, r, { fx: f, t: t + x, noShadow: false });
  }
  // Leisten oben
  pill(c, 10, 10, 104, 28); coinIcon(c, 28, 24, 10); otext(c, String(sv.coins), 44, 30, 16, '#fff', '#10151f', 'left', 66);
  pill(c, 124, 10, 88, 28); trophyIcon(c, 142, 22, 9); otext(c, String(sv.trophies), 156, 30, 16, '#fff', '#10151f', 'left', 50);
  { const li = ligaOf(sv.trophies); pill(c, 220, 10, 88, 28); otext(c, LIGEN[li][0], 264, 29, 12, LIGEN[li][2], '#10151f', 'center', 80); }
  ui.btns.push({ id: 'mute', x: W - 46, y: 8, w: 36, h: 32 }); pill(c, W - 46, 8, 36, 32);
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(W - 36, 20); c.lineTo(W - 30, 20); c.lineTo(W - 24, 14); c.lineTo(W - 24, 34); c.lineTo(W - 30, 28); c.lineTo(W - 36, 28); c.fill();
  if (sv.mute) { c.strokeStyle = '#ff6a6a'; c.lineWidth = 3; c.beginPath(); c.moveTo(W - 40, 12); c.lineTo(W - 16, 36); c.stroke(); } else { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(W - 22, 24, 6, -1, 1); c.stroke(); }
  // Deck-Vorschau
  otext(c, 'DEIN DECK', W / 2, 330, 14, '#cfe3ff', '#0d1a3a');
  for (let i = 0; i < 8; i++) drawCardArt(c, CARD[sv.deck[i]], 12 + (i % 4) * 85, 342 + Math.floor(i / 4) * 68, 78, 62, { t });
  btn(c, 'kampf', 40, 480, 280, 62, 'KÄMPFEN', '#ffd84a', '#e08a10', 30);
  btn(c, 'online', 40, 550, 280, 46, 'MIT FREUND SPIELEN', '#5ac88a', '#2a8a58', 18);
  btn(c, 'sammlung', 40, 604, 136, 44, 'SAMMLUNG', '#5aa5ff', '#2a62c8', 15);
  btn(c, 'ranking', 184, 604, 136, 44, 'RANGLISTE', '#c27bff', '#7a3ad0', 15);
  otext(c, sv.wins + ' Siege · ' + sv.losses + ' Niederlagen', W / 2, 668, 13, '#9fb7dd', '#0d1a3a');
  const un = sv.unlocked.length; otext(c, un + ' / ' + CARDS.length + ' Karten freigeschaltet', W / 2, 688, 12, '#9fb7dd', '#0d1a3a');
}

// ---------- Sammlung ----------
function sortedCards() { return CARDS.slice().sort((a, b) => a.r - b.r || a.c - b.c || a.n.localeCompare(b.n)); }
const GRID_Y = 118, GRID_H = 440, TW = 80, TH = 100;
function drawCollection(c, t) {
  c.fillStyle = '#14161c'; c.fillRect(0, 0, W, H);
  const bg = c.createLinearGradient(0, 0, 0, 120); bg.addColorStop(0, '#2b2e38'); bg.addColorStop(1, '#1a1c23'); c.fillStyle = bg; c.fillRect(0, 0, W, 116);
  btn(c, 'zurueck', 8, 8, 64, 34, '‹ Zurück', '#8aa0c0', '#4a5f82', 14);
  otext(c, 'SAMMLUNG', W / 2 + 6, 32, 22, '#ffd84a', '#3a1d00');
  pill(c, W - 92, 10, 84, 28); coinIcon(c, W - 76, 24, 10); otext(c, String(sv.coins), W - 62, 30, 15, '#fff', '#10151f', 'left', 50);
  otext(c, 'DECK (Platz antippen, dann Karte wählen)', 10, 56, 11, '#b8cdf0', '#10151f', 'left');
  for (let i = 0; i < 8; i++) {
    const x = 10 + i * 43, y = 62, cd = CARD[sv.deck[i]];
    ui.btns.push({ id: 'slot' + i, x, y, w: 40, h: 50 });
    drawCardArt(c, cd, x, y, 40, 50, { t, sel: ui.slotSel === i });
    if (ui.slotSel === i) { c.strokeStyle = '#ffd84a'; c.lineWidth = 2.5; rr(c, x - 2, y - 2, 44, 54, 10); c.stroke(); }
  }
  // Raster
  const list = sortedCards(), rows = Math.ceil(list.length / 4);
  ui.scrollMax = Math.max(0, rows * (TH + 8) - GRID_H + 6); ui.scroll = clamp(ui.scroll, 0, ui.scrollMax);
  c.save(); c.beginPath(); c.rect(0, GRID_Y, W, GRID_H); c.clip();
  list.forEach((cd, i) => {
    const x = 8 + (i % 4) * 88, y = GRID_Y + 6 + Math.floor(i / 4) * (TH + 8) - ui.scroll;
    if (y > GRID_Y + GRID_H || y + TH < GRID_Y) return;
    const locked = !sv.unlocked.includes(cd.id), inDeck = sv.deck.includes(cd.id);
    ui.btns.push({ id: 'card:' + cd.id, x, y: Math.max(y, GRID_Y), w: TW, h: Math.min(TH, GRID_Y + GRID_H - y), clip: true });
    drawCardArt(c, cd, x, y, TW, TH, { t, locked, sel: ui.collSel === cd.id });
    if (inDeck) { c.fillStyle = '#3fbf5f'; rr(c, x + TW - 24, y + 4, 20, 16, 5); c.fill(); c.strokeStyle = '#0f3a1a'; c.lineWidth = 1.4; c.stroke(); otext(c, '✓', x + TW - 14, y + 17, 12, '#fff', '#0f3a1a'); }
  });
  c.restore();
  if (ui.scrollMax > 0) { const bh = GRID_H * GRID_H / (GRID_H + ui.scrollMax), by = GRID_Y + (GRID_H - bh) * ui.scroll / ui.scrollMax; c.fillStyle = 'rgba(255,255,255,.3)'; rr(c, W - 4, by, 3, bh, 2); c.fill(); }
  // Detail
  const py = 566; c.fillStyle = '#0f1014'; c.fillRect(0, py, W, H - py); c.strokeStyle = '#7a6a3c'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, py); c.lineTo(W, py); c.stroke();
  const cd = ui.collSel ? CARD[ui.collSel] : null;
  if (!cd) { otext(c, 'Karte antippen für Details', W / 2, py + 52, 15, '#9fb7dd', '#0f1014'); }
  else {
    const locked = !sv.unlocked.includes(cd.id), inDeck = sv.deck.includes(cd.id);
    drawCardArt(c, cd, 10, py + 8, 66, 82, { t, locked });
    otext(c, cd.n, 88, py + 24, 18, '#fff', '#10151f', 'left', 150);
    otext(c, RAR[cd.r] + ' · ' + (cd.kind === 'troop' ? 'Truppe' : cd.kind === 'spell' ? 'Zauber' : 'Gebäude') + ' · ' + cd.c + ' Elixier', 88, py + 40, 11, RCOL[cd.r], '#10151f', 'left', 190);
    const sl = statLine(cd); c.font = '700 11px system-ui,sans-serif'; c.fillStyle = '#ffe9a8'; c.textAlign = 'left'; c.fillText(sl, 88, py + 56, 190);
    wrap(c, cd.desc, 88, py + 71, 190, 13, 11);
    const cost = RCOST[cd.r];
    if (locked) btn(c, 'unlock', 232, py + 4 + 0, 120, 0, '', '', '', 1, true), ui.btns.pop(), btnUnlock(c, py, cd, cost);
    else if (inDeck) btn(c, 'noop', 252, py + 100, 100, 28, 'IM DECK', '#3fbf5f', '#1f7a38', 14, true);
    else btn(c, 'indeck', 232, py + 92, 120, 38, 'INS DECK', '#ffd84a', '#e08a10', 18);
  }
  if (ui.toastT > 0) { c.globalAlpha = Math.min(1, ui.toastT * 2); pill(c, 60, 534, 240, 30); otext(c, ui.toast, W / 2, 555, 14, '#fff', '#10151f'); c.globalAlpha = 1; }
}
function btnUnlock(c, py, cd, cost) {
  const can = sv.coins >= cost;
  btn(c, 'unlock', 236, py + 90, 116, 42, '', can ? '#7bdc5a' : '#7b8594', can ? '#2e9a3a' : '#4b5260', 16, !can);
  coinIcon(c, 256, py + 111, 9); otext(c, cost + ' freischalten', 300, py + 116, 12, '#fff', '#10151f', 'center', 80);
}
function statLine(cd) {
  if (cd.kind === 'spell') {
    if (cd.zone === 'poison') return 'Gebiet · ' + cd.dps + ' Schaden/s · ' + cd.dur + ' s';
    if (cd.zone === 'heal') return 'Gebiet · ' + cd.hps + ' Heilung/s · ' + cd.dur + ' s';
    if (cd.zone === 'rage') return 'Gebiet · +30 % Tempo · ' + cd.dur + ' s';
    if (cd.bolt) return cd.bolt + ' Ziele · ' + cd.dmg + ' Schaden + Betäubung';
    return 'Radius ' + cd.rad + ' · Schaden ' + cd.dmg + (cd.slow ? ' + Frost' : '');
  }
  const tgt = cd.tgt === 'b' ? 'Türme' : cd.tgt === 'g' ? 'Boden' : 'Boden+Luft';
  if (cd.kind === 'building') return 'LP ' + cd.hp + ' · ' + (cd.dmg ? 'Schaden/s ' + Math.round(cd.dmg / cd.hs) + ' · ' + tgt : 'Spawner') + ' · ' + cd.life + ' s';
  return 'LP ' + cd.hp + (cd.cnt > 1 ? ' ×' + cd.cnt : '') + ' · Schaden/s ' + Math.round(cd.dmg / cd.hs) + ' · ' + tgt + (cd.fly ? ' · fliegt' : '');
}

// ---------- Online-Bildschirm ----------
function drawOnline(c, t) {
  drawMenuScene(c, t);
  c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, 0, W, H);
  btn(c, 'o_back', 8, 8, 64, 34, '‹ Zurück', '#8aa0c0', '#4a5f82', 14);
  { const tg = c.createLinearGradient(0, 40, 0, 84); tg.addColorStop(0, '#fff0b8'); tg.addColorStop(.5, '#e0b04a'); tg.addColorStop(1, '#8a5c14'); otext(c, 'FREUNDE-KAMPF', W / 2, 92, 34, tg, '#1a0e00', 'center', 330); }
  otext(c, 'Online gegeneinander spielen', W / 2, 118, 13, '#cdb98a', '#0a0a0c');
  const P = NET.phase;
  if (P === 'idle') {
    btn(c, 'o_host', 40, 170, 280, 70, 'RAUM ERSTELLEN', '#ffd84a', '#e08a10', 24);
    btn(c, 'o_join', 40, 256, 280, 70, 'BEITRETEN', '#5aa5ff', '#2a62c8', 24);
    wrapC(c, 'Einer erstellt einen Raum und schickt den Code oder Link, der andere tritt bei. Jeder spielt mit seinem eigenen Deck.', W / 2, 370, 290, 16, 13, '#cfd6e2');
    const pv = sv.pvp || { w: 0, l: 0, d: 0 };
    pill(c, 60, 440, 240, 34); otext(c, 'Online-Bilanz: ' + pv.w + ' S · ' + pv.l + ' N · ' + pv.d + ' U', W / 2, 463, 14, '#fff', '#10151f');
    wrapC(c, 'Die Verbindung läuft direkt zwischen euren Geräten. Nur zum Aufbau wird der Vermittlungsdienst peerjs.com genutzt; er sieht den Raumcode und eure IP-Adresse, euer Gegner sieht ebenfalls deine IP-Adresse.', W / 2, 520, 300, 14, 11, '#9aa3b2');
    if (!netAvailable()) otext(c, 'Online-Bibliothek nicht geladen', W / 2, 600, 14, '#ff8a8a', '#10151f');
  } else if (P === 'hosting') {
    otext(c, 'DEIN RAUMCODE', W / 2, 190, 14, '#cdb98a', '#0a0a0c');
    c.fillStyle = 'rgba(0,0,0,.55)'; rr(c, 50, 205, 260, 84, 10); c.fill(); c.strokeStyle = '#c9a44c'; c.lineWidth = 2.4; rr(c, 50, 205, 260, 84, 10); c.stroke();
    otext(c, NET.code || '…', W / 2, 262, 52, '#fff0b8', '#1a0e00', 'center', 240);
    otext(c, NET.status, W / 2, 322, 14, '#e8dcc0', '#0a0a0c');
    const dots = '.'.repeat(1 + Math.floor(t * 2) % 3); otext(c, dots, W / 2, 342, 24, '#c9a44c', '#0a0a0c');
    btn(c, 'o_copy', 40, 372, 280, 56, 'LINK KOPIEREN / TEILEN', '#5aa5ff', '#2a62c8', 17);
    btn(c, 'o_cancel', 90, 446, 180, 44, 'ABBRECHEN', '#8aa0c0', '#4a5f82', 16);
    wrapC(c, 'Dein Freund öffnet das Spiel, wählt "Beitreten" und gibt den Code ein, oder öffnet direkt den Link.', W / 2, 530, 290, 16, 12, '#9aa3b2');
  } else if (P === 'joining') {
    otext(c, NET.status, W / 2, 250, 16, '#e8dcc0', '#0a0a0c', 'center', 320);
    const dots = '.'.repeat(1 + Math.floor(t * 2) % 3); otext(c, dots, W / 2, 285, 32, '#c9a44c', '#0a0a0c');
    btn(c, 'o_cancel', 90, 330, 180, 44, 'ABBRECHEN', '#8aa0c0', '#4a5f82', 16);
  } else if (P === 'playing') {
    otext(c, 'Verbunden!', W / 2, 260, 22, '#9dffb0', '#0a0a0c');
  } else if (P === 'error') {
    c.fillStyle = 'rgba(90,20,20,.6)'; rr(c, 30, 200, 300, 110, 10); c.fill(); c.strokeStyle = '#a84a4a'; c.lineWidth = 2; rr(c, 30, 200, 300, 110, 10); c.stroke();
    wrapC(c, NET.error || 'Fehler', W / 2, 238, 270, 18, 14, '#ffd0d0');
    btn(c, 'o_cancel', 70, 340, 220, 52, 'ZURÜCK', '#8aa0c0', '#4a5f82', 18);
  }
  if (ui.toastT > 0) { c.globalAlpha = Math.min(1, ui.toastT * 2); pill(c, 50, 600, 260, 30); otext(c, ui.toast, W / 2, 621, 13, '#fff', '#10151f', 'center', 240); c.globalAlpha = 1; }
}
function wrapC(c, txt, x, y, mw, lh, size, col) {
  c.font = '600 ' + size + 'px Georgia,serif'; c.fillStyle = col; c.textAlign = 'center';
  let line = '', yy = y; for (const w of txt.split(' ')) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > mw && line) { c.fillText(line, x, yy); line = w; yy += lh; } else line = t; }
  c.fillText(line, x, yy);
}
function upright(c, x, y, fn) { if (ME === 1) { c.save(); c.translate(x, y); c.rotate(Math.PI); c.translate(-x, -y); fn(); c.restore(); } else fn(); }
function toWorld(x, y) { return ME === 1 ? { x: W - x, y: ARENA_H - y } : { x, y }; }
function fixEnd(g) {
  if (!g.ende || g.ende.conv) return;
  g.ende.conv = 1;
  if (ME === 1) { const w = g.ende.winner; g.ende.res = w === 1 ? 'sieg' : w === 0 ? 'niederlage' : 'unentschieden'; g.ende.crowns = [g.crowns[1], g.crowns[0]]; }
}

// ---------- Rangliste ----------
function drawRanking(c, t) {
  const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#2b2e38'); bg.addColorStop(.25, '#14161c'); bg.addColorStop(1, '#0a0b0e'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
  btn(c, 'zurueck', 8, 8, 64, 34, '‹ Zurück', '#8aa0c0', '#4a5f82', 14);
  otext(c, 'RANGLISTE', W / 2 + 6, 32, 22, '#ffd84a', '#3a1d00');
  pill(c, W - 92, 10, 84, 28); trophyIcon(c, W - 76, 22, 9); otext(c, String(sv.trophies), W - 62, 30, 15, '#fff', '#10151f', 'left', 50);
  const cur = ligaOf(sv.trophies);
  for (let k = LIGEN.length - 1, row = 0; k >= 0; k--, row++) {
    const y = 56 + row * 50, [name, need, col] = LIGEN[k], me = k === cur, locked = k > cur;
    c.globalAlpha = locked ? .55 : 1;
    const g2 = c.createLinearGradient(0, y, 0, y + 44); g2.addColorStop(0, shade(col, -.35)); g2.addColorStop(1, shade(col, -.65)); c.fillStyle = g2; rr(c, 12, y, W - 24, 44, 10); c.fill();
    c.strokeStyle = me ? '#fff' : 'rgba(0,0,0,.55)'; c.lineWidth = me ? 3 : 1.5; c.stroke();
    trophyIcon(c, 40, y + 20, 11); otext(c, name, 62, y + 20, 16, col, '#10151f', 'left', 150); otext(c, need + ' Trophäen', 62, y + 37, 11, '#cfe3ff', '#10151f', 'left');
    if (me) {
      const nx = LIGEN[k + 1] ? LIGEN[k + 1][1] : null, pr = nx ? (sv.trophies - need) / (nx - need) : 1;
      otext(c, 'DU', W - 34, y + 20, 15, '#fff', '#10151f');
      c.fillStyle = 'rgba(0,0,0,.5)'; rr(c, 190, y + 28, 110, 8, 4); c.fill(); c.fillStyle = col; rr(c, 190, y + 28, Math.max(6, 110 * pr), 8, 4); c.fill();
      if (nx) otext(c, 'noch ' + (nx - sv.trophies), 245, y + 22, 11, '#fff', '#10151f');
    }
    c.globalAlpha = 1;
  }
  otext(c, 'DEINE LETZTEN KÄMPFE', 16, 372, 13, '#cfe3ff', '#10151f', 'left');
  if (!sv.hist.length) otext(c, 'Noch keine Kämpfe', W / 2, 410, 13, '#8fa6cc', '#10151f');
  sv.hist.slice(0, 6).forEach((h, i) => {
    const y = 382 + i * 24; c.fillStyle = 'rgba(255,255,255,.07)'; rr(c, 12, y, W - 24, 21, 6); c.fill();
    otext(c, h.r === 'sieg' ? 'Sieg' : h.r === 'niederlage' ? 'Niederlage' : 'Remis', 22, y + 16, 12, h.r === 'sieg' ? '#7bdc5a' : h.r === 'niederlage' ? '#ff7a7a' : '#cfe3ff', '#10151f', 'left');
    otext(c, h.c0 + ' : ' + h.c1 + ' Kronen', 124, y + 16, 12, '#fff', '#10151f', 'left');
    otext(c, '+' + h.coins + ' Münzen   ' + (h.tro >= 0 ? '+' : '') + h.tro + ' Tr.', W - 20, y + 16, 12, '#ffe66a', '#10151f', 'right');
  });
  c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, 12, 536, W - 24, 118, 10); c.fill();
  otext(c, 'BELOHNUNGEN', 22, 556, 12, '#ffd84a', '#10151f', 'left');
  const L = [['Sieg', '+100 Münzen, +40 je Krone, +30 Trophäen', '#7bdc5a'], ['Niederlage', '+25 Münzen, +15 je Krone, −15 Trophäen', '#ff7a7a'], ['Unentschieden', '+40 Münzen', '#cfe3ff']];
  L.forEach((l, i) => { otext(c, l[0], 22, 578 + i * 20, 12, l[2], '#10151f', 'left'); otext(c, l[1], 112, 578 + i * 20, 11, '#fff', '#10151f', 'left', 236); });
  otext(c, 'Ranglisten mit Freunden kommen mit dem Online-Modus.', W / 2, 644, 10, '#8fa6cc', '#10151f');
}

// ---------- Kampf ----------
const TILE = i => ({ x: 8 + i * 86, y: 632, w: 78, h: 64 });
function drawCrownsHud(c, g) {
  c.save(); c.globalAlpha = .95;
  for (let i = 0; i < 3; i++) { crownIcon(c, 18 + i * 22, 18, 9, g.crowns[1 - ME] > i, '#ff5a5a'); crownIcon(c, 18 + i * 22, ARENA_H - 18, 9, g.crowns[ME] > i, '#4a9bff'); }
  c.restore();
}
function drawBattle(c, g, t) {
  c.save();
  if (g.shake > 0) c.translate((Math.random() - .5) * g.shake * 14, (Math.random() - .5) * g.shake * 14);
  if (ME === 1) { c.translate(W, ARENA_H); c.rotate(Math.PI); }
  c.drawImage(BG, 0, 0, W, ARENA_H);
  // Flusswellen
  c.save(); c.beginPath(); c.rect(0, RIVER - RIVW, W, RIVW * 2); c.clip(); c.strokeStyle = 'rgba(170,210,220,.2)'; c.lineWidth = 1.6;
  for (let i = 0; i < 16; i++) { const x = ((i * 53 + t * 22) % (W + 40)) - 20, y = RIVER - RIVW + 4 + (i * 7) % (RIVW * 2 - 8); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 6, y - 3, x + 12, y); c.stroke(); }
  c.restore();
  const selCard = ui.sel >= 0 ? CARD[g.q[ME][ui.sel]] : null;
  if (selCard && selCard.kind !== 'spell') {
    const ey = ME === 0 ? RIVER + RIVW + 8 : RIVER - RIVW - 8;
    c.fillStyle = 'rgba(120,200,255,.13)'; if (ME === 0) c.fillRect(0, ey, W, ARENA_H - ey - 8); else c.fillRect(0, 8, W, ey - 8);
    c.setLineDash([8, 6]); c.strokeStyle = 'rgba(200,235,255,.7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, ey); c.lineTo(W, ey); c.stroke(); c.setLineDash([]);
  }
  drawDecals(c, g);
  // Zonen
  for (const z of g.zones) {
    const a = Math.min(1, z.t * 2) * .5, col = z.type === 'poison' ? '110,220,70' : z.type === 'heal' ? '110,255,160' : '190,100,255';
    const gr = c.createRadialGradient(z.x, z.y, z.r * .2, z.x, z.y, z.r); gr.addColorStop(0, 'rgba(' + col + ',' + a * .6 + ')'); gr.addColorStop(1, 'rgba(' + col + ',' + a + ')');
    c.fillStyle = gr; c.beginPath(); c.arc(z.x, z.y, z.r, 0, 7); c.fill(); c.strokeStyle = 'rgba(' + col + ',.9)'; c.lineWidth = 2; c.setLineDash([6, 5]); c.lineDashOffset = -t * 12; c.stroke(); c.setLineDash([]);
    for (let i = 0; i < 6; i++) { const ang = i * 1.05 + t * (z.type === 'rage' ? 2.5 : .8), rd = z.r * (.35 + .5 * ((t * .5 + i * .17) % 1)); c.fillStyle = 'rgba(' + col + ',' + (.7 * a * 2) + ')'; c.beginPath(); c.arc(z.x + Math.cos(ang) * rd, z.y + Math.sin(ang) * rd - (z.type === 'heal' ? 4 : 0), 2.4, 0, 7); c.fill(); }
  }
  drawSpellPreview(c, g, t);
  for (const cp of g.corpses) { if (cp.building) continue; const k = cp.t / cp.max; upright(c, cp.x, cp.y, () => drawActor(c, cp.def, cp.x, cp.y, cp.r * (1 + (1 - k) * .3), { team: null, fx: cp.fx, t, alpha: k * .65, noShadow: true })); }
  // Figuren nach Tiefe
  const ents = g.towers.concat(g.units).sort((a, b) => (a.tower && a.dead ? -1 : 0) - (b.tower && b.dead ? -1 : 0) || (a.y - b.y) * PSIGN);
  for (const e of ents) {
    if (e.tower) { upright(c, e.x, e.y, () => drawTower(c, e, t)); continue; }
    const p = Math.min(1, e.age / .45), pop = p < 1 ? (p < .7 ? p / .7 * 1.15 : 1.15 - (p - .7) / .3 * .15) : 1;
    const al = e.age < .7 ? .75 : 1;
    upright(c, e.x, e.y, () => {
      if (e.building) drawBuildingArt(c, e, e.def, e.x, e.y, e.r * pop, t + e.id, e.ang, e.atk, e.hit, e.team);
      else drawActor(c, e.def, e.x, e.y, e.r, { team: e.team, fx: e.fx, t: t + e.id * .37, moving: e.moving, atk: e.atk, flash: e.hit, pop, alpha: al, charge: e.charging, melee: e.rng < 55, ang: e.ang });
    });
    if (e.stun > 0) { c.fillStyle = '#ffe94a'; for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; c.beginPath(); c.arc(e.x + Math.cos(a) * e.r * .7, e.y - e.r * 2 + Math.sin(a) * 3, 2.4, 0, 7); c.fill(); } }
    if (e.slow > 0) { c.strokeStyle = 'rgba(150,225,255,.9)'; c.lineWidth = 2; c.beginPath(); c.ellipse(e.x, e.y + e.r, e.r * 1.3, e.r * .5, 0, 0, 7); c.stroke(); }
    if (e.rage > 0) { c.strokeStyle = 'rgba(210,120,255,.9)'; c.lineWidth = 2; c.beginPath(); c.ellipse(e.x, e.y + e.r, e.r * 1.4, e.r * .55, 0, 0, 7); c.stroke(); }
  }
  // Geschosse
  for (const p of g.proj) drawProj(c, p, t);
  // Effekte
  for (const r of g.rings) { const k = 1 - r.t / r.max; c.globalAlpha = (1 - k) * (r.fill ? .5 : .9); c.strokeStyle = r.col; c.fillStyle = r.col; c.lineWidth = 3.5 * (1 - k) + 1; c.beginPath(); c.arc(r.x, r.y, r.r1 * (.2 + .8 * Math.sqrt(k)), 0, 7); if (r.fill) c.fill(); c.stroke(); c.globalAlpha = 1; }
  drawFxs(c, g, t); drawBolts(c, g); drawParts(c, g);
  c.globalAlpha = 1;
  // Lebensbalken
  for (const e of g.towers.concat(g.units)) {
    if (e.hp <= 0 || e.hp >= e.max && !(e.shield > 0 && e.shield < e.shieldMax)) continue;
    if (e.tower) { const by = e.y - e.r * 2.1 - 6 * PSIGN; upright(c, e.x, by, () => hpBar(c, e.x, by, 46, e.hp / e.max, e.team)); }
    else { const by = e.y - e.r * (e.fly ? 3.1 : 2.2) - 4 * PSIGN; upright(c, e.x, by, () => hpBar(c, e.x, by, Math.max(22, e.r * 2.2), e.hp / e.max, e.team, e.shieldMax ? e.shield / e.shieldMax : 0)); }
  }
  if (VIG) c.drawImage(VIG, 0, 0, W, ARENA_H);
  for (const f of g.floats) { c.globalAlpha = Math.min(1, f.t * 2.2); upright(c, f.x, f.y, () => otext(c, String(f.txt), f.x, f.y, 13, f.col || (f.team === ME ? '#bfe0ff' : '#ffc0c0'), '#10151f')); c.globalAlpha = 1; }
  // Platzier-Geist
  if (selCard && ui.ptr && ui.ptr.y < ARENA_H) {
    const { x, y } = toWorld(ui.ptr.x, ui.ptr.y), ok = canPlace(selCard, ME, x, y);
    c.globalAlpha = .65; c.save(); if (ME === 1) { c.translate(x, y); c.rotate(Math.PI); c.translate(-x, -y); }
    if (selCard.kind === 'spell') { c.strokeStyle = ok ? '#fff' : '#f55'; c.lineWidth = 2.5; c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(x, y, selCard.rad, 0, 7); c.fill(); c.stroke(); drawSpellIcon(c, selCard.icon, x, y, 14); }
    else if (selCard.kind === 'building') drawBuildingArt(c, null, selCard, x, y, 12.5 * selCard.look.s, t, -1.2, 0, 0, null);
    else { const n = selCard.cnt; for (let k = 0; k < n; k++) drawActor(c, selCard, x + (k - (n - 1) / 2) * 15, y + (k % 2) * 9, 12.5 * (selCard.look.s || 1), { fx: 1, t }); }
    if (!ok && selCard.kind !== 'spell') { c.fillStyle = 'rgba(255,60,60,.35)'; c.beginPath(); c.arc(x, y, 22, 0, 7); c.fill(); }
    c.restore(); c.globalAlpha = 1;
  }
  for (const m of (ui.marks || [])) { const k = m.t / .6; c.globalAlpha = k; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(m.x, m.y, 8 + (1 - k) * 22, 0, 7); c.stroke(); c.globalAlpha = 1; }
  c.restore();
  // HUD
  drawCrownsHud(c, g);
  const s = Math.max(0, Math.ceil(g.rest)); pill(c, W - 84, 8, 76, 26); otext(c, Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), W - 46, 28, 17, g.dbl ? '#ffb4ff' : '#fff', '#10151f');
  if (g.dbl) otext(c, '2× ELIXIER', W - 46, 50, 11, '#ff9aff', '#10151f');
  // Unterer Bereich
  const ub = c.createLinearGradient(0, ARENA_H, 0, H); ub.addColorStop(0, '#2d3038'); ub.addColorStop(1, '#0b0c0f'); c.fillStyle = ub; c.fillRect(0, ARENA_H, W, H - ARENA_H);
  c.fillStyle = '#a88a42'; c.fillRect(0, ARENA_H, W, 3); c.fillStyle = 'rgba(255,230,160,.25)'; c.fillRect(0, ARENA_H + 3, W, 1);
  // Elixierleiste
  const ex = 68, ey = 600, ew = 284, eh = 20, el = g.elixir[ME];
  c.fillStyle = '#1a1230'; rr(c, ex, ey, ew, eh, 10); c.fill();
  const eg = c.createLinearGradient(0, ey, 0, ey + eh); eg.addColorStop(0, '#e46bff'); eg.addColorStop(1, '#8a24c8'); c.fillStyle = eg; rr(c, ex + 1, ey + 1, Math.max(0, (ew - 2) * el / 10), eh - 2, 9); c.fill();
  c.fillStyle = 'rgba(255,255,255,.3)'; rr(c, ex + 3, ey + 3, Math.max(0, (ew - 6) * el / 10), 5, 3); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1.3; for (let i = 1; i < 10; i++) { c.beginPath(); c.moveTo(ex + ew * i / 10, ey + 2); c.lineTo(ex + ew * i / 10, ey + eh - 2); c.stroke(); }
  c.strokeStyle = ui.elFlash > 0 ? '#ff5a5a' : '#0b0716'; c.lineWidth = 2.4; rr(c, ex, ey, ew, eh, 10); c.stroke();
  c.fillStyle = '#b13de0'; c.beginPath(); c.moveTo(ex - 2, ey - 8); c.bezierCurveTo(ex + 14, ey + 4, ex + 12, ey + 22, ex - 2, ey + 28); c.bezierCurveTo(ex - 16, ey + 22, ex - 18, ey + 4, ex - 2, ey - 8); c.fill(); c.strokeStyle = '#2a0f3a'; c.lineWidth = 2; c.stroke();
  otext(c, String(Math.floor(el)), ex - 2, ey + 17, 15, '#fff', '#2a0f3a');
  // Nächste Karte
  const nx = nextOf(g, ME); otext(c, 'Nächste', 26, ARENA_H + 11, 9, '#b8cdf0', '#101a30'); drawCardArt(c, nx, 8, ARENA_H + 14, 36, 42, { t, dim: false });
  // Handkarten
  const hand = handOf(g, ME);
  hand.forEach((cd, i) => {
    const r = TILE(i), ok = g.elixir[ME] >= cd.c;
    drawCardArt(c, cd, r.x, r.y, r.w, r.h, { t, sel: ui.sel === i, lift: ui.sel === i ? 8 : 0, dim: !ok });
  });
  if (ui.intro < 1.4) { const k = ui.intro; c.save(); c.globalAlpha = k < 1 ? 1 : (1.4 - k) / .4; const s2 = .6 + Math.min(1, k * 3) * .5; c.translate(W / 2, 300); c.scale(s2, s2); otext(c, 'KAMPF!', 0, 0, 54, '#e8c15a', '#140a00'); c.restore(); }
  if (g.pvp && NET.stall > .8 && !g.ende) { pill(c, 60, 270, 240, 34); otext(c, 'Warte auf Gegner …', W / 2, 293, 16, '#ffe9a0', '#10151f'); }
  if (ui.toastT > 0) { c.globalAlpha = Math.min(1, ui.toastT * 2); pill(c, 70, 560, 220, 26); otext(c, ui.toast, W / 2, 579, 13, '#fff', '#10151f'); c.globalAlpha = 1; }
}
function drawProj(c, p, t) {
  drawTrail(c, p);
  const k = p.kind; let y = p.y, h = 0;
  if (p.arc) { const tot = Math.hypot(p.last.x - p.sx, p.last.y - p.sy) || 1, d = Math.hypot(p.last.x - p.x, p.last.y - p.y), prog = 1 - d / tot; h = Math.sin(Math.max(0, Math.min(1, prog)) * Math.PI) * (k === 'bomb' ? 46 : 20); c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(p.x, y, 5, 2.5, 0, 0, 7); c.fill(); y -= h * PSIGN; }
  const ang = Math.atan2(p.last.y - p.y, p.last.x - p.x);
  c.save(); c.translate(p.x, y);
  if (k === 'arrow') { c.rotate(ang); c.strokeStyle = '#6b4a2a'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-9, 0); c.lineTo(5, 0); c.stroke(); c.fillStyle = '#dfe6ee'; c.beginPath(); c.moveTo(5, -2.5); c.lineTo(10, 0); c.lineTo(5, 2.5); c.fill(); c.fillStyle = '#e04b4b'; c.fillRect(-10, -2, 3, 4); }
  else if (k === 'bullet') { c.rotate(ang); c.fillStyle = 'rgba(255,230,120,.5)'; c.fillRect(-12, -1.2, 12, 2.4); c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill(); }
  else if (k === 'fire') { const gr = c.createRadialGradient(0, 0, 1, 0, 0, 10); gr.addColorStop(0, '#fff6c0'); gr.addColorStop(.5, '#ff9a2a'); gr.addColorStop(1, 'rgba(255,80,20,0)'); c.fillStyle = gr; c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill(); }
  else if (k === 'orb' || k === 'light') { const col = k === 'light' ? '255,246,160' : '190,110,255'; const gr = c.createRadialGradient(0, 0, 1, 0, 0, 9); gr.addColorStop(0, '#fff'); gr.addColorStop(.4, 'rgba(' + col + ',.95)'); gr.addColorStop(1, 'rgba(' + col + ',0)'); c.fillStyle = gr; c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill(); }
  else if (k === 'bolt') { c.rotate(ang); c.strokeStyle = '#bff3ff'; c.lineWidth = 2.4; c.shadowColor = '#5ad4ff'; c.shadowBlur = 8; c.beginPath(); c.moveTo(-12, 0); c.lineTo(-6, -4); c.lineTo(0, 3); c.lineTo(6, -3); c.lineTo(11, 0); c.stroke(); c.shadowBlur = 0; }
  else if (k === 'bomb') { c.fillStyle = '#26262c'; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); c.strokeStyle = '#000'; c.lineWidth = 1; c.stroke(); c.fillStyle = '#ffb02e'; c.beginPath(); c.arc(3, -6, 2.4 + Math.sin(t * 40), 0, 7); c.fill(); }
  else if (k === 'stone') { c.fillStyle = '#9a9a9a'; c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fill(); c.strokeStyle = '#444'; c.lineWidth = 1; c.stroke(); }
  else if (k === 'axe') { c.rotate(t * 18); c.strokeStyle = '#6b4a2a'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, 8); c.lineTo(0, -8); c.stroke(); c.fillStyle = '#c9d1da'; c.beginPath(); c.moveTo(0, -8); c.quadraticCurveTo(9, -8, 8, 0); c.lineTo(0, -2); c.fill(); }
  else { c.fillStyle = '#2f3138'; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(-2, -2, 2, 0, 7); c.fill(); }
  c.restore();
}

// ---------- Effekte zeichnen ----------
function drawDecals(c, g) {
  for (const d of g.decals) {
    const k = Math.min(1, d.t / d.max * 1.5);
    if (d.k === 'scorch') { const gr = c.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r); gr.addColorStop(0, 'rgba(25,14,8,' + .5 * k + ')'); gr.addColorStop(.7, 'rgba(25,14,8,' + .28 * k + ')'); gr.addColorStop(1, 'rgba(25,14,8,0)'); c.fillStyle = gr; c.beginPath(); c.ellipse(d.x, d.y, d.r, d.r * .8, 0, 0, 7); c.fill(); }
    else if (d.k === 'ice') { c.fillStyle = 'rgba(190,235,255,' + .35 * k + ')'; c.beginPath(); c.ellipse(d.x, d.y, d.r, d.r * .8, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,' + .6 * k + ')'; c.lineWidth = 1.2; for (let i = 0; i < 7; i++) { const a = i * .9; c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(d.x + Math.cos(a) * d.r * .9, d.y + Math.sin(a) * d.r * .7); c.stroke(); } }
    else if (d.k === 'arrow') { c.globalAlpha = k; c.strokeStyle = '#6b4a2a'; c.lineWidth = 1.7; c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(d.x + Math.sin(d.a) * 4, d.y - 10); c.stroke(); c.fillStyle = '#e04b4b'; c.fillRect(d.x + Math.sin(d.a) * 4 - 2, d.y - 12, 4, 3); c.globalAlpha = 1; }
  }
}
function drawSpellPreview(c, g, t) {
  for (const s of g.spells) {
    c.save(); if (ME === 1) { c.translate(s.x, s.y); c.rotate(Math.PI); c.translate(-s.x, -s.y); }
    const p = Math.min(1, s.t / s.delay), cd = s.card, col = s.team === ME ? '255,255,255' : '255,120,120';
    c.strokeStyle = 'rgba(' + col + ',.85)'; c.lineWidth = 2; c.setLineDash([5, 4]); c.lineDashOffset = -t * 20; c.beginPath(); c.arc(s.x, s.y, cd.rad, 0, 7); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(' + col + ',' + (.05 + .1 * p) + ')'; c.beginPath(); c.arc(s.x, s.y, cd.rad, 0, 7); c.fill();
    if (cd.icon === 'fire') {
      const q = (1 - p), hx = s.x - q * 110, hy = s.y - q * 400;
      c.fillStyle = 'rgba(0,0,0,' + .35 * p + ')'; c.beginPath(); c.ellipse(s.x, s.y, cd.rad * .45 * p, cd.rad * .3 * p, 0, 0, 7); c.fill();
      c.save(); c.globalCompositeOperation = 'lighter'; const tr = c.createLinearGradient(hx, hy, hx - 70, hy - 230); tr.addColorStop(0, 'rgba(255,170,50,.9)'); tr.addColorStop(1, 'rgba(255,80,20,0)'); c.strokeStyle = tr; c.lineWidth = 26; c.lineCap = 'round'; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx - 70, hy - 230); c.stroke();
      const hg = c.createRadialGradient(hx, hy, 0, hx, hy, 34); hg.addColorStop(0, '#fff'); hg.addColorStop(.35, 'rgba(255,200,70,.95)'); hg.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = hg; c.beginPath(); c.arc(hx, hy, 34, 0, 7); c.fill(); c.restore();
    } else if (cd.icon === 'arrows') {
      for (let i = 0; i < 10; i++) {
        const ox = ((i * 37) % 100 / 100 - .5) * cd.rad * 1.6, oy = ((i * 61) % 100 / 100 - .5) * cd.rad * 1.2, q = Math.max(0, Math.min(1, (p - i * .05) / .5));
        if (q >= 1 || q <= 0) continue; const ax = s.x + ox - (1 - q) * 50, ay = s.y + oy - (1 - q) * 300;
        c.save(); c.translate(ax, ay); c.rotate(1.35); c.strokeStyle = '#6b4a2a'; c.lineWidth = 2; c.beginPath(); c.moveTo(-9, 0); c.lineTo(6, 0); c.stroke(); c.fillStyle = '#e8eef5'; c.beginPath(); c.moveTo(6, -3); c.lineTo(12, 0); c.lineTo(6, 3); c.fill(); c.fillStyle = '#e04b4b'; c.fillRect(-10, -2.5, 4, 5); c.restore();
      }
    } else if (cd.icon === 'bolt') {
      c.save(); c.globalCompositeOperation = 'lighter'; const R = 10 + p * 34, bg = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, R); bg.addColorStop(0, 'rgba(255,255,255,.9)'); bg.addColorStop(.5, 'rgba(255,240,120,.6)'); bg.addColorStop(1, 'rgba(255,220,60,0)'); c.fillStyle = bg; c.beginPath(); c.arc(s.x, s.y, R, 0, 7); c.fill(); c.restore();
    } else drawSpellIcon(c, cd.icon, s.x, s.y - (1 - p) * 220, 14 + p * 6);
    c.restore();
  }
}
function drawFxs(c, g, t) {
  for (const f of g.fxs) {
    const k = f.t / f.max, q = 1 - k;
    if (f.k === 'star') {
      c.save(); c.translate(f.x, f.y); c.rotate(f.x * .7); c.globalAlpha = Math.min(1, k * 1.6); const R = f.s * (.6 + q * .9);
      for (const [rad, col] of [[R, '#ffb92e'], [R * .62, '#fff2a8']]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rd = i % 2 ? rad * .34 : rad; c.lineTo(Math.cos(a) * rd, Math.sin(a) * rd); } c.closePath(); c.fill(); }
      c.restore();
    } else if (f.k === 'muzzle') {
      c.save(); c.translate(f.x, f.y); c.rotate(f.ang); c.globalCompositeOperation = 'lighter'; c.globalAlpha = k; c.scale(1 + q * .6, .55);
      const gr = c.createRadialGradient(0, 0, 0, 0, 0, f.s * 1.7); gr.addColorStop(0, '#fff'); gr.addColorStop(.35, 'rgba(255,215,90,.95)'); gr.addColorStop(1, 'rgba(255,120,20,0)'); c.fillStyle = gr; c.beginPath(); c.arc(f.s * .5, 0, f.s * 1.7, 0, 7); c.fill(); c.restore();
    } else if (f.k === 'flash') {
      c.save(); c.globalCompositeOperation = 'lighter'; const R = f.s * (.5 + q * .8), gr = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, R); const col = f.col || '255,240,190';
      gr.addColorStop(0, 'rgba(255,255,255,' + k + ')'); gr.addColorStop(.5, 'rgba(' + col + ',' + .6 * k + ')'); gr.addColorStop(1, 'rgba(' + col + ',0)'); c.fillStyle = gr; c.beginPath(); c.arc(f.x, f.y, R, 0, 7); c.fill(); c.restore();
    } else if (f.k === 'fireball') {
      c.save(); c.globalCompositeOperation = 'lighter'; const R = f.s * (.45 + q * .95), gr = c.createRadialGradient(f.x, f.y - q * 10, 0, f.x, f.y - q * 10, R);
      gr.addColorStop(0, 'rgba(255,250,200,' + k + ')'); gr.addColorStop(.4, 'rgba(255,160,40,' + .85 * k + ')'); gr.addColorStop(.8, 'rgba(210,60,15,' + .5 * k + ')'); gr.addColorStop(1, 'rgba(120,20,5,0)'); c.fillStyle = gr; c.beginPath(); c.arc(f.x, f.y - q * 10, R, 0, 7); c.fill(); c.restore();
    }
  }
}
function drawParts(c, g) {
  for (const p of g.parts) {
    const k = Math.max(0, p.t / p.max), kind = p.k || 'dot';
    if (kind === 'fire') {
      c.save(); c.globalCompositeOperation = 'lighter'; const r = p.sz * (.5 + k * .9), gr = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      if (p.hue) { gr.addColorStop(0, 'rgba(255,220,255,' + k + ')'); gr.addColorStop(.5, 'rgba(190,90,255,' + k * .8 + ')'); gr.addColorStop(1, 'rgba(90,20,160,0)'); }
      else { gr.addColorStop(0, 'rgba(255,240,170,' + k + ')'); gr.addColorStop(.5, 'rgba(255,140,40,' + k * .8 + ')'); gr.addColorStop(1, 'rgba(200,40,10,0)'); }
      c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill(); c.restore();
    } else if (kind === 'smoke') { c.globalAlpha = k * .5; c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.sz * (1.1 + (1 - k) * 2.3), 0, 7); c.fill(); c.globalAlpha = 1; }
    else if (kind === 'spark') { c.globalAlpha = k; c.strokeStyle = p.col; c.lineWidth = Math.max(1, p.sz * .7); c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .05, p.y - p.vy * PSIGN * .05); c.stroke(); c.globalAlpha = 1; }
    else if (kind === 'shard') { c.save(); c.translate(p.x, p.y); c.rotate(p.vx * .02 + (1 - k) * 3); c.globalAlpha = k; c.fillStyle = p.col; c.beginPath(); c.moveTo(0, -p.sz * 1.7); c.lineTo(p.sz * .7, 0); c.lineTo(0, p.sz * 1.7); c.lineTo(-p.sz * .7, 0); c.fill(); c.restore(); c.globalAlpha = 1; }
    else if (kind === 'plus') { c.globalAlpha = k; c.fillStyle = p.col; c.fillRect(p.x - p.sz * .3, p.y - p.sz, p.sz * .6, p.sz * 2); c.fillRect(p.x - p.sz, p.y - p.sz * .3, p.sz * 2, p.sz * .6); c.globalAlpha = 1; }
    else if (kind === 'bubble') { c.globalAlpha = k * .85; c.strokeStyle = p.col; c.lineWidth = 1.5; c.beginPath(); c.arc(p.x, p.y, p.sz * (1.3 - k * .4), 0, 7); c.stroke(); c.globalAlpha = 1; }
    else { c.globalAlpha = k; c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.sz * (.6 + .4 * k), 0, 7); c.fill(); c.globalAlpha = 1; }
  }
}
function drawBolts(c, g) {
  for (const b of g.bolts) {
    const k = b.t / b.max, pts = []; let px = b.x + 18; pts.push({ x: px, y: -20 });
    for (let y = 20; y < b.y; y += 26) { px = b.x + Math.sin(y * .37 + b.x) * 16 * (1 - y / b.y * .7) + (Math.random() - .5) * 8; pts.push({ x: px, y }); }
    pts.push({ x: b.x, y: b.y });
    c.save(); if (ME === 1) { c.translate(b.x, b.y); c.rotate(Math.PI); c.translate(-b.x, -b.y); } c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [w, col, al] of [[15, '120,200,255', .28], [7, '190,235,255', .55], [3, '255,255,255', 1]]) { c.strokeStyle = 'rgba(' + col + ',' + al * k + ')'; c.lineWidth = w; c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.stroke(); }
    c.restore();
  }
}
function drawTrail(c, p) {
  if (!p.trail || p.trail.length < 2 || p.kind === 'bomb' || p.kind === 'stone') return;
  const col = { arrow: '255,255,255', bullet: '255,230,120', fire: '255,140,30', orb: '200,130,255', light: '255,246,160', bolt: '140,220,255', ball: '200,200,200', axe: '220,220,230' }[p.kind] || '255,255,255';
  c.save(); c.lineCap = 'round'; if (p.kind === 'fire' || p.kind === 'orb' || p.kind === 'light') c.globalCompositeOperation = 'lighter';
  for (let i = 1; i < p.trail.length; i++) { const a = p.trail[i - 1], b = p.trail[i], f = i / p.trail.length; c.strokeStyle = 'rgba(' + col + ',' + f * .55 + ')'; c.lineWidth = 1 + f * (p.kind === 'fire' ? 7 : 3); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }
  c.restore();
}

// ---------- Ende-Bildschirm ----------
function applyReward() {
  const r = g.ende.res, cr = g.ende.crowns[0];
  if (g.noReward) { reward = { coins: 0, tro: 0, none: true }; return; }
  if (r === 'sieg') { reward = { coins: 100 + 40 * cr, tro: 30 }; sv.wins++; }
  else if (r === 'niederlage') { reward = { coins: 25 + 15 * cr, tro: -Math.min(15, sv.trophies) }; sv.losses++; }
  else reward = { coins: 40, tro: 0 };
  sv.coins += reward.coins; sv.trophies = Math.max(0, sv.trophies + reward.tro);
  if (g.pvp) { sv.pvp = sv.pvp || { w: 0, l: 0, d: 0 }; if (r === 'sieg') sv.pvp.w++; else if (r === 'niederlage') sv.pvp.l++; else sv.pvp.d++; }
  sv.hist.unshift({ r, c0: g.ende.crowns[0], c1: g.ende.crowns[1], coins: reward.coins, tro: reward.tro, pvp: !!g.pvp }); sv.hist = sv.hist.slice(0, 10); save();
  if (r === 'sieg') for (let i = 0; i < 90; i++) ui.conf.push({ x: Math.random() * W, y: -Math.random() * 400, vy: 60 + Math.random() * 120, vx: (Math.random() - .5) * 40, rot: Math.random() * 6, col: ['#ffd84a', '#ffb02e', '#ffffff', '#ff8a3a', '#e8c15a'][i % 5], w: 5 + Math.random() * 5 });
  else if (r === 'niederlage') for (let i = 0; i < 70; i++) ui.conf.push({ x: Math.random() * W, y: -Math.random() * 500, vy: 220 + Math.random() * 120, vx: -20, rot: 0, col: 'rgba(150,170,200,.55)', w: 1.5, rain: 1 });
}
function drawEnd(c, g, t) {
  const k = g.endT - 1.3; if (k <= 0) return;
  if (!overlayDone) { overlayDone = true; applyReward(); sfx(g.ende.res); }
  const p = Math.min(1, k / .45), r = g.ende.res, win = r === 'sieg', lose = r === 'niederlage';
  c.fillStyle = win ? 'rgba(12,12,20,' + .66 * p + ')' : lose ? 'rgba(25,8,12,' + .75 * p + ')' : 'rgba(10,20,40,' + .65 * p + ')'; c.fillRect(0, 0, W, H);
  if (win) { c.save(); c.translate(W / 2, 200); c.globalAlpha = .22 * p; c.fillStyle = '#ffe9a0'; for (let i = 0; i < 14; i++) { c.rotate(Math.PI / 7); c.beginPath(); c.moveTo(0, 0); c.lineTo(-26, -420); c.lineTo(26, -420); c.fill(); c.rotate(.0); } c.restore(); c.globalAlpha = 1; }
  if (lose) { const vg = c.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 480); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.7)'); c.fillStyle = vg; c.fillRect(0, 0, W, H); }
  for (const f of ui.conf) { if (f.rain) { c.strokeStyle = f.col; c.lineWidth = f.w; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x - 3, f.y + 14); c.stroke(); } else { c.save(); c.translate(f.x, f.y); c.rotate(f.rot); c.fillStyle = f.col; c.fillRect(-f.w / 2, -f.w / 3, f.w, f.w * .6); c.restore(); } }
  const s = p < 1 ? .4 + p * .75 : 1.15 - Math.min(.15, (k - .45) * .6);
  // Banner
  c.save(); c.translate(W / 2, 175); c.scale(s, s);
  const bc = win ? ['#e0b84a', '#8a6414', '#1c1000'] : lose ? ['#8a2a2a', '#3a0e0e', '#0a0202'] : ['#7a828f', '#3a3f48', '#0c0e12'];
  const bg = c.createLinearGradient(0, -40, 0, 40); bg.addColorStop(0, bc[0]); bg.addColorStop(1, bc[1]);
  c.fillStyle = bg; c.beginPath(); c.moveTo(-170, -34); c.lineTo(170, -34); c.lineTo(150, 0); c.lineTo(170, 34); c.lineTo(-170, 34); c.lineTo(-150, 0); c.closePath(); c.fill(); c.strokeStyle = bc[2]; c.lineWidth = 4; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-160, -30, 320, 12);
  otext(c, win ? 'SIEG!' : lose ? 'NIEDERLAGE' : 'UNENTSCHIEDEN', 0, 15, win ? 54 : lose ? 40 : 32, '#fff', bc[2], 'center', 290);
  c.restore();
  // Kronen
  for (let i = 0; i < 3; i++) {
    const on = g.ende.crowns[0] > i, kk = Math.max(0, Math.min(1, (k - .5 - i * .28) / .3));
    const sz = 24 * (on ? (kk < 1 ? kk * 1.3 : 1) : 1);
    c.save(); c.globalAlpha = on ? Math.min(1, kk * 3) : .6; crownIcon(c, W / 2 + (i - 1) * 76, 285 - (i === 1 ? 14 : 0), Math.max(.1, sz), on, '#ffd84a'); c.restore();
    if (!on) crownIcon(c, W / 2 + (i - 1) * 76, 285 - (i === 1 ? 14 : 0), 24, false);
    if (on && kk > 0 && kk < .3) burst2(c, W / 2 + (i - 1) * 76, 285 - (i === 1 ? 14 : 0), kk);
  }
  otext(c, g.ende.crowns[0] + ' : ' + g.ende.crowns[1], W / 2, 346, 20, '#fff', '#10151f');
  // Belohnung
  if (reward && k > 1.1) {
    const q = Math.min(1, (k - 1.1) / .5);
    if (reward.none) { wrapC(c, g.endMsg || 'Ohne Wertung', W / 2, 390, 280, 18, 14, '#e8dcc0'); btn(c, 'weiter', 50, 480, 260, 64, 'WEITER', '#7bdc5a', '#2e9a3a', 28); return; }
    c.globalAlpha = q; pill(c, 60, 372, 240, 44); coinIcon(c, 90, 394, 14); otext(c, (reward.coins >= 0 ? '+' : '') + Math.round(reward.coins * q), 112, 402, 24, '#ffe66a', '#3a2800', 'left', 90);
    trophyIcon(c, 214, 392, 12); otext(c, (reward.tro >= 0 ? '+' : '') + reward.tro, 234, 402, 22, reward.tro < 0 ? '#ff8a8a' : '#fff', '#10151f', 'left', 60);
    c.globalAlpha = 1;
    otext(c, g.pvp ? 'Online-Kampf gewertet' : 'Neue Karten schaltest du in der Sammlung frei.', W / 2, 446, 12, '#cfe3ff', '#10151f');
    btn(c, 'weiter', 50, 480, 260, 64, 'WEITER', '#7bdc5a', '#2e9a3a', 28);
    if (!g.pvp) btn(c, 'nochmal', 50, 560, 260, 46, 'NOCHMAL KÄMPFEN', '#5aa5ff', '#2a62c8', 18);
  }
}
function burst2(c, x, y, k) { c.save(); c.strokeStyle = '#fff6b0'; c.lineWidth = 3; c.globalAlpha = 1 - k / .3; c.beginPath(); c.arc(x, y, 18 + k * 120, 0, 7); c.stroke(); c.restore(); }

// ---------- Eingabe ----------
function pos(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
const hit = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
let down = null;
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); audio(); try { cv.setPointerCapture(e.pointerId); } catch (_) { }
  const { x, y } = pos(e); down = { x, y, sy: y, moved: false, scroll: ui.scroll };
  const b = ui.btns.slice().reverse().find(b => hit(b, x, y)); down.btn = b ? b.id : null; ui.press = down.btn && !String(down.btn).startsWith('card:') ? down.btn : null;
  if (scr === 'kampf' && !g.ende) {
    for (let i = 0; i < 4; i++) { const r = TILE(i); if (hit(r, x, y)) { ui.wasSel = ui.sel === i; ui.sel = i; ui.drag = i; ui.dragStart = { x, y }; ui.dragMoved = false; ui.ptr = { x, y }; sfx('ui'); return; } }
    if (ui.sel >= 0 && y < ARENA_H) tryPlay(x, y);
  }
});
cv.addEventListener('pointermove', e => {
  const { x, y } = pos(e); ui.ptr = { x, y };
  if (down && scr === 'sammlung' && down.y > GRID_Y && down.y < GRID_Y + GRID_H) { if (Math.abs(y - down.y) > 6) down.moved = true; if (down.moved) ui.scroll = clamp(down.scroll - (y - down.sy), 0, ui.scrollMax); }
  if (ui.drag != null && ui.dragStart && Math.hypot(x - ui.dragStart.x, y - ui.dragStart.y) > 12) ui.dragMoved = true;
});
cv.addEventListener('pointerup', e => {
  const { x, y } = pos(e); ui.press = null;
  if (scr === 'kampf' && ui.drag != null) {
    if (ui.dragMoved) { if (y < ARENA_H) tryPlay(x, y); else ui.sel = -1; } else if (ui.wasSel && hit(TILE(ui.drag), x, y)) ui.sel = -1;
    ui.drag = null; ui.dragMoved = false;
  }
  if (down) {
    const b = ui.btns.slice().reverse().find(b => hit(b, x, y));
    if (b && b.id === down.btn && !b.disabled && !down.moved) onButton(b.id);
    down = null;
  }
});
cv.addEventListener('wheel', e => { if (scr === 'sammlung') { e.preventDefault(); ui.scroll = clamp(ui.scroll + e.deltaY * (e.deltaMode === 1 ? 28 : 1), 0, ui.scrollMax); } }, { passive: false });
addEventListener('keydown', e => {
  if (scr !== 'sammlung') return;
  const d = { ArrowDown: 90, ArrowUp: -90, PageDown: 360, PageUp: -360, ' ': 360 }[e.key];
  if (d) { e.preventDefault(); ui.scroll = clamp(ui.scroll + d, 0, ui.scrollMax); }
  else if (e.key === 'End') ui.scroll = ui.scrollMax; else if (e.key === 'Home') ui.scroll = 0;
});
cv.addEventListener('pointercancel', () => { down = null; ui.press = null; ui.drag = null; });
function tryPlay(sx, sy) {
  const { x, y } = toWorld(sx, sy), card = CARD[g.q[ME][ui.sel]];
  if (g.elixir[ME] < card.c) { ui.elFlash = .4; toast('Zu wenig Elixier'); return; }
  if (!canPlace(card, ME, x, y)) { toast(card.kind === 'spell' ? 'Dort nicht möglich' : 'Nur in deiner Hälfte'); return; }
  if (g.pvp) { pvpQueue(card.id, x, y); sfx('card'); ui.sel = -1; return; }
  if (playCard(g, 0, ui.sel, x, y)) ui.sel = -1;
}
function onButton(id) {
  sfx('ui');
  if (id === 'kampf' || id === 'nochmal') { netClose(); startBattle(); }
  else if (id === 'online') { scr = 'online'; if (NET.phase !== 'idle' && !NET.active) netClose(); }
  else if (id === 'o_back') { netClose(); scr = 'menu'; }
  else if (id === 'o_host') netHost();
  else if (id === 'o_join') { let code = null; try { code = prompt('Raumcode deines Freundes (5 Zeichen):'); } catch (e) { } if (code) netJoin(code); }
  else if (id === 'o_cancel') { netClose(); }
  else if (id === 'o_copy') { const l = netLink(); const txt = l ? 'Spiel mit mir: ' + l + '  (Code: ' + NET.code + ')' : 'Raumcode: ' + NET.code; if (navigator.share && l) { navigator.share({ title: 'Turmduell', text: txt, url: l }).catch(() => { }); } else if (navigator.clipboard) { navigator.clipboard.writeText(txt).then(() => toast('Kopiert!'), () => toast('Code: ' + NET.code)); } else toast('Code: ' + NET.code); }
  else if (id === 'sammlung') { scr = 'sammlung'; ui.scroll = 0; }
  else if (id === 'ranking') scr = 'ranking';
  else if (id === 'zurueck' || id === 'weiter') { if (g && g.pvp) pvpLeave(); scr = 'menu'; g = null; }
  else if (id === 'mute') { sv.mute = !sv.mute; save(); }
  else if (id.startsWith('slot')) { ui.slotSel = +id.slice(4); ui.collSel = sv.deck[ui.slotSel]; }
  else if (id.startsWith('card:')) ui.collSel = id.slice(5);
  else if (id === 'unlock') {
    const cd = CARD[ui.collSel], cost = RCOST[cd.r];
    if (sv.coins >= cost && !sv.unlocked.includes(cd.id)) { sv.coins -= cost; sv.unlocked.push(cd.id); save(); sfx('unlock'); toast(cd.n + ' freigeschaltet!'); }
  } else if (id === 'indeck') {
    const cd = CARD[ui.collSel]; if (sv.unlocked.includes(cd.id) && !sv.deck.includes(cd.id)) { sv.deck[ui.slotSel] = cd.id; ui.slotSel = (ui.slotSel + 1) % 8; save(); toast(cd.n + ' im Deck'); }
  }
}

// ---------- Hauptschleife ----------
function autoBot(g, dt) {
  ui.botT = (ui.botT || 0) - dt; if (ui.botT > 0 || g.ende) return; ui.botT = .9 + Math.random() * 1.1;
  const h = handOf(g, 0).map((c, i) => ({ c, i })).filter(o => o.c.c <= g.elixir[0] && (g.elixir[0] > 5 || Math.random() < .3));
  if (!h.length) return; const o = h[Math.floor(Math.random() * h.length)];
  const foes = g.units.filter(u => u.team === 1 && !u.building);
  if (o.c.kind === 'spell') { if (foes.length) { const f = foes[0]; playCard(g, 0, o.i, f.x, f.y); } return; }
  playCard(g, 0, o.i, BR[Math.random() < .5 ? 0 : 1] + (Math.random() - .5) * 30, 360 + Math.random() * 120);
}
let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; tNow += dt;
  ui.btns = []; ui.toastT = Math.max(0, ui.toastT - dt); ui.elFlash = Math.max(0, (ui.elFlash || 0) - dt);
  if (scr === 'menu') drawMenu(ctx, tNow);
  else if (scr === 'sammlung') drawCollection(ctx, tNow);
  else if (scr === 'ranking') drawRanking(ctx, tNow);
  else if (scr === 'online') drawOnline(ctx, tNow);
  else if (scr === 'kampf' && g) {
    ui.intro += dt;
    for (const m of (ui.marks || [])) m.t -= dt; if (ui.marks) ui.marks = ui.marks.filter(m => m.t > 0);
    if (g.pvp) pvpFrame(dt);
    else if (ui.intro > .8) { if (ui.auto) autoBot(g, dt); acc = Math.min(acc + dt, .2); let nn = 0; while (acc >= STEP && nn < 6) { stepGame(g, STEP); acc -= STEP; nn++; } } else acc = 0;
    fixEnd(g);
    for (const ev of g.events) sfx(ev); g.events.length = 0;
    for (const f of ui.conf) { f.y += f.vy * dt; f.x += f.vx * dt; f.rot += dt * 5; if (f.y > H + 20) { f.y = -20; f.x = Math.random() * W; } }
    drawBattle(ctx, g, tNow);
    if (g.ende) drawEnd(ctx, g, tNow);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test-/Demo-Einstiege: #menu, #sammlung, #kampf[:Sekunden], #sieg, #niederlage
(function () {
  const h = location.hash.replace('#', ''); if (!h) return;
  if (h.startsWith('join=')) { scr = 'online'; setTimeout(() => netJoin(h.slice(5)), 300); return; }
  const [m, arg] = h.split(':');
  if (m === 'online') { scr = 'online'; }
  else if (m === 'onlinehost') { scr = 'online'; NET.phase = 'hosting'; NET.code = 'K7Q3M'; NET.status = 'Warte auf deinen Freund …'; }
  else if (m === 'gast') {
    sv = newSave(); startBattle(); ME = 1; PSIGN = -1; ui.auto = true; ui.intro = 2;
    for (let i = 0; i < (+arg || 40) * 60; i++) { autoBot(g, STEP); stepGame(g, STEP); g.events.length = 0; if (g.ende) break; }
  }
  else if (m === 'fx') {
    sv = newSave(); startBattle(); ui.intro = 2; const id = arg || 'glutkugel', T2 = +location.hash.split(':')[2] || .8;
    for (const [x, y, d] of [[150, 215, 'waechter'], [185, 200, 'bogenpaar'], [210, 225, 'springer'], [175, 235, 'huene'], [130, 190, 'knochenbande']]) spawnUnit(g, 1, CARD[d], x, y, true);
    for (const [x, y, d] of [[100, 380, 'waechter'], [240, 380, 'funkenmagier']]) spawnUnit(g, 0, CARD[d], x, y, true);
    for (let i = 0; i < 30; i++) stepGame(g, 1 / 30);
    g.elixir[0] = 10; g.q[0][0] = id; playCard(g, 0, 0, 175, 215);
    for (let i = 0; i < T2 * 60; i++) stepGame(g, 1 / 60);
  }
  else if (m === 'ranking') { sv = newSave(); sv.trophies = 140; sv.hist = [{ r: 'sieg', c0: 2, c1: 1, coins: 180, tro: 30 }, { r: 'niederlage', c0: 0, c1: 2, coins: 25, tro: -15 }]; scr = 'ranking'; }
  else if (m === 'sammlung') { scr = 'sammlung'; ui.collSel = 'lanzenreiter'; if (arg) ui.scroll = +arg; }
  else if (m === 'kampf' || m === 'sieg' || m === 'niederlage') {
    sv = newSave(); startBattle(); ui.auto = true; ui.intro = 2;
    const secs = +arg || (m === 'kampf' ? 25 : 40);
    for (let i = 0; i < secs * 30; i++) { autoBot(g, 1 / 30); stepGame(g, 1 / 30); g.events.length = 0; if (g.ende) break; }
    if (m !== 'kampf') {
      if (!g.ende) { g.crowns = m === 'sieg' ? [2, 1] : [0, 2]; g.ende = { res: m, crowns: g.crowns.slice() }; }
      g.endT = 4; overlayDone = false; g.ende.res = m; if (m === 'sieg') g.ende.crowns = [2, 1]; else g.ende.crowns = [0, 2];
    }
  }
})();
