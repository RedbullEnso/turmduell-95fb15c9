'use strict';
// Zeichnen: Arena, Figuren (alles prozedural, eigene Optik), Effekte, Karten
const TEAMC = ['#4a8ae0', '#e0483a'];
const tcol = team => TEAMC[team === ME ? 0 : 1];

function shade(h, f) {
  const n = parseInt(h.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, m = f < 0 ? 0 : 255, a = Math.abs(f);
  const q = v => Math.round(v + (m - v) * a);
  return 'rgb(' + q(r) + ',' + q(g) + ',' + q(b) + ')';
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function otext(c, txt, x, y, size, fill, stroke, align, w) {
  c.font = 'bold ' + size + 'px Georgia,"Times New Roman",serif'; c.textAlign = align || 'center'; c.lineJoin = 'round';
  c.lineWidth = Math.max(2, size * .22); c.strokeStyle = stroke || '#12202c'; c.strokeText(txt, x, y, w);
  c.fillStyle = fill || '#fff'; c.fillText(txt, x, y, w);
}
function rng32(seed) { let s = seed; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

// ---------- Hintergrund (düster, realistischer) ----------
function mute(h) {
  if (!h || h[0] !== '#' || h.length !== 7) return h;
  const n = parseInt(h.slice(1), 16); let r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let hh = 0, s = 0, l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh /= 6; }
  s *= .6; l = Math.max(.08, l * .86);
  const f = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  let R, G, B; if (s === 0) R = G = B = l; else { const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; R = f(p, q, hh + 1 / 3); G = f(p, q, hh); B = f(p, q, hh - 1 / 3); }
  const x = v => ('0' + Math.round(v * 255).toString(16)).slice(-2); return '#' + x(R) + x(G) + x(B);
}
function mlook(L) { if (L._m) return L._m; const m = Object.assign({}, L); if (L.body) m.body = mute(L.body); if (L.hc) m.hc = mute(L.hc); L._m = m; return m; }

let _STONE = null;
function stonePat(c) {
  if (_STONE) return _STONE;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const k = cv.getContext('2d'), R = rng32(5);
  k.fillStyle = '#6f6a5e'; k.fillRect(0, 0, 64, 64);
  for (let row = 0; row < 4; row++) { const off = row % 2 ? 0 : 8; for (let i = -1; i < 4; i++) { const bx = i * 16 + off, by = row * 16, v = 88 + Math.floor(R() * 40); k.fillStyle = 'rgb(' + v + ',' + (v - 4) + ',' + (v - 12) + ')'; k.fillRect(bx + 1, by + 1, 14, 14); } }
  for (let i = 0; i < 500; i++) { k.fillStyle = R() < .5 ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.08)'; k.fillRect(R() * 64, R() * 64, 1, 1 + R() * 2); }
  k.strokeStyle = 'rgba(20,16,10,.65)'; k.lineWidth = 1.5; for (let row = 0; row <= 4; row++) { k.beginPath(); k.moveTo(0, row * 16); k.lineTo(64, row * 16); k.stroke(); }
  for (let row = 0; row < 4; row++) { const off = row % 2 ? 0 : 8; for (let i = -1; i < 5; i++) { k.beginPath(); k.moveTo(i * 16 + off, row * 16); k.lineTo(i * 16 + off, row * 16 + 16); k.stroke(); } }
  _STONE = c.createPattern(cv, 'repeat'); return _STONE;
}

let BG = null, VIG = null;
function makeVig(scale) {
  const cv = document.createElement('canvas'); cv.width = Math.round(W * scale); cv.height = Math.round(ARENA_H * scale); const c = cv.getContext('2d'); c.scale(scale, scale);
  const g = c.createRadialGradient(W / 2, ARENA_H / 2, 140, W / 2, ARENA_H / 2, 420); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = g; c.fillRect(0, 0, W, ARENA_H);
  const l = c.createLinearGradient(0, 0, W, ARENA_H); l.addColorStop(0, 'rgba(255,225,170,.07)'); l.addColorStop(.5, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(10,5,30,.2)'); c.fillStyle = l; c.fillRect(0, 0, W, ARENA_H);
  return cv;
}
function dirtPatch(c, R, x, y, w, h, rad) {
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, rad); c.clip();
  c.fillStyle = '#5a4a33'; c.fillRect(x, y, w, h);
  for (let i = 0; i < w * h / 14; i++) { const v = R(); c.fillStyle = v < .3 ? '#6e5b40' : v < .6 ? '#493b28' : v < .8 ? '#7a6848' : '#3c3022'; c.fillRect(x + R() * w, y + R() * h, 1 + R() * 2, 1 + R()); }
  for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(x + R() * w, y + R() * h, 2 + R() * 4, 1 + R() * 2, 0, 0, 7); c.fill(); }
  c.restore(); c.strokeStyle = 'rgba(15,10,5,.55)'; c.lineWidth = 2.2; c.beginPath(); c.roundRect(x, y, w, h, rad); c.stroke();
}
function conifer(c, x, y, s, R) {
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x + 9 * s, y + 10 * s, 15 * s, 5 * s, -.3, 0, 7); c.fill();
  c.fillStyle = '#3a2a1a'; c.fillRect(x - 2 * s, y - 2 * s, 4 * s, 12 * s);
  for (let i = 0; i < 4; i++) { const w = (16 - i * 3) * s, yy = y - i * 9 * s, g = c.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, '#2c4a2a'); g.addColorStop(.5, '#1f3a20'); g.addColorStop(1, '#122612'); c.fillStyle = g; c.beginPath(); c.moveTo(x, yy - 20 * s); c.lineTo(x + w, yy + 3 * s); c.lineTo(x - w, yy + 3 * s); c.closePath(); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = .8; c.stroke(); }
}
function makeBG(scale) {
  const cv = document.createElement('canvas'); cv.width = Math.round(W * scale); cv.height = Math.round(ARENA_H * scale);
  const c = cv.getContext('2d'); c.scale(scale, scale); const R = rng32(11);
  const gg = c.createLinearGradient(0, 0, 0, ARENA_H); gg.addColorStop(0, '#3b4e2c'); gg.addColorStop(.5, '#4a6035'); gg.addColorStop(1, '#3d512d'); c.fillStyle = gg; c.fillRect(0, 0, W, ARENA_H);
  for (let i = 0; i < 80; i++) { const x = R() * W, y = R() * ARENA_H, r = 18 + R() * 46, g2 = c.createRadialGradient(x, y, 0, x, y, r); const lite = R() < .5; g2.addColorStop(0, lite ? 'rgba(120,140,70,.2)' : 'rgba(10,18,8,.28)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g2; c.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 11000; i++) { const x = R() * W, y = R() * ARENA_H, v = R(); c.strokeStyle = v < .4 ? 'rgba(125,150,75,.34)' : v < .75 ? 'rgba(45,65,30,.5)' : 'rgba(150,135,80,.16)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R() - .5) * 2, y - 2 - R() * 3.5); c.stroke(); }
  for (let i = 0; i < 40; i++) { const x = R() * W, y = R() * ARENA_H; if (Math.abs(y - RIVER) < 30) continue; c.fillStyle = ['rgba(200,190,120,.5)', 'rgba(210,210,210,.35)', 'rgba(160,90,110,.4)'][i % 3]; c.beginPath(); c.arc(x, y, 1.2, 0, 7); c.fill(); }
  // Wege
  for (const bx of BR) { dirtPatch(c, R, bx - 22, 70, 44, RIVER - 70 - RIVW - 6, 16); dirtPatch(c, R, bx - 22, RIVER + RIVW + 6, 44, ARENA_H - RIVER - RIVW - 6 - 70, 16); }
  // Plätze der Türme (Kopfsteinpflaster)
  for (const [x, y, k] of [[180, 64, 1], [78, 130, 0], [282, 130, 0], [180, 526, 1], [78, 460, 0], [282, 460, 0]]) {
    const rx = k ? 50 : 40, ry = k ? 40 : 33;
    c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(x + 5, y + 12, rx, ry, 0, 0, 7); c.fill();
    c.save(); c.beginPath(); c.ellipse(x, y + 8, rx, ry, 0, 0, 7); c.clip(); c.fillStyle = '#4d4a42'; c.fillRect(x - rx, y - ry, rx * 2, ry * 3);
    for (let i = 0; i < 160; i++) { const sx = x + (R() * 2 - 1) * rx, sy = y + 8 + (R() * 2 - 1) * ry, v = 72 + Math.floor(R() * 44); c.fillStyle = 'rgb(' + v + ',' + (v - 3) + ',' + (v - 9) + ')'; c.beginPath(); c.ellipse(sx, sy, 3 + R() * 3.5, 2.2 + R() * 2.2, R(), 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = .8; c.stroke(); }
    c.restore(); c.strokeStyle = 'rgba(10,8,4,.7)'; c.lineWidth = 2.4; c.beginPath(); c.ellipse(x, y + 8, rx, ry, 0, 0, 7); c.stroke();
  }
  // Fluss
  c.fillStyle = '#3a3226'; c.fillRect(0, RIVER - RIVW - 7, W, RIVW * 2 + 14);
  for (let i = 0; i < 90; i++) { const x = R() * W, up = R() < .5, y = up ? RIVER - RIVW - 3 - R() * 3 : RIVER + RIVW + 3 + R() * 3, v = 80 + Math.floor(R() * 60); c.fillStyle = 'rgb(' + v + ',' + (v - 4) + ',' + (v - 10) + ')'; c.beginPath(); c.ellipse(x, y, 3 + R() * 5, 2 + R() * 3, R(), 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = .8; c.stroke(); }
  const rg = c.createLinearGradient(0, RIVER - RIVW, 0, RIVER + RIVW); rg.addColorStop(0, '#2a6a7e'); rg.addColorStop(.5, '#17475a'); rg.addColorStop(1, '#0f3040'); c.fillStyle = rg; c.fillRect(0, RIVER - RIVW, W, RIVW * 2);
  const sh = c.createLinearGradient(0, RIVER - RIVW, 0, RIVER + RIVW); sh.addColorStop(0, 'rgba(0,0,0,.35)'); sh.addColorStop(.25, 'rgba(0,0,0,0)'); sh.addColorStop(.75, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.3)'); c.fillStyle = sh; c.fillRect(0, RIVER - RIVW, W, RIVW * 2);
  // Brücken
  for (const bx of BR) {
    c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(bx - BW + 4, RIVER - RIVW - 3, BW * 2, RIVW * 2 + 12);
    const y0 = RIVER - RIVW - 8, hh = RIVW * 2 + 16;
    c.fillStyle = '#2a1d10'; c.fillRect(bx - BW, y0, BW * 2, hh);
    for (let y = y0 + 1; y < y0 + hh - 1; y += 5) { const v = 70 + Math.floor(R() * 36); c.fillStyle = 'rgb(' + v + ',' + (v * .68 | 0) + ',' + (v * .4 | 0) + ')'; c.fillRect(bx - BW + 3, y, BW * 2 - 6, 4); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = .7; c.beginPath(); c.moveTo(bx - BW + 3 + R() * 10, y + 2); c.lineTo(bx + BW - 3 - R() * 10, y + 2); c.stroke(); c.fillStyle = '#9a9a9a'; c.fillRect(bx - BW + 5, y + 1.5, 1.4, 1.4); c.fillRect(bx + BW - 7, y + 1.5, 1.4, 1.4); }
    for (const sx of [-1, 1]) { const gx = bx + sx * (BW - 1); const g3 = c.createLinearGradient(gx - 3, 0, gx + 3, 0); g3.addColorStop(0, '#6b6458'); g3.addColorStop(1, '#2e2a24'); c.fillStyle = g3; c.fillRect(gx - 3, y0 - 3, 6, hh + 6); c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 1; c.strokeRect(gx - 3, y0 - 3, 6, hh + 6); }
  }
  // Nadelbäume, Felsen, Büsche
  for (let i = 0; i < 10; i++) { const y = 26 + i * 59 + R() * 14; if (Math.abs(y - RIVER) < 44) continue; conifer(c, 12 + R() * 8, y, .95 + R() * .25, R); conifer(c, W - 12 - R() * 8, y + 22, .95 + R() * .25, R); }
  for (let i = 0; i < 26; i++) { const x = R() < .5 ? 8 + R() * 34 : W - 8 - R() * 34, y = R() * ARENA_H; if (Math.abs(y - RIVER) < 30) continue; const v = 70 + Math.floor(R() * 50); c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x + 3, y + 4, 8, 3, 0, 0, 7); c.fill(); c.fillStyle = 'rgb(' + v + ',' + (v - 2) + ',' + (v - 8) + ')'; c.beginPath(); c.ellipse(x, y, 5 + R() * 5, 3.5 + R() * 3, R(), 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 1; c.stroke(); }
  c.strokeStyle = '#08090a'; c.lineWidth = 4; c.strokeRect(0, 0, W, ARENA_H);
  return cv;
}

// ---------- Figuren ----------
function drawWeapon(c, w, r, fx, swing, orb) {
  c.save(); c.translate(fx * r * .85, r * .1); c.scale(fx, 1);
  const ang = swing > 0 ? -.4 + (1 - swing / .28) * 1.7 : .35; c.rotate(ang);
  c.lineCap = 'round';
  const stroke = (col, w2, x1, y1, x2, y2) => { c.strokeStyle = col; c.lineWidth = w2; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
  if (w === 'sword' || w === 'dagger') {
    const L = w === 'sword' ? r * 1.5 : r * .8;
    stroke('#5b4630', 2.4, 0, r * .25, 0, -r * .1); stroke('#9aa3ad', 2.4, -r * .3, -r * .1, r * .3, -r * .1);
    c.fillStyle = '#e6ecf2'; c.beginPath(); c.moveTo(-1.8, -r * .1); c.lineTo(0, -r * .1 - L); c.lineTo(1.8, -r * .1); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = .8; c.stroke();
  } else if (w === 'axe') {
    stroke('#6b4a2a', 2.4, 0, r * .4, 0, -r * 1.3); c.fillStyle = '#c9d1da'; c.beginPath(); c.moveTo(0, -r * 1.3); c.quadraticCurveTo(r * .9, -r * 1.2, r * .75, -r * .45); c.lineTo(0, -r * .65); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = .8; c.stroke();
  } else if (w === 'spear') {
    stroke('#7a5a34', 2.2, 0, r * .8, 0, -r * 1.9); c.fillStyle = '#e6ecf2'; c.beginPath(); c.moveTo(-2.4, -r * 1.9); c.lineTo(0, -r * 2.5); c.lineTo(2.4, -r * 1.9); c.fill();
  } else if (w === 'club') {
    stroke('#7a5a34', 3, 0, r * .4, 0, -r * 1.1); c.fillStyle = '#8a6a44'; c.beginPath(); c.arc(0, -r * 1.3, r * .45, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = .8; c.stroke();
  } else if (w === 'staff') {
    stroke('#6b4a2a', 2.2, 0, r * .6, 0, -r * 1.5);
    const gr = c.createRadialGradient(0, -r * 1.65, 0, 0, -r * 1.65, r * .6); gr.addColorStop(0, '#fff'); gr.addColorStop(.4, orb || '#8ff'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.beginPath(); c.arc(0, -r * 1.65, r * .6, 0, 7); c.fill();
  } else if (w === 'bow') {
    c.rotate(-.35); c.strokeStyle = '#7a4a22'; c.lineWidth = 2.4; c.beginPath(); c.arc(r * .1, -r * .3, r * .95, -1.1, 1.1); c.stroke();
    c.strokeStyle = '#f3ecd8'; c.lineWidth = .9; c.beginPath(); c.moveTo(r * .1 + Math.cos(-1.1) * r * .95, -r * .3 + Math.sin(-1.1) * r * .95); c.lineTo(r * .1 + Math.cos(1.1) * r * .95, -r * .3 + Math.sin(1.1) * r * .95); c.stroke();
  } else if (w === 'gun') {
    c.rotate(-.6); c.fillStyle = '#3a3a42'; c.fillRect(-2, -r * 1.5, 4.5, r * 1.6); c.fillStyle = '#7a5a34'; c.fillRect(-2.5, r * .05, 5.5, r * .55);
  } else if (w === 'bomb') {
    c.fillStyle = '#26262c'; c.beginPath(); c.arc(0, -r * .5, r * .5, 0, 7); c.fill(); stroke('#a98', 1.5, 0, -r, r * .15, -r * 1.25);
    c.fillStyle = '#ffb02e'; c.beginPath(); c.arc(r * .2, -r * 1.3, 2.4, 0, 7); c.fill();
  } else if (w === 'sling') {
    c.fillStyle = '#8a8a8a'; c.beginPath(); c.arc(0, -r * .3, r * .3, 0, 7); c.fill();
  }
  c.restore();
}
function eyes(c, r, fx, y, skull) {
  c.fillStyle = skull ? '#1d1d22' : '#1d1d22';
  const e = skull ? r * .11 : r * .075;
  c.beginPath(); c.arc(-r * .2 + fx * r * .07, y, e + (skull ? .6 : 0), 0, 7); c.arc(r * .2 + fx * r * .07, y, e + (skull ? .6 : 0), 0, 7); c.fill();
}
function drawHat(c, L, r, hy, fx) {
  const hat = L.hat, hc = L.hc || '#999';
  if (hat === 'helm' || hat === 'horn') {
    const g = c.createLinearGradient(0, hy - r * .7, 0, hy); g.addColorStop(0, shade(hc, .35)); g.addColorStop(1, shade(hc, -.2));
    c.fillStyle = g; c.beginPath(); c.arc(0, hy - r * .02, r * .64, Math.PI, 0); c.lineTo(r * .64, hy + r * .1); c.lineTo(-r * .64, hy + r * .1); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = shade(hc, -.35); c.fillRect(-r * .06, hy - r * .66, r * .12, r * .55);
    if (hat === 'horn') { c.fillStyle = '#f2ead2'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * r * .55, hy - r * .15); c.quadraticCurveTo(s * r * 1.1, hy - r * .2, s * r * .95, hy - r * .85); c.quadraticCurveTo(s * r * .75, hy - r * .35, s * r * .4, hy - r * .35); c.fill(); } }
  } else if (hat === 'hood') {
    c.fillStyle = shade(hc, -.1); c.beginPath(); c.arc(0, hy - r * .05, r * .72, Math.PI * 1.05, Math.PI * 1.95); c.quadraticCurveTo(r * .8, hy + r * .5, r * .5, hy + r * .35); c.lineTo(-r * .5, hy + r * .35); c.quadraticCurveTo(-r * .8, hy + r * .5, -r * .72, hy); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1; c.stroke();
  } else if (hat === 'crown') {
    c.fillStyle = '#ffd84a'; c.beginPath(); c.moveTo(-r * .5, hy - r * .35); c.lineTo(-r * .5, hy - r * .85); c.lineTo(-r * .25, hy - r * .55); c.lineTo(0, hy - r * .95); c.lineTo(r * .25, hy - r * .55); c.lineTo(r * .5, hy - r * .85); c.lineTo(r * .5, hy - r * .35); c.fill();
    c.strokeStyle = '#9a6a10'; c.lineWidth = 1; c.stroke();
    c.fillStyle = '#ff6a6a'; c.beginPath(); c.arc(0, hy - r * .5, r * .09, 0, 7); c.fill();
  } else if (hat === 'cap') {
    c.fillStyle = hc; c.beginPath(); c.arc(0, hy - r * .02, r * .62, Math.PI, 0); c.fill(); c.fillRect(-r * .66, hy - r * .06, r * 1.32, r * .16);
    c.fillStyle = shade(hc, -.3); c.fillRect(fx > 0 ? r * .2 : -r * .72, hy - r * .06, r * .52, r * .2);
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = .9; c.beginPath(); c.arc(0, hy - r * .02, r * .62, Math.PI, 0); c.stroke();
  } else if (hat === 'wizard') {
    c.fillStyle = hc; c.beginPath(); c.moveTo(-r * .8, hy - r * .12); c.lineTo(r * .8, hy - r * .12); c.lineTo(r * .25, hy - r * .35); c.lineTo(r * .12, hy - r * 1.55); c.lineTo(-r * .3, hy - r * .4); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = '#ffd84a'; c.fillRect(-r * .3, hy - r * .35, r * .55, r * .13);
  }
}
function humanArt(c, def, L, r, fx, t, mv, atk, flash) {
  const step = mv ? Math.sin(t * 12) : 0, skull = L.hat === 'skull', steel = L.hat === 'helm' || L.hat === 'horn';
  const body = L.body, dk = shade(body, -.52), md = shade(body, -.18), lt = shade(body, .2), line = 'rgba(0,0,0,.6)';
  c.lineJoin = 'round'; c.lineCap = 'round'; c.translate(0, r * .12);
  // Beine + Stiefel
  for (const s of [-1, 1]) {
    const sw = s * step * r * .22, x = s * r * .3;
    c.fillStyle = shade(body, -.6); rr(c, x - r * .21, r * .3 + sw * .2, r * .42, r * .7, r * .12); c.fill();
    c.fillStyle = '#2a2118'; rr(c, x - r * .26 + fx * r * .04, r * .88 + sw * .25, r * .52, r * .34, r * .1); c.fill(); c.strokeStyle = line; c.lineWidth = .9; c.stroke();
  }
  // Umhang hinter dem Körper
  if (L.hat === 'wizard' || L.hat === 'hood' || L.hat === 'cap') { c.fillStyle = shade(body, -.5); c.beginPath(); c.moveTo(-r * .72, -r * .62); c.lineTo(r * .72, -r * .62); c.lineTo(r * .98 + step * 2, r * 1.0); c.lineTo(-r * .98 + step * 2, r * 1.0); c.closePath(); c.fill(); c.strokeStyle = line; c.lineWidth = .9; c.stroke(); }
  // Torso
  const tg = c.createLinearGradient(-r * .8, 0, r * .8, 0); tg.addColorStop(0, lt); tg.addColorStop(.5, md); tg.addColorStop(1, dk);
  c.fillStyle = tg; c.beginPath(); c.moveTo(-r * .8, -r * .72); c.quadraticCurveTo(0, -r * .86, r * .8, -r * .72); c.lineTo(r * .58, r * .5); c.lineTo(-r * .58, r * .5); c.closePath(); c.fill(); c.strokeStyle = line; c.lineWidth = 1; c.stroke();
  if (steel) {
    const pg = c.createLinearGradient(-r * .6, -r * .6, r * .6, r * .3); pg.addColorStop(0, '#d9dfe6'); pg.addColorStop(.45, '#8f97a2'); pg.addColorStop(1, '#40474f');
    c.fillStyle = pg; c.beginPath(); c.moveTo(-r * .64, -r * .64); c.quadraticCurveTo(0, -r * .78, r * .64, -r * .64); c.lineTo(r * .46, r * .3); c.lineTo(-r * .46, r * .3); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-r * .5, -r * .52); c.lineTo(-r * .36, r * .2); c.stroke();
    c.fillStyle = body; c.fillRect(-r * .1, -r * .66, r * .2, r * .96); c.strokeStyle = line; c.lineWidth = .7; c.strokeRect(-r * .1, -r * .66, r * .2, r * .96);
  } else { c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-r * .22, -r * .6); c.lineTo(-r * .3, r * .42); c.moveTo(r * .25, -r * .6); c.lineTo(r * .32, r * .42); c.stroke(); }
  c.fillStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.moveTo(-r * .74, -r * .66); c.lineTo(-r * .3, -r * .7); c.lineTo(-r * .4, r * .1); c.lineTo(-r * .6, r * .3); c.fill();
  c.fillStyle = '#2a2018'; c.fillRect(-r * .6, r * .28, r * 1.2, r * .17); c.fillStyle = '#b99a4a'; c.fillRect(-r * .09, r * .27, r * .18, r * .19);
  // Schultern & Arme
  for (const s of [-1, 1]) {
    c.strokeStyle = shade(body, -.35); c.lineWidth = r * .3; c.beginPath(); c.moveTo(s * r * .84, -r * .52); c.lineTo(s * r * .92, r * .18); c.stroke();
    c.fillStyle = steel ? '#555c66' : shade(L.head, -.15); c.beginPath(); c.arc(s * r * .92, r * .27, r * .17, 0, 7); c.fill();
    const px = s * r * .84, py = -r * .58;
    if (steel) { const p2 = c.createRadialGradient(px - s * r * .1, py - r * .12, 1, px, py, r * .42); p2.addColorStop(0, '#e3e8ed'); p2.addColorStop(1, '#4f5760'); c.fillStyle = p2; } else c.fillStyle = md;
    c.beginPath(); c.arc(px, py, r * .34, 0, 7); c.fill(); c.strokeStyle = line; c.lineWidth = .9; c.stroke();
  }
  // Kopf
  const hy = -r * 1.2, hr = r * .4;
  c.fillStyle = shade(L.head, -.3); c.fillRect(-r * .14, -r * .88, r * .28, r * .24);
  if (L.hat === 'hood') drawHat(c, L, r * .72, hy, fx);
  const hg = c.createRadialGradient(-hr * .35, hy - hr * .35, 1, 0, hy, hr * 1.25); hg.addColorStop(0, shade(L.head, .15)); hg.addColorStop(1, shade(L.head, -.38));
  c.fillStyle = hg; c.beginPath(); c.arc(0, hy, hr, 0, 7); c.fill(); c.strokeStyle = line; c.lineWidth = 1; c.stroke();
  if (skull) { c.fillStyle = '#121216'; c.beginPath(); c.ellipse(-hr * .38, hy, hr * .22, hr * .3, 0, 0, 7); c.ellipse(hr * .38, hy, hr * .22, hr * .3, 0, 0, 7); c.fill(); c.fillRect(-hr * .08, hy + hr * .34, hr * .16, hr * .3); c.strokeStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.moveTo(-hr * .4, hy + hr * .62); c.lineTo(hr * .4, hy + hr * .62); c.stroke(); }
  else {
    const ex = fx * hr * .1;
    c.fillStyle = '#17110c'; c.fillRect(-hr * .55 + ex, hy - hr * .1, hr * .42, hr * .14); c.fillRect(hr * .13 + ex, hy - hr * .1, hr * .42, hr * .14);
    c.strokeStyle = 'rgba(25,16,8,.7)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-hr * .6 + ex, hy - hr * .3); c.lineTo(-hr * .1 + ex, hy - hr * .2); c.moveTo(hr * .6 + ex, hy - hr * .3); c.lineTo(hr * .1 + ex, hy - hr * .2); c.stroke();
    c.strokeStyle = 'rgba(40,20,12,.55)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-hr * .22 + ex, hy + hr * .5); c.lineTo(hr * .22 + ex, hy + hr * .5); c.stroke();
  }
  if (L.hat !== 'hood') drawHat(c, L, r * .72, hy, fx);
  if (L.shield) {
    c.save(); c.translate(-fx * r * .95, r * .12); const sg = c.createLinearGradient(-r * .5, 0, r * .5, 0); sg.addColorStop(0, '#9aa3ad'); sg.addColorStop(.5, '#d0d6dc'); sg.addColorStop(1, '#6a727c'); c.fillStyle = sg;
    c.beginPath(); c.moveTo(-r * .5, -r * .55); c.lineTo(r * .5, -r * .55); c.lineTo(r * .5, r * .1); c.quadraticCurveTo(r * .4, r * .65, 0, r * .85); c.quadraticCurveTo(-r * .4, r * .65, -r * .5, r * .1); c.closePath(); c.fill();
    c.strokeStyle = '#2b3138'; c.lineWidth = 1.6; c.stroke(); c.fillStyle = '#8a2a2a'; c.fillRect(-r * .09, -r * .5, r * .18, r * 1.2); c.fillRect(-r * .4, -r * .12, r * .8, r * .18); c.restore();
  }
  drawWeapon(c, L.weapon, r, fx, atk, L.orb);
}

function beastArt(c, L, r, fx, t, mv, atk) {
  const step = mv ? Math.sin(t * 14) : 0;
  c.fillStyle = shade(L.body, -.5);
  for (const [lx, ph] of [[-.8, 0], [-.35, 1], [.3, 0], [.75, 1]]) { rr(c, lx * r - r * .12, r * .3, r * .26, r * .75 + (ph ? step : -step) * r * .16, 2); c.fill(); }
  c.strokeStyle = shade(L.body, -.4); c.lineWidth = r * .22; c.lineCap = 'round'; c.beginPath(); c.moveTo(-fx * r * 1.1, 0); c.quadraticCurveTo(-fx * r * 1.7, -r * .5, -fx * r * 1.4, -r * .9); c.stroke();
  const g = c.createLinearGradient(0, -r * .7, 0, r * .9); g.addColorStop(0, shade(L.body, .25)); g.addColorStop(1, shade(L.body, -.25));
  c.fillStyle = g; c.beginPath(); c.ellipse(0, r * .1, r * 1.3, r * .8, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.1; c.stroke();
  c.save(); c.translate(fx * r * 1.1, -r * .2 + (atk > 0 ? Math.sin(atk * 20) * 2 : 0));
  c.fillStyle = shade(L.body, .1); c.beginPath(); c.arc(0, 0, r * .62, 0, 7); c.fill(); c.stroke();
  c.fillStyle = shade(L.body, -.1); c.beginPath(); c.ellipse(fx * r * .5, r * .15, r * .38, r * .28, 0, 0, 7); c.fill(); c.stroke();
  c.fillStyle = '#1d1d22'; c.beginPath(); c.arc(fx * r * .1, -r * .15, r * .09, 0, 7); c.fill();
  c.fillStyle = shade(L.body, -.3); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * r * .2, -r * .5); c.lineTo(s * r * .5 + (s < 0 ? -r * .1 : r * .1), -r * 1); c.lineTo(s * r * .55, -r * .4); c.fill(); }
  if (L.tusk) { c.fillStyle = '#f6f0dc'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(fx * r * .5 + s * r * .12, r * .3); c.lineTo(fx * r * .75 + s * r * .2, r * .02); c.lineTo(fx * r * .62 + s * r * .02, r * .38); c.fill(); } }
  c.restore();
}
function blobArt(c, L, r, fx, t, mv, atk) {
  const step = mv ? Math.sin(t * 9) : 0;
  c.fillStyle = shade(L.body, -.5); rr(c, -r * .7, r * .45, r * .55, r * .6 + step * r * .1, 3); c.fill(); rr(c, r * .15, r * .45, r * .55, r * .6 - step * r * .1, 3); c.fill();
  const g = c.createLinearGradient(-r, -r, r, r); g.addColorStop(0, shade(L.body, .3)); g.addColorStop(1, shade(L.body, -.3));
  c.fillStyle = g; rr(c, -r * .95, -r * .7, r * 1.9, r * 1.4, r * .35); c.fill(); c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 1.3; c.stroke();
  c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-r * .5, -r * .5); c.lineTo(-r * .2, -r * .1); c.lineTo(-r * .55, r * .3); c.moveTo(r * .4, -r * .6); c.lineTo(r * .1, 0); c.lineTo(r * .5, r * .4); c.stroke();
  c.fillStyle = shade(L.body, .05); for (const s of [-1, 1]) { c.beginPath(); c.arc(s * (r * 1.05 + (atk > 0 ? 3 : 0)), r * .1, r * .48, 0, 7); c.fill(); c.stroke(); }
  c.fillStyle = shade(L.body, .1); rr(c, -r * .45, -r * 1.25, r * .9, r * .7, r * .2); c.fill(); c.stroke();
  c.fillStyle = L.ice ? '#2a9bd8' : '#ffd24a'; c.beginPath(); c.arc(-r * .17 + fx * r * .05, -r * .92, r * .1, 0, 7); c.arc(r * .17 + fx * r * .05, -r * .92, r * .1, 0, 7); c.fill();
  if (L.ice) { c.fillStyle = 'rgba(255,255,255,.7)'; for (const [x, y] of [[-.5, -.2], [.4, .1], [0, .4]]) { c.beginPath(); c.moveTo(x * r, y * r - r * .15); c.lineTo(x * r + r * .1, y * r); c.lineTo(x * r, y * r + r * .15); c.lineTo(x * r - r * .1, y * r); c.fill(); } }
}
function wingArt(c, L, r, fx, t, atk) {
  const fl = Math.sin(t * 14);
  for (const s of [-1, 1]) {
    c.save(); c.translate(s * r * .45, -r * .2); c.rotate(s * (.5 + fl * .55));
    c.fillStyle = shade(L.body, -.25); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * r * 1.6, -r * .8, s * r * 1.5, r * .5); c.quadraticCurveTo(s * r * .8, r * .2, 0, r * .3); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1; c.stroke(); c.restore();
  }
  c.strokeStyle = shade(L.body, -.2); c.lineWidth = r * .22; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, r * .5); c.quadraticCurveTo(-fx * r * .6, r * 1.2, -fx * r * 1.2, r * .9); c.stroke();
  const g = c.createLinearGradient(0, -r * .7, 0, r * .8); g.addColorStop(0, shade(L.body, .3)); g.addColorStop(1, shade(L.body, -.2));
  c.fillStyle = g; c.beginPath(); c.ellipse(0, r * .1, r * .7, r * .85, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.1; c.stroke();
  c.fillStyle = shade(L.body, .45); c.beginPath(); c.ellipse(0, r * .25, r * .4, r * .55, 0, 0, 7); c.fill();
  c.fillStyle = shade(L.body, .12); c.beginPath(); c.arc(fx * r * .1, -r * .85, r * .5, 0, 7); c.fill(); c.stroke();
  c.fillStyle = shade(L.body, -.3); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * r * .25, -r * 1.2); c.lineTo(s * r * .45, -r * 1.7); c.lineTo(s * r * .5, -r * 1.1); c.fill(); }
  c.fillStyle = '#fff3a0'; c.beginPath(); c.arc(-r * .15 + fx * r * .1, -r * .9, r * .11, 0, 7); c.arc(r * .17 + fx * r * .1, -r * .9, r * .11, 0, 7); c.fill();
  c.fillStyle = '#1d1d22'; c.beginPath(); c.arc(-r * .15 + fx * r * .13, -r * .9, r * .05, 0, 7); c.arc(r * .17 + fx * r * .13, -r * .9, r * .05, 0, 7); c.fill();
}
function ghostArt(c, L, r, fx, t) {
  const g = c.createRadialGradient(0, 0, r * .2, 0, 0, r * 1.7); g.addColorStop(0, 'rgba(160,230,255,.55)'); g.addColorStop(1, 'rgba(160,230,255,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 1.7, 0, 7); c.fill();
  const bg = c.createLinearGradient(0, -r, 0, r); bg.addColorStop(0, '#e9fbff'); bg.addColorStop(1, shade(L.body, -.05));
  c.fillStyle = bg; c.beginPath(); c.moveTo(-r * .85, r * .9);
  c.lineTo(-r * .85, -r * .2); c.arc(0, -r * .2, r * .85, Math.PI, 0); c.lineTo(r * .85, r * .9);
  for (let i = 0; i < 4; i++) c.quadraticCurveTo(r * .85 - (i + .5) * r * .425, r * (.5 + Math.sin(t * 6 + i) * .15 + (i % 2 ? .6 : .2)), r * .85 - (i + 1) * r * .425, r * .9);
  c.fill(); c.strokeStyle = 'rgba(30,110,160,.7)'; c.lineWidth = 1.2; c.stroke();
  c.fillStyle = '#103a55'; c.beginPath(); c.ellipse(-r * .3 + fx * r * .08, -r * .25, r * .14, r * .22, 0, 0, 7); c.ellipse(r * .3 + fx * r * .08, -r * .25, r * .14, r * .22, 0, 0, 7); c.fill();
  c.fillStyle = '#ffe94a'; c.beginPath(); c.moveTo(r * .1, -r * .05); c.lineTo(-r * .25, r * .3); c.lineTo(0, r * .22); c.lineTo(-r * .12, r * .62); c.lineTo(r * .3, r * .15); c.lineTo(r * .05, r * .2); c.fill();
}
function balloonArt(c, L, r, fx, t) {
  c.strokeStyle = '#5a3a1c'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-r * .6, r * .1); c.lineTo(-r * .3, r * 1.1); c.moveTo(r * .6, r * .1); c.lineTo(r * .3, r * 1.1); c.stroke();
  c.fillStyle = '#8a5a2e'; rr(c, -r * .4, r * 1.05, r * .8, r * .55, 3); c.fill(); c.stroke();
  c.fillStyle = '#26262c'; c.beginPath(); c.arc(0, r * 1.02, r * .25, 0, 7); c.fill();
  c.save(); c.beginPath(); c.arc(0, -r * .7, r * 1.1, 0, 7); c.clip();
  const g = c.createRadialGradient(-r * .4, -r * 1.1, r * .1, 0, -r * .7, r * 1.2); g.addColorStop(0, shade(L.body, .35)); g.addColorStop(1, shade(L.body, -.25)); c.fillStyle = g; c.fillRect(-r * 1.2, -r * 2, r * 2.4, r * 2.6);
  c.fillStyle = 'rgba(255,255,255,.85)'; for (const x of [-.65, -.2, .25, .7]) c.fillRect(x * r - r * .1, -r * 2, r * .2, r * 2.6);
  c.restore(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, -r * .7, r * 1.1, 0, 7); c.stroke();
}

function drawActor(c, def, x, y, r, o) {
  o = o || {};
  const L = mlook(def.look || { shape: 'human', body: '#888' }), t = o.t || 0, fx = o.fx || 1, fly = !!def.fly;
  c.save(); c.globalAlpha = o.alpha == null ? 1 : o.alpha;
  if (!o.noShadow) {
    c.fillStyle = 'rgba(0,0,0,.26)'; c.beginPath(); c.ellipse(x, y + r * (fly ? 2.3 : 1.02), r * (fly ? .7 : 1.05), r * .36, 0, 0, 7); c.fill();
    if (o.team != null) { c.strokeStyle = tcol(o.team); c.lineWidth = 2.2; c.globalAlpha *= .9; c.beginPath(); c.ellipse(x, y + r * (fly ? 2.3 : 1.02), r * (fly ? .85 : 1.2), r * .45, 0, 0, 7); c.stroke(); c.globalAlpha = o.alpha == null ? 1 : o.alpha; }
  }
  const bob = o.moving ? Math.sin(t * 12) * r * .07 : Math.sin(t * 3 + x) * r * .03, lift = fly ? -r * .9 + Math.sin(t * 4 + x) * r * .12 : 0;
  const grow = o.pop == null ? 1 : o.pop;
  c.translate(x, y + bob + lift + (1 - grow) * r); c.scale(grow, grow);
  const atk = o.atk > 0 ? o.atk : 0;
  if (atk > 0) { const kk = Math.sin((1 - atk / .28) * Math.PI), an = o.ang == null ? 0 : o.ang, lg = (o.melee ? .6 : -.2) * r * kk; c.translate(Math.cos(an) * lg, Math.sin(an) * lg * .6); c.scale(1 + .07 * kk, 1 - .07 * kk); }
  if (o.moving) { const sq = Math.sin(t * 12) * .035; c.scale(1 - sq, 1 + sq); }
  switch (L.shape) {
    case 'beast': beastArt(c, L, r, fx, t, o.moving, atk); break;
    case 'blob': blobArt(c, L, r, fx, t, o.moving, atk); break;
    case 'wing': wingArt(c, L, r, fx, t, atk); break;
    case 'ghost': ghostArt(c, L, r, fx, t); break;
    case 'balloon': balloonArt(c, L, r, fx, t); break;
    default: humanArt(c, def, L, r, fx, t, o.moving, atk);
  }
  if (o.flash > 0) { c.globalAlpha = Math.min(.7, o.flash * 6); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, -r * .1, r * 1.0, r * 1.25, 0, 0, 7); c.fill(); }
  if (o.charge) { c.globalAlpha = .5; c.strokeStyle = '#ffe9a0'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-r * (1.3 + i * .35), -r * .4 + i * r * .4); c.lineTo(-r * (2 + i * .35), -r * .4 + i * r * .4); c.stroke(); } }
  c.restore();
}

function drawBuildingArt(c, u, def, x, y, r, t, ang, atk, flash, team) {
  const k = def.look.kind;
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(0, r * .75, r * 1.2, r * .45, 0, 0, 7); c.fill();
  if (team != null) { c.strokeStyle = tcol(team); c.lineWidth = 2.4; c.beginPath(); c.ellipse(0, r * .75, r * 1.35, r * .55, 0, 0, 7); c.stroke(); }
  const stone = c.createLinearGradient(-r, -r, r, r); stone.addColorStop(0, '#b7b3a8'); stone.addColorStop(1, '#7c786e');
  if (k === 'cannon') {
    c.fillStyle = stone; c.beginPath(); c.ellipse(0, r * .3, r * 1.05, r * .65, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = '#6b4a2a'; c.beginPath(); c.arc(0, -r * .05, r * .5, 0, 7); c.fill(); c.stroke();
    c.save(); c.translate(0, -r * .1); c.rotate(ang + Math.PI / 2 * 0 - Math.PI / 2 + Math.PI / 2); const rc = atk > 0 ? -3 : 0;
    c.rotate(-Math.PI / 2 + Math.PI / 2); c.fillStyle = '#2f3138'; c.beginPath(); c.roundRect(-r * .28 + rc, -r * .28, r * 1.35, r * .56, 3); c.fill(); c.stroke();
    c.fillStyle = '#4b4e58'; c.fillRect(r * .9 + rc, -r * .34, r * .2, r * .68); c.restore();
  } else if (k === 'coil') {
    c.fillStyle = stone; rr(c, -r * .6, -r * .1, r * 1.2, r * .9, 3); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = '#c28a3a'; for (let i = 0; i < 3; i++) { rr(c, -r * .45 + i * r * .05, -r * .5 - i * r * .35, r * .9 - i * r * .1, r * .26, 3); c.fill(); }
    const gl = .6 + Math.sin(t * 9) * .3, gg = c.createRadialGradient(0, -r * 1.7, 0, 0, -r * 1.7, r * .8); gg.addColorStop(0, '#fff'); gg.addColorStop(.35, 'rgba(120,220,255,' + gl + ')'); gg.addColorStop(1, 'rgba(120,220,255,0)');
    c.fillStyle = gg; c.beginPath(); c.arc(0, -r * 1.7, r * .8, 0, 7); c.fill();
  } else if (k === 'mortar') {
    c.fillStyle = stone; c.beginPath(); c.ellipse(0, r * .35, r * 1.1, r * .62, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.2; c.stroke();
    c.save(); c.translate(0, r * .1); c.rotate(-.35 + (atk > 0 ? .1 : 0)); const g = c.createLinearGradient(-r * .5, 0, r * .5, 0); g.addColorStop(0, '#3a3c44'); g.addColorStop(1, '#23242a');
    c.fillStyle = g; c.beginPath(); c.moveTo(-r * .55, r * .2); c.lineTo(-r * .38, -r * 1.35); c.lineTo(r * .38, -r * 1.35); c.lineTo(r * .55, r * .2); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#111'; c.beginPath(); c.ellipse(0, -r * 1.35, r * .38, r * .16, 0, 0, 7); c.fill(); c.restore();
  } else if (k === 'grave') {
    c.fillStyle = '#4e8a3a'; c.beginPath(); c.ellipse(0, r * .55, r * 1.1, r * .45, 0, 0, 7); c.fill();
    const g = c.createLinearGradient(-r * .7, 0, r * .7, 0); g.addColorStop(0, '#aeb2ba'); g.addColorStop(1, '#6f737c');
    c.fillStyle = g; c.beginPath(); c.moveTo(-r * .65, r * .6); c.lineTo(-r * .65, -r * .5); c.arc(0, -r * .5, r * .65, Math.PI, 0); c.lineTo(r * .65, r * .6); c.closePath(); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = '#4a4d55'; c.fillRect(-r * .1, -r * .85, r * .2, r * .8); c.fillRect(-r * .35, -r * .6, r * .7, r * .2);
    c.fillStyle = 'rgba(90,255,150,' + (.35 + Math.sin(t * 4) * .2) + ')'; c.beginPath(); c.arc(r * .85, r * .2, r * .22, 0, 7); c.fill();
  } else if (k === 'hut') {
    c.fillStyle = '#9a6a3a'; rr(c, -r * .85, -r * .2, r * 1.7, r * 1.05, 3); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = '#c4452e'; c.beginPath(); c.moveTo(-r * 1.1, -r * .15); c.lineTo(0, -r * 1.35); c.lineTo(r * 1.1, -r * .15); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#3b2616'; rr(c, -r * .22, r * .2, r * .44, r * .65, 3); c.fill();
    c.fillStyle = '#ffd84a'; c.fillRect(-r * .65, -r * .05, r * .3, r * .26);
    c.fillStyle = 'rgba(220,220,220,.5)'; c.beginPath(); c.arc(r * .55 + Math.sin(t * 2) * 2, -r * 1.5 - (t * 6 % 8), 3, 0, 7); c.fill();
  }
  if (flash > 0) { c.globalAlpha = .45; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, r * 1.1, r * 1.1, 0, 0, 7); c.fill(); }
  c.restore();
}

function archerDef(team) { return { look: hum(team === 0 ? '#3d6fd0' : '#d04848', { hat: 'hood', hc: team === 0 ? '#2a4f9a' : '#9a2a2a', weapon: 'bow', s: 1 }) }; }
function kingDef(team) { return { look: hum(team === 0 ? '#5a3dbb' : '#b0303a', { hat: 'crown', weapon: 'none', head: '#f2c9a2', s: 1 }) }; }
const _ARC = [archerDef(0), archerDef(1)], _KING = [kingDef(0), kingDef(1)];

function flame(c, x, y, s, t) {
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const h = s * (1 + Math.sin(t * 13 + i * 2) * .25) * (1 - i * .2), g = c.createRadialGradient(x + (i - 1) * s * .35, y, 0, x + (i - 1) * s * .35, y - h * .4, h);
    g.addColorStop(0, 'rgba(255,240,160,.95)'); g.addColorStop(.5, 'rgba(255,130,30,.7)'); g.addColorStop(1, 'rgba(200,40,10,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x + (i - 1) * s * .35, y - h * .45, h * .4, h * .8, 0, 0, 7); c.fill();
  }
  c.restore();
}

function drawTower(c, tw, t) {
  const { x, y, r, king, team } = tw;
  const col = team === ME ? '#2f63b8' : '#b03030', dark = team === ME ? '#1d3f78' : '#701c1c', light = team === ME ? '#6f9ee0' : '#e07070';
  c.save(); c.translate(x, y);
  if (tw.dead) {
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(0, r * .4, r * 1.3, r * .65, 0, 0, 7); c.fill();
    for (const [dx, dy, s, sh] of [[-.55, .25, .55, 0], [.35, .3, .6, .1], [0, -.1, .5, -.1], [.65, -.1, .38, .1], [-.75, -.2, .34, 0], [.1, .55, .4, .2]]) { c.fillStyle = shade('#8d8672', sh); c.beginPath(); c.ellipse(dx * r, dy * r, s * r, s * r * .7, dx, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1; c.stroke(); }
    c.fillStyle = col; c.fillRect(-r * .2, -r * .15, r * .5, r * .12);
    flame(c, -r * .3, -r * .05, r * .5, t); flame(c, r * .4, r * .1, r * .38, t + 1);
    c.fillStyle = 'rgba(70,70,70,.35)'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(Math.sin(t * 2 + i) * 5, -r * .8 - ((t * 12 + i * 9) % 26), r * (.3 + i * .08), 0, 7); c.fill(); }
    c.restore(); return;
  }
  const sz = king ? 1.18 : 1, w = r * 1.02 * sz, top = -r * (king ? 1.0 : 1.05);
  const hpP = tw.hp / tw.max, aim = tw.ang, fxd = Math.cos(aim) >= 0 ? 1 : -1, shootK = tw.atk > 0 ? Math.sin((1 - tw.atk / .28) * Math.PI) : 0;
  // Schatten
  c.fillStyle = 'rgba(0,0,0,.32)'; c.beginPath(); c.ellipse(5, r * .98, w * 1.2, r * .44, 0, 0, 7); c.fill();
  // Sockel
  c.fillStyle = '#8c8573'; rr(c, -w * 1.1, r * .62, w * 2.2, r * .42, 4); c.fill(); c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 1.3; c.stroke();
  // Mauerwerk
  const g = c.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, '#8c8776'); g.addColorStop(.45, '#716c5e'); g.addColorStop(1, '#3f3b32');
  c.fillStyle = g; rr(c, -w, top, w * 2, r * 1.75 - (top + r * 1.05) * 0 + (-top - r * 1.05) * 0 + r * .62 + (king ? r * .0 : 0) - 0, 5); c.fill(); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 1.5; c.stroke();
  c.save(); rr(c, -w, top, w * 2, r * 1.7, 5); c.clip();
  c.globalAlpha = .6; c.fillStyle = stonePat(c); c.fillRect(-w, top, w * 2, r * 1.7); c.globalAlpha = 1;
  { const sg2 = c.createLinearGradient(-w, 0, w, 0); sg2.addColorStop(0, 'rgba(255,235,190,.16)'); sg2.addColorStop(.5, 'rgba(0,0,0,0)'); sg2.addColorStop(1, 'rgba(0,0,10,.4)'); c.fillStyle = sg2; c.fillRect(-w, top, w * 2, r * 1.7); }
  c.strokeStyle = 'rgba(60,50,35,.28)'; c.lineWidth = 1;
  for (let row = 0; row < 7; row++) { const yy = top + row * r * .27; c.beginPath(); c.moveTo(-w, yy); c.lineTo(w, yy); c.stroke(); for (let k = (row % 2 ? 0 : 1); k < 5; k++) { c.beginPath(); c.moveTo(-w + k * w * .5, yy); c.lineTo(-w + k * w * .5, yy + r * .27); c.stroke(); } }
  c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(w * .35, top, w * .65, r * 2);
  // Risse bei Schaden
  if (hpP < .65) { c.strokeStyle = 'rgba(30,25,20,.75)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-w * .5, top + r * .3); c.lineTo(-w * .25, top + r * .6); c.lineTo(-w * .5, top + r * .9); c.lineTo(-w * .2, top + r * 1.2); c.stroke(); }
  if (hpP < .35) { c.beginPath(); c.moveTo(w * .4, top + r * .2); c.lineTo(w * .1, top + r * .55); c.lineTo(w * .45, top + r * .9); c.lineTo(w * .15, top + r * 1.3); c.stroke(); }
  c.restore();
  // Banner (Teamfarbe) + Schießscharten
  c.fillStyle = dark; c.beginPath(); c.moveTo(-w * .32, top + r * .55); c.lineTo(w * .32, top + r * .55); c.lineTo(w * .32, top + r * 1.35); c.lineTo(0, top + r * 1.62); c.lineTo(-w * .32, top + r * 1.35); c.closePath(); c.fill();
  c.fillStyle = col; c.beginPath(); c.moveTo(-w * .22, top + r * .62); c.lineTo(w * .22, top + r * .62); c.lineTo(w * .22, top + r * 1.3); c.lineTo(0, top + r * 1.52); c.lineTo(-w * .22, top + r * 1.3); c.closePath(); c.fill();
  c.fillStyle = king ? '#ffd84a' : 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(0, top + r * .98, r * .17, 0, 7); c.fill();
  c.fillStyle = '#23232a'; for (const sx of [-1, 1]) { rr(c, sx * w * .62 - 2.5, top + r * .5, 5, r * .5, 2); c.fill(); }
  // Zinnen (hinten) + Oberdeck
  c.fillStyle = '#d4ccb8'; const nM = king ? 5 : 4, mw = w * 2 / nM;
  c.fillStyle = shade(col, -.2); rr(c, -w * 1.06, top - r * .12, w * 2.12, r * .2, 3); c.fill();
  // Besatzung
  if (king) {
    // Kanone auf dem Deck, König dahinter
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, top - r * .05, w * .95, r * .22, 0, 0, 7); c.fill();
    const kb = Math.sin(t * 3) * 1.2, cheer = tw.awake ? 0 : 1;
    drawActor(c, _KING[team === ME ? 0 : 1], -fxd * w * .5, top - r * .5 + kb, r * .62, { fx: fxd, t, atk: tw.atk, noShadow: true, melee: false, ang: aim });
    c.save(); c.translate(fxd * w * .12, top - r * .35);
    c.fillStyle = '#6b4a2a'; rr(c, -r * .62, r * .02, r * 1.24, r * .26, 4); c.fill(); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 1.2; c.stroke();
    for (const wx of [-.4, .4]) { c.fillStyle = '#3a2a1a'; c.beginPath(); c.arc(wx * r, r * .28, r * .22, 0, 7); c.fill(); c.strokeStyle = '#1a120a'; c.stroke(); c.fillStyle = '#8a6a44'; c.beginPath(); c.arc(wx * r, r * .28, r * .08, 0, 7); c.fill(); }
    c.rotate(aim); const rec = shootK * -6;
    const bg = c.createLinearGradient(0, -r * .26, 0, r * .26); bg.addColorStop(0, '#6d7078'); bg.addColorStop(.5, '#2f3138'); bg.addColorStop(1, '#1a1b20');
    c.fillStyle = bg; c.beginPath(); c.roundRect(-r * .3 + rec, -r * .24, r * 1.35, r * .48, 5); c.fill(); c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 1.4; c.stroke();
    c.fillStyle = '#4a4d56'; c.fillRect(r * .75 + rec, -r * .3, r * .16, r * .6); c.fillStyle = '#1a1a1e'; c.beginPath(); c.ellipse(r * 1.04 + rec, 0, r * .07, r * .2, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-r * .2 + rec, -r * .2, r * 1.0, r * .08);
    c.restore();
  } else {
    for (const sx of [-1, 1]) {
      const ax = sx * w * .48, bob = Math.sin(t * 2.4 + sx) * .8;
      drawActor(c, _ARC[team === ME ? 0 : 1], ax, top - r * .38 + bob, r * .5, { fx: sx === -1 ? (fxd) : fxd, t: t + sx, atk: tw.atk, noShadow: true, melee: false, ang: aim });
    }
  }
  // vordere Zinnen
  c.fillStyle = '#85806f'; for (let i = 0; i < nM; i++) { const mx = -w + i * mw; rr(c, mx + 2, top - r * .02, mw - 4, r * .3, 2); c.fill(); c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 1.1; c.stroke(); }
  c.fillStyle = shade(col, -.1); rr(c, -w * 1.08, top + r * .26, w * 2.16, r * .2, 3); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.1; c.stroke();
  // Fahne
  const px = -w * 1.02, py = top - r * .1; c.strokeStyle = '#4a3a24'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(px, py); c.lineTo(px, py - r * 1.25); c.stroke();
  c.fillStyle = col; c.beginPath(); c.moveTo(px, py - r * 1.2); for (let i = 0; i <= 8; i++) c.lineTo(px + i * r * .1, py - r * 1.2 + Math.sin(t * 5 + i * .7) * 2.4 + i * .3); for (let i = 8; i >= 0; i--) c.lineTo(px + i * r * .1, py - r * .75 + Math.sin(t * 5 + i * .7) * 2.4 + i * .3); c.closePath(); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1; c.stroke();
  // Schlafender König
  if (king && !tw.awake) { otext(c, 'z', w * .85, top - r * .9 - Math.sin(t * 3) * 3, 14, '#fff'); otext(c, 'Z', w * 1.1, top - r * 1.3 - Math.sin(t * 3 + 1) * 3, 11, '#fff'); }
  // Feuer & Rauch bei starkem Schaden
  if (hpP < .35) flame(c, -w * .55, top, r * .55, t); if (hpP < .18) flame(c, w * .5, top + r * .1, r * .45, t + 2);
  if (hpP < .6) { c.fillStyle = 'rgba(60,60,60,.3)'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(w * .2 + Math.sin(t * 2 + i) * 4, top - r * .3 - ((t * 14 + i * 10) % 30), r * (.22 + i * .06), 0, 7); c.fill(); } }
  if (tw.hit > 0) { c.globalAlpha = Math.min(.55, tw.hit * 5); c.fillStyle = '#fff'; rr(c, -w, top - r * .1, w * 2, r * 1.9, 5); c.fill(); c.globalAlpha = 1; }
  c.restore();
}

function hpBar(c, x, y, w, p, team, shieldP) {
  c.fillStyle = 'rgba(0,0,0,.65)'; rr(c, x - w / 2 - 1, y - 1, w + 2, 6, 3); c.fill();
  c.fillStyle = tcol(team); rr(c, x - w / 2, y, Math.max(2, w * Math.max(0, p)), 4, 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - w / 2 + 1, y + 1, Math.max(0, w * Math.max(0, p) - 2), 1);
  if (shieldP > 0) { c.fillStyle = '#e8eef5'; rr(c, x - w / 2, y - 3, w * shieldP, 2, 1); c.fill(); }
}

// ---------- Zauber-Symbole ----------
function drawSpellIcon(c, icon, cx, cy, s) {
  c.save(); c.translate(cx, cy); c.lineCap = 'round'; c.lineJoin = 'round';
  if (icon === 'fire') {
    const g = c.createRadialGradient(0, 0, s * .1, 0, 0, s); g.addColorStop(0, '#fff3a0'); g.addColorStop(.5, '#ff9a2a'); g.addColorStop(1, '#d6381a');
    c.fillStyle = g; c.beginPath(); c.moveTo(-s * .9, -s * .9); c.quadraticCurveTo(-s * .3, -s * .5, -s * .1, -s * .75); c.arc(s * .1, s * .1, s * .7, -2.2, 3.5); c.closePath(); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.2; c.stroke();
  } else if (icon === 'arrows') {
    for (const [dx, dy] of [[-.5, 0], [.1, -.35], [.55, .2]]) { c.save(); c.translate(dx * s, dy * s); c.rotate(.9); c.strokeStyle = '#7a5a34'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -s * .9); c.lineTo(0, s * .7); c.stroke(); c.fillStyle = '#dfe6ee'; c.beginPath(); c.moveTo(-3, s * .7); c.lineTo(0, s * 1.05); c.lineTo(3, s * .7); c.fill(); c.fillStyle = '#e04b4b'; c.fillRect(-3, -s * .95, 6, s * .3); c.restore(); }
  } else if (icon === 'bolt') {
    c.fillStyle = '#ffe23a'; c.strokeStyle = '#a07a00'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(s * .25, -s); c.lineTo(-s * .6, s * .15); c.lineTo(-s * .05, s * .15); c.lineTo(-s * .3, s); c.lineTo(s * .65, -s * .2); c.lineTo(s * .1, -s * .2); c.closePath(); c.fill(); c.stroke();
  } else if (icon === 'frost') {
    c.strokeStyle = '#bff0ff'; c.lineWidth = 2.6; for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(0, -s); c.lineTo(0, s); c.stroke(); c.beginPath(); c.moveTo(-s * .3, -s * .65); c.lineTo(0, -s * .35); c.lineTo(s * .3, -s * .65); c.stroke(); }
  } else if (icon === 'poison') {
    for (const [x, y, r, col] of [[0, .2, .6, '#6fcf45'], [-.55, .45, .4, '#58b838'], [.55, .4, .42, '#7fdc50'], [0, -.35, .4, '#8be058']]) { c.fillStyle = col; c.beginPath(); c.arc(x * s, y * s, r * s, 0, 7); c.fill(); }
    c.fillStyle = '#16301a'; c.beginPath(); c.arc(-s * .2, s * .05, s * .12, 0, 7); c.arc(s * .2, s * .05, s * .12, 0, 7); c.fill();
  } else if (icon === 'heal') {
    c.fillStyle = '#58d68d'; c.beginPath(); c.arc(0, 0, s * .95, 0, 7); c.fill(); c.strokeStyle = '#1e7a45'; c.lineWidth = 1.4; c.stroke(); c.fillStyle = '#fff'; c.fillRect(-s * .2, -s * .6, s * .4, s * 1.2); c.fillRect(-s * .6, -s * .2, s * 1.2, s * .4);
  } else if (icon === 'rage') {
    c.strokeStyle = '#d58aff'; c.lineWidth = 3; c.beginPath(); for (let a = 0; a < 12; a += .25) { const rr_ = s * (.15 + a * .075); c.lineTo(Math.cos(a) * rr_, Math.sin(a) * rr_); } c.stroke();
    c.fillStyle = 'rgba(190,100,255,.35)'; c.beginPath(); c.arc(0, 0, s * .95, 0, 7); c.fill();
  }
  c.restore();
}

// ---------- Karten ----------
function drawCardArt(c, card, x, y, w, h, o) {
  o = o || {}; const t = o.t || 0, rc = RCOL[card.r];
  c.save();
  if (o.lift) c.translate(0, -o.lift);
  c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, x + 2, y + 3, w, h, 9); c.fill();
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#343944'); g.addColorStop(1, '#0f1217');
  c.fillStyle = g; rr(c, x, y, w, h, 9); c.fill();
  c.strokeStyle = o.sel ? '#fff' : shade(rc, -.2); c.lineWidth = o.sel ? 3 : 2.2; rr(c, x, y, w, h, 9); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; rr(c, x + 2.5, y + 2.5, w - 5, h - 5, 7); c.stroke();
  // Bildfläche
  const ix = x + 4, iy = y + 4, iw = w - 8, ih = h * .66;
  const bg = c.createRadialGradient(x + w / 2, iy + ih * .55, 2, x + w / 2, iy + ih * .55, iw * .8); bg.addColorStop(0, 'rgba(210,195,165,.34)'); bg.addColorStop(1, 'rgba(120,110,95,.06)');
  c.fillStyle = bg; rr(c, ix, iy, iw, ih, 6); c.fill();
  c.save(); rr(c, ix, iy, iw, ih, 6); c.clip();
  const cx = x + w / 2, cy = iy + ih * .56, base = Math.min(iw, ih) * .27;
  if (card.kind === 'spell') drawSpellIcon(c, card.icon, cx, cy, base * 1.15);
  else if (card.kind === 'building') { const L = card.look; drawBuildingArt(c, null, card, cx, cy + base * .2, base * .95 * (L.s > 1.2 ? .85 : 1), t, -.8, 0, 0, null); }
  else {
    const n = Math.min(card.cnt, 3), r = base * (n > 1 ? .72 : 1) / Math.max(.85, (card.look.s || 1) * .72);
    const sz = (card.look.s || 1);
    const rad = Math.min(base * 1.0, base / Math.max(.8, sz) * (n > 1 ? .8 : 1.0)) * (sz > 1.3 ? 1.1 : 1);
    for (let k = 0; k < n; k++) drawActor(c, card, cx + (k - (n - 1) / 2) * rad * 1.5, cy + (k % 2 ? rad * .55 : 0) + rad * .1, rad, { fx: 1, t, noShadow: false, moving: false });
    if (card.extra) drawActor(c, TPL[card.extra[0][0]], cx + rad * 1.5, cy + rad * .7, rad * .8, { fx: 1, t, moving: false });
  }
  c.restore();
  // Kosten
  c.fillStyle = '#b13de0'; c.beginPath(); c.moveTo(x + 14, y - 3); c.bezierCurveTo(x + 27, y + 9, x + 25, y + 21, x + 14, y + 25); c.bezierCurveTo(x + 3, y + 21, x + 1, y + 9, x + 14, y - 3); c.fill();
  c.strokeStyle = '#2a0f3a'; c.lineWidth = 1.6; c.stroke();
  otext(c, String(card.c), x + 14, y + 17, 14, '#fff', '#2a0f3a');
  otext(c, card.n, x + w / 2, y + h - 7, h > 90 ? 12 : 10, '#fff', '#1a1a2a', 'center', w - 6);
  if (o.locked) {
    c.fillStyle = 'rgba(8,12,22,.62)'; rr(c, x, y, w, h, 9); c.fill();
    c.fillStyle = '#e8c35a'; rr(c, x + w / 2 - 9, y + h * .34, 18, 14, 3); c.fill(); c.strokeStyle = '#e8c35a'; c.lineWidth = 3; c.beginPath(); c.arc(x + w / 2, y + h * .34, 6, Math.PI, 0); c.stroke();
    c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(x + w / 2 - 14, y + h - 22, 7, 0, 7); c.fill(); c.strokeStyle = '#8a5f10'; c.lineWidth = 1.2; c.stroke();
    otext(c, String(RCOST[card.r]), x + w / 2 + 4, y + h - 17, 13, '#ffd84a', '#1a1a2a');
  }
  if (o.dim) { c.fillStyle = 'rgba(10,14,24,.5)'; rr(c, x, y, w, h, 9); c.fill(); }
  c.restore();
}
