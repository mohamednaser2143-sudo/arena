// Shooting, damage, deaths, rockets, grenades and all the bullet effects.
import { structBlast } from './structs.js';
import { THREE, mat, burst } from './engine.js';
import { G } from './state.js';
import { WEAPONS, TEAMS, BOT_DIFF } from './config.js';
import { rayWorld, lineOfSight, smokes, fits } from './world.js';
import { sfx, gunSound } from './audio.js';
import { popNumber } from './ui.js';

const D2R = Math.PI / 180;
const isEnemy = (a, b) => a !== b && b.alive && (a.team === 'ffa' || a.team !== b.team) && performance.now() > b.invulnUntil;

// ---------- ray vs hit boxes ----------
function rayBox(o, d, min, max, maxT) {
  let t0 = 0, t1 = maxT;
  for (const k of ['x', 'y', 'z']) {
    if (Math.abs(d[k]) < 1e-9) { if (o[k] < min[k] || o[k] > max[k]) return null; continue; }
    let a = (min[k] - o[k]) / d[k], b = (max[k] - o[k]) / d[k]; if (a > b) { const t = a; a = b; b = t; }
    if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return null;
  }
  return t0;
}
// Closest thing a ray hits: {t, point, ent, part, normal}
export function traceShot(shooter, o, d, maxT) {
  const w = rayWorld(o, d, maxT);
  let best = w ? { t: w.t, point: w.point, normal: w.normal, box: w.box } : { t: maxT, point: o.clone().addScaledVector(d, maxT) };
  for (const e of G.entities.values()) {
    // (alive, not 'visible': your own body is hidden in first person but you can still be shot!)
    if (!isEnemy(shooter, e) || !e.alive) continue;
    for (const hb of e.hitboxes()) {
      const t = rayBox(o, d, hb.min, hb.max, best.t);
      if (t != null && t < best.t) best = { t, point: o.clone().addScaledVector(d, t), ent: e, part: hb.part };
    }
  }
  return best;
}

// ---------- spread ----------
export function currentSpread(e, s) {
  let sp = e.ads ? s.ads : s.spread;
  const moving = Math.hypot(e.vel.x, e.vel.z) > 3;
  if (moving) sp *= e.ads ? 1.6 : 1.35;
  if (!e.onGround) sp *= 1.8;
  if (e.crouch && !moving) sp *= .7;
  return sp + (e.bloom || 0);
}
function jitter(d, deg) {
  if (deg <= 0) return d.clone();
  const r = Math.tan(deg * D2R) * Math.sqrt(Math.random()), a = Math.random() * Math.PI * 2;
  const up = Math.abs(d.y) > .95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(d, up).normalize(), u = new THREE.Vector3().crossVectors(right, d).normalize();
  return d.clone().addScaledVector(right, Math.cos(a) * r).addScaledVector(u, Math.sin(a) * r).normalize();
}

// ---------- firing ----------
// Returns true if a shot happened. dir = aim direction (normalised). Works for players and bots.
export function tryFire(e, dir, now = performance.now(), trigger = true) {
  const id = e.weaponId(), s = e.stats_(id), ws = e.wstate(id);
  if (!s || s.melee || s.utility) return false;
  if (ws.reloadEnd > now) return false;
  if (ws.mag <= 0) { if (trigger && now - ws.lastShot > 250) { if (e.kind === 'local') sfx.empty(); ws.lastShot = now; startReload(e); } return false; }
  const gap = 60000 / s.rpm / (e.boostUntil > now ? 1.3 : 1); // overdrive: +30% fire rate
  if (s.burst) {
    if (ws.burst > 0) { if (now - ws.lastShot < gap) return false; }
    else { if (!trigger || now < ws.nextBurst) return false; ws.burst = s.burst; }
  } else if (now - ws.lastShot < gap) return false;
  if (s.spinUp) { ws.spin = Math.min(1, ws.spin + .08); if (ws.spin < 1) { if (e.kind === 'local' && Math.random() < .2) sfx.spin(); return false; } }
  ws.lastShot = now; ws.mag--;
  if (s.burst) { ws.burst--; if (ws.burst <= 0) { ws.burst = 0; ws.nextBurst = now + s.burstDelay * 1000; } }
  const eye = e.eye();
  const spread = currentSpread(e, s);
  e.bloom = Math.min(s.spread * 1.5, (e.bloom || 0) + (e.ads ? .12 : .35) * (s.recoil || 1));
  const shots = [];
  if (s.rocket) {
    spawnRocket(e, eye.clone().addScaledVector(dir, 2), jitter(dir, spread));
  } else {
    const n = s.pellets || 1;
    const hits = new Map();
    for (let i = 0; i < n; i++) {
      const d = jitter(dir, spread);
      const h = traceShot(e, eye, d, Math.min(1200, s.range * 4));
      shots.push(h.point);
      if (h.ent) {
        const fall = h.t <= s.range ? 1 : Math.max(.35, 1 - (h.t - s.range) / (s.range * 1.5));
        const hs = h.part === 'head';
        let dmg = s.dmg * fall * (hs ? s.hs : 1);
        const W0 = WEAPONS[id];
        if (W0?.hsKill && hs) dmg = Math.max(dmg, 150);          // sniper headshot = always a kill (any level, any range)
        if (W0?.bodyCap && !hs) dmg = Math.min(dmg, W0.bodyCap);   // ...but a body shot never one-shots, even fully upgraded
        const prev = hits.get(h.ent) || { dmg: 0, hs: false, point: h.point };
        prev.dmg += dmg; prev.hs ||= hs; hits.set(h.ent, prev);
      } else if (h.normal) { impact(h.point, h.normal); if (h.box?.kind === 'target' && e.kind === 'local') G.onTargetHit?.(h.box); if (h.box?.kind === 'build' && e.kind !== 'remote') G.onBuildHit?.(h.box, s.dmg * (h.t <= s.range ? 1 : .5)); }
    }
    const bm = e.kind === 'bot' ? (BOT_DIFF[e.ai?.diff]?.dmg ?? 1) : 1; // bots on easier difficulties hit softer
    for (const [ent, hv] of hits) dealDamage(ent, hv.dmg * bm, { id: e.id, name: e.name, team: e.team, weapon: id, hs: hv.hs, x: e.pos.x, y: e.pos.y, z: e.pos.z, kb: s.pellets ? .6 : .15 }, hv.point);
  }
  // visuals + sound
  shotFx(e, id, s, shots);
  if (e.kind !== 'remote') e.shotQueue.push([id, ...shots.slice(0, 3).map(p => [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)])]);
  if (e.kind === 'local') G.onRecoil?.(s);
  if (ws.mag <= 0 && e.kind !== 'local') startReload(e);
  return true;
}

export function startReload(e) {
  const id = e.weaponId(), s = e.stats_(id), ws = e.wstate(id), now = performance.now();
  if (!s || s.melee || s.utility || ws.reloadEnd > now || ws.mag >= s.mag) return false;
  ws.reloadEnd = now + s.reload * 1000 * (e.boostUntil > now ? .7 : 1); ws.reloadId = id;
  if (e.kind === 'local') sfx.reload();
  return true;
}
// call every frame: finishes reloads
export function updateWeapons(e, dt) {
  const now = performance.now();
  for (const [id, ws] of Object.entries(e.ws)) if (ws.reloadEnd && now >= ws.reloadEnd) { ws.reloadEnd = 0; ws.mag = e.stats_(id).mag; }
  e.bloom = Math.max(0, (e.bloom || 0) - dt * 6);
  const ws = e.ws[e.weaponId()]; if (ws && ws.spin && !e.firing) ws.spin = Math.max(0, ws.spin - dt * 1.5);
}

// ---------- melee ----------
export function tryMelee(e, dir) {
  const id = e.weaponId(), W = WEAPONS[id], ws = e.wstate(id), now = performance.now();
  if (!W?.melee || now - ws.lastShot < 60000 / W.rpm) return false;
  ws.lastShot = now; e.avatar.swing(); sfx.knife();
  const eye = e.eye(); let best = null, bd = W.reach;
  for (const o of G.entities.values()) {
    if (!isEnemy(e, o)) continue;
    const c = o.pos.clone(); c.y += 2.6; const d = c.clone().sub(eye); const dist = d.length();
    if (dist > bd + 1) continue;
    d.normalize(); if (d.dot(dir) < .55) continue;
    if (!lineOfSight(eye, c)) continue;
    best = o; bd = dist;
  }
  if (e.kind !== 'remote') e.shotQueue.push([id]);
  if (!best) {
    // swung at the world: damage a build, or harvest wood with the pickaxe (Battle Royale)
    if (e.kind !== 'remote') { const h = rayWorld(eye, dir, W.reach); if (h) { burst(h.point, 0xc8a070, 5, 5, .3); if (h.box.kind === 'build') G.onBuildHit?.(h.box, W.dmg * 2.5); else if (id === 'pickaxe') G.onHarvest?.(e, h.box, h.point); } }
    return true;
  }
  // backstab: hitting someone who faces away does double
  const theirLook = best.lookDir(); theirLook.y = 0; theirLook.normalize();
  const toThem = best.pos.clone().sub(e.pos); toThem.y = 0; toThem.normalize();
  const back = theirLook.dot(toThem) > .5;
  dealDamage(best, W.dmg * (back ? 2 : 1), { id: e.id, name: e.name, team: e.team, weapon: id, hs: back, melee: true, x: e.pos.x, y: e.pos.y, z: e.pos.z, kb: W.kb || .5 }, best.pos.clone().add(new THREE.Vector3(0, 3, 0)));
  return true;
}

// ---------- damage ----------
export function dealDamage(v, dmg, src, point) {
  if (!v.alive) return;
  if (src.id === G.local?.id) {
    if (G.match) G.match.damage += Math.min(dmg, v.hp);
    // hit feedback for the shooter
    if (src.hs) sfx.headshot(); else sfx.hitmark();
    G.onHitMarker?.(src.hs, v.hp - dmg <= 0);
    popNumber(point || v.pos, String(Math.round(dmg)), src.hs ? '#ffd34e' : '#ffffff');
  }
  burst(point || v.pos.clone().add(new THREE.Vector3(0, 3, 0)), 0xd62a2a, 6, 6, .4);
  if (v.kind === 'local' || v.kind === 'bot' || v.kind === 'dummy') applyHit(v, dmg, src);
  else G.match?.send?.('hit', { v: v.id, dmg: Math.round(dmg * 10) / 10, src });
}

export function applyHit(v, dmg, src) {
  const m = G.match; if (!v.alive || (m && m.over) || (m && m.frozen)) return;
  const now = performance.now(); if (now < v.invulnUntil) return;
  if (src.id !== v.id && src.team === v.team && v.team !== 'ffa') return;
  if (src.id === v.id) dmg *= .35; // own rocket
  // Battle Royale armor soaks damage first (the storm goes straight through)
  if (v.armor > 0 && !src.storm) { const soak = Math.min(v.armor, dmg); v.armor -= soak; dmg -= soak; if (v.kind === 'local' && soak > 0 && v.armor <= 0) G.onArmorBreak?.(); }
  v.hp = Math.max(0, v.hp - dmg); v.lastHurt = now;
  if (src.id !== v.id) v.lastHit = { ...src, at: now };
  if (src.kb) { const d = new THREE.Vector3(v.pos.x - src.x, 0, v.pos.z - src.z); if (d.lengthSq() > .01) { d.normalize(); v.kb.x += d.x * 14 * src.kb; v.kb.z += d.z * 14 * src.kb; if (src.kb > 1) v.vel.y = Math.max(v.vel.y, 10 * src.kb); } }
  v.avatar.flash();
  if (v.kind === 'local') { sfx.hurt(); G.onLocalHurt?.(src); }
  if (v.hp <= 0) killEntity(v, src);
}

// Death of something we simulate. Broadcasts the kill so everyone tallies it the same way.
export function killEntity(v, src) {
  if (v.dead) return;
  v.dead = true; v.hp = 0; v.setVisible?.(false); v.avatar.group.visible = false;
  v.vel.set(0, 0, 0); v.kb.set(0, 0, 0);
  const k = src && src.id !== v.id ? src : (v.lastHit && performance.now() - v.lastHit.at < 6000 ? v.lastHit : null);
  const ev = { victim: v.id, victimName: v.name, victimTeam: v.team, killer: k?.id || null, killerName: k?.name || null, killerTeam: k?.team || null, weapon: k?.weapon || src?.weapon || null, hs: !!k?.hs, melee: !!k?.melee, at: [v.pos.x, v.pos.y, v.pos.z].map(n => +n.toFixed(1)) };
  G.match?.onKill(ev, true);
  G.match?.send?.('kill', ev);
}

// ---------- visuals ----------
const tracers = [], holes = [];
const holeGeo = new THREE.PlaneGeometry(.35, .35), holeMat = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
function impact(point, normal) {
  burst(point, 0xffe0a0, 4, 5, .25);
  const h = new THREE.Mesh(holeGeo, holeMat); h.position.copy(point).addScaledVector(normal, .02);
  h.lookAt(point.clone().add(normal)); G.world.add(h); holes.push(h);
  if (holes.length > 140) G.world.remove(holes.shift());
}
const tracerMat = new THREE.LineBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: .9 });
export function shotFx(e, id, s, ends) {
  const W = WEAPONS[id];
  const local = e.kind === 'local';
  let from;
  if (local) from = G.vmMuzzleWorld?.() || e.eye();
  else { const m = e.avatar.heldMesh?.userData.muzzle; from = m ? m.getWorldPosition(new THREE.Vector3()) : e.eye(); }
  if (!s?.quiet) for (const p of ends) {
    const g = new THREE.BufferGeometry().setFromPoints([from, p]);
    const l = new THREE.Line(g, tracerMat.clone()); G.world.add(l); tracers.push({ l, t: 0 });
  }
  G.onMuzzle?.(e, from);
  const dist = G.local ? G.local.pos.distanceTo(e.pos) : 0;
  gunSound(s?.quiet ? 'supp' : W.model, local ? 1 : Math.max(0, 1 - dist / 260) * .9);
}
export function remoteShot(e, data) {
  const [id, ...ends] = data;
  const W = WEAPONS[id]; if (!W) return;
  if (W.melee) { e.avatar.swing(); sfx.knife(); return; }
  if (W.utility) return;
  const g = e.gearOf(id);
  const s = { quiet: g.att?.barrel === 'supp' };
  const pts = ends.map(a => new THREE.Vector3(...a));
  for (const p of pts) impactFar(p);
  shotFx(e, id, s, pts);
}
function impactFar(p) { burst(p, 0xffe0a0, 3, 4, .2); }

export function updateCombatFx(dt) {
  for (let i = tracers.length - 1; i >= 0; i--) {
    const t = tracers[i]; t.t += dt; t.l.material.opacity = Math.max(0, .9 - t.t * 14);
    if (t.t > .07) { G.world.remove(t.l); t.l.geometry.dispose(); t.l.material.dispose(); tracers.splice(i, 1); }
  }
  updateProjectiles(dt);
}
export function clearCombat() { for (const t of tracers) t.l.parent?.remove(t.l); tracers.length = 0; for (const h of holes) h.parent?.remove(h); holes.length = 0; for (const p of projs.values()) p.mesh.parent?.remove(p.mesh); projs.clear(); }

// ---------- rockets + grenades ----------
const projs = new Map(), done = new Set(); let pn = 0;
function spawnRocket(e, pos, dir, remoteId) {
  const id = remoteId || `${e.id.slice(0, 5)}r${(pn++).toString(36)}`;
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, 1.2, 8), mat(0x4a5a2a)); body.rotation.x = Math.PI / 2; g.add(body);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(.3, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffa030 })); flame.position.z = .7; g.add(flame);
  g.position.copy(pos); g.lookAt(pos.clone().add(dir)); G.world.add(g);
  projs.set(id, { id, kind: 'rocket', mesh: g, vel: dir.clone().multiplyScalar(85), owner: { id: e.id, name: e.name, team: e.team }, age: 0, sim: !remoteId });
  if (!remoteId) G.match?.send?.('proj', { id, kind: 'rocket', p: [pos.x, pos.y, pos.z], v: [dir.x, dir.y, dir.z] });
}
// slot: Battle Royale hotbar slot holding the item (normal modes use the utility slot + e.util)
export function throwUtility(e, dir, slot = null) {
  const id = e.hotbar ? e.loadout[slot || e.slot] : e.loadout.utility, W = WEAPONS[id];
  if (!W?.utility) return false;
  if (e.hotbar) { const k = slot || e.slot; if (!(e.cnt[k] > 0)) return false; if (W.utility === 'heal' && e.healUntil > performance.now()) return false; e.cnt[k]--; if (e.cnt[k] <= 0) { e.loadout[k] = null; delete e.cnt[k]; if (e.slot === k) e.slot = 'h1'; } }
  else { if (e.util <= 0) return false; e.util--; }
  if (W.utility === 'heal') { e.healUntil = performance.now() + 2000; sfx.eat(); return true; }
  const pos = e.eye().addScaledVector(dir, 1.5);
  // overdrive is a short toss (use it at your feet to launch yourself); everything else is thrown far
  const od = W.utility === 'overdrive';
  spawnGrenade(e, W.utility, pos, dir.clone().multiplyScalar(od ? 16 : 48).add(new THREE.Vector3(0, od ? 6 : 10, 0)));
  e.avatar.swing();
  return true;
}
function spawnGrenade(e, kind, pos, vel, remoteId) {
  const id = remoteId || `${e.id.slice(0, 5)}g${(pn++).toString(36)}`;
  const col = kind === 'frag' ? 0x3d5a2a : kind === 'flash' ? 0xd8dde3 : kind === 'overdrive' ? 0x18e0ff : 0x7a8088;
  const m = new THREE.Mesh(new THREE.SphereGeometry(.35, 10, 8), mat(col)); m.position.copy(pos); G.world.add(m);
  projs.set(id, { id, kind, mesh: m, vel: vel.clone(), owner: { id: e.id, name: e.name, team: e.team }, age: 0, fuse: kind === 'smoke' ? 1.2 : kind === 'overdrive' ? 1.1 : 1.8, sim: !remoteId });
  if (!remoteId) G.match?.send?.('proj', { id, kind, p: [pos.x, pos.y, pos.z], v: [vel.x, vel.y, vel.z] });
}
export function remoteProj(d, owner) {
  if (projs.has(d.id)) return;
  const e = { id: owner?.id || 'x', name: owner?.name || '', team: owner?.team || 'ffa' };
  const pos = new THREE.Vector3(...d.p), v = new THREE.Vector3(...d.v);
  if (d.kind === 'rocket') spawnRocket(e, pos, v, d.id); else spawnGrenade(e, d.kind, pos, v, d.id);
}
export function remoteBoom(d) { const p = projs.get(d.id); if (p) { p.mesh.parent?.remove(p.mesh); projs.delete(d.id); } if (!done.has(d.id)) { done.add(d.id); boomFx(d.kind, new THREE.Vector3(...d.at)); } }

function updateProjectiles(dt) {
  for (const p of [...projs.values()]) {
    p.age += dt; const m = p.mesh;
    if (p.kind === 'rocket') {
      const step = p.vel.length() * dt, dir = p.vel.clone().normalize();
      const h = traceShot(p.owner, m.position, dir, step);
      if (h.ent || h.t < step || p.age > 4) { m.position.copy(h.point); explodeAt(p, m.position.clone().addScaledVector(dir, -.4)); continue; }
      m.position.addScaledVector(dir, step);
      if (Math.random() < .6) burst(m.position.clone(), 0x999999, 1, 2, .5);
      continue;
    }
    // grenades: bounce on boxes
    p.vel.y -= 55 * dt;
    const step = p.vel.clone().multiplyScalar(dt), len = step.length();
    if (len > 0) {
      const dir = step.clone().divideScalar(len), h = rayWorld(m.position, dir, len + .35, false);
      if (h) { m.position.copy(h.point).addScaledVector(h.normal, .36); const vn = h.normal.clone().multiplyScalar(p.vel.dot(h.normal)); p.vel.sub(vn.multiplyScalar(1.6)).multiplyScalar(.55); }
      else m.position.add(step);
    }
    p.fuse -= dt;
    if (p.fuse <= 0) explodeAt(p, m.position.clone());
  }
}

function explodeAt(p, at) {
  p.mesh.parent?.remove(p.mesh); projs.delete(p.id);
  if (!p.sim) return; // remote grenades/rockets wait for the owner's 'boom' message
  done.add(p.id); boomFx(p.kind, at);
  G.match?.send?.('boom', { id: p.id, kind: p.kind, at: [at.x, at.y, at.z].map(n => +n.toFixed(2)) });
  if (p.kind === 'rocket' || p.kind === 'frag') {
    const R = p.kind === 'rocket' ? WEAPONS.rpg.splash : 13, base = p.kind === 'rocket' ? WEAPONS.rpg.dmg : WEAPONS.grenade.dmg;
    G.onBuildBlast?.(at, R, base * 1.6);
    if (G.match?.map?.br) structBlast(at, R, base * 1.6);
    for (const e of G.entities.values()) {
      if (!e.alive) continue;
      const self = e.id === p.owner.id;
      if (!self && !isEnemy({ ...p.owner, id: p.owner.id }, e)) continue;
      const c = e.pos.clone(); c.y += 2.5; const d = c.distanceTo(at); if (d > R) continue;
      if (!lineOfSight(at, c) && d > 2) continue;
      const fall = 1 - d / R * .75;
      dealDamage(e, base * fall, { ...p.owner, weapon: p.kind === 'rocket' ? 'rpg' : 'grenade', x: at.x, y: at.y - 2, z: at.z, kb: 2.4 * fall, explosion: true }, c);
    }
  }
}

function boomFx(kind, at) {
  const local = G.local;
  if (kind === 'rocket' || kind === 'frag') {
    burst(at, 0xffa030, 26, 18, .7); burst(at, 0x555555, 14, 10, 1.1); sfx.boom();
    if (local && local.pos.distanceTo(at) < 40) G.onShake?.(.8);
  } else if (kind === 'flash') {
    sfx.flash(); burst(at, 0xffffff, 20, 20, .3);
    if (local?.alive) {
      const eye = local.eye(), to = at.clone().sub(eye), d = to.length(); to.normalize();
      if (d < 60 && lineOfSight(eye, at)) { const facing = to.dot(local.lookDir()); const amt = Math.max(0, (facing + .3) / 1.3) * (1 - d / 60); if (amt > .05) G.onFlash?.(amt); }
    }
  } else if (kind === 'overdrive') {
    // shockwave: launches everyone close by and gives a short speed boost (each client handles its own player + bots)
    burst(at, 0x18e0ff, 30, 22, .6); burst(at, 0xffffff, 12, 14, .35); sfx.boom(); if (local && local.pos.distanceTo(at) < 30) G.onShake?.(.4);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1.2, 40), new THREE.MeshBasicMaterial({ color: 0x18e0ff, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.copy(at); G.world.add(ring);
    let t = 0; const grow = () => { t += .04; ring.scale.setScalar(1 + t * 9); ring.material.opacity = .9 * (1 - t); if (t < 1) requestAnimationFrame(grow); else ring.parent?.remove(ring); }; grow();
    for (const e of G.entities.values()) {
      if (!e.alive || (e.kind !== 'local' && e.kind !== 'bot')) continue;
      const c = e.pos.clone(); c.y += 2; const d = c.distanceTo(at); if (d > 13) continue;
      const k = 1 - d / 16, away = new THREE.Vector3(e.pos.x - at.x, 0, e.pos.z - at.z); if (away.lengthSq() < .01) away.set(Math.random() - .5, 0, Math.random() - .5); away.normalize();
      e.vel.y = 34 + 14 * k; e.onGround = false; e.kb.x += away.x * 30 * k; e.kb.z += away.z * 30 * k;
      e.boostUntil = performance.now() + 6000; if (e.kind === 'local') G.onBoost?.();
    }
  } else if (kind === 'smoke') {
    const g = new THREE.Group(); const mm = new THREE.MeshLambertMaterial({ color: 0xcfd3d8, transparent: true, opacity: .82, depthWrite: false });
    for (let i = 0; i < 14; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(3 + Math.random() * 2.5, 10, 8), mm); s.position.set((Math.random() - .5) * 9, Math.random() * 6, (Math.random() - .5) * 9); g.add(s); }
    g.position.copy(at); G.world.add(g);
    const until = performance.now() + 10000; smokes.push({ pos: at.clone().add(new THREE.Vector3(0, 3, 0)), r: 8, until });
    setTimeout(() => { let t = 0; const fade = () => { t += .03; mm.opacity = .82 * (1 - t); if (t < 1) requestAnimationFrame(fade); else g.parent?.remove(g); }; fade(); }, 9000);
  }
}
