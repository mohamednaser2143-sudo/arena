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
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (camoCache[key] = t);
}
export function camoMaterial(id) {
  const C = CAMOS[id] || CAMOS.none;
  if (C.tex === 'camo' || C.tex === 'stripes') return mat(0xffffff, { map: camoTex(C.tex, C.a, C.b), rough: .7 });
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
    if (o === 'reddot') { g.add(B(.22, .18, .3, dark, 0, sightY + .05, sightZ)); const dot = B(.04, .04, .02, new THREE.MeshBasicMaterial({ color: 0xff2020 }), 0, sightY + .08, sightZ - .1); g.add(dot); sightY += .08; }
    else if (o === 'holo') { g.add(B(.3, .3, .35, dark, 0, sightY + .1, sightZ)); const ring = new THREE.Mesh(new THREE.TorusGeometry(.07, .012, 6, 16), new THREE.MeshBasicMaterial({ color: 0x40ff60 })); ring.position.set(0, sightY + .14, sightZ - .1); g.add(ring); sightY += .14; }
    else if (o === 'x2' || o === 'x4' || o === 'x8') {
      const len = o === 'x2' ? .7 : o === 'x4' ? 1.0 : 1.4, r = o === 'x8' ? .13 : .1;
      g.add(C(r, len, dark, 0, sightY + .14, sightZ - .1), B(.08, .12, .1, dark, 0, sightY, sightZ + .1), B(.08, .12, .1, dark, 0, sightY, sightZ - .3));
      const lens = new THREE.Mesh(new THREE.CircleGeometry(r * .85, 14), new THREE.MeshBasicMaterial({ color: 0x3a6ea8 })); lens.position.set(0, sightY + .14, sightZ - .1 - len / 2 - .01); lens.rotation.y = Math.PI; g.add(lens);
      sightY += .14;
    }
    if (att.barrel === 'supp') { g.add(C(.1, .8, dark, 0, barrelY, muzzleZ - .4)); muzzleZ -= .8; }
    else if (att.barrel === 'comp') { g.add(B(.18, .18, .3, steel, 0, barrelY, muzzleZ - .15)); muzzleZ -= .3; }
    else if (att.barrel === 'longb') { g.add(C(.07, .6, dark, 0, barrelY, muzzleZ - .3)); muzzleZ -= .6; }
    if (att.mag === 'extmag') g.add(B(.24, .45, .3, mat(0x2a2f36), 0, -.85, -.1));
    if (att.under === 'grip') g.add(B(.14, .4, .16, dark, 0, -.35, -.9));
    if (att.under === 'laser') { g.add(B(.12, .12, .3, dark, .14, -.05, -.9)); g.add(B(.03, .03, .03, new THREE.MeshBasicMaterial({ color: 0xff2020 }), .14, -.05, -1.06)); }
  }
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, barrelY, muzzleZ); g.add(muzzle);
  g.userData = { ...g.userData, muzzle, sightY, sightZ, id };
  return g;
}
