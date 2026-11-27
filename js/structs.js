// Breakable map pieces on the Battle Royale island: house walls and roofs, trees, rocks, crates, fences.
// Hit them with the pickaxe (or blow them up) and they break — land on a roof, smash through it, loot the house.
// The island is built from the match seed, so every player has the same pieces with the same ids; hits are synced online.
import { THREE, burst } from './engine.js';
import { G } from './state.js';
import { removeBox } from './world.js';
import { sfx } from './audio.js';

let list = [];
let ZERO = null; // a matrix that shrinks an instanced tree/rock to nothing
const COL = { house: 0xd8c0a0, wood: 0xb98a52, metal: 0x9aa1ab, tree: 0x4c8a3a, rock: 0x8a8d92, crate: 0xb07a40, ice: 0xcff4ff, cactus: 0x4a9a3a, snow: 0xffffff };

export function clearStructs() { list = []; }
export const structCount = () => list.length;
export const liveStructs = () => list.filter(s => !s.dead).length;
// kind: what you get from it with the pickaxe (house / metal / tree / rock / crate), hp: how much it takes
export function addStruct(kind, hp, boxes, meshes = [], inst = []) {
  const s = { id: list.length, kind, hp, max: hp, boxes, meshes, inst, dead: false };
  for (const b of boxes) b.sid = s.id;
  list.push(s); return s;
}
export const structOf = (b) => (b && b.sid != null ? list[b.sid] : null);
function center(s) { const b = s.boxes[0]; return new THREE.Vector3((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2); }

// returns true if it broke
export function damageStruct(id, dmg, broadcast = true, at = null) {
  const s = list[id]; if (!s || s.dead) return false;
  s.hp -= dmg;
  // a little shake so you can see it taking damage
  for (const m of s.meshes) { if (!m.userData.p0) m.userData.p0 = m.position.clone(); m.position.x = m.userData.p0.x + (Math.random() - .5) * .25; m.position.z = m.userData.p0.z + (Math.random() - .5) * .25; m.updateMatrix(); setTimeout(() => { if (!s.dead) { m.position.copy(m.userData.p0); m.updateMatrix(); } }, 70); }
  if (broadcast) G.match?.send?.('build', { sh: id, hp: Math.max(0, Math.round(s.hp)) });
  if (s.hp <= 0) { destroy(s, at); return true; }
  return false;
}
function destroy(s, at) {
  if (s.dead) return; s.dead = true;
  for (const b of s.boxes) removeBox(b);
  for (const m of s.meshes) m.parent?.remove(m);
  if (s.inst.length && !ZERO) ZERO = new THREE.Matrix4().compose(new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(0, 0, 0));
  for (const [im, i] of s.inst) { im.setMatrixAt(i, ZERO); im.instanceMatrix.needsUpdate = true; }
  burst(at || center(s), COL[s.kind] ?? 0xc8a070, 14, 9, .45); sfx.crack?.();
}
// another player hit / broke a piece
export function structNet(p) {
  const s = list[p.sh]; if (!s || s.dead) return;
  s.hp = Math.min(s.hp, p.hp);
  if (s.hp <= 0) destroy(s);
}
// rockets + grenades break nearby pieces
export function structBlast(at, R, dmg) {
  const R2 = (R + 3) ** 2;
  for (const s of list) {
    if (s.dead) continue;
    const b = s.boxes[0]; if (!b) continue;
    const cx = Math.max(b.min.x, Math.min(at.x, b.max.x)), cy = Math.max(b.min.y, Math.min(at.y, b.max.y)), cz = Math.max(b.min.z, Math.min(at.z, b.max.z));
    const d2 = (cx - at.x) ** 2 + (cy - at.y) ** 2 + (cz - at.z) ** 2;
    if (d2 < R2) damageStruct(s.id, dmg * Math.max(.35, 1 - Math.sqrt(d2) / (R + 3)), true);
  }
}
