// Small 3D viewer used in the Locker (try on outfits, hats, name colours, emotes) and the Armory (see your gun).
// It has its own renderer + scene, so it never touches the game world. Drag to spin it.
import { THREE, mat } from './engine.js';
import { Avatar } from './avatar.js';
import { buildGun, tickCamos } from './guns.js';
const G_HAS_LOOP = () => !!window.ARENA; // the main game loop already animates skins

let R = null, scene, cam, stage, av = null, gun = null, raf = 0, host = null, ro = null;
let yaw = .5, spin = true, dragX = null, last = 0, emoteId = null, emoteWait = 0, kind = 'avatar';

function init() {
  R = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(30, 1, .1, 200);
  scene.add(new THREE.HemisphereLight(0xdfefff, 0x2a2238, 1.3));
  const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(5, 9, 7); scene.add(key);
  const rim = new THREE.DirectionalLight(0xff5a6e, .9); rim.position.set(-6, 5, -6); scene.add(rim);
  stage = new THREE.Group(); scene.add(stage);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.5, .3, 40), mat(0x1b2a40)); disc.position.y = -.15; scene.add(disc);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.55, .08, 40), mat(0xff3d5a, { emissive: 0xff3d5a, ei: .8 })); ring.position.y = -.27; scene.add(ring);
  const c = R.domElement; c.className = 'pv3d'; c.style.touchAction = 'none';
  c.addEventListener('pointerdown', (e) => { dragX = e.clientX; spin = false; c.setPointerCapture?.(e.pointerId); });
  c.addEventListener('pointermove', (e) => { if (dragX == null) return; yaw += (e.clientX - dragX) * .012; dragX = e.clientX; });
  const up = () => { dragX = null; };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('dblclick', () => { spin = true; });
}

function fit() {
  if (!host || !R) return;
  const w = Math.max(10, host.clientWidth), h = Math.max(10, host.clientHeight);
  R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
}
function frame(t) {
  raf = requestAnimationFrame(frame);
  const dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
  if (spin) yaw += dt * .45;
  stage.rotation.y = yaw;
  if (av) {
    if (emoteId) { if (!av.emoteId) { emoteWait += dt; if (emoteWait > .7) { emoteWait = 0; av.playEmote(emoteId); } } }
    av.animate(dt, false, false);
  }
  if (gun) gun.rotation.x = Math.sin(t / 1400) * .05;
  if (!G_HAS_LOOP()) tickCamos(dt);
  R.render(scene, cam);
}

export function mountPreview(el) {
  if (!R) init();
  host = el; el.appendChild(R.domElement);
  ro?.disconnect(); ro = new ResizeObserver(fit); ro.observe(el); fit();
  if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
}
export function unmountPreview() {
  if (raf) cancelAnimationFrame(raf); raf = 0;
  ro?.disconnect(); ro = null;
  if (R?.domElement.parentNode) R.domElement.parentNode.removeChild(R.domElement);
  host = null;
}

function clearStage() {
  for (const c of [...stage.children]) stage.remove(c);
  av = null; gun = null; emoteId = null;
}

// look = { outfit, skin (hat), name }, held = weapon id to hold, emote = emote id to loop
export function showAvatar(look, { name = '', held = null, gear = null, emote = null } = {}) {
  if (kind !== 'avatar' || !av) {
    clearStage(); kind = 'avatar';
    av = new Avatar({ team: 'ffa', name, tag: true });
    stage.add(av.group);
    cam.position.set(0, 3.6, 15.5); cam.lookAt(0, 3, 0);
  }
  if (name) av.setName?.(name, 'ffa');
  av.setLook(look);
  const g = held && gear ? gear[held] : null;
  av.setHeld(held || null, g?.camo, g?.att);
  if (emote !== emoteId) { emoteId = emote; emoteWait = 0; if (emote) av.playEmote(emote); else av.stopEmote(); }
}

// a gun on a stand, with its camo and attachments
export function showGun(id, g = {}) {
  const key = id + '|' + (g.camo || '') + '|' + JSON.stringify(g.att || {});
  if (kind === 'gun' && gun?.userData.key === key) return;
  clearStage(); kind = 'gun';
  gun = buildGun(id, { camo: g.camo, att: g.att || {} });
  gun.userData.key = key;
  // centre and size it so every gun fills the view
  let size = 3, cx = 0, cy = 0, cz = 0;
  try {
    const b = new THREE.Box3().setFromObject(gun), s = new THREE.Vector3(), c = new THREE.Vector3();
    b.getSize(s); b.getCenter(c); size = Math.max(s.x, s.y, s.z) || 3; cx = c.x; cy = c.y; cz = c.z;
  } catch {}
  const holder = new THREE.Group(); holder.add(gun);
  gun.position.set(-cx, -cy, -cz);
  holder.scale.setScalar(4.2 / size); holder.position.y = 2.4; holder.rotation.y = Math.PI / 2;
  stage.add(holder);
  cam.position.set(0, 3.4, 9.5); cam.lookAt(0, 2.4, 0);
  yaw = .9;
}
