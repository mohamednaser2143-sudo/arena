// Bot AI (runs on the match host): walks the nav graph, spots enemies with line of sight,
// aims with human-like delay and error, strafes, reloads and throws grenades.
import { THREE } from './engine.js';
import { G } from './state.js';
import { BOT_DIFF, WEAPONS, PHYS } from './config.js';
import { moveBody, lineOfSight, groundAt } from './world.js';
import { findPath, nearestNode } from './maps.js';
import { tryFire, tryMelee, startReload, updateWeapons, throwUtility } from './combat.js';
import { botGlide, takeLoot, zoneNow, outsideZone, lvlToRarity, openChest } from './br.js';
import { botPanicBuild } from './build.js';
import { STACK, HOTBAR } from './config.js';

// ---------- Battle Royale brain (bots use the same 5-slot hotbar as players: h1 pickaxe, h2-h5 anything) ----------
const ITEMS = HOTBAR.slice(1);
const gunSlots = (b) => ITEMS.filter(k => b.loadout[k] && !WEAPONS[b.loadout[k]].utility);
const rarityOf = (b, k) => lvlToRarity(b.sgear?.[k]?.lvl || 1);
const slotWith = (b, w) => ITEMS.find(k => b.loadout[k] === w && (b.cnt[k] || 0) > 0);
// best gun for the distance to whoever we're fighting
function bestSlot(b, dist = 30) {
  if (!b.hotbar) return b.loadout.primary ? 'primary' : b.loadout.secondary ? 'secondary' : 'melee';
  let best = 'h1', bs = -1;
  for (const k of gunSlots(b)) {
    const W = WEAPONS[b.loadout[k]], ws = b.ws[b.loadout[k]];
    let sc = rarityOf(b, k) * 2 + 3;
    if (W.pellets) sc += dist < 14 ? 5 : dist > 30 ? -4 : 0;
    else if (W.model === 'sniper' || W.model === 'dmr') sc += dist > 45 ? 5 : dist < 15 ? -4 : 1;
    else if (W.model === 'smg' || W.model === 'uzi') sc += dist < 22 ? 3 : 0;
    else sc += 2;
    if (ws && ws.mag === 0) sc -= 3;
    if (sc > bs) { bs = sc; best = k; }
  }
  return best;
}
// is this floor item worth grabbing? returns false, true, or the slot to swap out
function wants(b, it) {
  if (it.t === 'a') return (b.armor || 0) < 90;
  if (it.t === 'm') return (b.mats?.[it.w] || 0) < 300;
  const free = ITEMS.some(k => !b.loadout[k]);
  if (it.t === 'u') {
    const stack = ITEMS.some(k => b.loadout[k] === it.w && b.cnt[k] < (STACK[it.w] || 3));
    if (stack) return true;
    if (!free) return false;
    return it.w === 'medkit' || it.w === 'grenade' || it.w === 'overdrive' ? gunSlots(b).length >= 1 || it.w === 'medkit' : gunSlots(b).length >= 2;
  }
  if (it.w === 'rpg' && b.ai.diff === 'easy') return false;
  const guns = gunSlots(b);
  if (free && guns.length < 3) return true;
  // full: swap out our worst gun if this one is clearly better
  let worst = null, wr = 9; for (const k of guns) { const r = rarityOf(b, k); if (r < wr) { wr = r; worst = k; } }
  return worst && it.r > wr ? worst : free;
}
function brGoal(b) {
  const m = G.match, z = zoneNow(m), nz = z.next;
  const toward = (cx, cz, r) => { const a = Math.random() * Math.PI * 2, d = Math.random() * r * .55; return new THREE.Vector3(cx + Math.cos(a) * d, 0, cz + Math.sin(a) * d); };
  // 1) the storm comes first
  const dNext = Math.hypot(b.pos.x - nz.cx, b.pos.z - nz.cz);
  if (outsideZone(z, b.pos) || (dNext > nz.r * .85 && (z.state === 'shrink' || z.left < 30))) { b.ai.mode = 'zone'; return toward(nz.cx, nz.cz, Math.max(8, nz.r)); }
  const inZone = (x, zz) => Math.hypot(x - nz.cx, zz - nz.cz) < Math.max(nz.r, z.r) * .95;
  // 2) chests are worth a detour
  let best = null, bd = 70 * 70;
  for (const c of m.br.chests.values()) { const d = ((c.x - b.pos.x) ** 2 + (c.z - b.pos.z) ** 2) * .5; if (d < bd && inZone(c.x, c.z) && Math.abs((c.y || 0) - b.pos.y) < 3) { bd = d; best = c; } }
  if (best) { b.ai.mode = 'chest'; b.ai.chestId = best.id; return new THREE.Vector3(best.x, best.y || 0, best.z + 1.8); }
  // 3) floor loot worth having
  for (const it of m.br.loot.values()) { if (!wants(b, it)) continue; const d = (it.x - b.pos.x) ** 2 + (it.z - b.pos.z) ** 2; if (d < bd && inZone(it.x, it.z)) { bd = d; best = it; } }
  if (best) { b.ai.mode = 'loot'; b.ai.lootId = best.id; return new THREE.Vector3(best.x, best.y, best.z); }
  // 4) wander near where we are (inside the next circle), so bots don't all pile into the middle
  b.ai.mode = 'roam';
  for (let i = 0; i < 6; i++) { const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 45, x = b.pos.x + Math.cos(a) * d, zz = b.pos.z + Math.sin(a) * d; if (Math.hypot(x - nz.cx, zz - nz.cz) < nz.r * .9) return new THREE.Vector3(x, 0, zz); }
  return toward(nz.cx, nz.cz, Math.max(10, nz.r));
}
function brTick(b) {
  const m = G.match, B = m.br, now = performance.now(), ai = b.ai;
  // landed on a roof or a crate? walk off the nearest edge
  if (b.onGround && b.pos.y > 3.5 && now > (ai.hopT || 0) && !ai.target) {
    ai.hopT = now + 2500;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, x = b.pos.x + Math.cos(a) * 9, z = b.pos.z + Math.sin(a) * 9, g = groundAt(x, z, b.pos.y + 1);
      if (g != null && g < b.pos.y - 3) { ai.path = [{ x, y: g, z }]; ai.pathT = now + 2500; ai.mode = 'hop'; break; }
    }
  }
  // grab anything useful within reach
  for (const it of B.loot.values()) {
    if ((it.x - b.pos.x) ** 2 + (it.z - b.pos.z) ** 2 > 2.8 * 2.8 || Math.abs(it.y - b.pos.y) > 2.5) continue;
    const w = wants(b, it); if (!w) continue;
    if (takeLoot(b, it.id, typeof w === 'string' ? w : null)) { if (ai.lootId === it.id) { ai.path = []; ai.lootId = null; } break; }
  }
  // open a chest we're standing at (takes a second, like for players)
  const c = ai.chestId && B.chests.get(ai.chestId);
  if (c && Math.hypot(c.x - b.pos.x, c.z - b.pos.z) < 3.4 && !ai.target) { ai.chestHold = (ai.chestHold || 0) + .16; b.vel.x = b.vel.z = 0; if (ai.chestHold >= 1) { openChest(b, c.id); ai.chestHold = 0; ai.chestId = null; ai.path = []; } }
  else ai.chestHold = 0;
  if (ai.mode === 'chest' && !B.chests.has(ai.chestId)) ai.path = [];
  // heal up when nobody's around
  const med = slotWith(b, 'medkit');
  if (!ai.target && med && b.hp < 65 && !(b.healUntil > now)) throwUtility(b, b.lookDir(), med);
  // "farm" a little while roaming so we can build cover later
  if (!ai.target && b.mats && b.mats.wood < 150 && now - (ai.landedAt || now) > 8000) b.mats.wood += 2;
  // under fire: throw up a wall
  if (ai.target && now - (b.lastHurt || 0) < 500 && BOT_DIFF[ai.diff] && ai.diff !== 'easy') botPanicBuild(b, ai.target);
  if (!b.loadout[b.slot] && !b.forced) b.slot = bestSlot(b);
  if (ai.mode === 'loot' && !B.loot.has(ai.lootId)) ai.path = [];
  if (ai.mode !== 'zone' && outsideZone(zoneNow(m), b.pos)) ai.path = [];
}

export function initBot(b, diff) {
  b.ai = { diff, path: [], pathT: 0, target: null, seenAt: 0, lastSeen: null, aimErr: new THREE.Vector2(), react: 0, strafe: 1, strafeT: 0, nextThink: 0, stuck: 0, lastPos: b.pos.clone(), goal: null, nadeT: 0 };
}

function pickGoal(b) {
  const nav = G.match.map.nav; if (!nav.length) return null;
  // wander toward a random node, biased toward the last enemy we saw
  if (b.ai.lastSeen && Math.random() < .6) return b.ai.lastSeen.clone();
  for (let i = 0; i < 8; i++) { const n = nav[Math.floor(Math.random() * nav.length)]; if (n.n.length > 1) return new THREE.Vector3(n.x, n.y, n.z); }
  return null;
}

function visibleEnemy(b) {
  const D = BOT_DIFF[b.ai.diff], eye = b.eye(), look = b.lookDir(), m = G.match;
  // the island is big and open: spot people closer in Battle Royale (and even closer right after the drop)
  const maxD = m.br ? 70 + 60 * Math.min(1, Math.max(0, ((performance.now() - m.br.t0) / 1000 - 40) / 80)) : 260;
  let best = null, bd = 1e9;
  for (const e of G.entities.values()) {
    if (e === b || !e.alive || (b.team !== 'ffa' && e.team === b.team) || performance.now() < e.invulnUntil) continue;
    const c = e.pos.clone(); c.y += 3;
    const d = c.distanceTo(eye); if (d > maxD) continue;
    const dir = c.clone().sub(eye).normalize();
    // field of view ~120°, but anyone very close is noticed
    if (dir.dot(look) < -.1 && d > 14) continue;
    if (!lineOfSight(eye, c)) continue;
    const score = d * (e === b.ai.target ? .6 : 1);
    if (score < bd) { bd = score; best = e; }
  }
  return best;
}

// distance this bot likes to fight at, based on its gun
const prefRange = (W) => W.melee ? 2 : W.pellets ? 10 : W.model === 'sniper' ? 70 : W.model === 'dmr' ? 45 : W.model === 'smg' || W.model === 'uzi' ? 16 : 28;

export function updateBot(b, dt) {
  const m = G.match; if (!m || !b.alive) { updateWeapons(b, dt); return; }
  if (m.br && b.dropping) { botGlide(b, dt); return; }
  updateWeapons(b, dt);
  const ai = b.ai, D = BOT_DIFF[ai.diff], now = performance.now();
  if (b.healUntil > now) b.hp = Math.min(b.maxHp, b.hp + 30 * dt); // medkit
  if (m.frozen || m.over) { b.vel.x = b.vel.z = 0; moveBody(b, dt); return; }
  // think
  if (now >= ai.nextThink) {
    ai.nextThink = now + 120 + Math.random() * 80;
    if (m.br) brTick(b);
    let seen = visibleEnemy(b);
    if (seen && m.br && bestSlot(b) === 'melee') { const d = seen.pos.distanceTo(b.pos), fresh = now - (ai.landedAt || 0) < 20000; if (d > (fresh && b.hp >= 100 ? 6 : 22)) seen = null; } // knife only: loot first
    if (seen) {
      if (seen !== ai.target) { ai.target = seen; ai.react = now + D.react * (.7 + Math.random() * .6); ai.aimErr.set((Math.random() - .5) * D.aim * 3, (Math.random() - .5) * D.aim * 2); }
      ai.seenAt = now; ai.lastSeen = seen.pos.clone();
    } else if (ai.target && now - ai.seenAt > 1500) ai.target = null;
  }
  if (!b.loadout[b.slot] && !b.forced) b.slot = bestSlot(b);
  let W = WEAPONS[b.weaponId()];
  // switch to secondary when the primary is empty mid-fight (like a player would)
  const ws = b.wstate(b.weaponId());
  if (!b.hotbar && !b.forced && ai.target && ws.mag === 0 && b.slot === 'primary' && b.loadout.secondary && Math.random() < .5) { b.slot = 'secondary'; W = WEAPONS[b.weaponId()]; }
  if (b.hotbar && ai.target && !b.forced && now > (ai.swapT || 0)) { ai.swapT = now + 700; const k = bestSlot(b, ai.target.pos.distanceTo(b.pos)); if (k !== b.slot) { b.slot = k; W = WEAPONS[b.weaponId()]; } }
  if (!b.loadout[b.slot] && !b.forced) { b.slot = bestSlot(b); W = WEAPONS[b.weaponId()]; }
  if (!ai.target && b.slot !== bestSlot(b) && !b.forced && WEAPONS[b.weaponId()]?.utility !== true) { b.slot = bestSlot(b); W = WEAPONS[b.weaponId()]; }
  const t = ai.target;
  let mx = 0, mz = 0;
  if (t && t.alive) {
    const eye = b.eye(), aimAt = t.pos.clone(); aimAt.y += Math.random() < D.hs ? 4.6 : 2.8;
    const want = aimAt.clone().sub(eye).normalize();
    const wantYaw = Math.atan2(-want.x, -want.z), wantPitch = Math.asin(Math.max(-1, Math.min(1, want.y)));
    // aim error shrinks while tracking
    ai.aimErr.multiplyScalar(Math.exp(-dt * D.track * .35));
    const ty = wantYaw + ai.aimErr.x * Math.PI / 180, tp = wantPitch + ai.aimErr.y * Math.PI / 180;
    let dy = ty - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    b.yaw += dy * Math.min(1, dt * D.track); b.pitch += (tp - b.pitch) * Math.min(1, dt * D.track);
    const off = Math.abs(dy) + Math.abs(tp - b.pitch);
    const dist = t.pos.distanceTo(b.pos), pr = prefRange(W);
    b.ads = !W.melee && dist > 20 && !W.pellets;
    if (now >= ai.react && off < .09 + (W.pellets ? .12 : 0) && dist < (W.melee ? W.reach + 1 : 260)) {
      if (W.melee) tryMelee(b, b.lookDir()); else { b.firing = true; tryFire(b, b.lookDir(), now, true); }
    } else b.firing = false;
    // movement: keep preferred range and strafe
    const to = t.pos.clone().sub(b.pos); to.y = 0; const l = to.length() || 1; to.divideScalar(l);
    const side = new THREE.Vector3(-to.z, 0, to.x);
    ai.strafeT -= dt; if (ai.strafeT <= 0) { ai.strafe = Math.random() < .5 ? 1 : -1; ai.strafeT = .5 + Math.random() * 1.2; if (Math.random() < .15 * D.strafe && b.onGround) b.vel.y = PHYS.jump; }
    const fwd = l > pr + 6 ? 1 : l < pr - 6 ? -.6 : 0;
    mx = to.x * fwd + side.x * ai.strafe * D.strafe; mz = to.z * fwd + side.z * ai.strafe * D.strafe;
    // grenades from harder bots
    const nade = b.hotbar ? slotWith(b, 'grenade') : (b.util > 0 && b.loadout.utility === 'grenade' ? 'utility' : null);
    if (ai.diff !== 'easy' && nade && now > ai.nadeT && dist > 18 && dist < 45) { ai.nadeT = now + 9000 + Math.random() * 8000; if (Math.random() < .5) { const d = b.lookDir(); d.y += .15; throwUtility(b, d.normalize(), b.hotbar ? nade : null); b.shotQueue.push(['grenade']); } }
    // overdrive to escape when low
    const od = b.hotbar && slotWith(b, 'overdrive'); if (od && b.hp < 35 && now > (ai.odT || 0)) { ai.odT = now + 8000; const d = b.lookDir(); d.y = -.9; throwUtility(b, d.normalize(), od); }
    ai.path = []; ai.goal = null;
  } else {
    b.firing = false; b.ads = false;
    if (ws.mag < (b.stats_(b.weaponId())?.mag || 1) * .6) startReload(b);
    // follow path
    if (!ai.path.length || now > ai.pathT) {
      ai.goal = m.br ? brGoal(b) : pickGoal(b); ai.path = ai.goal ? findPath(m.map.nav, b.pos, ai.goal) : []; ai.pathT = now + (m.br ? 5000 : 8000); ai.lastSeen = null;
      if (m.br && !ai.path.length && ai.goal) ai.path = [{ x: ai.goal.x, y: ai.goal.y, z: ai.goal.z }]; // open ground: just walk there
    }
    const n = ai.path[0];
    if (n) {
      const dx = n.x - b.pos.x, dz = n.z - b.pos.z, d = Math.hypot(dx, dz);
      if (d < 1.6) ai.path.shift(); else { mx = dx / d; mz = dz / d; }
      const wantYaw = Math.atan2(-mx, -mz); let dy = wantYaw - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      b.yaw += dy * Math.min(1, dt * 6); b.pitch *= .9;
      if (n.y > b.pos.y + 1.2 && b.onGround && b.hitWall) b.vel.y = PHYS.jump;
    }
  }
  const sp = (b.sprint = !t && !!ai.path.length) ? PHYS.sprint * .85 : PHYS.walk * (b.ads ? PHYS.adsMult : 1) * (W.speed || 1);
  const spB = b.boostUntil > now ? sp * 1.4 : sp;
  const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  // ledge guard: never walk/strafe off a drop deeper than a few blocks (keeps bots on Skyline's bridges)
  if (b.onGround && (mx || mz) && !m.br) { // (no void on the BR island: bots may hop off roofs)
    const safe = (px, pz) => { const g = groundAt(px, pz, b.pos.y + 1); return g != null && b.pos.y - g < 6; };
    const ax = b.pos.x + mx * 2.2, az = b.pos.z + mz * 2.2;
    if (!safe(ax, az)) {
      if (safe(b.pos.x + mx * 2.2, b.pos.z)) mz = 0; else if (safe(b.pos.x, b.pos.z + mz * 2.2)) mx = 0; else { mx = 0; mz = 0; }
      ai.strafe = -ai.strafe; ai.strafeT = 0;
    }
  }
  const a = 1 - Math.exp(-(b.onGround ? 14 : 4) * dt);
  b.vel.x += (mx * spB - b.vel.x) * a; b.vel.z += (mz * spB - b.vel.z) * a;
  moveBody(b, dt);
  // unstick
  ai.stuck += dt;
  if (ai.stuck > 1.2) { if (ai.lastPos.distanceTo(b.pos) < 1 && ml > .3) { if (b.onGround) b.vel.y = PHYS.jump; ai.path = []; } ai.lastPos.copy(b.pos); ai.stuck = 0; }
  b.avatar.group.rotation.y = b.yaw + Math.PI;
}
