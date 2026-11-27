// Box world: every wall, floor and crate is an axis-aligned box.
// Handles collision (with step-up for stairs), ray casts for bullets, and line of sight.
import { THREE } from './engine.js';
import { G } from './state.js';
import { PHYS } from './config.js';

const boxes = [];
const grid = new Map();      // broad-phase: 16-unit cells in x/z → list of box indices
const CELL = 16;
const ck = (x, z) => x * 4096 + z;
export const smokes = [];    // {pos, r, until}

export function clearWorld() { boxes.length = 0; grid.clear(); smokes.length = 0; }
export function allBoxes() { return boxes; }

// min/max: [x,y,z]. opts: {mesh: THREE.Mesh, kind, shoot:false to let bullets pass (glass/fences)}
export function addBox(min, max, opts = {}) {
  const b = { min: new THREE.Vector3(...min), max: new THREE.Vector3(...max), kind: opts.kind || 'solid', shoot: opts.shoot !== false, walk: opts.walk !== false, mesh: opts.mesh || null, ref: opts.ref || null };
  const i = boxes.push(b) - 1; b.i = i;
  for (let x = Math.floor(b.min.x / CELL); x <= Math.floor(b.max.x / CELL); x++)
    for (let z = Math.floor(b.min.z / CELL); z <= Math.floor(b.max.z / CELL); z++) {
      const k = ck(x, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i);
    }
  return b;
}

// take a box out of the world (destroyed builds)
export function removeBox(b) {
  if (!b || b.dead) return; b.dead = true;
  for (let x = Math.floor(b.min.x / CELL); x <= Math.floor(b.max.x / CELL); x++)
    for (let z = Math.floor(b.min.z / CELL); z <= Math.floor(b.max.z / CELL); z++) {
      const l = grid.get(ck(x, z)); if (l) { const k = l.indexOf(b.i); if (k >= 0) l.splice(k, 1); }
    }
}
function near(minX, minZ, maxX, maxZ, out = new Set()) {
  for (let x = Math.floor(minX / CELL); x <= Math.floor(maxX / CELL); x++)
    for (let z = Math.floor(minZ / CELL); z <= Math.floor(maxZ / CELL); z++) {
      const l = grid.get(ck(x, z)); if (l) for (const i of l) out.add(i);
    }
  return out;
}

export function overlaps(minX, minY, minZ, maxX, maxY, maxZ) {
  for (const i of near(minX, minZ, maxX, maxZ)) {
    const b = boxes[i]; if (!b.walk) continue;
    if (maxX > b.min.x && minX < b.max.x && maxY > b.min.y && minY < b.max.y && maxZ > b.min.z && minZ < b.max.z) return b;
  }
  return null;
}
const hitAt = (p, hw, h) => overlaps(p.x - hw, p.y, p.z - hw, p.x + hw, p.y + h, p.z + hw);
export function fits(x, y, z, h = PHYS.height) { return !overlaps(x - PHYS.halfW, y, z - PHYS.halfW, x + PHYS.halfW, y + h, z + PHYS.halfW); }

// Move an entity {pos, vel, kb, onGround, height} with sliding collision and stair step-up.
// If something got built (or spawned) on top of a body, pop it out: first try standing on top, then the nearest free spot sideways.
function unstick(e, hw, h) {
  const p = e.pos, y0 = p.y, x0 = p.x, z0 = p.z;
  for (let up = .25; up <= 3.6; up += .25) { p.y = y0 + up; if (!hitAt(p, hw, h)) { e.vel.y = Math.max(0, e.vel.y); return true; } }
  p.y = y0;
  for (let r = .4; r <= 6; r += .4) for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2; p.x = x0 + Math.cos(a) * r; p.z = z0 + Math.sin(a) * r;
    if (!hitAt(p, hw, h)) return true;
    p.y = y0 + 1; if (!hitAt(p, hw, h)) return true; p.y = y0;
  }
  p.x = x0; p.z = z0; return false;
}
export function moveBody(e, dt, gravity = true) {
  const hw = PHYS.halfW, h = (e.height || PHYS.height) - .05, p = e.pos;
  if (hitAt(p, hw, h) && !unstick(e, hw, h)) { // truly wedged: let it move freely this frame so it can walk out
    if (gravity) e.vel.y = Math.max(-110, e.vel.y - PHYS.gravity * dt);
    p.x += (e.vel.x + (e.kb?.x || 0)) * dt; p.z += (e.vel.z + (e.kb?.z || 0)) * dt; p.y += Math.max(0, e.vel.y) * dt; e.onGround = true; return;
  }
  if (gravity) e.vel.y = Math.max(-110, e.vel.y - PHYS.gravity * dt);
  const vx = e.vel.x + (e.kb?.x || 0), vz = e.vel.z + (e.kb?.z || 0);
  let dx = vx * dt, dy = e.vel.y * dt, dz = vz * dt;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) / .45));
  dx /= steps; dy /= steps; dz /= steps;
  const wasGround = e.onGround; e.onGround = false; e.hitWall = false;
  const tryAxis = (axis, d) => {
    p[axis] += d;
    if (!hitAt(p, hw, h)) return true;
    // stairs: if we were on the ground, try stepping up
    if (wasGround || e.vel.y <= 0) {
      for (const up of [.3, .6, PHYS.step]) {
        p.y += up;
        if (!hitAt(p, hw, h)) { e.stepped = true; return true; }
        p.y -= up;
      }
    }
    p[axis] -= d; e.hitWall = true;
    if (e.kb) e.kb[axis] = 0;
    return false;
  };
  for (let i = 0; i < steps; i++) {
    if (dx && !tryAxis('x', dx)) dx = 0;
    if (dz && !tryAxis('z', dz)) dz = 0;
    if (dy) {
      const prev = p.y; p.y += dy;
      if (hitAt(p, hw, h)) {
        let lo = 0, hi = 1;
        for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; p.y = prev + dy * m; if (hitAt(p, hw, h)) hi = m; else lo = m; }
        p.y = prev + dy * lo;
        if (dy < 0) e.onGround = true;
        e.vel.y = 0; dy = 0;
      }
    }
  }
  if (!e.onGround && e.vel.y <= 0) { p.y -= .06; if (hitAt(p, hw, h)) e.onGround = true; p.y += .06; }
  if (e.kb) { const f = Math.exp(-(e.onGround ? 8 : 1.8) * dt); e.kb.x *= f; e.kb.z *= f; }
  return wasGround;
}

// Ray vs world. Returns {t, point, normal, box} or null.
const _n = new THREE.Vector3();
export function rayWorld(o, d, maxT, forBullets = true) {
  // gather candidate boxes along the ray in coarse steps
  const cand = new Set(); const stepLen = CELL * .7;
  for (let t = 0; t <= maxT + stepLen; t += stepLen) {
    const x = o.x + d.x * Math.min(t, maxT), z = o.z + d.z * Math.min(t, maxT);
    near(x - 1, z - 1, x + 1, z + 1, cand);
  }
  let best = null, bt = maxT;
  for (const i of cand) {
    const b = boxes[i]; if (forBullets && !b.shoot) continue;
    let tmin = 0, tmax = bt, axisHit = -1, sign = 0;
    for (let a = 0; a < 3; a++) {
      const k = a === 0 ? 'x' : a === 1 ? 'y' : 'z';
      const od = d[k], oo = o[k];
      if (Math.abs(od) < 1e-9) { if (oo < b.min[k] || oo > b.max[k]) { tmin = Infinity; break; } continue; }
      let t1 = (b.min[k] - oo) / od, t2 = (b.max[k] - oo) / od, s = -1;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
      if (t1 > tmin) { tmin = t1; axisHit = a; sign = s; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) { tmin = Infinity; break; }
    }
    if (tmin < bt && tmin >= 0 && tmin !== Infinity) {
      bt = tmin;
      _n.set(0, 0, 0); if (axisHit >= 0) _n.setComponent(axisHit, sign);
      best = { t: tmin, box: b, normal: _n.clone() };
    }
  }
  if (best) best.point = o.clone().addScaledVector(d, best.t);
  return best;
}

// Can `a` see `b`? (walls and smoke block)
export function lineOfSight(a, b) {
  const d = b.clone().sub(a); const len = d.length(); d.divideScalar(len || 1);
  if (rayWorld(a, d, len - .3)) return false;
  const now = performance.now();
  for (const s of smokes) {
    if (s.until < now) continue;
    // distance from smoke centre to the segment
    const t = Math.max(0, Math.min(len, s.pos.clone().sub(a).dot(d)));
    if (a.clone().addScaledVector(d, t).distanceTo(s.pos) < s.r) return false;
  }
  return true;
}

// Highest walkable surface under (x,z) below `fromY` (for bots + spawns)
export function groundAt(x, z, fromY = 200) {
  const h = rayWorld(new THREE.Vector3(x, fromY, z), new THREE.Vector3(0, -1, 0), fromY + 60, false);
  return h ? h.point.y : null;
}
