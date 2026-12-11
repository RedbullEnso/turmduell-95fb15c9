'use strict';
// 40 eigene Karten. Namen, Figuren und Optik sind original (kein Supercell-Material);
// übernommen sind nur allgemeine Spielrollen (Tank, Fernkämpfer, Flieger, Zauber, Gebäude).
const RAR = ['Gewöhnlich', 'Selten', 'Episch', 'Legendär'];
const RCOL = ['#9db4cc', '#ff9f3a', '#c45cf2', '#ffd84a'];
const RCOST = [100, 250, 600, 1500];

function hum(body, o) { return Object.assign({ shape: 'human', body, head: '#f2c9a2', hat: 'none', hc: '#a9b3c2', weapon: 'none', s: 1 }, o || {}); }
function T(id, n, c, r, o, desc) { return Object.assign({ id, n, c, r, kind: 'troop', cnt: 1, hs: 1.1, sp: 50, rng: 20, tgt: 'g', desc }, o); }
function B(id, n, c, r, o, desc) { return Object.assign({ id, n, c, r, kind: 'building', cnt: 1, hs: 1, sp: 0, rng: 0, tgt: 'g', desc }, o); }
function S(id, n, c, r, o, desc) { return Object.assign({ id, n, c, r, kind: 'spell', desc }, o); }

// Hilfseinheiten (nicht sammelbar)
const EXTRA = {
  knochen: { id: 'knochen', n: 'Knochen', c: 0, kind: 'troop', hp: 40, dmg: 14, hs: 1, sp: 72, rng: 14, tgt: 'g', look: hum('#e9e5d3', { head: '#f4f0e0', hat: 'skull', s: .8, weapon: 'dagger' }) },
  schleuder: { id: 'schleuder', n: 'Schleuderer', c: 0, kind: 'troop', hp: 62, dmg: 17, hs: 1.2, sp: 56, rng: 100, tgt: 'a', proj: 'stone', look: hum('#9a6b45', { hat: 'cap', hc: '#7a4a2a', weapon: 'sling', s: .85 }) },
  funke: { id: 'funke', n: 'Funke', c: 0, kind: 'troop', hp: 55, dmg: 20, hs: 1, sp: 64, rng: 15, tgt: 'a', fly: 1, look: { shape: 'wing', body: '#ff8a2a', s: .72 } },
  geroell: { id: 'geroell', n: 'Geröll', c: 0, kind: 'troop', hp: 190, dmg: 30, hs: 1.2, sp: 42, rng: 20, tgt: 'g', look: { shape: 'blob', body: '#8a867c', s: .8 } },
};

const CARDS = [
  // ---- Nahkämpfer & Tanks ----
  T('waechter', 'Wächter', 3, 0, { hp: 360, dmg: 42, look: hum('#4d79c9', { hat: 'helm', hc: '#c3ccd8', weapon: 'sword' }) }, 'Solider Nahkämpfer. Kann nur Bodenziele treffen.'),
  T('huene', 'Hüne', 5, 1, { hp: 1250, dmg: 62, hs: 1.5, sp: 30, rng: 26, tgt: 'b', look: hum('#b5763c', { s: 1.5, weapon: 'club', head: '#e8b48c' }) }, 'Riesiger Tank. Greift nur Türme und Gebäude an.'),
  T('springer', 'Springer', 2, 0, { cnt: 3, hp: 70, dmg: 21, hs: 1, sp: 78, rng: 16, look: hum('#5aa050', { head: '#9acd5a', hat: 'cap', hc: '#2f6a2a', weapon: 'dagger', s: .82 }) }, 'Drei flinke Nahkämpfer. Billig und schnell.'),
  T('knochenbande', 'Knochenbande', 2, 0, { cnt: 3, hp: 40, dmg: 14, hs: 1, sp: 72, rng: 14, look: EXTRA.knochen.look }, 'Drei Skelette. Gut gegen starke Einzelgegner.'),
  T('lanzenreiter', 'Lanzenreiter', 5, 2, { hp: 380, dmg: 74, hs: 1.3, sp: 46, charge: 1.9, look: hum('#d9b13a', { hat: 'helm', hc: '#8c93a0', weapon: 'spear', s: 1.1 }) }, 'Nach kurzem Anlauf stürmt er los und trifft doppelt hart.'),
  T('eberreiter', 'Eberreiter', 4, 1, { hp: 520, dmg: 62, hs: 1.4, sp: 94, rng: 22, tgt: 'b', look: { shape: 'beast', body: '#7a4a2a', s: 1.15, tusk: 1 } }, 'Sehr schnell. Rennt direkt auf Türme zu.'),
  T('axtmaid', 'Axtmaid', 4, 1, { hp: 500, dmg: 46, hs: 1.3, sp: 50, rng: 24, spl: 44, look: hum('#d45a4a', { hat: 'horn', hc: '#e8e0c8', weapon: 'axe' }) }, 'Wirbelt mit der Axt: Flächenschaden um sich herum.'),
  T('klingenkrieger', 'Klingenkrieger', 4, 1, { hp: 430, dmg: 175, hs: 1.9, sp: 60, rng: 22, look: hum('#30343f', { hat: 'horn', hc: '#556070', weapon: 'sword', s: 1.05, head: '#d9a98a' }) }, 'Langsame, aber verheerende Schläge.'),
  T('speertraeger', 'Speerträger', 3, 0, { hp: 215, dmg: 31, hs: 1.2, sp: 49, rng: 42, look: hum('#c9b04a', { hat: 'helm', hc: '#a0a8b5', weapon: 'spear' }) }, 'Lange Reichweite für einen Nahkämpfer.'),
  T('schildwache', 'Schildwache', 3, 0, { hp: 230, shield: 220, dmg: 36, hs: 1.2, sp: 48, look: hum('#aab4c4', { hat: 'helm', hc: '#6e7a8c', weapon: 'sword', shield: 1 }) }, 'Trägt einen Schild, der den ersten Schaden schluckt.'),
  T('wolfsrudel', 'Wolfsrudel', 4, 0, { cnt: 2, hp: 160, dmg: 36, hs: 1, sp: 88, rng: 20, look: { shape: 'beast', body: '#8a8f99', s: .9 } }, 'Zwei schnelle Wölfe.'),
  T('knochenkoloss', 'Knochenkoloss', 6, 2, { hp: 760, dmg: 58, hs: 1.3, sp: 44, rng: 24, death: { bomb: { r: 64, dmg: 170 } }, look: hum('#e9e5d3', { head: '#f4f0e0', hat: 'skull', s: 1.55, weapon: 'club' }) }, 'Hinterlässt beim Tod eine Bombe.'),
  T('frostklotz', 'Frostklotz', 2, 0, { hp: 430, dmg: 16, hs: 1.3, sp: 40, rng: 22, tgt: 'b', death: { frost: 62 }, look: { shape: 'blob', body: '#8fd6f0', ice: 1, s: 1 } }, 'Zerbricht in einer Frostwelle, die Gegner verlangsamt.'),
  T('felskoloss', 'Felskoloss', 8, 2, { hp: 2300, dmg: 80, hs: 2.2, sp: 24, rng: 28, tgt: 'b', death: { spawn: ['geroell', 2] }, look: { shape: 'blob', body: '#7d7a72', s: 1.7 } }, 'Der größte Tank. Zerfällt zu zwei Geröllbrocken.'),
  T('raeuberbande', 'Räuberbande', 5, 1, { hp: 540, dmg: 34, hs: 1, sp: 54, rng: 22, extra: [['schleuder', 2]], look: hum('#a65a3a', { hat: 'cap', hc: '#c43a3a', weapon: 'sword', s: 1.05 }) }, 'Ein Hauptmann und zwei Schleuderer.'),
  // ---- Fernkämpfer ----
  T('bogenpaar', 'Bogenpaar', 3, 0, { cnt: 2, hp: 85, dmg: 17, hs: 1, sp: 52, rng: 125, tgt: 'a', proj: 'arrow', look: hum('#e0668c', { hat: 'hood', hc: '#3f9a52', weapon: 'bow', s: .92 }) }, 'Zwei Bogenschützinnen. Treffen auch Flieger.'),
  T('buechsenschuetze', 'Büchsenschütze', 4, 1, { hp: 175, dmg: 62, hs: 1, sp: 46, rng: 135, tgt: 'a', proj: 'bullet', look: hum('#7d5db0', { hat: 'cap', hc: '#3b2c5c', weapon: 'gun' }) }, 'Starker Fernschuss auf Boden und Luft.'),
  T('fernschuetze', 'Fernschütze', 5, 2, { hp: 150, dmg: 95, hs: 2.4, sp: 38, rng: 195, tgt: 'a', proj: 'bullet', look: hum('#3a8f7a', { hat: 'hood', hc: '#1f4f44', weapon: 'gun', s: 1.05 }) }, 'Riesige Reichweite, aber zerbrechlich.'),
  T('sprengmeister', 'Sprengmeister', 3, 0, { hp: 140, dmg: 46, hs: 1.8, sp: 48, rng: 105, spl: 36, tgt: 'g', proj: 'bomb', look: hum('#d9a33a', { hat: 'cap', hc: '#7a4a2a', weapon: 'bomb' }) }, 'Wirft Bomben mit Flächenschaden auf Bodenziele.'),
  T('funkenmagier', 'Funkenmagier', 5, 1, { hp: 230, dmg: 64, hs: 1.5, sp: 42, rng: 108, spl: 34, tgt: 'a', proj: 'fire', look: hum('#7a5cd6', { hat: 'wizard', hc: '#4a3aa0', weapon: 'staff', orb: '#ff9a3a' }) }, 'Feuerbälle mit Flächenschaden.'),
  T('beilwerfer', 'Beilwerfer', 5, 1, { hp: 260, dmg: 78, hs: 2, sp: 44, rng: 112, spl: 26, tgt: 'a', proj: 'axe', look: hum('#5b5b5b', { hat: 'helm', hc: '#2a2a30', weapon: 'axe', s: 1.1 }) }, 'Schleudert Beile mit kleinem Flächenschaden.'),
  T('nachtseherin', 'Nachtseherin', 5, 2, { hp: 260, dmg: 30, hs: 1.1, sp: 44, rng: 95, spl: 20, tgt: 'a', proj: 'orb', spawn: { id: 'knochen', n: 1, every: 6.5 }, look: hum('#2f2f52', { hat: 'wizard', hc: '#1a1a38', weapon: 'staff', orb: '#b86bff', head: '#cfc6e0' }) }, 'Beschwört regelmäßig ein Skelett.'),
  T('blitzgeist', 'Blitzgeist', 4, 1, { hp: 220, dmg: 44, hs: 1.3, sp: 50, rng: 92, tgt: 'a', proj: 'bolt', stun: .55, look: { shape: 'ghost', body: '#6ad2ff', s: 1 } }, 'Seine Blitze betäuben kurz das Ziel.'),
  T('lichttraegerin', 'Lichtträgerin', 3, 2, { hp: 200, dmg: 38, hs: 1.5, sp: 46, rng: 85, tgt: 'a', proj: 'light', heal: 1, look: hum('#f2e6c4', { hat: 'crown', weapon: 'staff', orb: '#fff6a0', head: '#f6d9bd' }) }, 'Heilt verletzte Verbündete in der Nähe.'),
  // ---- Flieger ----
  T('flatterlinge', 'Flatterlinge', 3, 0, { cnt: 3, hp: 62, dmg: 21, hs: 1, sp: 72, rng: 16, tgt: 'a', fly: 1, look: { shape: 'wing', body: '#4aa3d8', s: .75 } }, 'Drei fliegende Plagegeister.'),
  T('glutechse', 'Glutechse', 4, 1, { hp: 320, dmg: 42, hs: 1.6, sp: 56, rng: 80, spl: 38, tgt: 'a', fly: 1, proj: 'fire', look: { shape: 'wing', body: '#e07a3a', s: 1.15 } }, 'Fliegt und speit Feuer mit Flächenschaden.'),
  T('bombenwolke', 'Bombenwolke', 5, 2, { hp: 460, dmg: 150, hs: 2, sp: 36, rng: 18, tgt: 'b', fly: 1, look: { shape: 'balloon', body: '#e8564a', s: 1.1 } }, 'Schwebt zu Türmen und lässt schwere Bomben fallen.'),
  T('aschehund', 'Aschehund', 7, 3, { hp: 1150, dmg: 34, hs: 1.2, sp: 34, rng: 20, tgt: 'b', fly: 1, death: { spawn: ['funke', 3] }, look: { shape: 'wing', body: '#c8452a', s: 1.6 } }, 'Fliegender Tank. Zerfällt zu drei Funken.'),
  // ---- Zauber ----
  S('salve', 'Salve', 3, 0, { rad: 52, dmg: 95, tw: .4, delay: .6, icon: 'arrows' }, 'Pfeilhagel auf ein Gebiet. Wenig Schaden an Türmen.'),
  S('glutkugel', 'Glutkugel', 4, 1, { rad: 42, dmg: 230, tw: .35, delay: .7, icon: 'fire' }, 'Eine Feuerkugel mit viel Schaden im Gebiet.'),
  S('donnerschlag', 'Donnerschlag', 6, 2, { rad: 72, dmg: 340, tw: .35, delay: .6, bolt: 3, stun: .6, icon: 'bolt' }, 'Trifft die drei stärksten Ziele im Gebiet und betäubt sie.'),
  S('frostnebel', 'Frostnebel', 4, 2, { rad: 58, dmg: 30, tw: .5, delay: .6, slow: 4, icon: 'frost' }, 'Verlangsamt alle Gegner im Gebiet für 4 Sekunden.'),
  S('giftwolke', 'Giftwolke', 4, 2, { rad: 54, delay: .5, zone: 'poison', dur: 8, dps: 32, tw: .35, icon: 'poison' }, 'Giftiges Gebiet, das 8 Sekunden lang Schaden macht.'),
  S('heilquelle', 'Heilquelle', 3, 1, { rad: 58, delay: .4, zone: 'heal', dur: 5, hps: 55, icon: 'heal' }, 'Heilt Verbündete im Gebiet.'),
  S('zorneskreis', 'Zorneskreis', 2, 2, { rad: 62, delay: .3, zone: 'rage', dur: 6, icon: 'rage' }, 'Verbündete bewegen sich und schlagen schneller.'),
  // ---- Gebäude ----
  B('wallkanone', 'Wallkanone', 3, 0, { hp: 440, life: 30, dmg: 44, hs: .9, rng: 128, tgt: 'g', proj: 'ball', look: { kind: 'cannon', s: 1.1 } }, 'Schießt auf Bodentruppen. Verfällt nach 30 Sekunden.'),
  B('spulenturm', 'Spulenturm', 4, 1, { hp: 520, life: 30, dmg: 26, hs: .55, rng: 118, tgt: 'a', proj: 'bolt', look: { kind: 'coil', s: 1.1 } }, 'Schnelle Blitze gegen Boden und Luft.'),
  B('steinschleuder', 'Steinschleuder', 4, 1, { hp: 430, life: 30, dmg: 90, hs: 4, rng: 270, minr: 70, spl: 34, tgt: 'g', proj: 'bomb', look: { kind: 'mortar', s: 1.15 } }, 'Riesige Reichweite, langsam. Trifft nichts in der Nähe.'),
  B('gruft', 'Gruft', 3, 0, { hp: 380, life: 30, spawn: { id: 'knochen', n: 1, every: 3.6 }, look: { kind: 'grave', s: 1.05 } }, 'Spuckt alle paar Sekunden ein Skelett aus.'),
  B('raeuberhuette', 'Räuberhütte', 5, 1, { hp: 680, life: 40, spawn: { id: 'springer', n: 1, every: 5.5 }, look: { kind: 'hut', s: 1.3 } }, 'Schickt in Abständen einen Springer los.'),
];
const CARD = {}; for (const c of CARDS) CARD[c.id] = c;
const TPL = Object.assign({}, EXTRA, CARD);
const START_DECK = ['waechter', 'huene', 'bogenpaar', 'knochenbande', 'springer', 'flatterlinge', 'salve', 'wallkanone'];
