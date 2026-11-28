// Extra game modes (vs bots):
//  Sniper Showdown — everyone gets a sniper (8× scope) + knife. One headshot, one kill.
//  Hardpoint       — a zone that moves every 60s. Stand in it with no enemies inside to score 1 point a second.
//  Kill Confirmed  — kills drop dog tags. Grab enemy tags to score, grab your team's tags to deny them.
import { THREE, mat, burst } from './engine.js';
import { G } from './state.js';
import { nearestNode } from './maps.js';
import { sfx } from './audio.js';
import { toast } from './ui.js';

export const ZONE_R = 10, ZONE_TIME = 60;
export function setupModeEntity(m, e) {
  if (m.M.snipers) {
    e.loadout = { primary: 'sniper', secondary: 'pistol', melee: 'knife', utility: null };
    e.gear = { ...(e.gear || {}), sniper: { ...(e.gear?.sniper || {}), att: { ...(e.gear?.sniper?.att || {}), optic: 'x8' } } };
  }
}
export function initMode(m) {
  if (m.M.hardpoint) {
    const [x0, z0, x1, z1] = m.map.bounds, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) * .3, hz = (z1 - z0) * .3;
    const want = [[cx, cz], [cx - hx, cz - hz], [cx + hx, cz + hz], [cx + hx, cz - hz], [cx - hx, cz + hz]];
    m.zones = want.map(([x, z]) => { const i = nearestNode(m.map.nav, new THREE.Vector3(x, .5, z)); const n = m.map.nav[i]; return n ? new THREE.Vector3(n.x, n.y, n.z) : new THREE.Vector3(x, 0, z); });
    m.zoneIdx = 0; m.zoneT = 0; m.zoneTick = 0; m.zoneOwner = null;
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(ZONE_R, ZONE_R, 7, 40, 1, true), mat(0xffd400, { transparent: true, opacity: .16, emissive: 0xffd400, ei: .8 }));
    ring.position.y = 3.5; ring.material.depthWrite = false; ring.material.side = THREE.DoubleSide;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(ZONE_R, ZONE_R, .12, 40), mat(0xffd400, { transparent: true, opacity: .35, emissive: 0xffd400, ei: .9 }));
    base.position.y = .1; g.add(ring, base); G.world.add(g); m.zoneMesh = g; m.zoneMats = [ring.material, base.material];
    placeZone(m);
  }
  if (m.M.kc) { m.tags = new Map(); m.tagSeq = 0; }
}
function placeZone(m) { const p = m.zones[m.zoneIdx]; m.zoneMesh?.position.copy(p); }
const inZone = (m, e) => { const p = m.zones[m.zoneIdx]; return Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < ZONE_R && Math.abs(e.pos.y - p.y) < 5; };
export function zonePos(m) { return m.zones?.[m.zoneIdx] || null; }

export function updateMode(m, dt) {
  const now = performance.now();
  if (m.M.hardpoint && m.zones) {
    m.zoneT += dt;
    if (m.zoneT > ZONE_TIME) { m.zoneT = 0; m.zoneIdx = (m.zoneIdx + 1) % m.zones.length; placeZone(m); toast('🎯 The Hardpoint moved!'); sfx.medal?.(1); }
    const inside = { red: 0, blue: 0 };
    for (const e of G.entities.values()) if (e.alive && (e.team === 'red' || e.team === 'blue') && inZone(m, e)) inside[e.team]++;
    const owner = inside.red && !inside.blue ? 'red' : inside.blue && !inside.red ? 'blue' : inside.red && inside.blue ? 'contested' : null;
    m.zoneOwner = owner;
    const col = owner === 'red' ? 0xff3d5a : owner === 'blue' ? 0x3d8bff : owner === 'contested' ? 0xffffff : 0xffd400;
    for (const mt of m.zoneMats || []) { mt.color?.setHex?.(col); mt.emissive?.setHex?.(col); }
    if (m.zoneMesh) m.zoneMesh.children[0].rotation.y += dt * .6;
    m.zoneTick += dt;
    if (m.zoneTick >= 1) { m.zoneTick -= 1; if ((owner === 'red' || owner === 'blue') && m.isAuth()) { m.teamScore[owner] = (m.teamScore[owner] || 0) + 1; m.onScore?.(); } }
  }
  if (m.M.kc && m.tags) {
    for (const [id, t] of m.tags) {
      t.mesh.rotation.y += dt * 3; t.mesh.position.y = t.y + 1.4 + Math.sin(now / 250) * .3;
      if (now > t.until) { removeTag(m, id); continue; }
      for (const e of G.entities.values()) {
        if (!e.alive || (e.kind !== 'local' && e.kind !== 'bot')) continue;
        if (Math.hypot(e.pos.x - t.x, e.pos.z - t.z) < 3.2 && Math.abs(e.pos.y - t.y) < 4) { takeTag(m, id, e); break; }
      }
    }
  }
}
// ---- Kill Confirmed tags ----
export function onModeKill(m, ev) {
  if (!m.M.kc || !ev.at || !ev.victimTeam) return;
  const id = 'tag' + (++m.tagSeq), [x, y, z] = ev.at;
  const g = new THREE.Group(), col = ev.victimTeam === 'red' ? 0xff3d5a : 0x3d8bff;
  const tag = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.7, .25), mat(col, { emissive: col, ei: .8, metal: .5 }));
  const chain = new THREE.Mesh(new THREE.BoxGeometry(.2, .9, .2), mat(0xdddddd, { metal: .8 })); chain.position.y = 1.2;
  g.add(tag, chain); g.position.set(x, y + 1.4, z); G.world.add(g);
  m.tags.set(id, { x, y, z, team: ev.victimTeam, mesh: g, until: performance.now() + 30000 });
}
function removeTag(m, id) { const t = m.tags.get(id); if (!t) return; G.world.remove(t.mesh); m.tags.delete(id); }
function takeTag(m, id, e) {
  const t = m.tags.get(id); if (!t) return;
  burst(new THREE.Vector3(t.x, t.y + 1.5, t.z), t.team === 'red' ? 0xff3d5a : 0x3d8bff, 12, 8, .4);
  removeTag(m, id);
  if (t.team !== e.team) { m.teamScore[e.team] = (m.teamScore[e.team] || 0) + 1; if (e.kind === 'local') { sfx.killConfirm(); m.onMedal?.(['confirm']); } }
  else if (e.kind === 'local') { sfx.medal?.(1); m.onMedal?.(['deny']); }
  m.onScore?.();
}
export function nearestTag(m, pos, maxD = 45) {
  if (!m.tags) return null; let best = null, bd = maxD;
  for (const t of m.tags.values()) { const d = Math.hypot(t.x - pos.x, t.z - pos.z); if (d < bd) { bd = d; best = t; } }
  return best ? new THREE.Vector3(best.x, best.y, best.z) : null;
}
export function clearMode(m) {
  if (m?.zoneMesh) G.world?.remove(m.zoneMesh);
  if (m?.tags) for (const id of [...m.tags.keys()]) removeTag(m, id);
}
// top bar text for these modes
export function modeTop(m, tm) {
  if (m.M.hardpoint) {
    const left = Math.max(0, Math.ceil(ZONE_TIME - m.zoneT)), o = m.zoneOwner;
    const st = o === 'red' ? 'RED HOLDS IT' : o === 'blue' ? 'BLUE HOLDS IT' : o === 'contested' ? 'CONTESTED' : 'NOBODY';
    return `<span class="tR">${m.teamScore.red}</span><span class="tTime">${tm}<i>ZONE ${left}s · ${st}</i></span><span class="tB">${m.teamScore.blue}</span>`;
  }
  if (m.M.kc) return `<span class="tR">${m.teamScore.red}</span><span class="tTime">${tm}<i>CONFIRMED</i></span><span class="tB">${m.teamScore.blue}</span>`;
  return null;
}
