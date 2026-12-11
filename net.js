'use strict';
// Online-PvP: direkte Verbindung (WebRTC) zwischen zwei Geräten über PeerJS.
// Beide Geräte rechnen das Spiel selbst (Lockstep, siehe engine.js); übertragen werden nur
// Karten-Befehle. Alles Eingehende wird geprüft, es wird nie Code aus Nachrichten ausgeführt.
const NET_PREFIX = 'turmduell-v1-';
const NET_DELAY = 8;                       // Befehle wirken 8 Ticks (~130 ms) später, damit beide gleich rechnen
const NET = { active: false, role: null, peer: null, conn: null, code: '', status: '', error: '', phase: 'idle', inbox: new Map(), own: new Map(), acc: 0, myHash: new Map(), remHash: new Map(), lastRecv: 0, stall: 0, left: false };

function netAvailable() { return typeof Peer !== 'undefined'; }
function netCode() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)]; return s; }
function netReset() {
  try { if (NET.conn) NET.conn.close(); } catch (e) { }
  try { if (NET.peer) NET.peer.destroy(); } catch (e) { }
  Object.assign(NET, { active: false, role: null, peer: null, conn: null, code: '', status: '', error: '', phase: 'idle', acc: 0, lastRecv: 0, stall: 0, left: false });
  NET.inbox = new Map(); NET.own = new Map(); NET.myHash = new Map(); NET.remHash = new Map();
}
function netClose() { netReset(); ME = 0; PSIGN = 1; }

function netErr(e) {
  const t = e && e.type;
  if (t === 'peer-unavailable') return 'Raum nicht gefunden. Code prüfen oder Freund bitten, den Raum neu zu erstellen.';
  if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') return 'Vermittlungsserver nicht erreichbar. Internet prüfen und erneut versuchen.';
  if (t === 'browser-incompatible') return 'Dieser Browser unterstützt keine direkte Verbindung.';
  return 'Verbindung fehlgeschlagen' + (t ? ' (' + t + ')' : '') + '.';
}

function netHost() {
  netReset(); if (!netAvailable()) { NET.phase = 'error'; NET.error = 'Online-Modus nicht verfügbar (Bibliothek fehlt).'; return; }
  NET.role = 'host'; NET.phase = 'hosting'; NET.status = 'Raum wird erstellt …';
  const open = tries => {
    NET.code = netCode();
    let peer; try { peer = new Peer(NET_PREFIX + NET.code, { debug: 0 }); } catch (e) { NET.phase = 'error'; NET.error = netErr(e); return; }
    NET.peer = peer;
    peer.on('open', () => { NET.status = 'Warte auf deinen Freund …'; });
    peer.on('error', e => { if (e && e.type === 'unavailable-id' && tries < 4) { try { peer.destroy(); } catch (_) { } open(tries + 1); } else if (NET.phase !== 'playing') { NET.phase = 'error'; NET.error = netErr(e); } });
    peer.on('connection', conn => { if (NET.conn) { try { conn.close(); } catch (e) { } return; } netSetup(conn); });
  };
  open(0);
}
function netJoin(code) {
  netReset(); if (!netAvailable()) { NET.phase = 'error'; NET.error = 'Online-Modus nicht verfügbar (Bibliothek fehlt).'; return; }
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 5) { NET.phase = 'error'; NET.error = 'Der Raumcode hat 5 Zeichen.'; return; }
  NET.role = 'guest'; NET.phase = 'joining'; NET.code = code; NET.status = 'Verbinde mit Raum ' + code + ' …';
  let peer; try { peer = new Peer({ debug: 0 }); } catch (e) { NET.phase = 'error'; NET.error = netErr(e); return; }
  NET.peer = peer;
  peer.on('open', () => { const conn = peer.connect(NET_PREFIX + code, { reliable: true, serialization: 'json' }); netSetup(conn); });
  peer.on('error', e => { if (NET.phase !== 'playing') { NET.phase = 'error'; NET.error = netErr(e); } });
  setTimeout(() => { if (NET.phase === 'joining' && NET.role === 'guest' && !NET.conn) { NET.phase = 'error'; NET.error = 'Keine Antwort. Ist der Raum noch offen?'; } }, 20000);
}
function netSetup(conn) {
  NET.conn = conn;
  conn.on('open', () => {
    NET.status = 'Verbunden, Spiel startet …'; NET.lastRecv = performance.now();
    if (NET.role === 'guest') conn.send({ k: 'deck', d: sv.deck });
  });
  conn.on('data', netData);
  conn.on('close', netLost); conn.on('error', netLost);
}
function netLost() {
  if (NET.left) return;
  if (NET.active && g && !g.ende) netForfeit('Der Gegner hat die Verbindung verloren.');
  else if (NET.phase !== 'playing' && NET.phase !== 'error') { NET.phase = 'error'; NET.error = 'Verbindung beendet.'; }
}

// ---- Eingaben prüfen ----
const okDeck = d => Array.isArray(d) && d.length === 8 && d.every(id => typeof id === 'string' && CARD[id]) && new Set(d).size === 8;
function cleanCmds(c) {
  if (!Array.isArray(c) || c.length > 4) return [];
  const out = [];
  for (const m of c) { if (m && typeof m.id === 'string' && CARD[m.id] && Number.isFinite(m.x) && Number.isFinite(m.y)) out.push({ id: m.id, x: Math.max(0, Math.min(W, Math.round(m.x))), y: Math.max(0, Math.min(ARENA_H, Math.round(m.y))) }); }
  return out;
}
function netData(m) {
  if (!m || typeof m !== 'object') return;
  NET.lastRecv = performance.now();
  if (m.k === 'deck' && NET.role === 'host' && !NET.active) {
    if (!okDeck(m.d)) { NET.phase = 'error'; NET.error = 'Ungültiges Deck vom Gegner.'; return; }
    const seed = Math.floor(Math.random() * 2147483646) + 1;
    NET.conn.send({ k: 'go', seed, d0: sv.deck, d1: m.d });
    pvpBegin(0, seed, sv.deck.slice(), m.d.slice());
  } else if (m.k === 'go' && NET.role === 'guest' && !NET.active) {
    if (!okDeck(m.d0) || !okDeck(m.d1) || !Number.isInteger(m.seed) || m.seed < 1) { NET.phase = 'error'; NET.error = 'Ungültige Startdaten.'; return; }
    pvpBegin(1, m.seed, m.d0.slice(), m.d1.slice());
  } else if (m.k === 't' && NET.active) {
    if (Number.isInteger(m.n) && m.n >= g.tick && m.n < g.tick + NET_DELAY * 40 && !NET.inbox.has(m.n)) NET.inbox.set(m.n, cleanCmds(m.c));
  } else if (m.k === 'h' && NET.active) {
    if (Number.isInteger(m.n) && Number.isFinite(m.v)) { NET.remHash.set(m.n, m.v); netCompare(m.n); }
  } else if (m.k === 'bye' && NET.active && g && !g.ende) {
    netForfeit('Der Gegner hat das Spiel verlassen.');
  }
}
function netCompare(n) {
  if (!NET.myHash.has(n) || !NET.remHash.has(n)) return;
  if (NET.myHash.get(n) !== NET.remHash.get(n)) { netEnd('Die Spielstände weichen ab (Desync). Runde abgebrochen.', true); }
  NET.myHash.delete(n); NET.remHash.delete(n);
}
function netEnd(msg, draw) {
  if (!g || g.ende) return;
  g.ende = { res: 'unentschieden', crowns: [g.crowns[ME], g.crowns[1 - ME]], winner: -1, conv: 1 }; g.endT = 0; g.noReward = true; g.endMsg = msg; NET.left = true;
}
function netForfeit(msg) {
  if (!g || g.ende) return;
  g.ende = { res: 'sieg', crowns: [g.crowns[ME], g.crowns[1 - ME]], winner: ME, conv: 1 }; g.endT = 0; g.noReward = true; g.endMsg = msg; NET.left = true;
}

// ---- Spielstart & Takt ----
function pvpBegin(me, seed, d0, d1) {
  ME = me; PSIGN = me === 1 ? -1 : 1;
  g = createGame(d0, d1, seed); g.pvp = true; scr = 'kampf';
  ui.sel = -1; ui.drag = null; ui.intro = 0; ui.pending = []; ui.marks = []; ui.conf = []; overlayDone = false; reward = null;
  NET.active = true; NET.phase = 'playing'; NET.acc = 0; NET.stall = 0; NET.lastRecv = performance.now(); NET.left = false;
  NET.inbox = new Map(); NET.own = new Map(); NET.myHash = new Map(); NET.remHash = new Map();
  for (let t = 0; t < NET_DELAY; t++) { NET.inbox.set(t, []); NET.own.set(t, []); }
}
function pvpFrame(dt) {
  if (!NET.active || g.ende) return;
  NET.acc = Math.min(NET.acc + dt, .3); let n = 0, stalled = false;
  while (NET.acc >= STEP && n < 8 && !g.ende) {
    const T = g.tick;
    if (!NET.inbox.has(T)) { stalled = true; break; }
    const own = NET.own.get(T) || [], rem = NET.inbox.get(T) || [];
    for (const c of (ME === 0 ? own : rem)) runCmd(g, 0, c);
    for (const c of (ME === 0 ? rem : own)) runCmd(g, 1, c);
    NET.inbox.delete(T); NET.own.delete(T);
    stepGame(g, STEP); NET.acc -= STEP; n++;
    // eigene Befehle für Tick T+DELAY festlegen und senden
    const cmds = (ui.pending || []).splice(0, 4);
    NET.own.set(T + NET_DELAY, cmds);
    try { NET.conn.send({ k: 't', n: T + NET_DELAY, c: cmds }); } catch (e) { netLost(); return; }
    if (g.tick % 60 === 0) { const h = stateHash(g); NET.myHash.set(g.tick, h); try { NET.conn.send({ k: 'h', n: g.tick, v: h }); } catch (e) { } netCompare(g.tick); }
  }
  if (stalled) { NET.stall += dt; if (NET.stall > 25 && !g.ende) netEnd('Keine Antwort vom Gegner. Runde abgebrochen.', true); } else NET.stall = 0;
}
function pvpQueue(cardId, x, y) { (ui.pending = ui.pending || []).push({ id: cardId, x: Math.round(x), y: Math.round(y) }); (ui.marks = ui.marks || []).push({ x, y, t: .6 }); }
function pvpLeave() { try { if (NET.conn && NET.active && g && !g.ende) NET.conn.send({ k: 'bye' }); } catch (e) { } NET.left = true; setTimeout(netClose, 300); }

function netLink() { return location.origin === 'null' || location.protocol === 'file:' ? '' : location.origin + location.pathname + '#join=' + NET.code; }
