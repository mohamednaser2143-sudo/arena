// Bot AI (runs on the match host): walks the nav graph, spots enemies with line of sight,
// aims with human-like delay and error, strafes, reloads and throws grenades.
import { THREE } from './engine.js';
import { G } from './state.js';
import { BOT_DIFF, WEAPONS, PHYS } from './config.js';
import { moveBody, lineOfSight, groundAt } from './world.js';
import { findPath, nearestNode } from './maps.js';
import { tryFire, tryMelee, startReload, updateWeapons, throwUtility } from './combat.js';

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
  const D = BOT_DIFF[b.ai.diff], eye = b.eye(), look = b.lookDir();
  let best = null, bd = 1e9;
  for (const e of G.entities.values()) {
    if (e === b || !e.alive || (b.team !== 'ffa' && e.team === b.team) || performance.now() < e.invulnUntil) continue;
    const c = e.pos.clone(); c.y += 3;
    const d = c.distanceTo(eye); if (d > 260) continue;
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
  updateWeapons(b, dt);
  const ai = b.ai, D = BOT_DIFF[ai.diff], now = performance.now();
  if (m.frozen || m.over) { b.vel.x = b.vel.z = 0; moveBody(b, dt); return; }
  // think
  if (now >= ai.nextThink) {
    ai.nextThink = now + 120 + Math.random() * 80;
    const seen = visibleEnemy(b);
    if (seen) {
      if (seen !== ai.target) { ai.target = seen; ai.react = now + D.react * (.7 + Math.random() * .6); ai.aimErr.set((Math.random() - .5) * D.aim * 3, (Math.random() - .5) * D.aim * 2); }
      ai.seenAt = now; ai.lastSeen = seen.pos.clone();
    } else if (ai.target && now - ai.seenAt > 1500) ai.target = null;
  }
  let W = WEAPONS[b.weaponId()];
  // switch to secondary when the primary is empty mid-fight (like a player would)
  const ws = b.wstate(b.weaponId());
  if (!b.forced && ai.target && ws.mag === 0 && b.slot === 'primary' && b.loadout.secondary && Math.random() < .5) { b.slot = 'secondary'; W = WEAPONS[b.weaponId()]; }
  if (!ai.target && b.slot !== 'primary' && !b.forced) b.slot = 'primary';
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
    if (ai.diff !== 'easy' && b.util > 0 && now > ai.nadeT && dist > 18 && dist < 45 && b.loadout.utility === 'grenade') { ai.nadeT = now + 9000 + Math.random() * 8000; if (Math.random() < .5) { const d = b.lookDir(); d.y += .15; throwUtility(b, d.normalize()); b.shotQueue.push(['grenade']); } }
    ai.path = []; ai.goal = null;
  } else {
    b.firing = false; b.ads = false;
    if (ws.mag < (b.stats_(b.weaponId())?.mag || 1) * .6) startReload(b);
    // follow path
    if (!ai.path.length || now > ai.pathT) {
      ai.goal = pickGoal(b); ai.path = ai.goal ? findPath(m.map.nav, b.pos, ai.goal) : []; ai.pathT = now + 8000; ai.lastSeen = null;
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
  const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  // ledge guard: never walk/strafe off a drop deeper than a few blocks (keeps bots on Skyline's bridges)
  if (b.onGround && (mx || mz)) {
    const safe = (px, pz) => { const g = groundAt(px, pz, b.pos.y + 1); return g != null && b.pos.y - g < 6; };
    const ax = b.pos.x + mx * 2.2, az = b.pos.z + mz * 2.2;
    if (!safe(ax, az)) {
      if (safe(b.pos.x + mx * 2.2, b.pos.z)) mz = 0; else if (safe(b.pos.x, b.pos.z + mz * 2.2)) mx = 0; else { mx = 0; mz = 0; }
      ai.strafe = -ai.strafe; ai.strafeT = 0;
    }
  }
  const a = 1 - Math.exp(-(b.onGround ? 14 : 4) * dt);
  b.vel.x += (mx * sp - b.vel.x) * a; b.vel.z += (mz * sp - b.vel.z) * a;
  moveBody(b, dt);
  // unstick
  ai.stuck += dt;
  if (ai.stuck > 1.2) { if (ai.lastPos.distanceTo(b.pos) < 1 && ml > .3) { if (b.onGround) b.vel.y = PHYS.jump; ai.path = []; } ai.lastPos.copy(b.pos); ai.stuck = 0; }
  b.avatar.group.rotation.y = b.yaw + Math.PI;
}
