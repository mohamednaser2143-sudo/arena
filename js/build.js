// BUILDING (Battle Royale): walls, floors, ramps and roofs that snap to an 8-unit grid, made of wood / stone / metal.
// Press Q for build mode, 1-4 (or the wheel) picks the piece, R switches material, left click (hold) places.
// Pieces are real collision boxes: you can stand on them, bullets and explosions break them. Synced online.
import { THREE, mat, box, burst, disposeGroup } from './engine.js';
import { G } from './state.js';
import { BUILD } from './config.js';
import { addBox, removeBox } from './world.js';
import { $, show, hide, toast } from './ui.js';
import { sfx } from './audio.js';
import { tr } from './i18n.js';

const C = BUILD.cell, T = .5, MATS = Object.keys(BUILD.mats);
let pieces = new Map(), occ = new Map(), group = null, ghosts = {}, sel = 0, n = 0, lastPlace = 0, target = null;

// ---------- textures for the three materials ----------
const texCache = {};
function matTex(m) {
  if (texCache[m]) return texCache[m];
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  if (m === 'wood') { x.fillStyle = '#b98a52'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#8a5f32'; for (let i = 0; i < 64; i += 16) x.fillRect(0, i, 64, 2); x.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 30; i++) x.fillRect(Math.random() * 64, Math.random() * 64, 8, 1); }
  else if (m === 'stone') { x.fillStyle = '#9aa0a8'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#6f757d'; for (let j = 0; j < 64; j += 16) { x.fillRect(0, j, 64, 2); for (let i = (j / 16) % 2 ? 0 : 16; i < 64; i += 32) x.fillRect(i, j, 2, 16); } }
  else { x.fillStyle = '#7f8c9a'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#5d6874'; x.fillRect(0, 30, 64, 4); x.fillRect(30, 0, 4, 64); x.fillStyle = '#c0c8d0'; for (const [a, b] of [[6, 6], [56, 6], [6, 56], [56, 56]]) x.fillRect(a, b, 3, 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter;
  return (texCache[m] = t);
}
const pieceMat = (m) => mat(0xffffff, { map: matTex(m), metal: m === 'metal' ? .5 : 0, rough: m === 'metal' ? .45 : .85 });

// ---------- geometry of each piece ----------
// wall: an edge of a cell (axis 'x' = runs along x at z = ez*C, axis 'z' = runs along z at x = ex*C)
// floor / ramp / cone: a cell; ramp dir: 0 +z, 1 -z, 2 +x, 3 -x (the direction it rises)
function keyOf(p) { return p.t === 'wall' ? `w|${p.cx}|${p.cz}|${p.lv}|${p.ax}` : `${p.t[0]}|${p.cx}|${p.cz}|${p.lv}`; }
function boxesOf(p) {
  const x0 = p.cx * C, z0 = p.cz * C, y0 = p.lv * C, out = [];
  if (p.t === 'wall') out.push(p.ax === 'x' ? [[x0, y0, z0 - T / 2], [x0 + C, y0 + C, z0 + T / 2]] : [[x0 - T / 2, y0, z0], [x0 + T / 2, y0 + C, z0 + C]]);
  else if (p.t === 'floor') out.push([[x0, y0, z0], [x0 + C, y0 + T, z0 + C]]);
  else if (p.t === 'ramp') {
    const N = 10, st = C / N;
    for (let i = 0; i < N; i++) {
      const top = y0 + (i + 1) * st + .15, bot = top - 1.3, a = i * st, b = (i + 1) * st;
      if (p.dir === 0) out.push([[x0, bot, z0 + a], [x0 + C, top, z0 + b]]);
      if (p.dir === 1) out.push([[x0, bot, z0 + C - b], [x0 + C, top, z0 + C - a]]);
      if (p.dir === 2) out.push([[x0 + a, bot, z0], [x0 + b, top, z0 + C]]);
      if (p.dir === 3) out.push([[x0 + C - b, bot, z0], [x0 + C - a, top, z0 + C]]);
    }
  } else if (p.t === 'cone') { out.push([[x0 + .5, y0, z0 + .5], [x0 + C - .5, y0 + 1.4, z0 + C - .5]], [[x0 + 2, y0 + 1.4, z0 + 2], [x0 + C - 2, y0 + 2.8, z0 + C - 2]]); }
  return out;
}
// one canonical shape per piece type, placed with a position + rotation (walls/ramps are turned with a Y rotation)
function geoOf(t) {
  if (t === 'wall') return new THREE.BoxGeometry(C, C, T);
  if (t === 'floor') return new THREE.BoxGeometry(C, T, C);
  if (t === 'ramp') return new THREE.BoxGeometry(C, .4, Math.hypot(C, C));
  const g = new THREE.ConeGeometry(C * .72, C * .42, 4, 1); return g;
}
function place3(m, p) {
  const x0 = p.cx * C, z0 = p.cz * C, y0 = p.lv * C;
  m.rotation.order = 'YXZ'; m.rotation.set(0, 0, 0);
  if (p.t === 'wall') { if (p.ax === 'x') m.position.set(x0 + C / 2, y0 + C / 2, z0); else { m.position.set(x0, y0 + C / 2, z0 + C / 2); m.rotation.y = Math.PI / 2; } }
  else if (p.t === 'floor') m.position.set(x0 + C / 2, y0 + T / 2, z0 + C / 2);
  else if (p.t === 'ramp') { m.position.set(x0 + C / 2, y0 + C / 2 + .1, z0 + C / 2); m.rotation.x = -Math.PI / 4; m.rotation.y = [0, Math.PI, Math.PI / 2, -Math.PI / 2][p.dir]; }
  else { m.position.set(x0 + C / 2, y0 + C * .21, z0 + C / 2); m.rotation.y = Math.PI / 4; }
}
function meshOf(p, material) {
  const m = new THREE.Mesh(geoOf(p.t), material); m.castShadow = true; m.receiveShadow = true; place3(m, p);
  return m;
}

// ---------- create / damage / destroy ----------
function createPiece(p, broadcast) {
  if (pieces.has(p.id) || occ.has(keyOf(p))) return null;
  const material = pieceMat(p.mat), mesh = meshOf(p, material);
  p.max = BUILD.mats[p.mat].hp; p.hp = p.hp ?? p.max; p.mesh = mesh;
  p.boxes = boxesOf(p).map(([a, b]) => addBox(a, b, { kind: 'build', ref: p.id }));
  group.add(mesh); pieces.set(p.id, p); occ.set(keyOf(p), p.id);
  // pop in
  mesh.scale.setScalar(.2); const t0 = performance.now(); const grow = () => { const k = Math.min(1, (performance.now() - t0) / 180); mesh.scale.setScalar(.2 + .8 * k); if (k < 1) requestAnimationFrame(grow); }; grow();
  if (broadcast) G.match.send('build', { add: { id: p.id, t: p.t, cx: p.cx, cz: p.cz, lv: p.lv, ax: p.ax, dir: p.dir, mat: p.mat } });
  return p;
}
function damagePiece(id, dmg, broadcast) {
  const p = pieces.get(id); if (!p) return;
  p.hp -= dmg;
  // cracks: darken as it breaks
  const k = Math.max(0, p.hp / p.max); p.mesh.material.color.setRGB?.(.55 + .45 * k, .55 + .45 * k, .55 + .45 * k);
  if (broadcast) G.match.send('build', { hit: id, hp: Math.max(0, Math.round(p.hp)) });
  if (p.hp <= 0) destroyPiece(id);
}
function destroyPiece(id) {
  const p = pieces.get(id); if (!p) return;
  for (const b of p.boxes) removeBox(b);
  burst(p.mesh.position, BUILD.mats[p.mat].color, 16, 10, .45);
  group.remove(p.mesh); p.mesh.geometry.dispose?.(); p.mesh.material.dispose?.();
  pieces.delete(id); occ.delete(keyOf(p)); sfx.boom?.();
}
export function buildNet(p) {
  if (!group) return;
  if (p.add) createPiece({ ...p.add }, false);
  if (p.hit) { const pc = pieces.get(p.hit); if (pc) { pc.hp = Math.min(pc.hp, p.hp); damagePiece(p.hit, 0, false); } }
}

// ---------- targeting (where the ghost goes) ----------
const DIRV = [[0, 1], [0, -1], [1, 0], [-1, 0]];
function aimTarget(e, type) {
  const yaw = G.cam.yaw, pitch = G.cam.pitch, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const dir = Math.abs(fz) > Math.abs(fx) ? (fz > 0 ? 0 : 1) : (fx > 0 ? 2 : 3), [dx, dz] = DIRV[dir];
  const pcx = Math.floor(e.pos.x / C), pcz = Math.floor(e.pos.z / C), lv = Math.max(0, Math.floor((e.pos.y + .7) / C));
  const up = pitch > .5 ? 1 : 0;
  if (type === 'wall') {
    // the edge between your cell and the next one in the direction you're looking
    if (dir === 0) return { t: 'wall', cx: pcx, cz: pcz + 1, lv: lv + up, ax: 'x' };
    if (dir === 1) return { t: 'wall', cx: pcx, cz: pcz, lv: lv + up, ax: 'x' };
    if (dir === 2) return { t: 'wall', cx: pcx + 1, cz: pcz, lv: lv + up, ax: 'z' };
    return { t: 'wall', cx: pcx, cz: pcz, lv: lv + up, ax: 'z' };
  }
  if (type === 'floor') return pitch < -.75 ? { t: 'floor', cx: pcx, cz: pcz, lv } : { t: 'floor', cx: pcx + dx, cz: pcz + dz, lv: lv + up };
  if (type === 'ramp') return { t: 'ramp', cx: pcx + dx, cz: pcz + dz, lv, dir };
  return { t: 'cone', cx: pcx, cz: pcz, lv: lv + 1 };
}
function canPlace(e, p) {
  if (occ.has(keyOf(p))) return 'taken';
  if ((e.mats?.[e.buildMat] || 0) < BUILD.cost) return 'mats';
  const mp = G.match.map; if (p.lv > 12) return 'far';
  if (mp.radius) { if (Math.hypot(p.cx * C, p.cz * C) > mp.radius) return 'far'; }
  else if (mp.bounds) { const [x0, z0, x1, z1] = mp.bounds; if (p.cx * C < x0 - 8 || p.cx * C > x1 + 8 || p.cz * C < z0 - 8 || p.cz * C > z1 + 8) return 'far'; }
  return null;
}
// place a piece for an entity (you or a bot) — returns true if it went up
export function placePiece(e, p) {
  if (canPlace(e, p)) return false;
  e.mats[e.buildMat] -= BUILD.cost;
  p.id = e.id.slice(0, 6) + 'b' + (n++).toString(36); p.mat = e.buildMat;
  createPiece(p, true);
  if (e.kind === 'local') sfx.step?.();
  return true;
}

// ---------- local player controls ----------
function toggle(force) {
  const e = G.local; if (!G.match?.build || !e?.alive || e.dropping) { G.buildMode = false; return; }
  G.buildMode = force === undefined ? !G.buildMode : !!force;
  if (G.buildMode) { e.ads = false; sfx.equip?.(); }
  renderBar();
}
function place() {
  const e = G.local, now = performance.now(); if (!target || now - lastPlace < 140) return;
  const why = canPlace(e, target);
  if (why) { if (why === 'mats' && now - lastPlace > 900) { toast(tr('Not enough materials — farm them with your pickaxe')); lastPlace = now; } return; }
  lastPlace = now; placePiece(e, { ...target });
}
function renderBar() {
  const e = G.local, bar = $('buildBar'); if (!bar) return;
  if (!G.buildMode) { hide('buildBar'); return; }
  const M = BUILD.mats[e.buildMat];
  bar.innerHTML = `<div class="bpTitle">🔨 <span>BUILD MODE</span> <small>— <span>Q to exit</span> • <span>R: material</span></small></div>
    <div class="bpRow">${BUILD.pieces.map((pc, i) => `<div class="bp ${i === sel ? 'on' : ''}"><small>${i + 1}</small>${pc.icon}<span>${tr(pc.name)}</span></div>`).join('')}
    <div class="bp mat">${M.icon}<span>${tr(M.name)}</span><b>${e.mats[e.buildMat]}</b><small>-${BUILD.cost}</small></div></div>`;
  show('buildBar');
}

export function initBuild() {
  document.body.classList.add('canBuild'); const mb = document.getElementById('matsBox'); if (mb) mb.style.display = '';
  pieces = new Map(); occ = new Map(); n = 0; sel = 0; target = null; G.buildMode = false;
  group = new THREE.Group(); G.world.add(group);
  ghosts = {};
  for (const pc of BUILD.pieces) {
    const gm = new THREE.MeshBasicMaterial({ color: 0x3da0ff, transparent: true, opacity: .35, depthWrite: false });
    const g = meshOf({ t: pc.id, cx: 0, cz: 0, lv: 0, ax: 'x', dir: 0 }, gm); g.visible = false; g.castShadow = false; group.add(g);
    ghosts[pc.id] = g;
  }
  G.onBuildToggle = toggle; G.onBuildPlace = place;
  G.onBuildDigit = (k) => { if (k >= 1 && k <= 4) { sel = k - 1; sfx.click?.(); renderBar(); return true; } return false; };
  G.onBuildWheel = (d) => { sel = (sel + d + 4) % 4; renderBar(); };
  G.onBuildMat = () => { const e = G.local; e.buildMat = MATS[(MATS.indexOf(e.buildMat) + 1) % MATS.length]; sfx.click?.(); renderBar(); };
  G.onBuildHit = (b, dmg) => { if (b?.ref) damagePiece(b.ref, dmg, true); };
  G.onBuildBlast = (at, R, dmg) => { for (const p of [...pieces.values()]) { const d = p.mesh.position.distanceTo(at); if (d < R + 4) damagePiece(p.id, dmg * Math.max(.3, 1 - d / (R + 4)), true); } };
}
export function clearBuild() {
  G.buildMode = false; hide('buildBar'); document.body.classList.remove('canBuild'); lastMats = '';
  for (const p of pieces.values()) for (const b of p.boxes) removeBox(b);
  pieces.clear(); occ.clear();
  if (group) { group.parent?.remove(group); disposeGroup(group); group = null; }
  G.onBuildToggle = G.onBuildPlace = G.onBuildDigit = G.onBuildWheel = G.onBuildMat = G.onBuildHit = G.onBuildBlast = null;
}
let lastBarSig = '', lastMats = '';
// remove every piece (new duel round)
export function resetBuilds() { for (const id of [...pieces.keys()]) { const p = pieces.get(id); for (const b of p.boxes) removeBox(b); group.remove(p.mesh); } pieces.clear(); occ.clear(); }
// building outside Battle Royale: everyone gets materials (refilled when they respawn)
export const MODE_MATS = { wood: 400, stone: 250, metal: 150 };
export function giveModeMats(e) { e.mats = { ...MODE_MATS }; e.buildMat = e.buildMat || 'wood'; }
export function updateBuild() {
  const e = G.local;
  if (e && !G.match?.br && e.mats) { // (Battle Royale draws this in its own HUD)
    const sig = JSON.stringify(e.mats) + e.buildMat;
    if (sig !== lastMats) { lastMats = sig; $('matsBox').innerHTML = Object.entries(BUILD.mats).map(([k, v]) => `<div class="mt ${e.buildMat === k ? 'on' : ''}">${v.icon}<b>${e.mats[k]}</b></div>`).join(''); }
  }
  for (const g of Object.values(ghosts)) g.visible = false;
  if (!G.buildMode || !e?.alive) { target = null; if (lastBarSig) { lastBarSig = ''; hide('buildBar'); } return; }
  const type = BUILD.pieces[sel].id;
  target = aimTarget(e, type);
  const g = ghosts[type]; place3(g, target);
  g.material.color.setHex(canPlace(e, target) ? 0xff4d5e : 0x3da0ff); g.visible = true;
  const sig = sel + e.buildMat + e.mats[e.buildMat]; if (sig !== lastBarSig) { lastBarSig = sig; renderBar(); }
}

// ---------- bots: throw up a wall between themselves and whoever is shooting them ----------
export function botPanicBuild(b, threat) {
  const now = performance.now(); if (!G.match?.build || !group || now < (b.ai.buildT || 0) || !b.mats) return false;
  const mt = MATS.find(k => b.mats[k] >= BUILD.cost); if (!mt) return false;
  b.ai.buildT = now + 3000 + Math.random() * 3000; b.buildMat = mt;
  const dx = threat.pos.x - b.pos.x, dz = threat.pos.z - b.pos.z, pcx = Math.floor(b.pos.x / C), pcz = Math.floor(b.pos.z / C), lv = Math.max(0, Math.floor((b.pos.y + .7) / C));
  const p = Math.abs(dz) > Math.abs(dx) ? (dz > 0 ? { t: 'wall', cx: pcx, cz: pcz + 1, lv, ax: 'x' } : { t: 'wall', cx: pcx, cz: pcz, lv, ax: 'x' }) : (dx > 0 ? { t: 'wall', cx: pcx + 1, cz: pcz, lv, ax: 'z' } : { t: 'wall', cx: pcx, cz: pcz, lv, ax: 'z' });
  const ok = placePiece(b, p);
  // a second piece sometimes: a ramp toward a high-ground enemy
  if (ok && threat.pos.y > b.pos.y + 4 && b.mats[mt] >= BUILD.cost && Math.random() < .5) {
    const dir = Math.abs(dz) > Math.abs(dx) ? (dz > 0 ? 0 : 1) : (dx > 0 ? 2 : 3), [ddx, ddz] = DIRV[dir];
    placePiece(b, { t: 'ramp', cx: pcx + ddx, cz: pcz + ddz, lv, dir });
  }
  return ok;
}
export const buildCount = () => pieces.size;
