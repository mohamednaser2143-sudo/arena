// BATTLE ROYALE — drop-in glide, 5-slot hotbar inventory, floor loot + chests (synced online), armor, materials,
// the storm, placement, spectating, minimap and the inventory screen. match.js calls into here when M.br.
// Everything random comes from the match seed, so every client builds the same loot, chests and storm circles.
import { gunThumb } from './thumbs.js';
import { THREE, mat, box, disposeGroup } from './engine.js';
import { G } from './state.js';
import { WEAPONS, BR, RARITY, BR_LOOT_GUNS, BR_LOOT_UTIL, HOTBAR, STACK, BUILD, canAttach } from './config.js';
import { buildGun } from './guns.js';
import { moveBody } from './world.js';
import { applyHit } from './combat.js';
import { $, show, hide, toast, esc } from './ui.js';
import { banner } from './hud.js';
import { sfx } from './audio.js';
import { tr } from './i18n.js';
import { initBuild, clearBuild, updateBuild } from './build.js';
import { structOf, damageStruct } from './structs.js';
import { updateChunks, BIOMES, biomeAt } from './maps.js';

const seeded = (seed) => { let s = (seed >>> 0) % 2147483646 + 1; return () => ((s = (s * 48271) % 2147483647) / 2147483647); };
const weighted = (R, list) => { const tot = list.reduce((a, [, w]) => a + w, 0); let x = R() * tot; for (const [k, w] of list) { if ((x -= w) <= 0) return k; } return list[0][0]; };
const RARITY_W = [[60, 30, 9, 1], [38, 38, 19, 5], [18, 38, 31, 13], [5, 30, 40, 25], [0, 20, 45, 35]];
export const lvlToRarity = (lvl) => lvl >= 5 ? 3 : lvl >= 4 ? 2 : lvl >= 2 ? 1 : 0;
const STORM = { id: 'storm', name: 'The Storm', team: 'storm', storm: true, weapon: null };
const ITEM_SLOTS = HOTBAR.slice(1); // h2..h5 — h1 is always the pickaxe
const isUtil = (w) => !!WEAPONS[w]?.utility;
const MATS = ['wood', 'stone', 'metal'];

// gear a looted gun comes with (better rarity = better scope + attachments)
export function lootGear(w, r, camo = 'none') {
  const att = {}, put = (slot, a) => { if (canAttach(w, a)) att[slot] = a; };
  if (w === 'sniper') put('optic', r >= 2 ? 'x8' : 'x4');
  else if (w === 'dmr') put('optic', r >= 2 ? 'x4' : 'x2');
  else if (r === 1) put('optic', 'reddot');
  else if (r === 2) { put('optic', 'holo'); put('under', 'grip'); }
  else if (r === 3) { put('optic', WEAPONS[w].slot === 'primary' && w !== 'shotgun' ? 'x2' : 'reddot'); put('mag', 'extmag'); put('barrel', 'comp'); put('under', 'grip'); }
  return { att, camo, lvl: RARITY[r].lvl };
}

// ---------- setup ----------
export function setupBREntity(e) {
  e.brCamo = {}; for (const [w, g] of Object.entries(e.gear || {})) if (g?.camo) e.brCamo[w] = g.camo;
  e.hotbar = true; e.loadout = { h1: 'pickaxe', h2: null, h3: null, h4: null, h5: null }; e.slot = 'h1';
  e.cnt = {}; e.sgear = {}; e.gear = {}; e.mats = { wood: 0, stone: 0, metal: 0 }; e.armor = 0; e.util = 0; e.buildMat = 'wood';
}
export function initBR(m) {
  const R = seeded(m.seed * 7 + 3);
  const B = m.br = { loot: new Map(), chests: new Map(), nextDrop: 0, place: {}, groupOf: {}, myPlace: 0, total: 0, t0: performance.now(), lastDps: 0, warned: -1, spectate: null, lootGroup: new THREE.Group(), hold: 0 };
  G.world.add(B.lootGroup);
  // floor loot
  let n = 0;
  const gun = (tier) => { const w = weighted(R, BR_LOOT_GUNS), r = weighted(R, RARITY_W[Math.min(4, tier)].map((wt, i) => [i, wt])); return { t: 'w', w, r }; };
  const util = () => { const w = weighted(R, BR_LOOT_UTIL); return { t: 'u', w, n: w === 'medkit' ? 2 : w === 'overdrive' ? 1 : 2, r: 0 }; };
  for (const p of m.map.loot) {
    const tier = Math.min(3, p.tier || 0), roll = R(), y = p.y ?? 0;
    const it = roll < .6 ? gun(tier) : roll < .78 ? util() : roll < .9 || !m.build ? { t: 'a', n: R() < .7 ? 25 : 50, r: 1 } : { t: 'm', w: MATS[Math.floor(R() * 3)], n: 30, r: 0 };
    addLoot({ id: 'L' + n++, ...it, x: p.x, y, z: p.z }, false);
    if (R() < .3) addLoot({ id: 'L' + n++, ...util(), n: 1, x: p.x + 1.6, y, z: p.z + 1.2 }, false);
  }
  // chests (hold F to open)
  m.map.chests.forEach((c, i) => { B.chests.set('C' + i, { id: 'C' + i, ...c, mesh: null }); });
  // storm circles
  const ZR = seeded(m.seed * 13 + 11), sched = []; let cx = 0, cz = 0, r = m.map.radius + 40, t = 0;
  for (const [wait, shrink, nr, dps] of BR.phases) {
    const room = Math.max(0, r - nr), a = ZR() * Math.PI * 2, d = ZR() * room * .8;
    let nx = cx + Math.cos(a) * d, nz = cz + Math.sin(a) * d; const lim = Math.max(0, m.map.radius - 20 - nr), L = Math.hypot(nx, nz); if (L > lim) { nx *= lim / L; nz *= lim / L; }
    sched.push({ from: { cx, cz, r }, to: { cx: nx, cz: nz, r: nr }, t0: t, t1: t + wait, t2: t + wait + shrink, dps });
    cx = nx; cz = nz; r = nr; t += wait + shrink;
  }
  B.sched = sched;
  const wallMat = new THREE.MeshBasicMaterial({ color: 0x8a3dff, transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false, fog: false });
  B.wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 400, 96, 1, true), wallMat); B.wall.position.y = 150; G.world.add(B.wall);
  B.ring = new THREE.Mesh(new THREE.RingGeometry(.985, 1, 128), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false }));
  B.ring.rotation.x = -Math.PI / 2; B.ring.position.y = .35; G.world.add(B.ring);
  for (const e of G.entities.values()) B.groupOf[e.id] = m.M.squad > 1 ? e.team : e.id;
  B.total = new Set(Object.values(B.groupOf)).size;
  // HUD + hooks
  show('brHud'); show('invBtn'); buildMinimapBase(m); document.body.classList.add('isBR');
  G.brGlide = glideLocal; G.onInteract = interact; G.onSpectateNext = () => nextSpectate(true);
  G.onDrop = () => { const e = G.local; if (e?.alive && !e.dropping && e.slot !== 'h1') dropSlot(e, e.slot); };
  G.onInvToggle = toggleInv; G.onBigMap = toggleBigMap; G.onHarvest = harvest; G.onBoost = () => { banner('🌀 OVERDRIVE!', tr('Faster for 6 seconds'), 'small'); sfx.pickup?.(); };
  if (m.build) initBuild(m);
}
export function clearBR() {
  hide('brHud'); hide('brPrompt'); hide('matsBox'); hide('invBtn'); closeInv(); $('stormFx').style.opacity = 0; document.body.classList.remove('isBR');
  $('bigMap').style.display = 'none'; G.onBigMap = null;
  G.brGlide = null; G.onInteract = null; G.onSpectateNext = null; G.forceTP = false; G.onDrop = null; G.onInvToggle = null; G.onHarvest = null; G.onBoost = null;
  clearBuild();
}

// ---------- the drop ----------
export function startDrops(m) {
  const R = seeded(m.seed * 3 + 5), list = [...G.entities.values()], rad = m.map.radius * .75;
  const groups = {}; for (const e of list) (groups[m.br.groupOf[e.id]] ||= []).push(e); // teammates drop together
  for (const g of Object.values(groups)) {
    const a = R() * Math.PI * 2, d = rad * (.35 + R() * .65), x = Math.cos(a) * d, z = Math.sin(a) * d;
    g.forEach((e, i) => {
      e.pos.set(x + i * 4, BR.dropHeight + R() * 10, z + i * 3); e.target.copy(e.pos); e.vel.set(0, 0, 0); e.kb.set(0, 0, 0);
      e.dead = false; e.hp = e.maxHp; e.armor = 0; e.dropping = true; e.invulnUntil = Infinity;
      e.yaw = Math.atan2(x, z); e.targetYaw = e.yaw; e.avatar.group.visible = e.kind !== 'local';
      addGlider(e);
      if (e.kind === 'local') { G.cam.yaw = e.yaw; G.cam.pitch = -.5; G.forceTP = true; }
    });
  }
  banner('🪂 DROP IN!', 'Steer with WASD • look where you want to land • hold Shift to dive', 'big');
}
function addGlider(e) {
  if (e.glider) return;
  const g = new THREE.Group(), cloth = mat(0xff3d5a), dark = mat(0x222831);
  const wing = box(7.5, .18, 2.6, cloth); wing.position.y = 8.6; wing.rotation.x = .12;
  const tipL = box(.8, .5, 2.4, cloth); tipL.position.set(-3.8, 8.35, 0); tipL.rotation.z = .5;
  const tipR = box(.8, .5, 2.4, cloth); tipR.position.set(3.8, 8.35, 0); tipR.rotation.z = -.5;
  const bar = box(3, .15, .15, dark); bar.position.y = 6.4;
  for (const sx of [-1.4, 1.4]) { const s = box(.08, 2.3, .08, dark); s.position.set(sx, 7.5, 0); g.add(s); }
  g.add(wing, tipL, tipR, bar); e.avatar.group.add(g); e.glider = g;
}
function land(e) {
  e.dropping = false; e.invulnUntil = performance.now() + 600; if (e.ai) e.ai.landedAt = performance.now();
  if (e.glider) { e.avatar.group.remove(e.glider); disposeGroup(e.glider); e.glider = null; }
  if (e.kind === 'local') { G.forceTP = false; sfx.land(1.2); toast(tr(G.match.build ? '🔎 Find loot and chests! F picks up, hold F opens chests, Q builds' : '🔎 Find loot and chests! F picks up, hold F opens chests')); }
}
function glide(e, dt, dx, dz, dive) {
  const fall = dive ? BR.diveFall : BR.glideFall, spd = dive ? BR.glideSpeed * .55 : BR.glideSpeed;
  e.vel.y = -fall;
  const a = Math.min(1, dt * 2.5); e.vel.x += (dx * spd - e.vel.x) * a; e.vel.z += (dz * spd - e.vel.z) * a;
  const L = Math.hypot(e.pos.x, e.pos.z), lim = G.match.map.radius - 10; if (L > lim) { e.vel.x -= e.pos.x / L * 20 * dt * 10; e.vel.z -= e.pos.z / L * 20 * dt * 10; }
  moveBody(e, dt, false);
  if (e.glider) e.glider.rotation.z = -(dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)) * .25;
  if (e.onGround) land(e);
}
function glideLocal(e, dt, keys, mx, mz) { glide(e, dt, mx, mz, !!(keys.ShiftLeft || keys.ShiftRight)); e.yaw = G.cam.yaw; }
export function botGlide(b, dt) {
  const ai = b.ai, m = G.match;
  if (!ai.land) {
    // bots aim for open ground (not roofs), spread out from where everyone else is landing
    const pts = m.map.loot.filter(p => !p.in), taken = (m.br.lands ||= []);
    let best = pts[0], bs = -1;
    for (let i = 0; i < 10; i++) { const p = pts[Math.floor(Math.random() * pts.length)]; let near = 1e9; for (const q of taken) near = Math.min(near, Math.hypot(p.x - q.x, p.z - q.z)); if (near > bs) { bs = near; best = p; } }
    ai.land = new THREE.Vector3(best.x + (Math.random() - .5) * 4, 0, best.z + (Math.random() - .5) * 4); taken.push(ai.land);
  }
  const dx = ai.land.x - b.pos.x, dz = ai.land.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
  const timeLeft = b.pos.y / BR.glideFall, need = d / BR.glideSpeed;
  glide(b, dt, d > 3 ? dx / d : 0, d > 3 ? dz / d : 0, need < timeLeft * .5 && d < 40);
  b.yaw = Math.atan2(-dx, -dz); b.avatar.group.rotation.y = b.yaw + Math.PI;
  b.avatar.animate(dt, false, true);
}

// ---------- loot on the floor ----------
const MAT_COL = { wood: 0xb98a52, stone: 0x9aa0a8, metal: 0x7f8c9a };
function lootMesh(it) {
  const g = new THREE.Group(), col = it.t === 'w' ? RARITY[it.r].color : it.t === 'a' ? 0x3d9bff : it.t === 'm' ? MAT_COL[it.w] : 0xdfe6ee;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, .08, 20), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .55 }));
  disc.position.y = .1; g.add(disc);
  const spin = new THREE.Group(); spin.position.y = 1.6; g.add(spin);
  if (it.t === 'w') { const gun = buildGun(it.w, lootGear(it.w, it.r)); gun.scale.setScalar(.85); gun.rotation.y = Math.PI / 2; spin.add(gun); }
  else if (it.t === 'a') { const v = box(1.5, 1.6, .7, mat(0x2f6fd0, { emissive: 0x2050c0, ei: .5 })); const s = box(1.6, .3, .75, mat(0xbfe0ff)); s.position.y = .5; spin.add(v, s); }
  else if (it.t === 'm') { const mm = mat(MAT_COL[it.w], { metal: it.w === 'metal' ? .6 : 0 }); for (const [x, y] of [[-.35, 0], [.35, 0], [0, .45]]) { const b = box(.7, .4, 1.1, mm); b.position.set(x, y, 0); spin.add(b); } }
  else if (it.w === 'medkit') { const k = box(1.3, 1, .8, mat(0xf2f4f6)); const c1 = box(.8, .22, .82, mat(0xe0283c)); const c2 = box(.22, .8, .82, mat(0xe0283c)); spin.add(k, c1, c2); }
  else { const s = new THREE.Mesh(new THREE.SphereGeometry(.5, 12, 10), mat(it.w === 'grenade' ? 0x3d5a2a : it.w === 'flash' ? 0xd8dde3 : it.w === 'overdrive' ? 0x18e0ff : 0x7a8088, it.w === 'overdrive' ? { emissive: 0x18c0ff, ei: .8 } : {})); spin.add(s); }
  if (it.t === 'w' && it.r >= 2) { const beam = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, 26, 8, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .22, depthWrite: false })); beam.position.y = 13; g.add(beam); }
  g.position.set(it.x, it.y + .05, it.z); g.userData.spin = spin;
  return g;
}
function chestMesh(c) {
  const g = new THREE.Group(), gold = mat(0xd9a520, { metal: .55, rough: .35, emissive: 0x6a4a00, ei: .35 }), wood = mat(0x6a3e1e), dark = mat(0x2a1a0a);
  const base = box(2.6, 1.3, 1.6, wood); base.position.y = .65;
  const lid = box(2.7, .55, 1.7, gold); lid.position.y = 1.55;
  const lock = box(.4, .5, .12, dark); lock.position.set(0, 1.25, .86);
  for (const x of [-1.05, 1.05]) { const band = box(.22, 1.95, 1.72, gold); band.position.set(x, .98, 0); g.add(band); }
  g.add(base, lid, lock); g.position.set(c.x, c.y || 0, c.z); g.rotation.y = c.rot || 0;
  // gentle golden glow so you can spot them
  const halo = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, .06, 24), new THREE.MeshBasicMaterial({ color: 0xffd34e, transparent: true, opacity: .35 })); halo.position.y = .08; g.add(halo);
  g.userData.lid = lid;
  return g;
}
function addLoot(it, broadcast = true) {
  const m = G.match, B = m.br; if (B.loot.has(it.id)) return;
  it.mesh = null; B.loot.set(it.id, it); // the 3D model is made when someone gets close (see updateBR)
  if (broadcast) m.send('loot', { add: { id: it.id, t: it.t, w: it.w, r: it.r, n: it.n, x: +it.x.toFixed(2), y: +it.y.toFixed(2), z: +it.z.toFixed(2) } });
}
function removeLoot(id, broadcast = true, by = null) {
  const m = G.match, B = m.br, it = B.loot.get(id); if (!it) return;
  if (it.mesh) { B.lootGroup.remove(it.mesh); disposeGroup(it.mesh); } B.loot.delete(id);
  if (broadcast) m.send('loot', { take: id, by });
}
function spawnAt(owner, it, x, y, z, spread = 1.5) {
  const B = G.match.br, a = Math.random() * Math.PI * 2, d = spread + Math.random() * spread;
  addLoot({ ...it, id: owner.slice(0, 6) + 'd' + (B.nextDrop++).toString(36), x: x + Math.cos(a) * d, y: Math.max(0, y), z: z + Math.sin(a) * d });
}
const dropItem = (e, it) => spawnAt(e.id, it, e.pos.x, e.pos.y, e.pos.z);
export const lootName = (it) => it.t === 'w' ? `${tr(RARITY[it.r].name)} ${tr(WEAPONS[it.w].name)}` : it.t === 'a' ? `🛡️ ${tr('Armor')} +${it.n}` : it.t === 'm' ? `${BUILD.mats[it.w].icon} ${tr(BUILD.mats[it.w].name)} ×${it.n}` : `${WEAPONS[it.w].icon} ${tr(WEAPONS[it.w].name)} ×${it.n}`;

// ---------- the hotbar (slot 1 = pickaxe, slots 2-5 = anything) ----------
export function slotItem(e, k) {
  const w = e.loadout[k]; if (!w || k === 'h1') return null;
  return isUtil(w) ? { t: 'u', w, n: e.cnt[k] || 1, r: 0 } : { t: 'w', w, r: lvlToRarity(e.sgear[k]?.lvl || 1) };
}
function setSlot(e, k, it) {
  if (!it) { e.loadout[k] = null; delete e.cnt[k]; delete e.sgear[k]; return; }
  e.loadout[k] = it.w;
  if (it.t === 'u') { e.cnt[k] = it.n; delete e.sgear[k]; }
  else { const g = lootGear(it.w, it.r, e.brCamo?.[it.w] || 'none'); e.sgear[k] = g; e.gear[it.w] = g; delete e.cnt[k]; delete e.ws[it.w]; }
}
export function dropSlot(e, k) {
  const it = slotItem(e, k); if (!it) return;
  dropItem(e, it); setSlot(e, k, null);
  if (e.slot === k) e.slot = 'h1';
  if (e.kind === 'local') { sfx.equip?.(); G.onWeaponChange?.(); renderInv(); }
}
export function swapSlots(e, a, b) {
  if (a === 'h1' || b === 'h1' || a === b) return;
  const A = { w: e.loadout[a], c: e.cnt[a], g: e.sgear[a] }, Bs = { w: e.loadout[b], c: e.cnt[b], g: e.sgear[b] };
  const put = (k, v) => { e.loadout[k] = v.w || null; if (v.c != null) e.cnt[k] = v.c; else delete e.cnt[k]; if (v.g) e.sgear[k] = v.g; else delete e.sgear[k]; };
  put(a, Bs); put(b, A);
  if (e.slot === a) e.slot = b; else if (e.slot === b) e.slot = a;
  if (e.kind === 'local') G.onWeaponChange?.();
}
// put an item in the inventory. Returns what's left on the floor (null = took it all, the item = couldn't take any).
// `swap`: a hotbar slot to swap with when every slot is full (the one you're holding).
export function giveItem(e, it, swap = null) {
  if (it.t === 'a') { if (e.armor >= BR.armorMax) return it; e.armor = Math.min(BR.armorMax, e.armor + it.n); return null; }
  if (it.t === 'm') { const room = BR.matsMax - e.mats[it.w]; if (room <= 0) return it; const take = Math.min(room, it.n); e.mats[it.w] += take; return take < it.n ? { ...it, n: it.n - take } : null; }
  let left = it.t === 'u' ? it.n : 1;
  if (it.t === 'u') { // top up stacks you already have
    const max = STACK[it.w] || 3;
    for (const k of ITEM_SLOTS) if (e.loadout[k] === it.w && e.cnt[k] < max && left > 0) { const add = Math.min(left, max - e.cnt[k]); e.cnt[k] += add; left -= add; }
    if (left <= 0) return null;
  }
  const free = ITEM_SLOTS.find(k => !e.loadout[k]);
  if (free) { setSlot(e, free, { ...it, n: left }); if (it.t === 'w' && e.slot === 'h1') e.slot = free; return null; }
  if (swap && swap !== 'h1') { const old = slotItem(e, swap); if (old) dropItem(e, old); setSlot(e, swap, { ...it, n: left }); return null; }
  return it.t === 'u' && left < it.n ? { ...it, n: left } : it;
}
export function takeLoot(e, id, swap = null) {
  const m = G.match, B = m.br, it = B.loot.get(id); if (!it || !e.alive) return false;
  const left = giveItem(e, it, swap);
  if (left === it) return false;
  removeLoot(id, true, e.id);
  if (left) spawnAt(e.id, left, it.x, it.y, it.z, .3);
  if (e.kind === 'local') { sfx.pickup?.(); G.onWeaponChange?.(); renderInv(); }
  return true;
}
function nearest(map, e, maxD, filter = null) {
  let best = null, bd = maxD * maxD;
  for (const it of map.values()) {
    if (filter && !filter(it)) continue;
    const d = (it.x - e.pos.x) ** 2 + (it.z - e.pos.z) ** 2 + ((it.y - e.pos.y) * 2) ** 2;
    if (d < bd) { bd = d; best = it; }
  }
  return best;
}
export const nearestLoot = (e, maxD, filter) => nearest(G.match.br.loot, e, maxD, filter);
export const nearestChest = (e, maxD) => nearest(G.match.br.chests, e, maxD);
function interact() {
  const m = G.match, e = G.local; if (!m?.br || !e?.alive || e.dropping) return;
  const it = nearestLoot(e, 3.6), ch = nearestChest(e, 3.4);
  if (ch && (!it || Math.hypot(ch.x - e.pos.x, ch.z - e.pos.z) < Math.hypot(it.x - e.pos.x, it.z - e.pos.z))) return; // chests open by holding F
  if (!it) return;
  if (!takeLoot(e, it.id, e.slot)) toast(it.t === 'a' ? tr('Your armor is already full') : it.t === 'm' ? tr('You can\'t carry more of that') : tr('Inventory full — select slot 2-5 to swap, or drop something (G)'));
}

// ---------- chests ----------
export function openChest(e, id) {
  const m = G.match, B = m.br, c = B.chests.get(id); if (!c) return false;
  removeChest(id); m.send('loot', { chest: id });
  const R = Math.random, tier = Math.min(4, (c.tier || 0) + 1);
  const w = weighted(R, BR_LOOT_GUNS), r = weighted(R, RARITY_W[tier].map((wt, i) => [i, wt]));
  const out = [{ t: 'w', w, r }, (() => { const u = weighted(R, BR_LOOT_UTIL); return { t: 'u', w: u, n: u === 'medkit' ? 2 : u === 'overdrive' ? 1 : 2, r: 0 }; })()];
  if (m.build) out.push({ t: 'm', w: MATS[Math.floor(R() * 3)], n: 30, r: 0 });
  if (R() < .4) out.push({ t: 'a', n: 50, r: 1 });
  for (const it of out) spawnAt(e.id, it, c.x, c.y || 0, c.z, 1.6);
  if (e.kind === 'local') sfx.win?.();
  return true;
}
function removeChest(id) {
  const B = G.match.br, c = B.chests.get(id); if (!c) return;
  // the lid pops open, then the chest fades out
  B.chests.delete(id);
  if (!c.mesh) return;
  const lid = c.mesh.userData.lid; lid.rotation.x = -1.1; lid.position.z = -.6; lid.position.y = 2.1;
  setTimeout(() => { c.mesh.parent?.remove(c.mesh); disposeGroup(c.mesh); }, 2500);
}

// pickaxe hits on the world give materials
const harvestLeft = new WeakMap();
function harvest(e, b, point) {
  // breakable map pieces: every swing damages it (and gives materials in Build mode) until it breaks
  const st = structOf(b);
  if (st) {
    const broke = damageStruct(st.id, BR.pickaxeStruct, true, point);
    if (e.kind === 'local') sfx.hitmark?.();
    const H = BR.harvest[st.kind];
    if (H && e.mats && G.match?.build) { const [m, n] = H, got = Math.min(n + (broke ? n : 0), BR.matsMax - e.mats[m]); if (got > 0) { e.mats[m] += got; if (e.kind === 'local') popMat(m, got); } }
    return;
  }
  const H = BR.harvest[b.kind]; if (!H || !e.mats || !G.match?.build) return;
  const left = harvestLeft.has(b) ? harvestLeft.get(b) : BR.harvestCap; if (left <= 0) { if (e.kind === 'local') toast(tr('Nothing left to harvest here')); return; }
  const [m, n] = H, got = Math.min(left, n, BR.matsMax - e.mats[m]); if (got <= 0) return;
  harvestLeft.set(b, left - got); e.mats[m] += got;
  if (e.kind === 'local') { sfx.hitmark?.(); popMat(m, got); }
}
function popMat(m, n) {
  const d = document.createElement('div'); d.className = 'matPop'; d.textContent = `+${n} ${BUILD.mats[m].icon}`;
  $('matsBox').appendChild(d); setTimeout(() => d.remove(), 900);
}

// everything an entity carries spills on the floor when it dies
export function dropAll(e) {
  for (const k of ITEM_SLOTS) { const it = slotItem(e, k); if (it) dropItem(e, it); setSlot(e, k, null); }
  if (e.armor > 0) dropItem(e, { t: 'a', n: Math.round(e.armor), r: 1 });
  for (const mm of MATS) if (e.mats?.[mm] > 0) dropItem(e, { t: 'm', w: mm, n: Math.min(BR.matsMax, e.mats[mm]), r: 0 });
  e.armor = 0; e.slot = 'h1'; if (e.mats) e.mats = { wood: 0, stone: 0, metal: 0 };
}
export function brNet(p) {
  const m = G.match; if (!m?.br) return;
  if (p.add) addLoot({ ...p.add }, false);
  if (p.take) removeLoot(p.take, false);
  if (p.chest) removeChest(p.chest);
}

// ---------- storm ----------
export function zoneNow(m) {
  const B = m.br, t = (performance.now() - B.t0) / 1000, S = B.sched;
  const ph = S.findIndex(s => t < s.t2); if (ph < 0) { const l = S[S.length - 1]; return { cx: l.to.cx, cz: l.to.cz, r: l.to.r, next: l.to, phase: S.length, state: 'final', left: 0, dps: l.dps + 5 }; }
  const s = S[ph];
  if (t < s.t1) return { ...s.from, next: s.to, phase: ph, state: 'wait', left: s.t1 - t, dps: ph ? S[ph - 1].dps : 1 };
  const k = (t - s.t1) / (s.t2 - s.t1);
  return { cx: s.from.cx + (s.to.cx - s.from.cx) * k, cz: s.from.cz + (s.to.cz - s.from.cz) * k, r: s.from.r + (s.to.r - s.from.r) * k, next: s.to, phase: ph, state: 'shrink', left: s.t2 - t, dps: s.dps };
}
export const outsideZone = (z, p) => Math.hypot(p.x - z.cx, p.z - z.cz) > z.r;

// ---------- placement ----------
export function aliveGroups(m) { const s = new Set(); for (const e of G.entities.values()) if (e.alive && e.connected) s.add(m.br.groupOf[e.id]); return s; }
export function brAfterDeath(m, ev, victim) {
  const B = m.br, grp = B.groupOf[ev.victim], alive = aliveGroups(m);
  if (victim && (victim.kind === 'local' || victim.kind === 'bot')) dropAll(victim);
  if (grp != null && !alive.has(grp) && !B.place[grp]) B.place[grp] = alive.size + 1;
  const myGrp = B.groupOf[G.myId];
  if (ev.victim === G.myId) { closeInv(); G.buildMode = false; }
  if (ev.victim === G.myId && alive.has(myGrp)) { toast(tr('💀 You are out — your teammate is still fighting!')); startSpectate(); }
  if (grp === myGrp && B.place[myGrp] && !B.myPlace) { B.myPlace = B.place[myGrp]; return 'eliminated'; }
  return null;
}
export function brWinner(m) {
  const alive = aliveGroups(m); if (alive.size > 1) return null;
  const g = [...alive][0]; if (g == null) return { player: null };
  return m.M.squad > 1 ? { team: g } : { player: g };
}

// ---------- spectating ----------
export function startSpectate() {
  const m = G.match; if (!m) return;
  nextSpectate(false);
  G.camOverride = (cam) => {
    const t = G.entities.get(m.br.spectate);
    if (!t || !t.alive) { nextSpectate(false); return; }
    const back = 11; cam.position.set(t.pos.x + Math.sin(t.yaw) * back, t.pos.y + 7, t.pos.z + Math.cos(t.yaw) * back);
    cam.lookAt(t.pos.x, t.pos.y + 3.5, t.pos.z);
  };
}
function nextSpectate(cycle) {
  const m = G.match, B = m.br, myGrp = B.groupOf[G.myId];
  const alive = [...G.entities.values()].filter(e => e.alive && e.id !== G.myId);
  const mates = alive.filter(e => B.groupOf[e.id] === myGrp), pool = mates.length ? mates : alive; if (!pool.length) return;
  let i = pool.findIndex(e => e.id === B.spectate); i = cycle ? (i + 1) % pool.length : (i >= 0 ? i : 0);
  B.spectate = pool[i].id;
  $('brSpec').innerHTML = `👁️ <span>Spectating</span> <b data-noi18n>${esc(pool[i].name)}</b> <small>(<span>Space: next player</span>)</small>`;
  show('brSpec');
}

// ---------- per frame ----------
export function updateBR(dt) {
  const m = G.match, B = m.br, now = performance.now();
  // far-away parts of the island are skipped (fog hides them anyway); the fog tints with the biome you're in
  if (now - (B.cullAt || 0) > 250) {
    B.cullAt = now; updateChunks(m.map, G.camera.position);
    const bio = BIOMES[biomeAt(G.camera.position.x, G.camera.position.z)], fc = G.scene.fog.color;
    B.fogTo = bio.fog; if (B.bioName !== bio.name && G.local?.alive && !G.local.dropping && Math.hypot(G.camera.position.x, G.camera.position.z) < m.map.radius) { if (B.bioName) toast(bio.icon + ' ' + tr(bio.name)); B.bioName = bio.name; }
  }
  if (B.fogTo != null) { const c = new THREE.Color(B.fogTo); G.scene.fog.color.lerp(c, Math.min(1, dt * .8)); }
  const z = zoneNow(m);
  B.wall.scale.set(Math.max(1, z.r), 1, Math.max(1, z.r)); B.wall.position.x = z.cx; B.wall.position.z = z.cz;
  B.ring.scale.setScalar(Math.max(1, z.next.r)); B.ring.position.x = z.next.cx; B.ring.position.z = z.next.cz; B.ring.visible = z.state !== 'final' && z.next.r > 0;
  if (z.phase !== B.warned && !m.over && z.state === 'shrink') { B.warned = z.phase; banner(tr('⚡ THE STORM IS CLOSING IN'), tr('Get inside the white circle!'), 'small'); sfx.roundStart?.(); }
  if (now - B.lastDps > 1000 && !m.over) {
    B.lastDps = now;
    for (const e of G.entities.values()) if ((e.kind === 'local' || e.kind === 'bot') && e.alive && !e.dropping && outsideZone(z, e.pos)) applyHit(e, z.dps, { ...STORM, x: z.cx, y: 0, z: z.cz });
  }
  const cp = G.camera.position, t = now / 1000;
  let made = 0;
  for (const it of B.loot.values()) {
    const d2 = (it.x - cp.x) ** 2 + (it.z - cp.z) ** 2;
    if (d2 < 140 * 140) {
      if (!it.mesh) { if (made++ > 6) continue; it.mesh = lootMesh(it); B.lootGroup.add(it.mesh); } // a few per frame, no hitches
      it.mesh.userData.spin.rotation.y = t * 1.4; it.mesh.userData.spin.position.y = 1.6 + Math.sin(t * 2 + it.x) * .15;
    } else if (it.mesh && d2 > 170 * 170) { B.lootGroup.remove(it.mesh); disposeGroup(it.mesh); it.mesh = null; }
  }
  for (const c of B.chests.values()) {
    const d2 = (c.x - cp.x) ** 2 + (c.z - cp.z) ** 2;
    if (d2 < 200 * 200 && !c.mesh) { c.mesh = chestMesh(c); B.lootGroup.add(c.mesh); }
    else if (c.mesh && d2 > 230 * 230) { B.lootGroup.remove(c.mesh); disposeGroup(c.mesh); c.mesh = null; }
  }
  // local: auto-pick armor + materials, "F to pick up", hold F on chests
  const e = G.local, P = $('brPrompt');
  if (e?.alive && !e.dropping && !G.uiOpen) {
    const auto = nearestLoot(e, 2.4, it => (it.t === 'a' && e.armor < BR.armorMax) || (it.t === 'm' && e.mats[it.w] < BR.matsMax)); if (auto) takeLoot(e, auto.id);
    const it = nearestLoot(e, 3.6), ch = nearestChest(e, 3.4);
    const chestFirst = ch && (!it || Math.hypot(ch.x - e.pos.x, ch.z - e.pos.z) < Math.hypot(it.x - e.pos.x, it.z - e.pos.z));
    if (chestFirst) {
      if (G.input.keys.KeyF) { B.hold += dt; if (B.hold >= BR.chestHold) { B.hold = 0; openChest(e, ch.id); } } else B.hold = 0;
      P.innerHTML = `<kbd>F</kbd> <span>Hold to open</span> <b>🎁 <span>Chest</span></b><i class="holdBar"><i style="width:${Math.min(100, B.hold / BR.chestHold * 100)}%"></i></i>`; show('brPrompt');
    } else if (it) {
      B.hold = 0;
      const full = it.t !== 'a' && it.t !== 'm' && !ITEM_SLOTS.some(k => !e.loadout[k] || (it.t === 'u' && e.loadout[k] === it.w && e.cnt[k] < (STACK[it.w] || 3)));
      P.innerHTML = `<kbd>F</kbd> <span>${full ? (e.slot === 'h1' ? 'Inventory full — select slot 2-5 to swap' : 'Swap for') : 'Pick up'}</span> <b data-noi18n style="color:${it.t === 'w' ? RARITY[it.r].css : '#dfe8f2'}">${esc(lootName(it))}</b>`; show('brPrompt');
    } else { B.hold = 0; hide('brPrompt'); }
  } else { B.hold = 0; hide('brPrompt'); }
  $('stormFx').style.opacity = e && e.alive && !e.dropping && outsideZone(z, e.pos) ? .55 : 0;
  for (const o of G.entities.values()) if (o.kind === 'remote') { const air = o.dropping && o.alive; if (air && !o.glider) addGlider(o); if (!air && o.glider) { o.avatar.group.remove(o.glider); disposeGroup(o.glider); o.glider = null; } }
  if (m.build) updateBuild(dt);
  renderBRHud(m, z);
}

// ---------- HUD: minimap, top bar, armor, hotbar, materials ----------
let mapBase = null;
const SPAN = () => (G.match.map.radius + 40) * 2;
function buildMinimapBase(m) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), span = SPAN(), S = 1024 / span, P = (v) => (v + span / 2) * S, R = m.map.radius;
  x.fillStyle = '#2a7fc0'; x.fillRect(0, 0, 1024, 1024);
  x.fillStyle = '#e2cf96'; x.fillRect(P(-R - 30), P(-R - 30), (R + 30) * 2 * S, (R + 30) * 2 * S);
  const g0 = P(-R + 5), g1 = P(0), g2 = P(R - 5);
  for (const [b, a0, b0] of [['snow', g0, g0], ['forest', g1, g0], ['desert', g1, g1], ['grass', g0, g1]]) { x.fillStyle = BIOMES[b].mm; x.fillRect(a0, b0, (a0 === g0 ? g1 - g0 : g2 - g1), (b0 === g0 ? g1 - g0 : g2 - g1)); }
  x.globalAlpha = .55; x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.fillStyle = '#0006';
  for (const [b, sx, sz] of [['snow', -1, -1], ['forest', 1, -1], ['desert', 1, 1], ['grass', -1, 1]]) x.fillText(BIOMES[b].icon + ' ' + tr(BIOMES[b].name), P(sx * R * .62), P(sz * R * .93));
  x.globalAlpha = 1;
  x.font = 'bold 22px sans-serif'; x.textAlign = 'center';
  for (const t of m.map.towns) { x.fillStyle = 'rgba(70,50,30,.45)'; x.fillRect(P(t.x) - 24, P(t.z) - 24, 48, 48); x.fillStyle = '#fff'; x.fillText(tr(t.name), P(t.x), P(t.z) - 30); }
  mapBase = c;
}
let lastHot = '';
export function toggleBigMap() { const el = $('bigMap'); el.style.display = el.style.display === 'block' ? 'none' : 'block'; }
function renderBRHud(m, z) {
  const B = m.br, me0 = G.local.alive ? G.local : G.entities.get(B.spectate) || G.local;
  if ($('bigMap').style.display === 'block') drawMap(m, z, $('bigMapCv'), null);
  drawMap(m, z, $('brMap'), me0);
  renderTopAndBars(m, z);
}
// draw the island map; with `focus` it's a zoomed minimap that follows that player
function drawMap(m, z, cv, focus) {
  const B = m.br, x = cv.getContext('2d'), W = cv.width, span = SPAN();
  const view = focus ? Math.min(span, 520) : span, S = W / view;
  const ox = focus ? focus.pos.x - view / 2 : -span / 2, oz = focus ? focus.pos.z - view / 2 : -span / 2;
  const P = (v) => (v - ox) * S, Q = (v) => (v - oz) * S;
  x.fillStyle = '#2a7fc0'; x.fillRect(0, 0, W, W);
  if (mapBase) { const bs = mapBase.width / span; x.drawImage(mapBase, (ox + span / 2) * bs, (oz + span / 2) * bs, view * bs, view * bs, 0, 0, W, W); }
  x.save(); x.beginPath(); x.rect(0, 0, W, W); x.arc(P(z.cx), Q(z.cz), z.r * S, 0, Math.PI * 2, true); x.fillStyle = 'rgba(120,40,220,.42)'; x.fill(); x.restore();
  x.strokeStyle = '#b07dff'; x.lineWidth = 2; x.beginPath(); x.arc(P(z.cx), Q(z.cz), z.r * S, 0, Math.PI * 2); x.stroke();
  if (z.state !== 'final' && z.next.r > 0) { x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.setLineDash([4, 3]); x.beginPath(); x.arc(P(z.next.cx), Q(z.next.cz), z.next.r * S, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); }
  const me = G.local.alive ? G.local : G.entities.get(B.spectate);
  // a line to the next safe circle when you're outside it
  if (me && z.next.r > 0 && Math.hypot(me.pos.x - z.next.cx, me.pos.z - z.next.cz) > z.next.r) { x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(P(me.pos.x), Q(me.pos.z)); x.lineTo(P(z.next.cx), Q(z.next.cz)); x.stroke(); }
  const myGrp = B.groupOf[G.myId];
  for (const e of G.entities.values()) if (e.id !== G.myId && e.alive && m.M.squad > 1 && B.groupOf[e.id] === myGrp) { x.fillStyle = '#3ddc6b'; x.beginPath(); x.arc(P(e.pos.x), Q(e.pos.z), 4, 0, 7); x.fill(); }
  if (me) { x.save(); x.translate(P(me.pos.x), Q(me.pos.z)); x.rotate(-(me === G.local ? G.cam.yaw : me.yaw)); x.fillStyle = '#ffd34e'; x.strokeStyle = '#000'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, -7); x.lineTo(5, 5); x.lineTo(-5, 5); x.closePath(); x.fill(); x.stroke(); x.restore(); }
}
function renderTopAndBars(m, z) {
  const B = m.br;
  const alive = [...G.entities.values()].filter(e => e.alive && e.connected).length;
  const mm = Math.floor(z.left / 60), ss = String(Math.floor(z.left % 60)).padStart(2, '0');
  const st = z.state === 'wait' ? `<i>Storm closes in</i> ${mm}:${ss}` : z.state === 'shrink' ? `<i>Storm shrinking</i> ${mm}:${ss}` : '<i>Final circle</i>';
  const html = `<span class="tMe">🧍 ${alive} <i>left</i></span><span class="tTime">⚡ ${st}</span><span class="tTop">💀 ${m.stats[G.myId]?.kills || 0}</span>`;
  if ($('topBar')._h !== html) { $('topBar')._h = html; $('topBar').innerHTML = html; }
  const e = G.local, a = Math.max(0, e.armor || 0);
  $('arFill').style.width = (a / BR.armorMax * 100) + '%'; $('arNum').textContent = Math.round(a);
  // hotbar + materials (only redrawn when something changed)
  const boost = e.boostUntil > performance.now() ? Math.ceil((e.boostUntil - performance.now()) / 1000) : 0;
  const sig = JSON.stringify([e.loadout, e.cnt, e.slot, e.mats, e.buildMat, G.buildMode, boost, Object.values(e.sgear).map(g => g.lvl)]);
  if (sig === lastHot) return; lastHot = sig;
  $('slots').innerHTML = HOTBAR.map((k, i) => {
    const w = e.loadout[k], W2 = WEAPONS[w], r = w && !isUtil(w) && k !== 'h1' ? lvlToRarity(e.sgear[k]?.lvl || 1) : null;
    return `<div class="sl hb ${e.slot === k && !G.buildMode ? 'on' : ''} ${w ? '' : 'empty'}" style="${r != null ? `border-color:${RARITY[r].css};background:linear-gradient(180deg,#08111dbb 55%,${RARITY[r].css}55)` : ''}"><span>${i + 1}</span>${W2 ? `<div class="slImg">${gunThumb(w, e.sgear?.[k] || {})}</div>` : ''}<small>${W2 ? tr(W2.name) : ''}${e.cnt[k] > 1 ? ' ×' + e.cnt[k] : ''}</small></div>`;
  }).join('');
  $('matsBox').innerHTML = (boost ? `<div class="boostTag">🌀 ${boost}s</div>` : '') + (!m.build ? '' : Object.entries(BUILD.mats).map(([k, v]) => `<div class="mt ${e.buildMat === k ? 'on' : ''}">${v.icon}<b>${e.mats[k]}</b></div>`).join(''));
  $('matsBox').style.display = m.build || boost ? 'flex' : 'none';
}

// ---------- inventory screen (I) ----------
let invOpen = false, dragFrom = null;
function toggleInv() { if (invOpen) closeInv(); else openInv(); }
function openInv() {
  const e = G.local; if (!G.match?.br || !e?.alive || G.uiOpen) return;
  invOpen = true; G.uiOpen = 'inv'; G.input.mouseL = false; if (document.pointerLockElement) document.exitPointerLock();
  show('invPanel'); renderInv();
}
export function closeInv() { if (!invOpen) return; invOpen = false; if (G.uiOpen === 'inv') G.uiOpen = null; hide('invPanel'); G.renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); }
function renderInv() {
  if (!invOpen) return;
  const e = G.local, el = $('invBody');
  el.innerHTML = `<div class="invSlots">${HOTBAR.map((k, i) => {
    const w = e.loadout[k], W2 = WEAPONS[w], it = slotItem(e, k), r = it?.t === 'w' ? it.r : null;
    const s = w && !isUtil(w) ? e.stats_(w) : null;
    return `<div class="invSlot ${k === 'h1' ? 'locked' : ''} ${w ? '' : 'empty'} ${e.slot === k ? 'on' : ''}" data-k="${k}" draggable="${k !== 'h1' && !!w}" style="${r != null ? `border-color:${RARITY[r].css}` : ''}">
      <small class="n">${i + 1}</small><div class="ic">${W2 ? gunThumb(w, e.sgear?.[k] || {}) : '＋'}</div>
      <b>${W2 ? tr(W2.name) : '<span>Empty</span>'}</b>
      <small>${k === 'h1' ? '<span>Always yours</span>' : r != null ? `<span style="color:${RARITY[r].css}">${tr(RARITY[r].name)}</span> ★${s?.lvl || 1}` : it ? `×${it.n}` : '<span>Drop items here</span>'}</small>
      ${k !== 'h1' && w ? `<button class="miniBtn" data-drop="${k}">⬇ <span>Drop</span></button>` : ''}
    </div>`;
  }).join('')}</div>
  <p class="muted small"><span>Drag items to reorder your hotbar. Slot 1 is your pickaxe.</span></p>
  <div class="lbl"><span>MATERIALS</span> <small class="muted">(<span>for building — farm them with the pickaxe</span>)</small></div>
  <div class="invMats">${Object.entries(BUILD.mats).map(([k, v]) => `<div class="invMat">${v.icon}<b>${e.mats[k]}</b><span>${tr(v.name)}</span>${e.mats[k] > 0 ? `<button class="miniBtn" data-dropm="${k}">⬇ 30</button>` : ''}</div>`).join('')}</div>
  <div class="invMat armorRow">🛡️<b>${Math.round(e.armor)}</b><span>${tr('Armor')}</span></div>`;
  el.querySelectorAll('[data-k]').forEach(d => {
    d.ondragstart = (ev) => { dragFrom = d.dataset.k; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', dragFrom); d.classList.add('dragging'); };
    d.ondragend = () => { d.classList.remove('dragging'); dragFrom = null; };
    d.ondragover = (ev) => { if (dragFrom && d.dataset.k !== 'h1') { ev.preventDefault(); d.classList.add('over'); } };
    d.ondragleave = () => d.classList.remove('over');
    d.ondrop = (ev) => { ev.preventDefault(); d.classList.remove('over'); if (dragFrom) { swapSlots(e, dragFrom, d.dataset.k); sfx.click?.(); renderInv(); } };
    // click-to-swap too (works without a mouse drag): click one slot, then another
    d.onclick = (ev) => {
      if (ev.target.closest('[data-drop]')) return;
      const k = d.dataset.k; if (k === 'h1') return;
      if (el.dataset.pick && el.dataset.pick !== k) { swapSlots(e, el.dataset.pick, k); delete el.dataset.pick; sfx.click?.(); renderInv(); }
      else if (e.loadout[k]) { el.dataset.pick = k; el.querySelectorAll('.invSlot').forEach(s => s.classList.toggle('picked', s.dataset.k === k)); }
    };
  });
  el.querySelectorAll('[data-drop]').forEach(b => b.onclick = () => dropSlot(e, b.dataset.drop));
  el.querySelectorAll('[data-dropm]').forEach(b => b.onclick = () => { const k = b.dataset.dropm, n = Math.min(30, e.mats[k]); e.mats[k] -= n; dropItem(e, { t: 'm', w: k, n, r: 0 }); renderInv(); });
}
