import { THREE } from './engine.js';
import { G } from './state.js';
import { Avatar } from './avatar.js';
import { WEAPONS, ATTACH, PHYS, upgradeMult, canAttach, MAX_WEAPON_LEVEL, SLOT_ORDER, HOTBAR } from './config.js';

// Final stats for a weapon after attachments + upgrade level.
export function weaponStats(id, att = {}, lvl = 1) {
  const W = WEAPONS[id]; if (!W) return null;
  const s = { ...W };
  lvl = Math.max(1, Math.min(MAX_WEAPON_LEVEL, Math.floor(+lvl || 1))); att = att || {};
  const u = upgradeMult(lvl);
  s.dmg = W.dmg * u.dmg; s.recoil = (W.recoil || 0) * u.recoil; s.reload = (W.reload || 0) * u.reload;
  for (const slot of ['optic', 'barrel', 'mag', 'under']) {
    const a = ATTACH[att[slot]]; if (!a || a.slot !== slot || !canAttach(id, att[slot])) continue;
    if (a.recoil) s.recoil *= a.recoil;
    if (a.range) s.range *= a.range;
    if (a.magMult) s.mag = Math.round(W.mag * a.magMult);
    if (a.reloadMult) s.reload *= a.reloadMult;
    if (a.hip) s.spread *= a.hip;
    if (a.quiet) s.quiet = true;
  }
  s.optic = att.optic && ATTACH[att.optic]?.slot === 'optic' && canAttach(id, att.optic) ? att.optic : (W.sight || 'iron');
  s.zoom = ATTACH[s.optic]?.zoom || 1.25;
  s.scope = !!ATTACH[s.optic]?.scope;
  s.lvl = lvl;
  return s;
}

// kind: 'local' (you) | 'bot' (simulated on this computer) | 'remote' (someone else's player or bot)
export class Entity {
  constructor({ id, name, team, kind }) {
    this.id = id; this.name = name; this.team = team; this.kind = kind;
    this.avatar = new Avatar({ team, name: kind === 'local' ? '' : name, shirt: team === 'ffa' ? undefined : undefined });
    this.pos = this.avatar.group.position;
    this.vel = new THREE.Vector3(); this.kb = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.onGround = false; this.height = PHYS.height;
    this.hp = 100; this.maxHp = 100; this.dead = false; this.respawnAt = 0; this.invulnUntil = 0;
    this.loadout = { primary: 'ar', secondary: 'pistol', melee: 'knife', utility: 'grenade' };
    this.gear = {};            // weapon id → { att, camo, lvl }
    this.slot = 'primary';
    this.ws = {};              // weapon id → runtime state { mag, reloadEnd, lastShot, burst, spin }
    this.util = 2;
    this.ads = false; this.crouch = false; this.sprint = false; this.slideT = 0;
    this.stats = { kills: 0, deaths: 0, hs: 0, damage: 0, streak: 0, best: 0 };
    this.gg = 0;               // gun game tier
    this.lastHit = null; this.lastHurt = 0;
    this.target = new THREE.Vector3(); this.targetYaw = 0; this.targetPitch = 0;
    this.connected = true; this.emote = null; this.shotQueue = [];
  }
  get alive() { return !this.dead; }
  weaponId() { return this.forced || this.loadout[this.slot]; }
  // Battle Royale uses a 5-slot hotbar (h1-h5) and keeps gear per slot, so two of the same gun can differ in rarity
  get slotOrder() { return this.hotbar ? HOTBAR : SLOT_ORDER; }
  gearOf(id) {
    if (this.hotbar && this.sgear) { const k = this.loadout[this.slot] === id ? this.slot : this.slotOrder.find(s => this.loadout[s] === id); if (k && this.sgear[k]) return this.sgear[k]; }
    return this.gear[id] || { att: {}, camo: 'none', lvl: 1 };
  }
  stats_(id) { const g = this.gearOf(id); return weaponStats(id, g.att, g.lvl); }
  // Ctrl dash (players and bots use the same move)
  dash(dx, dz) {
    const now = performance.now(); if (now < (this.dashReady || 0) || !this.alive || this.dropping) return false;
    const L = Math.hypot(dx, dz) || 1; this.dashDir = [dx / L, dz / L]; this.dashT = PHYS.dashTime; this.dashReady = now + PHYS.dashCooldown * 1000;
    if (this.onGround) this.vel.y = Math.max(this.vel.y, 4); // tiny hop so it glides over bumps
    return true;
  }
  updateDash(dt) {
    if (!(this.dashT > 0)) return false;
    this.dashT -= dt; const s = PHYS.dashSpeed * (this.boostUntil > performance.now() ? 1.2 : 1);
    this.vel.x = this.dashDir[0] * s; this.vel.z = this.dashDir[1] * s;
    if (this.dashT <= 0) { this.vel.x *= .35; this.vel.z *= .35; }
    return true;
  }
  wstate(id) {
    if (!this.ws[id]) { const s = this.stats_(id); this.ws[id] = { mag: s?.mag || 0, reloadEnd: 0, lastShot: 0, burst: 0, spin: 0, nextBurst: 0 }; }
    return this.ws[id];
  }
  eye() { return new THREE.Vector3(this.pos.x, this.pos.y + (this.crouch ? PHYS.crouchEye : PHYS.eye), this.pos.z); }
  lookDir() { const cp = Math.cos(this.pitch); return new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp); }
  addToWorld() { G.world.add(this.avatar.group); G.entities.set(this.id, this); }
  removeFromWorld() { this.avatar.group.parent?.remove(this.avatar.group); G.entities.delete(this.id); }
  resetAmmo() { this.ws = {}; this.util = this.utilMax(); }
  utilMax() { return WEAPONS[this.loadout.utility]?.count || 0; }
  // hit boxes in world space (head + body), used by bullets
  hitboxes() {
    const p = this.pos, h = this.crouch ? PHYS.crouchHeight : PHYS.height;
    const k = this.size || 1, headY = (this.crouch ? 2.55 : 4.0) * k;
    return [
      { part: 'head', min: new THREE.Vector3(p.x - .72 * k, p.y + headY, p.z - .72 * k), max: new THREE.Vector3(p.x + .72 * k, p.y + (h + .05) * k, p.z + .72 * k) },
      { part: 'body', min: new THREE.Vector3(p.x - 1.15 * k, p.y, p.z - .75 * k), max: new THREE.Vector3(p.x + 1.15 * k, p.y + headY, p.z + .75 * k) },
    ];
  }
}
