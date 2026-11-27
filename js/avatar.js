import { THREE, mat, box, textSprite } from './engine.js';
import { TEAMS, COSMETICS } from './config.js';
import { buildGun } from './guns.js';

let faceTex = null;
function getFace() {
  if (faceTex) return faceTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#f5cd2f'; x.fillRect(0, 0, 64, 64);
  x.fillStyle = '#1b1b1b'; x.fillRect(19, 22, 7, 10); x.fillRect(38, 22, 7, 10);
  x.lineWidth = 4; x.strokeStyle = '#1b1b1b'; x.beginPath(); x.arc(32, 36, 13, 0.25 * Math.PI, 0.75 * Math.PI); x.stroke();
  faceTex = new THREE.CanvasTexture(c); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.magFilter = THREE.NearestFilter;
  return faceTex;
}

export class Avatar {
  constructor({ team = 'blue', name = '', shirt, pants = 0x24324a, tag = true } = {}) {
    const color = shirt ?? TEAMS[team]?.color ?? 0x888888;
    this.group = new THREE.Group();
    this.mats = [];
    const m = (c) => { const x = mat(c); this.mats.push(x); return x; };
    this.shirtMat = m(color); this.pantsMat = m(pants); this.basePants = pants;
    const skin = this.skinMat = m(0xf5cd2f);
    const g = this.body = new THREE.Group(); this.group.add(g);
    this.torso = box(2, 2, 1, this.shirtMat); this.torso.position.y = 3; g.add(this.torso);
    const faceMat = new THREE.MeshStandardMaterial({ map: getFace(), roughness: .8 }); this.mats.push(faceMat);
    this.head = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), [skin, skin, skin, skin, faceMat, skin]);
    this.head.castShadow = true; this.head.position.y = 4.6; g.add(this.head);
    const limb = (x, y, w, material) => { const p = new THREE.Group(); p.position.set(x, y, 0); const mm = box(w, 2, 1, material); mm.position.y = -1; p.add(mm); g.add(p); return p; };
    this.la = limb(-1.5, 4, 1, this.shirtMat);
    this.ra = limb(1.5, 4, 1, this.shirtMat);
    this.ll = limb(-.5, 2, 1, this.pantsMat);
    this.rl = limb(.5, 2, 1, this.pantsMat);
    // hand anchor at the end of the right arm
    this.hand = new THREE.Group(); this.hand.position.set(0, -1.9, .35); this.hand.rotation.x = Math.PI / 2.4; this.ra.add(this.hand);
    // guns are held in front of the chest; both arms point at them
    this.gunHold = new THREE.Group(); this.gunHold.position.set(.55, 3.9, .9); this.gunHold.rotation.y = Math.PI; this.body.add(this.gunHold);
    this.lookPitch = 0;
    // armor overlay
    this.armor = new THREE.Group();
    this.armorMat = m(0x9a5b34);
    const chest = box(2.14, 2.06, 1.14, this.armorMat); chest.position.y = 3;
    const sl = box(1.12, .9, 1.12, this.armorMat); sl.position.set(-1.5, 3.6, 0);
    const sr = box(1.12, .9, 1.12, this.armorMat); sr.position.set(1.5, 3.6, 0);
    const helm = box(1.32, .5, 1.32, this.armorMat); helm.position.y = 5.1;
    this.armor.add(chest, sl, sr, helm); this.armor.visible = false; g.add(this.armor);
    this.heldId = null; this.heldMesh = null; this.team = team;
    this.walk = 0; this.swingT = 1; this.flashT = 0; this.stopT = 0; this.crouch = false; this.aim = 0;
    this.outfitId = 'outfit_default'; this.applyOutfit();
    if (tag && name) this.setName(name, team);
  }
  // name tag: text in the player's name colour, background tinted with their team colour
  setName(name, team, teamBg = false) {
    if (this.tag) { this.group.remove(this.tag); this.tag.material.map.dispose(); this.tag = null; }
    if (!name) return;
    this._tagArgs = [name, team, teamBg];
    const col = this.nameColor && this.nameColor !== '#ffffff' ? this.nameColor : (teamBg ? '#ffffff' : TEAMS[team]?.css || '#fff');
    const c = TEAMS[team]?.color ?? 0x101820;
    const bg = teamBg ? `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},.55)` : 'rgba(5,10,18,.62)';
    this.tag = textSprite(name, { color: col, bg, scale: .55 });
    this.tag.position.y = 6.6; this.group.add(this.tag);
  }
  // cosmetics: { skin, name } (bed + kill effects are handled by the map/effects code)
  setLook(look) {
    if (!look) return;
    const nc = COSMETICS[look.name]?.color || null;
    if (nc !== this.nameColor) { this.nameColor = nc; if (this._tagArgs) this.setName(...this._tagArgs); }
    const ofit = COSMETICS[look.outfit]?.kind === 'outfit' ? look.outfit : 'outfit_default';
    if (ofit !== this.outfitId) { this.outfitId = ofit; this.applyOutfit(); this.skinId = null; }
    if (look.skin === this.skinId) return;
    this.skinId = look.skin;
    if (this.hat) { this.head.remove(this.hat); this.hat = null; }
    this.pantsMat.color.setHex(this.basePants);
    const h = this.hat = new THREE.Group(); this.head.add(h);
    const M = (c, o) => mat(c, o);
    switch (look.skin) {
      case 'skin_cap': { const t = box(1.3, .35, 1.3, M(0xd63a2a)); t.position.y = .75; const br = box(1.3, .1, .7, M(0xb02a1e)); br.position.set(0, .6, .9); h.add(t, br); break; }
      case 'skin_ninja': { const b = box(1.26, .22, 1.26, M(0x111111)); b.position.y = .25; const t1 = box(.15, .5, .12, M(0x111111)); t1.position.set(-.2, .05, -.7); t1.rotation.z = .4; h.add(b, t1); this.pantsMat.color.setHex(0x151515); break; }
      case 'skin_wizard': { const br = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, .12, 16), M(0x5a2a9a)); br.position.y = .65; const cone = new THREE.Mesh(new THREE.ConeGeometry(.7, 1.8, 16), M(0x6a34b8)); cone.position.y = 1.55; cone.rotation.z = .15; const star = box(.25, .25, .05, M(0xffe45c, { emissive: 0xaa8800, ei: .6 })); star.position.set(0, 1.3, .55); h.add(br, cone, star); break; }
      case 'skin_viking': { const hel = box(1.32, .55, 1.32, M(0x8a8f96, { metal: .6, rough: .4 })); hel.position.y = .55; h.add(hel); for (const sx of [-1, 1]) { const horn = new THREE.Mesh(new THREE.ConeGeometry(.18, .9, 8), M(0xf3ead2)); horn.position.set(sx * .85, .9, 0); horn.rotation.z = -sx * .9; h.add(horn); } break; }
      case 'skin_knight': { const hel = box(1.38, 1.38, 1.38, M(0xb8bec6, { metal: .7, rough: .3 })); const slit = box(.9, .12, .05, M(0x111111)); slit.position.set(0, .1, .7); const plume = box(.15, .6, .9, M(0xd63a2a)); plume.position.set(0, .95, -.1); h.add(hel, slit, plume); break; }
      case 'skin_robot': { const hel = box(1.3, 1.3, 1.3, M(0x9aa1ab, { metal: .8, rough: .25 })); const visor = box(1, .3, .05, M(0x38e0ff, { emissive: 0x18b0d0, ei: 1 })); visor.position.set(0, .1, .66); const ant = box(.08, .6, .08, M(0x555555)); ant.position.y = .95; const tip = box(.2, .2, .2, M(0xff5252, { emissive: 0xaa0000, ei: 1 })); tip.position.y = 1.3; h.add(hel, visor, ant, tip); break; }
      case 'skin_crown': { const gold = M(0xffcc33, { metal: .9, rough: .2, emissive: 0x6a4a00, ei: .4 }); const ring = box(1.3, .35, 1.3, gold); ring.position.y = .78; h.add(ring); for (const [x, z] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5], [0, .55], [0, -.55]]) { const sp = box(.22, .4, .22, gold); sp.position.set(x, 1.1, z); h.add(sp); } const gem = box(.2, .2, .06, M(0xff2a6a, { emissive: 0xaa0033, ei: .8 })); gem.position.set(0, .8, .67); h.add(gem); break; }
      case 'skin_beanie': { const b = box(1.32, .55, 1.32, M(0x3a8bd5)); b.position.y = .55; const cuff = box(1.36, .22, 1.36, M(0xffffff)); cuff.position.y = .32; const pom = new THREE.Mesh(new THREE.SphereGeometry(.24, 10, 8), M(0xffffff)); pom.position.y = 1.0; h.add(b, cuff, pom); break; }
      case 'skin_cowboy': { const brn = M(0x8a5a2e); const br = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, .1, 18), brn); br.position.y = .62; const top = box(.95, .55, .95, brn); top.position.y = .95; const band = box(.98, .14, .98, M(0x2a1a10)); band.position.y = .74; h.add(br, top, band); break; }
      case 'skin_antlers': { const bm = M(0x8a6a44); for (const sx of [-1, 1]) { const a = box(.12, .8, .12, bm); a.position.set(sx * .45, 1, 0); a.rotation.z = -sx * .35; const b2 = box(.1, .45, .1, bm); b2.position.set(sx * .7, 1.25, .1); b2.rotation.z = -sx * .9; const c2 = box(.1, .4, .1, bm); c2.position.set(sx * .35, 1.35, -.05); c2.rotation.z = sx * .3; h.add(a, b2, c2); } break; }
      case 'skin_tophat': { const bl = M(0x151518); const br = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .1, 18), bl); br.position.y = .62; const top = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 1.2, 18), bl); top.position.y = 1.25; const band = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .2, 18), M(0xb01822)); band.position.y = .78; h.add(br, top, band); break; }
      case 'skin_headphones': { const band = box(1.5, .16, .3, M(0x222228)); band.position.y = .7; h.add(band); for (const sx of [-1, 1]) { const cup = box(.3, .6, .6, M(0xff3d8a, { emissive: 0x80104a, ei: .5 })); cup.position.set(sx * .72, .1, 0); h.add(cup); } break; }
      case 'skin_flame': { const fm = (c, e) => new THREE.MeshBasicMaterial({ color: c }); const ring = box(1.3, .3, 1.3, M(0x2a1410, { metal: .6 })); ring.position.y = .75; h.add(ring); const flames = []; for (const [x, z] of [[-.45, -.45], [.45, -.45], [-.45, .45], [.45, .45], [0, 0]]) { const f = new THREE.Mesh(new THREE.ConeGeometry(.22, .8, 6), fm(0xff7a1a)); f.position.set(x, 1.25, z); const f2 = new THREE.Mesh(new THREE.ConeGeometry(.12, .5, 6), fm(0xffe14a)); f2.position.set(x, 1.15, z); h.add(f, f2); flames.push(f, f2); } h.userData.flames = flames; break; }
      case 'skin_halo': { const t = new THREE.Mesh(new THREE.TorusGeometry(.6, .08, 8, 24), new THREE.MeshBasicMaterial({ color: 0xfff2a0 })); t.rotation.x = Math.PI / 2; t.position.y = 1.1; h.add(t); h.userData.halo = t; break; }
    }
  }
  // emotes: wave, cheer, sit, bow, laugh, dance, flex, spin
  playEmote(id) { this.emoteId = id; this.emoteT = 0; }
  stopEmote() { this.emoteId = null; this.body.position.set(0, 0, 0); this.body.rotation.set(0, 0, 0); for (const l of [this.la, this.ra, this.ll, this.rl, this.torso, this.head]) l.rotation.set(0, 0, 0); }
  setTeam(team) { this.team = team; this.applyShirt(); }
  // shirt = outfit colour, except in team modes where it shows the team (so you can tell who's who)
  applyShirt() {
    const o = COSMETICS[this.outfitId];
    const teamCol = (this.team === 'red' || this.team === 'blue') ? TEAMS[this.team].color : null;
    this.shirtMat.color.setHex(teamCol ?? o?.shirt ?? TEAMS[this.team]?.color ?? 0x3a7bd5);
  }
  applyOutfit() {
    const o = COSMETICS[this.outfitId] || COSMETICS.outfit_default;
    this.basePants = o.pants; this.pantsMat.color.setHex(o.pants); this.skinMat.color.setHex(o.skin);
    for (const mm of [this.shirtMat, this.pantsMat, this.skinMat]) if ('metalness' in mm) { mm.metalness = o.metal ? .65 : 0; mm.roughness = o.metal ? .35 : .8; }
    this.applyShirt();
    if (this.outfitExtra) { this.body.remove(this.outfitExtra); this.outfitExtra = null; }
    const x = this.outfitExtra = new THREE.Group(); this.body.add(x);
    const ex = o.ex ?? 0xffffff, M = (c, op) => mat(c, op);
    switch (o.extra) {
      case 'vest': { const v = box(2.16, 1.6, 1.16, M(ex)); v.position.y = 3.15; const pm = M(0x2a2a2a); for (const px of [-.45, .45]) { const pk = box(.5, .45, .08, pm); pk.position.set(px, 2.9, .6); x.add(pk); } x.add(v); break; }
      case 'scarf': { const sc = box(1.4, .4, 1.4, M(ex)); sc.position.y = 4.05; const tail = box(.35, .9, .1, M(ex)); tail.position.set(.4, 3.5, -.6); x.add(sc, tail); break; }
      case 'sash': { const b = box(2.3, .3, 1.12, M(ex)); b.position.y = 3; b.rotation.z = .6; const belt = box(2.08, .25, 1.08, M(ex)); belt.position.y = 2.15; x.add(b, belt); break; }
      case 'tie': { const sh = box(.7, 1.6, .05, M(ex)); sh.position.set(0, 3.15, .52); const t = box(.22, 1.2, .07, M(0xc0283c)); t.position.set(0, 3.15, .56); x.add(sh, t); break; }
      case 'torn': { for (const [px, py] of [[-.5, 2.4], [.6, 3.4], [0, 2.9]]) { const r = box(.5, .35, .06, M(ex)); r.position.set(px, py, .52); r.rotation.z = Math.random(); x.add(r); } break; }
      case 'neon': { const nm = M(ex, { emissive: ex, ei: 1.2 }); for (const px of [-.6, .6]) { const st = box(.12, 2.02, 1.04, nm); st.position.set(px, 3, 0); x.add(st); } for (const px of [-.5, .5]) { const lg = box(1.02, .12, 1.02, nm); lg.position.set(px, 1.2, 0); x.add(lg); } break; }
      case 'core': { const c = box(.6, .6, .1, M(ex, { emissive: ex, ei: 1.4 })); c.position.set(0, 3.3, .53); const pl = box(2.2, .5, 1.2, M(0x6f7680, { metal: .7, rough: .3 })); pl.position.y = 3.85; x.add(c, pl); break; }
      case 'pack': { const p = box(1.6, 1.8, .7, M(ex)); p.position.set(0, 3.1, -.85); const roll = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, 1.7, 10), M(0x3a5a2a)); roll.rotation.z = Math.PI / 2; roll.position.set(0, 4.15, -.85); const strap = M(0x2a2a2a); for (const sx of [-.55, .55]) { const st = box(.18, 2, .06, strap); st.position.set(sx, 3.1, .53); x.add(st); } x.add(p, roll); break; }
      case 'plaid': { const dk = M(ex); for (const py of [2.4, 3, 3.6]) { const b = box(2.04, .14, 1.04, dk); b.position.y = py; x.add(b); } for (const px of [-.55, 0, .55]) { const b = box(.14, 2.02, 1.04, dk); b.position.set(px, 3, 0); x.add(b); } const beard = box(1, .5, .2, M(0x6a3a1a)); beard.position.set(0, 4.15, .6); x.add(beard); break; }
      case 'fur': { const fm = M(ex); for (let i = 0; i < 14; i++) { const t = box(.5, .5, .3, fm); const a = i / 14 * Math.PI * 2; t.position.set(Math.cos(a) * 1.05, 2.2 + (i % 3) * .8, Math.sin(a) * .55); t.rotation.set(Math.random(), Math.random(), Math.random()); x.add(t); } for (const sx of [-1.5, 1.5]) { const cuff = box(1.2, .6, 1.2, fm); cuff.position.set(sx, 2.25, 0); x.add(cuff); } break; }
      case 'cape': { const cp = box(1.9, 3, .1, M(ex, { metal: o.metal ? .6 : 0 })); cp.position.set(0, 2.6, -.6); cp.rotation.x = .12; const col = box(2.2, .3, 1.2, M(ex)); col.position.y = 3.95; x.add(cp, col); break; }
    }
    x.traverse(c => { if (c.isMesh) c.castShadow = true; });
  }
  setArmor(tier) {
    this.armor.visible = tier > 0;
    this.armorMat.color.setHex([0x9a5b34, 0xc9d1d8, 0x5ee8ff, 0x39ff88][tier] ?? 0x9a5b34);
  }
  // id = weapon id, camo, att = attachments
  setHeld(id, camo = 'none', att = {}) {
    const key = id + '|' + camo + '|' + JSON.stringify(att);
    if (key === this.heldKey) return;
    this.heldKey = key; this.heldId = id;
    if (this.heldMesh) this.gunHold.remove(this.heldMesh);
    this.heldMesh = id ? buildGun(id, { camo, att }) : null;
    if (this.heldMesh) { this.heldMesh.scale.setScalar(.8); this.gunHold.add(this.heldMesh); }
  }
  swing() { this.swingT = 0; }
  animateEmote(t) {
    const s = this, w = Math.sin(t * 10), b = s.body;
    b.position.set(0, 0, 0); b.rotation.set(0, 0, 0);
    for (const l of [s.la, s.ra, s.ll, s.rl]) l.rotation.set(0, 0, 0);
    s.torso.rotation.set(0, 0, 0); s.head.rotation.set(0, 0, 0);
    switch (s.emoteId) {
      case 'emote_wave': s.ra.rotation.z = 2.6 + w * .35; break;
      case 'emote_cheer': s.la.rotation.z = -2.7; s.ra.rotation.z = 2.7; b.position.y = Math.abs(Math.sin(t * 7)) * .9; break;
      case 'emote_sit': b.position.y = -1.7; s.ll.rotation.x = -1.5; s.rl.rotation.x = -1.5; s.la.rotation.x = -.4; s.ra.rotation.x = -.4; break;
      case 'emote_bow': s.torso.rotation.x = .7; s.head.rotation.x = .5; s.la.rotation.x = .3; s.ra.rotation.x = .3; break;
      case 'emote_laugh': s.torso.rotation.z = Math.sin(t * 18) * .08; s.head.rotation.x = -.35; s.la.rotation.x = -1.2; s.ra.rotation.x = -1.2; b.position.y = Math.abs(Math.sin(t * 9)) * .2; break;
      case 'emote_dance': s.la.rotation.z = -1.2 - w * .9; s.ra.rotation.z = 1.2 - w * .9; s.ll.rotation.x = Math.max(0, w) * -.8; s.rl.rotation.x = Math.max(0, -w) * -.8; b.rotation.y = Math.sin(t * 5) * .5; b.position.y = Math.abs(w) * .3; break;
      case 'emote_flex': s.la.rotation.z = -1.5; s.ra.rotation.z = 1.5; s.la.rotation.x = -1.4 * Math.min(1, t * 3); s.ra.rotation.x = -1.4 * Math.min(1, t * 3); s.torso.rotation.x = -.1; break;
      case 'emote_spin': b.rotation.y = t * 12; s.la.rotation.z = -1.5; s.ra.rotation.z = 1.5; break;
      case 'emote_salute': s.ra.rotation.x = -2.5; s.ra.rotation.z = .9; s.head.rotation.x = -.1; break;
      case 'emote_shiver': { const j = Math.sin(t * 60) * .06; b.position.x = j; s.la.rotation.x = -1.3; s.ra.rotation.x = -1.3; s.la.rotation.y = .9; s.ra.rotation.y = -.9; s.torso.rotation.x = .2; s.head.rotation.z = j * 2; break; }
      case 'emote_jacks': { const k = Math.abs(Math.sin(t * 6)); s.la.rotation.z = -k * 2.8; s.ra.rotation.z = k * 2.8; s.ll.rotation.z = -k * .5; s.rl.rotation.z = k * .5; b.position.y = k * .7; break; }
      case 'emote_robot': { const q = Math.floor(t * 4) % 4; s.la.rotation.x = [-1.5, -1.5, 0, -.7][q]; s.ra.rotation.x = [0, -1.5, -1.5, -.7][q]; s.la.rotation.z = q === 3 ? -.6 : 0; s.head.rotation.y = [.4, 0, -.4, 0][q]; b.rotation.y = [0, .25, 0, -.25][q]; break; }
      case 'emote_chicken': { s.la.rotation.z = -.5 - Math.abs(w) * .7; s.ra.rotation.z = .5 + Math.abs(w) * .7; s.la.rotation.x = .6; s.ra.rotation.x = .6; s.head.rotation.x = Math.sin(t * 14) * .3; s.ll.rotation.x = Math.max(0, w) * -.6; s.rl.rotation.x = Math.max(0, -w) * -.6; b.position.y = Math.abs(Math.sin(t * 7)) * .25; break; }
      case 'emote_pushups': { const k = (Math.sin(t * 6) + 1) / 2; b.rotation.x = 1.45; b.position.y = .55 + k * .5; b.position.z = -2; s.la.rotation.x = -1.45 - k * .2; s.ra.rotation.x = -1.45 - k * .2; break; }
      case 'emote_guitar': { s.la.rotation.x = -1.1; s.la.rotation.y = .8; s.ra.rotation.x = -.6 + Math.sin(t * 22) * .35; s.ra.rotation.y = .4; s.torso.rotation.x = -.15 + Math.sin(t * 4) * .1; s.head.rotation.x = Math.abs(Math.sin(t * 8)) * .4; b.position.y = Math.abs(Math.sin(t * 4)) * .15; break; }
      case 'emote_floss': { const f = Math.sin(t * 9); s.la.rotation.z = f * .8; s.ra.rotation.z = f * .8; s.la.rotation.x = .3 * (f > 0 ? 1 : -1); s.ra.rotation.x = -.3 * (f > 0 ? 1 : -1); b.position.x = -f * .25; b.rotation.y = f * .15; break; }
      case 'emote_backflip': { const k = (t % 1.4) / 1.4, up = Math.sin(Math.min(1, k * 1.25) * Math.PI); b.position.y = up * 3.2; b.rotation.x = -Math.min(1, k * 1.25) * Math.PI * 2; s.la.rotation.z = -2.6 * (1 - up); s.ra.rotation.z = 2.6 * (1 - up); s.ll.rotation.x = -up * 1.2; s.rl.rotation.x = -up * 1.2; break; }
      case 'emote_victory': { const k = Math.min(1, t / 1.2); b.position.y = k * 2.4 + Math.sin(t * 3) * .2; b.rotation.y = t * 2.5; s.la.rotation.z = -2.9; s.ra.rotation.z = 2.9; s.head.rotation.x = -.3; break; }
    }
  }
  setBalloons(n) {
    if (n === this.balloonN) return; this.balloonN = n;
    if (!this.balloonG) { this.balloonG = new THREE.Group(); this.balloonG.position.y = 5.2; this.group.add(this.balloonG); }
    this.balloonG.clear();
    const cols = [TEAMS[this.team]?.color ?? 0xff4466, 0xffffff, 0xffd34e];
    for (let i = 0; i < n; i++) {
      const a = (i / Math.max(1, n)) * Math.PI * 2, x = Math.cos(a) * .9, z = Math.sin(a) * .9;
      const b = new THREE.Mesh(new THREE.SphereGeometry(.85, 12, 10), mat(cols[i % 3], { rough: .25 })); b.scale.y = 1.2; b.position.set(x, 4.2, z);
      const s = box(.04, 4, .04, mat(0xeeeeee)); s.position.set(x / 2, 2, z / 2); s.rotation.z = -x * .2; s.rotation.x = z * .2; s.castShadow = false;
      this.balloonG.add(b, s);
    }
  }
  hitstop(t) { this.stopT = Math.max(this.stopT, t); }
  flash() { this.flashT = .18; }
  animate(dt, moving, airborne) {
    const s = this;
    // hit freeze: hold the pose for a few frames so hits feel heavy
    if (s.stopT > 0) { s.stopT -= dt; dt *= .1; }
    // crouch: lean forward and sink a little
    const cy = s.crouch ? -.45 : 0;
    s.torso.rotation.x += ((s.crouch ? .35 : 0) - s.torso.rotation.x) * Math.min(1, dt * 14);
    s.torso.position.y = 3 + cy; s.head.position.y = 4.6 + cy * 1.6; s.la.position.y = 4 + cy * 1.3; s.ra.position.y = 4 + cy * 1.3; s.armor.position.y = cy;
    if (moving) s.walk += dt * 11; else s.walk *= .85;
    const sw = moving ? Math.sin(s.walk) * .75 : 0;
    if (!s.heldId) s.la.rotation.x = airborne ? -.5 : sw;
    s.ll.rotation.x = airborne ? .35 : -sw;
    s.rl.rotation.x = airborne ? -.35 : sw;
    if (s.swingT < 1) {
      s.swingT = Math.min(1, s.swingT + dt * 4.5);
      const a = Math.sin(s.swingT * Math.PI);
      s.ra.rotation.x = -.4 - a * 1.6; s.ra.rotation.y = -a * .6;
    } else if (s.heldId) {
      // holding a gun: both arms forward, tilted with where the player is looking
      const p = s.lookPitch;
      s.ra.rotation.x = -1.5 - p; s.ra.rotation.y = 0; s.la.rotation.x = -1.45 - p; s.la.rotation.y = .55;
      s.gunHold.rotation.x = -p; s.gunHold.position.y = 3.9 + Math.sin(-p) * .6 + (s.crouch ? -.45 * 1.3 : 0);
    } else {
      s.ra.rotation.x = -sw; s.ra.rotation.y = 0; s.la.rotation.y = 0;
    }
    if (s.balloonG && s.balloonN) s.balloonG.rotation.y += dt * .6;
    if (s.hat?.userData.flames) { const k = performance.now() / 90; s.hat.userData.flames.forEach((f, i) => { f.scale.y = .8 + Math.sin(k + i * 1.7) * .25; }); }
    if (s.hat?.userData.halo) s.hat.userData.halo.position.y = 1.1 + Math.sin(performance.now() / 400) * .08;
    if (s.emoteId) {
      if (moving && s.emoteId !== 'emote_spin') s.stopEmote();
      else if (s.emoteId === 'emote_backflip' && s.emoteT > 2.75) s.stopEmote();
      else { s.emoteT += dt; if (s.emoteT > 2.8) s.stopEmote(); else { s.animateEmote(s.emoteT); return; } }
    }
    if (s.flashT > 0) {
      s.flashT -= dt;
      const on = s.flashT > 0;
      for (const m of s.mats) { m.emissive?.setHex(on ? 0xff2020 : 0x000000); m.emissiveIntensity = on ? .7 : 1; }
    }
  }
}
