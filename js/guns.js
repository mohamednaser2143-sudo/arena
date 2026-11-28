// Blocky 3D gun models with camos and attachments. Guns point down -Z.
import { THREE, mat, tex } from './engine.js';
import { CAMOS, WEAPONS } from './config.js';

const camoCache = {};
function camoTex(kind, a, b) {
  const key = kind + a + b; if (camoCache[key]) return camoCache[key];
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const hx = (n) => '#' + n.toString(16).padStart(6, '0');
  x.fillStyle = hx(a); x.fillRect(0, 0, 64, 64);
  if (kind === 'camo') { x.fillStyle = hx(b); for (let i = 0; i < 16; i++) { x.beginPath(); x.ellipse(Math.random() * 64, Math.random() * 64, 4 + Math.random() * 9, 3 + Math.random() * 6, Math.random() * 3, 0, 7); x.fill(); } x.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 8; i++) { x.beginPath(); x.ellipse(Math.random() * 64, Math.random() * 64, 3 + Math.random() * 6, 2 + Math.random() * 4, Math.random() * 3, 0, 7); x.fill(); } }
  if (kind === 'stripes') { x.fillStyle = hx(b); for (let i = -64; i < 64; i += 12) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 5, 0); x.lineTo(i + 25, 64); x.lineTo(i + 20, 64); x.fill(); } }
  if (kind === 'scales') { for (let j = 0; j < 64; j += 8) for (let i = (j / 8) % 2 ? -4 : 0; i < 68; i += 8) { const g = x.createRadialGradient(i, j + 8, 1, i, j + 8, 8); g.addColorStop(0, hx(b)); g.addColorStop(.8, hx(a)); g.addColorStop(1, '#2a0408'); x.fillStyle = g; x.beginPath(); x.arc(i, j + 8, 6, Math.PI, 0); x.fill(); } }
  if (kind === 'lava') { x.fillStyle = '#1c0f0c'; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#ff6a1a'; x.lineWidth = 2.4; for (let i = 0; i < 9; i++) { x.beginPath(); let px = Math.random() * 64, py = Math.random() * 64; x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (Math.random() - .5) * 26; py += (Math.random() - .5) * 26; x.lineTo(px, py); } x.stroke(); } x.strokeStyle = '#ffd24a'; x.lineWidth = .8; x.stroke(); }
  if (kind === 'aurora') { const g = x.createLinearGradient(0, 0, 64, 64); g.addColorStop(0, '#0b1e3a'); g.addColorStop(.35, '#1aff9a'); g.addColorStop(.6, '#3a8bff'); g.addColorStop(.85, '#c04dff'); g.addColorStop(1, '#0b1e3a'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 14; i++) x.fillRect(Math.random() * 64 | 0, Math.random() * 64 | 0, 1, 1); }
  if (kind === 'plasma') { for (let y = 0; y < 64; y++) { const k = (Math.sin(y / 64 * Math.PI * 4) + 1) / 2; x.fillStyle = `rgb(${40 + k * 120 | 0},${20 + k * 60 | 0},${120 + k * 135 | 0})`; x.fillRect(0, y, 64, 1); } x.fillStyle = 'rgba(180,240,255,.85)'; for (let i = 0; i < 5; i++) { x.beginPath(); let px = 0, py = Math.random() * 64; x.moveTo(px, py); while (px < 64) { px += 6; py += (Math.random() - .5) * 10; x.lineTo(px, py); } x.lineWidth = 1.2; x.strokeStyle = 'rgba(160,230,255,.8)'; x.stroke(); } }
  if (kind === 'cyber') { x.fillStyle = '#12061c'; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#ff2ad4'; x.lineWidth = 1.4; for (let i = 0; i < 64; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 64); x.stroke(); } x.strokeStyle = '#3ee8ff'; for (let j = 4; j < 64; j += 16) { x.beginPath(); x.moveTo(0, j); x.lineTo(64, j); x.stroke(); } x.fillStyle = '#fff'; for (let i = 0; i < 8; i++) x.fillRect((Math.random() * 8 | 0) * 8 - 1, Math.random() * 64, 3, 3); }
  if (kind === 'smoke') { x.fillStyle = '#0a0612'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 26; i++) { const r = 4 + Math.random() * 12; const g = x.createRadialGradient(0, 0, 0, 0, 0, r); x.save(); x.translate(Math.random() * 64, Math.random() * 64); g.addColorStop(0, 'rgba(150,80,255,.55)'); g.addColorStop(1, 'rgba(40,10,80,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.restore(); } }
  if (kind === 'solar') { const g = x.createRadialGradient(32, 32, 2, 32, 32, 40); g.addColorStop(0, '#fff6c0'); g.addColorStop(.35, '#ffb020'); g.addColorStop(.7, '#ff5a0a'); g.addColorStop(1, '#3a0a02'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); x.strokeStyle = 'rgba(255,240,180,.5)'; for (let a = 0; a < 12; a++) { x.beginPath(); x.moveTo(32, 32); x.lineTo(32 + Math.cos(a / 12 * 6.28) * 40, 32 + Math.sin(a / 12 * 6.28) * 40); x.stroke(); } }
  if (kind === 'prism') { for (let i = -64; i < 128; i += 8) { x.fillStyle = (i / 8) % 2 ? '#ffffff' : '#d8d8d8'; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 8, 0); x.lineTo(i + 72, 64); x.lineTo(i + 64, 64); x.fill(); } }
  if (kind === 'code') { x.fillStyle = '#020a04'; x.fillRect(0, 0, 64, 64); for (let cx = 0; cx < 64; cx += 6) { const len = 4 + Math.random() * 7 | 0, y0 = Math.random() * 64 | 0; for (let k = 0; k < len; k++) { x.fillStyle = k === len - 1 ? '#d8ffe0' : `rgba(40,255,110,${.25 + k / len * .7})`; x.fillRect(cx + 1, (y0 + k * 6) % 64, 4, 4); } } }
  if (kind === 'circuit') { x.fillStyle = '#0a0e1e'; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#3ad8ff'; x.lineWidth = 1.5; for (let i = 0; i < 9; i++) { x.beginPath(); let px = Math.random() * 64 | 0, py = Math.random() * 64 | 0; x.moveTo(px, py); for (let k = 0; k < 3; k++) { if (k % 2) px += (Math.random() - .5) * 40; else py += (Math.random() - .5) * 40; x.lineTo(px, py); } x.stroke(); x.fillStyle = '#bff4ff'; x.fillRect(px - 1.5, py - 1.5, 3, 3); } }
  if (kind === 'bio') { x.fillStyle = '#0c2a06'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 22; i++) { const r = 2 + Math.random() * 6, px = Math.random() * 64, py = Math.random() * 64; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, '#e8ffb0'); g.addColorStop(.5, '#6aff2a'); g.addColorStop(1, 'rgba(40,120,10,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); } }
  if (kind === 'hexgrid') { x.fillStyle = '#12061e'; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#ff2ad4'; x.lineWidth = 1.4; for (let r = 0; r < 6; r++) for (let q = 0; q < 6; q++) { const cx = q * 12 + (r % 2) * 6, cy = r * 11; x.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; x.lineTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6); } x.closePath(); x.stroke(); } x.fillStyle = '#3ee8ff'; for (let i = 0; i < 8; i++) x.fillRect(Math.random() * 64 | 0, Math.random() * 64 | 0, 3, 3); }
  if (kind === 'ice') { const g = x.createLinearGradient(0, 0, 64, 64); g.addColorStop(0, '#dff6ff'); g.addColorStop(1, '#5ab8e8'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 1; for (let i = 0; i < 12; i++) { const px = Math.random() * 64, py = Math.random() * 64, L = 4 + Math.random() * 10; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; x.beginPath(); x.moveTo(px - Math.cos(a) * L, py - Math.sin(a) * L); x.lineTo(px + Math.cos(a) * L, py + Math.sin(a) * L); x.stroke(); } } }
  if (kind === 'scales2') { x.fillStyle = '#5a3a00'; x.fillRect(0, 0, 64, 64); for (let j = 0; j < 64; j += 8) for (let i = (j / 8) % 2 ? -4 : 0; i < 68; i += 8) { const g = x.createRadialGradient(i, j + 8, 1, i, j + 8, 8); g.addColorStop(0, '#fff2a8'); g.addColorStop(.7, '#e8b020'); g.addColorStop(1, '#4a2a00'); x.fillStyle = g; x.beginPath(); x.arc(i, j + 8, 6, Math.PI, 0); x.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (camoCache[key] = t);
}
// ---------- animated skins: one shared material per skin, moved every frame by tickCamos() ----------
const animMats = new Map();
export function tickCamos(dt) {
  if (!animMats.size) return;
  const t = performance.now() / 1000;
  for (const [id, m] of animMats) {
    const A = CAMOS[id]?.anim, map = m.map;
    if (A === 'flow' && map?.offset) { map.offset.y = (map.offset.y + dt * .35) % 1; m.emissiveIntensity = .9 + Math.sin(t * 3) * .35; }
    else if (A === 'lava' && map?.offset) { map.offset.x = (map.offset.x + dt * .08) % 1; map.offset.y = (map.offset.y + dt * .05) % 1; m.emissiveIntensity = 1 + Math.sin(t * 7) * .25 + Math.sin(t * 13) * .15; }
    else if (A === 'rainbow') { m.color?.setHSL?.((t * .18) % 1, .85, .58); m.emissive?.setHSL?.((t * .18) % 1, .9, .3); }
    else if (A === 'rain' && map?.offset) { map.offset.y = (map.offset.y + dt * .6) % 1; }
    else if (A === 'pulse') { m.emissiveIntensity = Math.random() < .08 ? 2.4 : .55 + Math.sin(t * 9) * .2; if (map?.offset) map.offset.x = (map.offset.x + dt * .05) % 1; }
    else if (A === 'shimmer') { if (map?.offset) map.offset.x = (map.offset.x + dt * .03) % 1; m.emissiveIntensity = .35 + Math.pow(Math.max(0, Math.sin(t * 2.2)), 8) * 1.6; }
    else if (A === 'scan' && map?.offset) { map.offset.x = (map.offset.x + dt * .5) % 1; m.emissiveIntensity = .8 + Math.sin(t * 4) * .35; }
    else if (A === 'shimmer' && map?.offset) { map.offset.x = (map.offset.x + dt * .03) % 1; map.offset.y = (map.offset.y + dt * .02) % 1; m.emissiveIntensity = .35 + Math.abs(Math.sin(t * 1.7)) * .7; }
    else if (A === 'bubble' && map?.offset) { map.offset.y = (map.offset.y - dt * .3 + 1) % 1; m.emissiveIntensity = .7 + Math.sin(t * 5) * .3; }
    else if (A === 'shine' && map?.offset) { map.offset.x = (map.offset.x + dt * .45) % 1; map.offset.y = map.offset.x; }
    else if (A === 'smoke' && map?.offset) { map.offset.x = (map.offset.x + dt * .07) % 1; map.offset.y = (map.offset.y + dt * .05) % 1; m.emissiveIntensity = .6 + Math.sin(t * 1.3) * .35; }
    else if (A === 'drift' && map?.offset) { map.offset.x = (map.offset.x + dt * .04) % 1; m.emissive?.setHSL?.(.7 + Math.sin(t * .6) * .12, .8, .3); }
  }
}
function animCamo(id, C) {
  if (animMats.has(id)) return animMats.get(id);
  const base = C.tex === 'lava' ? camoTex('lava', 0x1c0f0c, 0) : C.tex === 'stars' ? tex('stars') : camoTex(C.tex, 0, 0);
  if (id === 'hellfire') { const m = mat(0xffffff, { map: base.clone(), emissive: 0xff1a00, emissiveMap: base, ei: 1.4, rough: .5 }); animMats.set(id, m); return m; }
  const map = base.clone(); map.needsUpdate = true; if (map.repeat?.set) map.repeat.set(1, 1);
  const o = { map, rough: .3, metal: .35 };
  if (C.anim === 'flow') Object.assign(o, { emissive: C.glow ?? 0x6a3aff, emissiveMap: map, ei: 1 });
  if (C.anim === 'shimmer') Object.assign(o, { emissive: C.glow ?? 0x8fe8ff, emissiveMap: map, ei: .5, metal: .5, rough: .15 });
  if (C.anim === 'lava') Object.assign(o, { emissive: 0xff4a0a, emissiveMap: map, ei: 1.1, rough: .6 });
  if (C.anim === 'rainbow') Object.assign(o, { emissive: 0x442200, ei: .6, metal: .6, rough: .2 });
  if (C.anim === 'rain') Object.assign(o, { emissive: C.glow ?? 0x2aff6a, emissiveMap: map, ei: 1 });
  if (C.anim === 'pulse') Object.assign(o, { emissive: 0x3ad8ff, emissiveMap: map, ei: .7 });
  if (C.anim === 'drift') Object.assign(o, { emissive: C.glow ?? 0x5a2aff, ei: .5 });
  const m = mat(0xffffff, o); animMats.set(id, m); return m;
}
export function camoMaterial(id) {
  const C = CAMOS[id] || CAMOS.none;
  if (C.anim) return animCamo(id, C);
  if (C.tex === 'camo' || C.tex === 'stripes') return mat(0xffffff, { map: camoTex(C.tex, C.a, C.b), rough: .7 });
  if (C.tex === 'scales') return mat(0xffffff, { map: camoTex('scales', C.a, C.b), metal: .45, rough: .35 });
  if (C.tex === 'lava') return mat(0xffffff, { map: camoTex('lava', 0x1c0f0c, 0), emissive: 0xff4a0a, emissiveMap: camoTex('lava', 0x1c0f0c, 0), ei: 1.1, rough: .6 });
  if (C.tex === 'aurora') return mat(0xffffff, { map: camoTex('aurora', 0, 0), emissive: 0x1a5a6a, ei: .5, rough: .25, metal: .3 });
  if (C.tex === 'stars') return mat(0xffffff, { map: tex('stars'), emissive: 0x2a1a6a, ei: .5, rough: .3 });
  return mat(C.color, { metal: C.metal ?? .3, rough: C.rough ?? .55, emissive: C.emissive ?? 0, ei: C.emissive ? .6 : 1 });
}

const B = (w, h, d, m, x = 0, y = 0, z = 0) => { const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); g.position.set(x, y, z); g.castShadow = true; return g; };
const C = (r, len, m, x = 0, y = 0, z = 0, seg = 10) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m); g.rotation.x = Math.PI / 2; g.position.set(x, y, z); g.castShadow = true; return g; };

// Returns a THREE.Group with userData { muzzle: Object3D, sightY, sightZ, len }
export function buildGun(id, { camo = 'none', att = {} } = {}) {
  const W = WEAPONS[id], g = new THREE.Group();
  const body = camoMaterial(camo), dark = mat(0x1a1d22, { metal: .5, rough: .5 }), wood = mat(0x7a4b2a, { rough: .8 }), steel = mat(0x9aa1ab, { metal: .8, rough: .3 });
  let muzzleZ = -2, sightY = .32, sightZ = -.2, barrelY = .1;
  const m = W?.model;
  if (m === 'rifle' || m === 'dmr') {
    g.add(B(.32, .4, 2.0, body, 0, 0, -.3), B(.26, .3, 1.0, dark, 0, -.02, .9), B(.22, .5, .3, dark, 0, -.4, -.1), B(.2, .55, .22, body, 0, -.45, .35));
    const blen = m === 'dmr' ? 1.6 : 1.1; g.add(C(.07, blen, dark, 0, barrelY, -1.3 - blen / 2)); muzzleZ = -1.3 - blen;
    g.add(B(.24, .12, 1.6, dark, 0, .26, -.5));
  } else if (m === 'smg') {
    g.add(B(.3, .4, 1.4, body, 0, 0, -.1), B(.2, .7, .26, dark, 0, -.5, -.35), B(.2, .5, .22, body, 0, -.45, .35), B(.18, .2, .8, dark, 0, .02, .9));
    g.add(C(.07, .5, dark, 0, barrelY, -1.05)); muzzleZ = -1.3;
  } else if (m === 'shotgun') {
    g.add(B(.32, .38, 1.7, body, 0, 0, -.2), C(.11, 1.8, dark, 0, barrelY + .06, -1.4), B(.26, .22, .8, wood, 0, -.12, -1.1), B(.26, .4, 1.1, wood, 0, -.1, .9), B(.2, .45, .2, dark, 0, -.4, .3));
    muzzleZ = -2.3;
  } else if (m === 'sniper') {
    g.add(B(.3, .38, 2.2, body, 0, 0, -.2), C(.065, 2.4, dark, 0, barrelY, -2.4), B(.28, .45, 1.2, body, 0, -.05, 1.3), B(.2, .45, .2, dark, 0, -.4, .3), B(.18, .32, .22, dark, 0, -.35, -.3));
    muzzleZ = -3.6;
  } else if (m === 'minigun') {
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(C(.06, 2.2, steel, Math.cos(a) * .18, barrelY + Math.sin(a) * .18, -1.6)); }
    g.add(B(.6, .6, 1.2, body, 0, 0, 0), B(.22, .5, .3, dark, 0, -.5, .2), B(.5, .4, .6, dark, .45, -.1, .1));
    g.userData.spin = g.children.slice(0, 6); muzzleZ = -2.7;
  } else if (m === 'rpg') {
    g.add(C(.26, 3.2, body, 0, .05, -.6, 14), B(.2, .45, .22, dark, 0, -.4, .1), B(.2, .45, .22, dark, 0, -.4, -.7), C(.3, .4, dark, 0, .05, -2.3, 14));
    const warhead = new THREE.Mesh(new THREE.ConeGeometry(.24, .6, 10), mat(0x4a5a2a)); warhead.rotation.x = -Math.PI / 2; warhead.position.set(0, .05, -2.8); g.add(warhead);
    muzzleZ = -2.9; sightY = .45;
  } else if (m === 'pistol' || m === 'uzi') {
    g.add(B(.24, .3, .9, body, 0, .05, -.25), B(.2, .55, .26, dark, 0, -.32, .05), B(.08, .1, .3, dark, 0, -.12, -.1));
    if (m === 'uzi') g.add(B(.16, .6, .18, dark, 0, -.6, .05));
    g.add(C(.05, .3, dark, 0, .08, -.8)); muzzleZ = -.95; sightY = .25;
  } else if (m === 'revolver') {
    g.add(C(.06, 1.2, steel, 0, .1, -.8), C(.17, .35, body, 0, .02, -.1, 8), B(.2, .55, .3, wood, 0, -.3, .2), B(.2, .14, .55, body, 0, .12, -.15));
    muzzleZ = -1.45; sightY = .25;
  } else if (m === 'knife') {
    g.add(B(.06, .2, 1.1, steel, 0, 0, -.75), B(.14, .26, .5, dark, 0, 0, 0), B(.3, .1, .08, dark, 0, 0, -.25)); g.children[0].material = mat(0xd8dde3, { metal: .9, rough: .15 });
    muzzleZ = -1.3;
  } else if (m === 'katana') {
    g.add(B(.05, .14, 3.2, mat(0xe8edf2, { metal: .95, rough: .1 }), 0, 0, -1.9), B(.12, .2, .9, mat(0x1a1a1a), 0, 0, .1), B(.4, .08, .4, mat(0xd4a017, { metal: .8 }), 0, 0, -.3));
    muzzleZ = -3.5;
  } else if (m === 'bat') {
    const bat = new THREE.Mesh(new THREE.CylinderGeometry(.18, .08, 3, 10), wood); bat.rotation.x = Math.PI / 2; bat.position.z = -1.2; g.add(bat); muzzleZ = -2.7;
  } else if (m === 'pickaxe') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, 2.6, 8), wood); handle.rotation.x = Math.PI / 2; handle.position.z = -.9; g.add(handle);
    const headM = mat(0x8fa3b8, { metal: .8, rough: .3 });
    g.add(B(.22, .26, .34, headM, 0, 0, -2.2), B(.16, .16, 1.0, headM, 0, .42, -2.2), B(.16, .16, 1.0, headM, 0, -.42, -2.2));
    g.children[2].rotation.x = .5; g.children[3].rotation.x = -.5;
    muzzleZ = -2.4;
  } else if (m === 'overdrive') {
    const s = new THREE.Mesh(new THREE.SphereGeometry(.34, 12, 10), mat(0x18e0ff, { emissive: 0x18c0ff, ei: .9 })); g.add(s, B(.7, .08, .08, mat(0x101820), 0, 0, 0), B(.08, .08, .7, mat(0x101820), 0, 0, 0));
    muzzleZ = -.3;
  } else if (m === 'grenade' || m === 'flash' || m === 'smoke') {
    const col = m === 'grenade' ? 0x3d5a2a : m === 'flash' ? 0xbfc6ce : 0x6b7078;
    const s = new THREE.Mesh(m === 'grenade' ? new THREE.SphereGeometry(.32, 10, 8) : new THREE.CylinderGeometry(.22, .22, .7, 10), mat(col)); g.add(s, B(.1, .2, .1, dark, 0, .38, 0));
    muzzleZ = -.3;
  } else if (m === 'medkit') {
    g.add(B(.8, .55, .5, mat(0xf2f2f2)), B(.5, .14, .52, mat(0xe03030)), B(.14, .4, .52, mat(0xe03030)));
    muzzleZ = -.3;
  }
  // ---- attachments ----
  if (W && !W.melee && !W.utility) {
    const o = att.optic || W.sight;
    const nOptic0 = g.children.length, baseSightY = sightY; g.userData.baseSightY = sightY;
    // optics are open frames with see-through glass, centred on the sight line, so aiming looks THROUGH them
    // (the reticle itself is drawn on screen by player.js while aiming)
    const glass = new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide });
    const frame = (w, h, d, t, y, z, m = dark) => {
      g.add(B(w, t, d, m, 0, y + h / 2, z), B(w, t, d, m, 0, y - h / 2, z), B(t, h, d, m, -w / 2, y, z), B(t, h, d, m, w / 2, y, z));
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(w - t, h - t), glass); gl.position.set(0, y, z); g.add(gl);
    };
    if (o === 'reddot') {
      const cy = sightY + .13;
      g.add(B(.16, .07, .26, dark, 0, sightY + .02, sightZ));              // mount
      frame(.26, .22, .05, .035, cy, sightZ - .12);
      const dot = new THREE.Mesh(new THREE.CircleGeometry(.012, 10), new THREE.MeshBasicMaterial({ color: 0xff2a2a })); dot.position.set(0, cy, sightZ - .14); dot.rotation.y = Math.PI; g.add(dot);
      sightY = cy;
    } else if (o === 'holo' || o === 'classic') {
      const cy = sightY + .16;
      g.add(B(.22, .08, .4, dark, 0, sightY + .03, sightZ));               // base
      frame(.34, .27, .06, .04, cy, sightZ - .18);
      g.add(B(.34, .04, .3, dark, 0, cy + .15, sightZ - .05));              // hood
      sightY = cy;
    } else if (o === 'x2' || o === 'x4' || o === 'x8') {
      const len = o === 'x2' ? .6 : o === 'x4' ? 1.0 : 1.4, r = o === 'x8' ? .13 : o === 'x4' ? .11 : .1, cy = sightY + .15;
      g.add(B(.08, .12, .1, dark, 0, sightY + .03, sightZ + .1), B(.08, .12, .1, dark, 0, sightY + .03, sightZ - .3));
      if (o === 'x2') {
        // short open tube: two rings joined by thin rails, glass at the front
        for (const z of [sightZ + .15, sightZ - .1 - len / 2]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(r, .022, 6, 18), dark); ring.position.set(0, cy, z); g.add(ring); }
        for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) g.add(B(.025, .025, len + .25, dark, Math.cos(a) * r, cy + Math.sin(a) * r, sightZ - .1 - len / 4 + .1));
        const gl = new THREE.Mesh(new THREE.CircleGeometry(r * .92, 16), glass); gl.position.set(0, cy, sightZ - .1 - len / 2); g.add(gl);
      } else {
        g.add(C(r, len, dark, 0, cy, sightZ - .1));
        const lens = new THREE.Mesh(new THREE.CircleGeometry(r * .85, 14), new THREE.MeshBasicMaterial({ color: 0x3a6ea8 })); lens.position.set(0, cy, sightZ - .1 - len / 2 - .01); lens.rotation.y = Math.PI; g.add(lens);
      }
      sightY = cy;
    }
    g.userData.opticParts = g.children.slice(nOptic0); g.userData.baseSightY = baseSightY;
    if (att.barrel === 'supp') { g.add(C(.1, .8, dark, 0, barrelY, muzzleZ - .4)); muzzleZ -= .8; }
    else if (att.barrel === 'comp') { g.add(B(.18, .18, .3, steel, 0, barrelY, muzzleZ - .15)); muzzleZ -= .3; }
    else if (att.barrel === 'longb') { g.add(C(.07, .6, dark, 0, barrelY, muzzleZ - .3)); muzzleZ -= .6; }
    if (att.mag === 'extmag') g.add(B(.24, .45, .3, mat(0x2a2f36), 0, -.85, -.1));
    if (att.under === 'grip') g.add(B(.14, .4, .16, dark, 0, -.35, -.9));
    if (att.under === 'laser') { g.add(B(.12, .12, .3, dark, .14, -.05, -.9)); g.add(B(.03, .03, .03, new THREE.MeshBasicMaterial({ color: 0xff2020 }), .14, -.05, -1.06)); }
  }
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, barrelY, muzzleZ); g.add(muzzle);
  g.userData = { ...g.userData, muzzle, sightY, sightZ, id, baseSightY: g.userData.baseSightY ?? sightY };
  return g;
}
