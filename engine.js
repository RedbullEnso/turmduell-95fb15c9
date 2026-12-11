'use strict';
// Spiellogik (ohne Zeichnen, im Node-Test lauffähig)
const W = 360, H = 700, ARENA_H = 590, RIVER = 295, RIVW = 15, BR = [78, 282], BW = 24;
const MATCH = 180, ELX = 1.9;
const TOWER_DEF = { tgt: 'a' };
const SPEED = 0.55;   // globale Lauf-Geschwindigkeit (kleiner = langsamer)
const vr = (a, b) => a + Math.random() * (b - a);   // nur für Optik (nie für Spielregeln!)
// Deterministischer Zufall + Mathe: Online-PvP rechnet auf beiden Geräten exakt gleich
let _rs = 1;
function seedRng(n) { _rs = (n >>> 0) || 1; }
function rng() { _rs = (_rs + 0x6D2B79F5) >>> 0; let t = _rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const hyp = (a, b) => Math.sqrt(a * a + b * b);
let ME = 0;        // welches Team gehört diesem Gerät (0 = unten, 1 = oben/Gast)
let PSIGN = 1;     // -1: Ansicht gedreht (Gast), Partikel/Zahlen steigen trotzdem nach oben
const STEP = 1 / 60;

const rnd = (a, b) => a + rng() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const edge = (a, b) => hyp(a.x - b.x, a.y - b.y) - a.r - b.r;
const side = y => y < RIVER - RIVW ? 0 : y > RIVER + RIVW ? 1 : 2;

function createGame(deck0, deck1, seed) {
  seed = seed == null ? Math.floor(Math.random() * 2147483647) : seed; seedRng(seed);
  const g = {
    seed, tick: 0, pvp: false,
    t: 0, rest: MATCH, units: [], towers: [], proj: [], spells: [], zones: [], parts: [], rings: [], bolts: [], floats: [], fxs: [], decals: [], corpses: [],
    shake: 0, elixir: [5, 5], q: [shuffle(deck0.slice()), shuffle(deck1.slice())], crowns: [0, 0],
    ende: null, endT: 0, uid: 1, aiT: 4, dbl: false, events: [],
  };
  const tw = (team, x, y, king) => g.towers.push({
    tower: true, team, x, y, king, r: king ? 27 : 22, hp: king ? 1600 : 1050, max: king ? 1600 : 1050,
    dmg: king ? 46 : 40, rng: king ? 150 : 138, hs: king ? 1.0 : 0.85, cd: 0.5, def: TOWER_DEF, awake: !king, hit: 0, id: g.uid++, fly: false, target: null, ang: team ? 1.57 : -1.57, atk: 0, fx: 1,
  });
  tw(1, 180, 64, true); tw(1, 78, 130, false); tw(1, 282, 130, false);
  tw(0, 180, 526, true); tw(0, 78, 460, false); tw(0, 282, 460, false);
  return g;
}

const handOf = (g, team) => g.q[team].slice(0, 4).map(id => CARD[id]);
const nextOf = (g, team) => CARD[g.q[team][4]];

function canPlace(card, team, x, y) {
  if (x < 10 || x > 350) return false;
  if (card.kind === 'spell') return y > 4 && y < ARENA_H - 4;
  return team === 0 ? (y > RIVER + RIVW + 8 && y < ARENA_H - 8) : (y < RIVER - RIVW - 8 && y > 8);
}

function playCard(g, team, i, x, y) {
  const q = g.q[team], card = CARD[q[i]];
  if (g.ende || !card || g.elixir[team] < card.c || !canPlace(card, team, x, y)) return false;
  g.elixir[team] -= card.c;
  q[i] = q[4]; q.splice(4, 1); q.push(card.id);
  g.events.push('card');
  if (card.kind === 'spell') g.spells.push({ x, y, team, card, t: 0, delay: card.delay || .6 });
  else if (card.kind === 'building') spawnUnit(g, team, card, x, y);
  else {
    const n = card.cnt;
    for (let k = 0; k < n; k++) spawnUnit(g, team, card, x + (k - (n - 1) / 2) * 15, y + (k % 2) * 9);
    if (card.extra) for (const [id, c] of card.extra) for (let k = 0; k < c; k++) spawnUnit(g, team, TPL[id], x + (k - (c - 1) / 2) * 18, y + (team ? -1 : 1) * 18);
  }
  return true;
}

function spawnUnit(g, team, def, x, y, quick) {
  const L = def.look || {};
  const u = {
    id: g.uid++, team, def, x, y, hp: def.hp, max: def.hp, shield: def.shield || 0, shieldMax: def.shield || 0,
    r: 14 * (L.s || 1), rng: def.rng, fly: !!def.fly, building: def.kind === 'building',
    cd: .4, age: quick ? .3 : 0, stun: 0, slow: 0, slowF: 1, rage: 0, run: 0, hit: 0, atk: 0, fx: team === 0 ? 1 : -1,
    tt: 0, target: null, stm: null, ang: team === 0 ? -1.57 : 1.57, moving: false, charging: false, life: def.life || 0,
  };
  g.units.push(u);
  burst(g, x, y + u.r * .6, 7, '#d9c9a0', 40, .5, 3, 0);
  return u;
}

// ---------- Effekte ----------
function burst(g, x, y, n, col, spd, life, sz, grav, k) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, sp = spd * (.3 + Math.random() * .7);
    g.parts.push({ k: k || 'dot', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - spd * .15, t: life * (.6 + Math.random() * .6), max: life, col, sz: sz * (.6 + Math.random() * .7), g: grav || 0 });
  }
}
function smoke(g, x, y, n, sz) {
  for (let i = 0; i < n; i++) g.parts.push({ k: 'smoke', x: x + vr(-5, 5), y: y + vr(-4, 4), vx: vr(-18, 18), vy: vr(-34, -8), t: vr(.5, .95), max: .95, sz, col: '#6d6a66', g: -8 });
}
function fireBlast(g, x, y, r) {
  g.fxs.push({ k: 'flash', x, y, t: .26, max: .26, s: r * 1.7 });
  g.fxs.push({ k: 'fireball', x, y, t: .5, max: .5, s: r });
  for (let i = 0; i < 34; i++) { const a = Math.random() * 6.283, sp = vr(30, 170) * (r / 45); g.parts.push({ k: 'fire', x: x + Math.cos(a) * r * .2, y: y + Math.sin(a) * r * .2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .7 - 30, t: vr(.35, .85), max: .85, sz: vr(5, 11), g: -50 }); }
  smoke(g, x, y, 10, r * .22);
  burst(g, x, y, 16, '#ffe9a0', 210, .5, 2, 140, 'spark');
  g.decals.push({ k: 'scorch', x, y, r: r * .95, t: 7, max: 7 });
}
function iceBlast(g, x, y, r) {
  g.fxs.push({ k: 'flash', x, y, t: .22, max: .22, s: r * 1.4, col: '190,235,255' });
  for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, sp = vr(40, 150) * (r / 50); g.parts.push({ k: 'shard', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .8 - 20, t: vr(.5, 1), max: 1, sz: vr(2.5, 5), col: ['#e6f9ff', '#a8e4ff', '#ffffff'][i % 3], g: 90 }); }
  g.decals.push({ k: 'ice', x, y, r, t: 5, max: 5 });
}
function arrowHit(g, x, y, r) {
  for (let i = 0; i < 9; i++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r; g.decals.push({ k: 'arrow', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, a: vr(-.5, .5), t: 2.4, max: 2.4 }); burst(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 2, '#d8c9a0', 40, .35, 2, 0, 'dot'); }
}
function ring(g, x, y, r1, col, life, fill) { g.rings.push({ x, y, r1, t: life, max: life, col, fill: !!fill }); }
function floatNum(g, x, y, txt, col, team) { g.floats.push({ x, y, txt, col, team, t: .8, max: .8 }); }

// ---------- Schaden ----------
function canHit(a, t) {
  const tg = a.def ? a.def.tgt : 'a';
  if (t.fly && tg === 'g') return false;
  if (tg === 'b' && !(t.tower || t.building)) return false;
  return true;
}
function hurt(g, t, amt, src, o) {
  if (t.hp <= 0 || g.ende) return;
  if (t.shield > 0) { const a = Math.min(t.shield, amt); t.shield -= a; amt -= a; }
  t.hp -= amt; t.hit = .14;
  if (o && o.stun) t.stun = Math.max(t.stun || 0, o.stun);
  if (t.tower && t.king) t.awake = true;
  if (amt >= (t.tower ? 8 : 25)) floatNum(g, t.x + vr(-6, 6), t.y - t.r - 6, Math.round(amt), null, src ? src.team : -1);
  g.fxs.push({ k: 'star', x: t.x + vr(-4, 4), y: t.y - t.r * .3, t: .18, max: .18, s: t.r * (t.tower ? .9 : 1.15) });
  burst(g, t.x, t.y - t.r * .3, t.tower ? 6 : 4, t.tower ? '#d8d2bc' : '#fff3b0', 95, .32, 2.2, 220, 'spark');
  g.events.push('hit');
}
function areaDmg(g, team, x, y, r, dmg, o) {
  o = o || {};
  for (const e of g.units.concat(g.towers)) {
    if (e.team === team || e.hp <= 0) continue;
    if (hyp(e.x - x, e.y - y) - e.r * .6 > r) continue;
    hurt(g, e, e.tower ? dmg * (o.tw == null ? 1 : o.tw) : dmg, { team }, o);
    if (o.slow && !e.tower) { e.slow = o.slow; e.slowF = .5; }
  }
}
function strike(g, src, t, dmg, spl, stun) {
  hurt(g, t, dmg, src, { stun });
  if (spl) {
    for (const o of g.units.concat(g.towers)) {
      if (o === t || o.team === src.team || o.hp <= 0 || !canHit(src, o)) continue;
      if (hyp(o.x - t.x, o.y - t.y) - o.r * .5 <= spl) hurt(g, o, dmg, src, { stun });
    }
    ring(g, t.x, t.y, spl, 'rgba(255,200,120,.9)', .3, false);
  }
}

// ---------- Zielwahl ----------
function pickTarget(g, u) {
  const def = u.def || TOWER_DEF, tw = !!u.tower;
  let best = null, bd = 1e9;
  const consider = (o, lim) => { if (o.hp <= 0 || o === u) return; const d = edge(u, o); if (d < bd && d <= lim) { bd = d; best = o; } };
  if (def.heal) { for (const o of g.units) if (o.team === u.team && !o.building && o.hp < o.max) consider(o, def.rng + 20); if (best) return best; bd = 1e9; }
  const sight = tw ? u.rng : def.tgt === 'b' ? 1e9 : Math.max(95, (def.rng || 0) + 15);
  for (const o of g.units) {
    if (o.team === u.team || o.hp <= 0 || !canHit(u, o)) continue;
    if (def.tgt === 'b' && !o.building) continue;
    consider(o, sight);
  }
  if (!tw) for (const o of g.towers) { if (o.team !== u.team && o.hp > 0) consider(o, 1e9); }
  return best;
}

// ---------- Bewegung ----------
function waypoint(u, t) {
  if (u.fly) return t;
  const us = side(u.y), ts = side(t.y);
  if (us === ts && us !== 2) return t;
  const bx = Math.abs(u.x - BR[0]) + Math.abs(BR[0] - t.x) <= Math.abs(u.x - BR[1]) + Math.abs(BR[1] - t.x) ? BR[0] : BR[1];
  if (us === 2) return { x: bx, y: t.y };
  if (Math.abs(u.x - bx) <= 10) return { x: bx, y: t.y };
  return { x: bx, y: us === 0 ? RIVER - RIVW - 6 : RIVER + RIVW + 6 };
}
function keepOutOfRiver(u) {
  if (u.fly || u.building) return;
  if (side(u.y) !== 2) return;
  const bx = Math.abs(u.x - BR[0]) < Math.abs(u.x - BR[1]) ? BR[0] : BR[1];
  if (Math.abs(u.x - bx) > BW - 3) u.x = clamp(u.x, bx - (BW - 3), bx + (BW - 3));
}

function fire(g, u, t) {
  const def = u.def || TOWER_DEF;
  let dmg = u.tower ? u.dmg : def.dmg;
  if (u.charging) { dmg *= 2; u.run = 0; u.charging = false; }
  u.fx = t.x >= u.x ? 1 : -1; u.atk = .28;
  u.ang = Math.atan2(t.y - u.y, t.x - u.x);
  if (def.heal && t.team === u.team) {
    t.hp = Math.min(t.max, t.hp + dmg); floatNum(g, t.x, t.y - t.r - 4, '+' + Math.round(dmg), '#9dffa8');
    g.proj.push({ x: u.x, y: u.y - u.r, tg: t, dmg: 0, spl: 0, kind: 'light', team: u.team, spd: 240, src: u, heal: true }); return;
  }
  if (def.heal) dmg *= .35;
  const ranged = u.tower || (def.rng >= 55) || def.proj;
  if (ranged) {
    const kind = u.tower ? (u.king ? 'ball' : 'arrow') : (def.proj || 'arrow');
    const sx = u.x, sy = u.y - (u.tower ? (u.king ? u.r * 1.1 : u.r * 1.3) : u.r * .4);
    g.fxs.push({ k: 'muzzle', x: sx + Math.cos(u.ang) * (u.king ? 26 : 8), y: sy + Math.sin(u.ang) * (u.king ? 26 : 8), t: .13, max: .13, ang: u.ang, s: u.king ? 22 : u.tower ? 9 : 8 });
    if (u.king) smoke(g, sx + Math.cos(u.ang) * 26, sy + Math.sin(u.ang) * 26, 4, 5);
    g.proj.push({ x: sx, y: sy, sx, sy, tg: t, dmg, spl: u.tower ? 0 : (def.spl || 0), kind, team: u.team, stun: def.stun || 0, spd: kind === 'bomb' ? 170 : kind === 'fire' ? 230 : 300, src: u, arc: kind === 'bomb' || kind === 'axe', last: { x: t.x, y: t.y, r: t.r } });
  } else {
    strike(g, u, t, dmg, def.spl || 0, def.stun || 0);
    burst(g, t.x, t.y, 4, '#fff6c0', 70, .25, 2, 0);
  }
}

function die(g, u) {
  g.events.push('death');
  g.corpses.push({ def: u.def, x: u.x, y: u.y, r: u.r, fx: u.fx, team: u.team, building: u.building, t: .45, max: .45, ang: u.ang });
  smoke(g, u.x, u.y, u.building ? 9 : 5, u.building ? 9 : 6);
  burst(g, u.x, u.y, u.building ? 18 : 8, u.building ? '#b9a98a' : '#fff2c0', 110, .5, 3, 60, 'spark');
  g.fxs.push({ k: 'star', x: u.x, y: u.y, t: .25, max: .25, s: u.r * 1.7 });
  const d = u.def.death;
  if (!d) return;
  if (d.bomb) { areaDmg(g, u.team, u.x, u.y, d.bomb.r, d.bomb.dmg, { tw: .5 }); ring(g, u.x, u.y, d.bomb.r, 'rgba(255,170,60,.9)', .4, true); fireBlast(g, u.x, u.y, d.bomb.r); g.shake = Math.max(g.shake, .3); }
  if (d.frost) { areaDmg(g, u.team, u.x, u.y, d.frost, 8, { slow: 3, tw: 0 }); ring(g, u.x, u.y, d.frost, 'rgba(150,225,255,.9)', .5, true); iceBlast(g, u.x, u.y, d.frost); }
  if (d.spawn) for (let k = 0; k < d.spawn[1]; k++) spawnUnit(g, u.team, TPL[d.spawn[0]], u.x + rnd(-14, 14), u.y + rnd(-14, 14), true);
}

function stepUnit(g, u, dt) {
  u.age += dt; u.hit -= dt; u.atk -= dt;
  if (u.age < .7) return;
  u.cd -= dt; u.stun -= dt; u.slow -= dt; u.rage -= dt;
  const def = u.def;
  if (u.building) {
    if (u.life) u.hp -= u.max / u.life * dt;
    if (def.spawn) {
      if (u.stm == null) u.stm = def.spawn.every * .6;
      u.stm -= dt;
      if (u.stm <= 0) { u.stm = def.spawn.every; for (let k = 0; k < def.spawn.n; k++) spawnUnit(g, u.team, TPL[def.spawn.id], u.x + rnd(-8, 8), u.y + (u.team ? 22 : -22)); }
    }
    if (!def.dmg) return;
  }
  if (u.stun > 0) return;
  const sm = (u.slow > 0 ? u.slowF : 1) * (u.rage > 0 ? 1.3 : 1);
  if (!u.building && def.spawn) {
    if (u.stm == null) u.stm = def.spawn.every * .5;
    u.stm -= dt * sm;
    if (u.stm <= 0) { u.stm = def.spawn.every; spawnUnit(g, u.team, TPL[def.spawn.id], u.x + rnd(-10, 10), u.y + 12); }
  }
  u.tt -= dt;
  if (!u.target || u.target.hp <= 0 || u.tt <= 0 || (!def.heal && !canHit(u, u.target))) { u.target = pickTarget(g, u); u.tt = .3; }
  const t = u.target;
  u.moving = false;
  if (!t) return;
  const d = edge(u, t);
  if (d <= u.rng && (!def.minr || d >= def.minr)) {
    u.run = 0; u.charging = false;
    if (u.cd <= 0) { u.cd = def.hs / ((u.slow > 0 ? .6 : 1) * (u.rage > 0 ? 1.3 : 1)); fire(g, u, t); }
    else u.fx = t.x >= u.x ? 1 : -1;
  } else if (!u.building) {
    const wp = waypoint(u, t), dx = wp.x - u.x, dy = wp.y - u.y, l = hyp(dx, dy) || 1;
    u.run += dt;
    u.charging = !!def.charge && u.run > 2.2;
    const spd = def.sp * SPEED * sm * (u.charging ? def.charge : 1);
    u.x += dx / l * spd * dt; u.y += dy / l * spd * dt;
    u.x = clamp(u.x, 8, W - 8);
    if (!u.fly) { u.dust = (u.dust || 0) - dt; if (u.dust <= 0) { u.dust = .2; g.parts.push({ k: 'smoke', x: u.x - u.fx * 4, y: u.y + u.r * .95, vx: vr(-8, 8), vy: vr(-8, -2), t: .5, max: .5, sz: 2.4, col: '#d8c9a0', g: 0 }); } }
    if (Math.abs(dx) > 1.5) u.fx = dx > 0 ? 1 : -1;
    u.ang = Math.atan2(dy, dx); u.moving = true;
  }
}

function stepGame(g, dt) {
  if (g.ende) { g.endT += dt; stepFx(g, dt); return; }
  g.t += dt; g.rest -= dt; g.dbl = g.rest <= 60;
  for (const tm of [0, 1]) g.elixir[tm] = Math.min(10, g.elixir[tm] + dt / (ELX / (g.dbl ? 2 : 1)));
  if (!g.pvp) aiStep(g, dt);

  for (const u of g.units) if (u.hp > 0) stepUnit(g, u, dt);

  for (const t of g.towers) {
    if (t.hp <= 0) continue;
    t.hit -= dt; t.cd -= dt;
    if (t.king && !t.awake) { if (g.towers.some(o => o.team === t.team && !o.king && o.hp <= 0)) t.awake = true; else continue; }
    if (!t.target || t.target.hp <= 0 || edge(t, t.target) > t.rng) t.target = pickTarget(g, t);
    if (t.target) { const want = Math.atan2(t.target.y - t.y, t.target.x - t.x); let d = want - t.ang; d = Math.atan2(Math.sin(d), Math.cos(d)); t.ang += d * Math.min(1, dt * 12); t.fx = Math.cos(want) >= 0 ? 1 : -1; }
    if (t.target && t.cd <= 0) { t.cd = t.hs; fire(g, t, t.target); }
    t.atk = (t.atk || 0) - dt;
  }

  // Geschosse
  for (const p of g.proj) {
    const tg = p.tg;
    if (tg && tg.hp > 0) p.last = { x: tg.x, y: tg.y, r: tg.r };
    const dx = p.last.x - p.x, dy = p.last.y - p.y, d = hyp(dx, dy), step = p.spd * dt;
    p.age = (p.age || 0) + dt;
    (p.trail = p.trail || []).push({ x: p.x, y: p.y }); if (p.trail.length > 8) p.trail.shift();
    if (d <= step + p.last.r * .5) {
      p.done = true;
      if (p.heal) continue;
      if (tg && tg.hp > 0) strike(g, p.src, tg, p.dmg, p.spl, p.stun);
      else if (p.spl) areaDmg(g, p.team, p.last.x, p.last.y, p.spl, p.dmg, {});
      if (p.kind === 'bomb') { fireBlast(g, p.last.x, p.last.y, Math.max(26, p.spl || 26)); g.shake = Math.max(g.shake, .12); }
      else if (p.kind === 'fire') burst(g, p.last.x, p.last.y, 10, '#ff9a3a', 100, .45, 5, -70, 'fire');
      else if (p.kind === 'bolt') burst(g, p.last.x, p.last.y, 8, '#bff3ff', 150, .3, 2, 0, 'spark');
      else if (p.kind === 'ball') { burst(g, p.last.x, p.last.y, 6, '#bbb', 90, .4, 3, 0, 'dot'); smoke(g, p.last.x, p.last.y, 2, 4); }
    } else { p.x += dx / d * step; p.y += dy / d * step; }
  }
  g.proj = g.proj.filter(p => !p.done);

  // Zauber
  for (const s of g.spells) {
    s.t += dt;
    if (s.t < s.delay) continue;
    s.done = true;
    const c = s.card;
    if (c.bolt) {
      const cand = g.units.concat(g.towers).filter(e => e.team !== s.team && e.hp > 0 && hyp(e.x - s.x, e.y - s.y) - e.r * .6 <= c.rad).sort((a, b) => b.hp - a.hp).slice(0, c.bolt);
      for (const e of cand) { hurt(g, e, e.tower ? c.dmg * c.tw : c.dmg, { team: s.team }, { stun: c.stun }); g.bolts.push({ x: e.x, y: e.y, t: .4, max: .4 }); g.fxs.push({ k: 'flash', x: e.x, y: e.y, t: .3, max: .3, s: 46, col: '200,235,255' }); burst(g, e.x, e.y, 16, '#fff6a0', 190, .45, 2.5, 80, 'spark'); g.decals.push({ k: 'scorch', x: e.x, y: e.y, r: 18, t: 4, max: 4 }); }
      if (!cand.length) { g.bolts.push({ x: s.x, y: s.y, t: .4, max: .4 }); g.fxs.push({ k: 'flash', x: s.x, y: s.y, t: .3, max: .3, s: 46, col: '200,235,255' }); }
      ring(g, s.x, s.y, c.rad, 'rgba(255,240,120,.9)', .4, false); g.shake = Math.max(g.shake, .25);
    } else if (c.zone) {
      g.zones.push({ type: c.zone, team: s.team, x: s.x, y: s.y, r: c.rad, t: c.dur, max: c.dur, tick: 0, card: c });
      ring(g, s.x, s.y, c.rad, c.zone === 'poison' ? 'rgba(120,230,90,.9)' : c.zone === 'heal' ? 'rgba(130,255,170,.9)' : 'rgba(200,110,255,.9)', .5, true);
    } else {
      areaDmg(g, s.team, s.x, s.y, c.rad, c.dmg, { tw: c.tw, slow: c.slow });
      if (c.icon === 'fire') { fireBlast(g, s.x, s.y, c.rad); g.shake = Math.max(g.shake, .45); ring(g, s.x, s.y, c.rad * 1.15, 'rgba(255,170,70,.9)', .5, false); }
      else if (c.icon === 'frost') { iceBlast(g, s.x, s.y, c.rad); ring(g, s.x, s.y, c.rad, 'rgba(150,225,255,.95)', .55, true); }
      else { arrowHit(g, s.x, s.y, c.rad); ring(g, s.x, s.y, c.rad, 'rgba(235,220,170,.8)', .4, false); g.shake = Math.max(g.shake, .1); }
    }
    g.events.push('boom');
  }
  g.spells = g.spells.filter(s => !s.done);

  for (const z of g.zones) {
    z.t -= dt; z.tick -= dt;
    if (Math.random() < dt * 16) {
      const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * z.r, px = z.x + Math.cos(a) * d, py = z.y + Math.sin(a) * d * .8;
      if (z.type === 'poison') g.parts.push({ k: 'bubble', x: px, y: py, vx: 0, vy: -16, t: .9, max: .9, sz: vr(2, 5), col: '#9be86a', g: 0 });
      else if (z.type === 'heal') g.parts.push({ k: 'plus', x: px, y: py, vx: 0, vy: -26, t: 1, max: 1, sz: vr(2.5, 4), col: '#9dffb0', g: 0 });
      else g.parts.push({ k: 'fire', x: px, y: py, vx: 0, vy: -40, t: .7, max: .7, sz: vr(4, 7), col: '#c86bff', g: 0, hue: 1 });
    }
    if (z.tick <= 0) {
      z.tick = .5;
      if (z.type === 'poison') areaDmg(g, z.team, z.x, z.y, z.r, z.card.dps * .5, { tw: z.card.tw });
      else for (const u of g.units) if (u.team === z.team && hyp(u.x - z.x, u.y - z.y) <= z.r) {
        if (z.type === 'heal' && !u.building && u.hp < u.max) { u.hp = Math.min(u.max, u.hp + z.card.hps * .5); }
        if (z.type === 'rage') u.rage = .7;
      }
    }
  }
  g.zones = g.zones.filter(z => z.t > 0);

  // Einheiten auseinanderschieben, Türme als Hindernis, Fluss meiden
  const us = g.units;
  for (let i = 0; i < us.length; i++) {
    const a = us[i]; if (a.building) continue;
    for (let j = i + 1; j < us.length; j++) {
      const b = us[j]; if (b.building || a.fly !== b.fly) continue;
      const d = hyp(a.x - b.x, a.y - b.y), m = (a.r + b.r) * .85;
      if (d > .01 && d < m) { const p = (m - d) / 2 / d, dx = (b.x - a.x) * p, dy = (b.y - a.y) * p; a.x -= dx; a.y -= dy; b.x += dx; b.y += dy; }
    }
    if (!a.fly) for (const t of g.towers) if (t.hp > 0) {
      const d = hyp(a.x - t.x, a.y - t.y), m = t.r + a.r * .7;
      if (d > .01 && d < m) { a.x += (a.x - t.x) / d * (m - d); a.y += (a.y - t.y) / d * (m - d); }
    }
    keepOutOfRiver(a);
  }

  // Tote entfernen
  const dead = g.units.filter(u => u.hp <= 0);
  if (dead.length) { g.units = g.units.filter(u => u.hp > 0); for (const u of dead) die(g, u); }
  for (const t of g.towers) {
    if (t.hp <= 0 && !t.dead) {
      t.dead = true; t.hp = 0;
      fireBlast(g, t.x, t.y, t.r * 2.4); burst(g, t.x, t.y, 36, '#cfc7b4', 200, 1, 5, 170); smoke(g, t.x, t.y, 14, 11);
      ring(g, t.x, t.y, t.r * 2.5, 'rgba(255,200,120,.9)', .6, true);
      g.shake = .6; g.events.push('tower');
      g.crowns[1 - t.team] = t.king ? 3 : Math.min(3, g.crowns[1 - t.team] + 1);
    }
  }
  stepFx(g, dt);
  checkEnd(g);
  g.tick++;
}

function stepFx(g, dt) {
  for (const p of g.parts) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt * PSIGN; p.vy += (p.g || 0) * dt; p.vx *= .985; }
  g.parts = g.parts.filter(p => p.t > 0);
  for (const r of g.rings) r.t -= dt; g.rings = g.rings.filter(r => r.t > 0);
  for (const b of g.bolts) b.t -= dt; g.bolts = g.bolts.filter(b => b.t > 0);
  for (const f of g.floats) { f.t -= dt; f.y -= 22 * dt * PSIGN; } g.floats = g.floats.filter(f => f.t > 0);
  for (const f of g.fxs) f.t -= dt; g.fxs = g.fxs.filter(f => f.t > 0);
  for (const d of g.decals) d.t -= dt; g.decals = g.decals.filter(d => d.t > 0);
  for (const c of g.corpses) c.t -= dt; g.corpses = g.corpses.filter(c => c.t > 0);
  g.shake = Math.max(0, g.shake - dt);
}

function checkEnd(g) {
  if (g.ende) return;
  let res = null;
  if (g.crowns[0] >= 3) res = 'sieg'; else if (g.crowns[1] >= 3) res = 'niederlage';
  else if (g.rest <= 0) {
    g.rest = 0;
    if (g.crowns[0] !== g.crowns[1]) res = g.crowns[0] > g.crowns[1] ? 'sieg' : 'niederlage';
    else {
      const s = tm => g.towers.filter(t => t.team === tm).reduce((a, t) => a + Math.max(0, t.hp), 0);
      const a = s(0), b = s(1);
      res = Math.abs(a - b) < 1 ? 'unentschieden' : a > b ? 'sieg' : 'niederlage';
    }
  }
  if (res) { g.ende = { res, crowns: g.crowns.slice(), winner: res === 'sieg' ? 0 : res === 'niederlage' ? 1 : -1 }; g.endT = 0; g.events.push(res); }
}

// ---------- Gegner-KI ----------
function aiStep(g, dt) {
  g.aiT -= dt; if (g.aiT > 0) return;
  const hand = handOf(g, 1), el = g.elixir[1];
  const aff = hand.map((c, i) => ({ c, i })).filter(o => o.c.c <= el);
  if (!aff.length) { g.aiT = .6; return; }
  const foes = g.units.filter(u => u.team === 0 && u.hp > 0 && !u.building);
  const threats = foes.filter(u => u.y < RIVER + 40).sort((a, b) => a.y - b.y);
  // Zauber auf Gruppen
  const sp = aff.find(o => o.c.kind === 'spell' && !o.c.zone && foes.length >= 3);
  if (sp) {
    let best = null, bn = 0;
    for (const f of foes) { const n = foes.filter(o => hyp(o.x - f.x, o.y - f.y) < sp.c.rad).length; if (n > bn) { bn = n; best = f; } }
    if (best && bn >= 3 && playCard(g, 1, sp.i, best.x, best.y)) { g.aiT = rnd(1.5, 2.5); return; }
  }
  const trp = aff.filter(o => o.c.kind !== 'spell');
  if (!trp.length) { g.aiT = .8; return; }
  const o = trp[Math.floor(rng() * trp.length)];
  let x, y;
  if (threats.length) {
    const th = threats[0];
    x = clamp(th.x + rnd(-20, 20), 30, 330); y = clamp(th.y - 45, 60, RIVER - RIVW - 14);
    if (o.c.kind === 'building') { x = clamp(th.x, 100, 260); y = rnd(170, 230); }
  } else {
    if (el < 6) { g.aiT = .7; return; }
    if (o.c.kind === 'building') { x = rnd(130, 230); y = rnd(180, 230); }
    else { x = BR[rng() < .5 ? 0 : 1] + rnd(-14, 14); y = rnd(120, 200); }
  }
  playCard(g, 1, o.i, x, y);
  g.aiT = threats.length ? rnd(.8, 1.8) : rnd(1.6, 3.4);
}

// ---------- Online: Befehle & Prüfsumme ----------
function stateHash(g) {
  let h = 0;
  for (const u of g.units) h = (h * 31 + Math.round(u.x * 100) + Math.round(u.y * 100) * 7 + Math.round(u.hp) * 13 + u.id) % 1000000007;
  for (const t of g.towers) h = (h * 31 + Math.round(t.hp)) % 1000000007;
  h = (h * 31 + Math.round(g.elixir[0] * 100) + Math.round(g.elixir[1] * 1000)) % 1000000007;
  return h;
}
// Befehl: Karte per id (nicht Index), damit die Hand zum Zeitpunkt der Ausführung entscheidet
function runCmd(g, team, cmd) {
  const i = g.q[team].slice(0, 4).indexOf(cmd.id);
  if (i < 0) return false;
  return playCard(g, team, i, cmd.x, cmd.y);
}
