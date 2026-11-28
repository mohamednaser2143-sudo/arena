// Rendered pictures of guns, outfits, hats and emotes for the menus (instead of emojis).
// A small separate 3D renderer takes a "photo" of the real game model; photos are cached and filled in a few per frame
// so menus never freeze. Use thumb(...) to get an <img> tag that fills itself in.
import { THREE } from './engine.js';
import { Avatar } from './avatar.js';
import { buildGun } from './guns.js';

let R = null, scene = null, cam = null, failed = false;
const cache = new Map(), queue = [], jobs = new Map();
const W = 320, H = 200;

function init() {
  if (R || failed) return !!R;
  try {
    R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    R.setPixelRatio(1); R.setSize(W, H, false);
    if (THREE.SRGBColorSpace) R.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene();
    cam = new THREE.PerspectiveCamera(22, W / H, .1, 200);
    scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x2a2238, 1.5));
    const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(4, 8, 9); scene.add(key);
    const rim = new THREE.DirectionalLight(0x8fd0ff, 1.1); rim.position.set(-6, 4, -6); scene.add(rim);
    return true;
  } catch (e) { failed = true; R = null; return false; }
}
function shoot(obj, { size, w = W, h = H } = {}) {
  const holder = new THREE.Group(); holder.add(obj); scene.add(holder);
  let url = null;
  try {
    R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    R.render(scene, cam); url = R.domElement.toDataURL('image/png');
  } catch { url = null; }
  scene.remove(holder);
  return url;
}
function centre(obj, fill) {
  const g = new THREE.Group(); g.add(obj);
  try {
    const b = new THREE.Box3().setFromObject(obj), s = new THREE.Vector3(), c = new THREE.Vector3(); b.getSize(s); b.getCenter(c);
    obj.position.set(-c.x, -c.y, -c.z); g.scale.setScalar(fill / (Math.max(s.x, s.y, s.z) || 1));
  } catch {}
  return g;
}
// --- the photo types ---
function gunPhoto(id, gear = {}) {
  const gun = buildGun(id, { camo: gear.camo || 'none', att: gear.att || {} });
  const g = centre(gun, 4.2); g.rotation.y = Math.PI / 2 + .35; g.rotation.x = .12;
  cam.position.set(0, .6, 14); cam.lookAt(0, 0, 0);
  return shoot(g);
}
function avatarPhoto(look, { bust = false, emote = null, t = .6, held = null, gear = null } = {}) {
  const av = new Avatar({ team: 'ffa', name: '', tag: false });
  av.setLook(look);
  if (held) { const g = gear?.[held]; av.setHeld(held, g?.camo, g?.att); }
  if (emote) { av.playEmote(emote); av.emoteT = t; }
  av.animate(emote ? .016 : 0, false, false);
  if (emote) { av.emoteT = t; av.animate(0, false, false); }
  av.group.rotation.y = emote ? .35 : .45;
  if (bust) { cam.position.set(0, 4.3, 9.5); cam.lookAt(0, 4.05, 0); }
  else { cam.position.set(0, 3.1, 20); cam.lookAt(0, 2.9, 0); }
  const url = shoot(av.group, { w: bust ? 200 : 200, h: bust ? 200 : 260 });
  return url;
}
const MAKERS = { gun: gunPhoto, avatar: avatarPhoto };

function pump() {
  if (!queue.length) return;
  const t0 = performance.now();
  while (queue.length && performance.now() - t0 < 12) {
    const key = queue.shift(), job = jobs.get(key); jobs.delete(key);
    if (!job) continue;
    let url = null; try { url = MAKERS[job.kind](...job.args); } catch (e) { url = null; }
    cache.set(key, url || '');
    if (url) document.querySelectorAll(`img[data-tk="${CSS.escape(key)}"]`).forEach(i => { i.src = url; i.classList.add('on'); });
  }
  if (queue.length) requestAnimationFrame(pump);
}
// returns a data URL if it's ready, otherwise schedules it and returns ''
export function thumbUrl(kind, key, ...args) {
  if (cache.has(key)) return cache.get(key);
  if (!init()) return '';
  if (!jobs.has(key)) { jobs.set(key, { kind, args }); queue.push(key); if (queue.length === 1) requestAnimationFrame(pump); }
  return '';
}
// <img> that fills itself in when the photo is ready
export function thumb(kind, key, args = [], cls = '') {
  const url = thumbUrl(kind, key, ...args);
  return `<img class="thumb ${cls} ${url ? 'on' : ''}" data-tk="${key.replace(/"/g, '')}" ${url ? `src="${url}"` : ''} alt="" draggable="false">`;
}
export const gunThumb = (id, gear = {}, cls = '') => thumb('gun', `g:${id}|${gear.camo || 'none'}|${JSON.stringify(gear.att || {})}`, [id, gear], cls);
export const lookThumb = (look, opts = {}, cls = '') => thumb('avatar', `a:${JSON.stringify(look)}|${opts.bust ? 1 : 0}|${opts.emote || ''}|${opts.held || ''}`, [look, opts], cls);
export const thumbsReady = () => !failed;
