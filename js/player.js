// Local player: input, FPS movement (sprint / Ctrl dash), camera, view model, aiming and firing.
import { sightSVG, isSight } from './scopes.js';
import { THREE } from './engine.js';
import { G } from './state.js';
import { PHYS, WEAPONS, SLOT_ORDER, ATTACH } from './config.js';
import { moveBody, fits, rayWorld } from './world.js';
import { buildGun } from './guns.js';
import { tryFire, tryMelee, startReload, updateWeapons, throwUtility, currentSpread } from './combat.js';
import { $, toast, openChat, closeChat } from './ui.js';
import { sfx, toggleMute } from './audio.js';

const keys = G.input.keys;
let hooks = { onEscape: null, onTab: null, onEmote: null };
export function setPlayerHooks(h) { Object.assign(hooks, h); }
const canPlay = () => G.local && G.local.alive && !G.uiOpen && !G.input.typing && !(G.match && (G.match.over || G.match.frozen));

// ---------- INPUT ----------
export function initInput() {
  const cv = G.renderer.domElement;
  addEventListener('keydown', e => {
    if (G.input.typing) { if (e.code === 'Enter') closeChat(true); else if (e.code === 'Escape') closeChat(false); return; }
    if (G.mode === 'boot' || document.activeElement?.tagName === 'INPUT') return;
    if (['Space', 'Tab', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ControlLeft', 'KeyC'].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    if (e.repeat) return;
    if (e.code.startsWith('Digit')) { const n = +e.code.slice(5); if (hooks.onDigit?.(n)) return; if (G.buildMode && G.onBuildDigit?.(n)) return; const order = G.local?.slotOrder || SLOT_ORDER; if (n >= 1 && n <= order.length) { if (G.buildMode) G.onBuildToggle?.(false); switchSlot(order[n - 1]); } }
    if (e.code === 'KeyQ') { if (G.onBuildToggle && canPlay()) G.onBuildToggle(); else switchSlot(lastSlot); }
    if (e.code === 'KeyG' && canPlay()) G.onDrop?.();
    if (e.code === 'KeyR' && canPlay()) { if (G.buildMode && G.onBuildMat) G.onBuildMat(); else startReload(G.local); }
    if (e.code === 'KeyE' && canPlay()) quickUtility();
    if (e.code === 'KeyX') hooks.onEmote?.();
    if (e.code === 'Escape') { if (G.uiOpen === 'inv') G.onInvToggle?.(); else if (G.buildMode) G.onBuildToggle?.(false); else hooks.onEscape?.(); }
    if (e.code === 'KeyI' && (G.uiOpen === 'inv' || !G.uiOpen)) G.onInvToggle?.();
    if (e.code === 'KeyN' && !G.uiOpen) G.onBigMap?.();
    if (e.code === 'KeyP' && !G.uiOpen) toggleView();
    if (e.code === 'KeyF' && !G.uiOpen) G.onInteract?.();
    if (e.code === 'Space' && G.local && !G.local.alive) G.onSpectateNext?.();
    if (e.code === 'KeyM') toast(toggleMute() ? 'Sound muted' : 'Sound on');
    // fullscreen also locks the keyboard (where the browser allows it) so Ctrl+W / Ctrl+S can't close or save the tab while you dash
    if (e.code === 'KeyB') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().then(() => navigator.keyboard?.lock?.(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ControlLeft', 'ControlRight', 'KeyQ', 'KeyR', 'KeyF']).catch?.(() => {})).catch(() => {}); }
    if ((e.code === 'KeyT' || e.code === 'Enter' || e.code === 'Slash') && !G.uiOpen) { e.preventDefault(); openChat(); }
    if (e.code === 'Tab') hooks.onTab?.(true);
    if ((e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'KeyC') && G.local && canPlay()) tryDash();
  });
  addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Tab') hooks.onTab?.(false); });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; G.input.mouseL = G.input.mouseR = false; });
  cv.addEventListener('mousedown', e => {
    if (G.uiOpen || G.input.typing) return;
    if (!document.pointerLockElement) { cv.requestPointerLock?.()?.catch?.(() => {}); return; }
    if (e.button === 0) { G.input.mouseL = true; G.input.clickedAt = performance.now(); }
    if (e.button === 2) G.input.mouseR = true;
  });
  addEventListener('mouseup', e => { if (e.button === 0) G.input.mouseL = false; if (e.button === 2) G.input.mouseR = false; });
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('mousemove', e => {
    if (!document.pointerLockElement || !G.local) return;
    const st = G.settings, L = G.local, zoom = L.ads ? (curZoom || 1) : 1, sw = L.ads ? L.stats_?.(L.weaponId()) : null;
    // look sensitivity × (aim-down-sights multiplier, or scope multiplier for 4×/8×), slowed a bit by zoom so aiming feels steady
    const mult = !L.ads ? 1 : sw?.scope ? (st.scopeSens ?? 1) : (st.adsSens ?? 1);
    const s = .0021 * st.sens * mult / Math.pow(zoom, .85);
    G.cam.yaw -= e.movementX * s;
    G.cam.pitch = Math.max(-1.5, Math.min(1.5, G.cam.pitch - e.movementY * s * (st.invertY ? -1 : 1)));
    sway.x += e.movementX * .0004; sway.y += e.movementY * .0004;
  });
  cv.addEventListener('wheel', e => { e.preventDefault(); if (!G.local) return; if (G.buildMode && G.onBuildWheel) { G.onBuildWheel(e.deltaY > 0 ? 1 : -1); return; } const order = (G.local.slotOrder || SLOT_ORDER).filter(s => G.local.loadout[s]); const i = order.indexOf(G.local.slot); switchSlot(order[(i + (e.deltaY > 0 ? 1 : -1) + order.length) % order.length]); }, { passive: false });
  document.addEventListener('pointerlockchange', () => { G.input.locked = !!document.pointerLockElement; });
}

let lastSlot = 'secondary', equipT = 1;
export function switchSlot(slot) {
  const e = G.local; if (!e || !slot || !e.loadout[slot] || e.forced) return;
  if (slot === e.slot) return;
  lastSlot = e.slot; e.slot = slot; e.ads = false; equipT = 0; sfx.equip();
  const ws = e.ws[e.weaponId()]; if (ws && ws.reloadEnd) ws.reloadEnd = 0; // switching cancels reload
  G.onWeaponChange?.();
}
function quickUtility() {
  const e = G.local;
  if (e.hotbar) { // Battle Royale: use the selected item, or the first usable one in the hotbar (E)
    const slot = WEAPONS[e.weaponId()]?.utility ? e.slot : e.slotOrder.find(k => WEAPONS[e.loadout[k]]?.utility);
    if (!slot) return; const id = e.loadout[slot];
    if (throwUtility(e, e.lookDir(), slot)) { e.shotQueue.push([id]); G.onWeaponChange?.(); }
    return;
  }
  if (!e.loadout.utility) return;
  if (throwUtility(e, e.lookDir())) { e.shotQueue.push([e.loadout.utility]); G.onWeaponChange?.(); }
  else toast('No utility left — it refills when you respawn');
}
function tryDash() {
  const e = G.local; if (!e.alive || e.dropping) return;
  const k = keys; let ix = 0, iz = 0; if (k.KeyW) iz -= 1; if (k.KeyS) iz += 1; if (k.KeyA) ix -= 1; if (k.KeyD) ix += 1;
  if (!ix && !iz) iz = -1; // no keys held: dash forward
  const yaw = G.cam.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  if (e.dash(fx * -iz + rx * ix, fz * -iz + rz * ix)) { sfx.slide(); G.onShake?.(.12); }
}

// ---------- MOVEMENT ----------
let stepT = 0;
export function updateLocal(dt) {
  const e = G.local; if (!e) return;
  updateWeapons(e, dt);
  if (!e.alive) return;
  const k = canPlay() ? keys : {};
  let ix = 0, iz = 0;
  if (k.KeyW) iz -= 1; if (k.KeyS) iz += 1; if (k.KeyA) ix -= 1; if (k.KeyD) ix += 1;
  const yaw = G.cam.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  let mx = fx * -iz + rx * ix, mz = fz * -iz + rz * ix; const len = Math.hypot(mx, mz); if (len) { mx /= len; mz /= len; }
  if (e.dropping && G.brGlide) { G.brGlide(e, dt, k, mx, mz); return; } // Battle Royale: gliding in
  const W = WEAPONS[e.weaponId()] || {};
  // states
  e.crouch = false; e.slideT = 0; e.height = PHYS.height; // (no crouch any more — Ctrl dashes)
  e.ads = !!G.input.mouseR && canPlay() && !W.melee && !W.utility && e.slideT <= 0 && !G.buildMode;
  e.sprint = !!(k.ShiftLeft || k.ShiftRight) && iz < 0 && !e.ads && !G.input.mouseL && !e.crouch;
  let sp = e.sprint ? PHYS.sprint : PHYS.walk;
  if (e.crouch) sp = PHYS.crouch; if (e.ads) sp *= PHYS.adsMult; sp *= W.speed || 1;
  const boosted = e.boostUntil > performance.now(); if (boosted) sp *= 1.4; // overdrive grenade
  if (e.updateDash(dt)) { /* dashing */ } else {
    const a = 1 - Math.exp(-(e.onGround ? 16 : PHYS.airControl) * dt);
    e.vel.x += (mx * sp - e.vel.x) * a; e.vel.z += (mz * sp - e.vel.z) * a;
  }
  if (k.Space && e.onGround) { e.vel.y = PHYS.jump * (boosted ? 1.35 : 1); e.onGround = false; if (e.slideT > 0) e.slideT = 0; sfx.jump(); }
  const fallV = e.vel.y, wasGround = e.onGround;
  moveBody(e, dt);
  if (!wasGround && e.onGround && fallV < -25) sfx.land(-fallV / 25);
  if (e.onGround && len && e.slideT <= 0) { stepT += dt * (e.sprint ? 1.35 : e.crouch ? .55 : 1); if (stepT > .36) { stepT = 0; sfx.step(); } } else stepT = .25;
  e.yaw = yaw; e.pitch = G.cam.pitch;
  e.avatar.group.rotation.y = yaw + Math.PI;
  // healing from medkit
  if (e.healUntil > performance.now()) e.hp = Math.min(e.maxHp, e.hp + 30 * dt);
  // shooting
  if (canPlay() && G.input.mouseL && G.buildMode && G.onBuildPlace) { G.onBuildPlace(); e.firing = false; }
  else if (canPlay() && G.input.mouseL) {
    const dir = G.aimDir && thirdActive ? G.aimDir.clone() : e.lookDir();
    if (W.melee) tryMelee(e, e.lookDir());
    else if (W.utility) { if (performance.now() - (G.input.clickedAt || 0) < 120) { G.input.clickedAt = 0; quickUtility(); } }
    else { e.firing = true; const auto = W.auto || W.burst; if (auto || performance.now() - (G.input.clickedAt || 0) < 150) { if (tryFire(e, dir, performance.now(), auto ? true : (G.input.clickedAt > 0))) { if (!auto) G.input.clickedAt = 0; } } }
  } else e.firing = false;
}

// ---------- CAMERA + VIEW MODEL ----------
let vmScene = null, vmCam = null, vm = null, vmKey = '', curZoom = 1, flashLight = null, flashSprite = null;
const sway = { x: 0, y: 0 }, recoil = { pitch: 0, back: 0, rot: 0 };
let bobT = 0, shakeAmt = 0, adsT = 0;
export function shake(a) { shakeAmt = Math.max(shakeAmt, a); }
export function initViewModel() {
  vmScene = new THREE.Scene();
  vmScene.add(new THREE.HemisphereLight(0xffffff, 0x555566, 1.6));
  const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(1, 2, 1); vmScene.add(d);
  vmCam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, .01, 50);
  addEventListener('resize', () => { vmCam.aspect = innerWidth / innerHeight; vmCam.updateProjectionMatrix(); });
  flashLight = new THREE.PointLight(0xffc070, 0, 30); G.scene.add(flashLight);
  const fm = new THREE.SpriteMaterial({ color: 0xffd080, transparent: true, opacity: 0, depthWrite: false });
  flashSprite = new THREE.Sprite(fm); flashSprite.scale.setScalar(.6); vmScene.add(flashSprite);
  G.onRecoil = (s) => { const k = s.recoil * (G.local.ads ? .75 : 1) * (G.local.crouch ? .8 : 1); G.cam.pitch = Math.min(1.5, G.cam.pitch + k * .0175 * (.8 + Math.random() * .4)); G.cam.yaw += (Math.random() - .5) * k * .008; recoil.back = Math.min(.5, recoil.back + .06 + k * .03); recoil.rot = Math.min(.5, recoil.rot + k * .05); };
  G.onMuzzle = (e, from) => { if (e === G.local) { flashSprite.material.opacity = 1; flashSprite.material.rotation = Math.random() * 6; flashT = .05; } flashLight.position.copy(from); flashLight.intensity = 6; };
  G.vmMuzzleWorld = () => { if (tpT > .35) { const hm = G.local?.avatar.heldMesh; const mz = hm?.userData.muzzle; return mz ? mz.getWorldPosition(new THREE.Vector3()) : null; } if (!vm || !vm.visible) return null; const m = vm.userData.muzzle; const p = m.getWorldPosition(new THREE.Vector3()); return toWorld(p); };
  G.onShake = shake;
}
let flashT = 0;
// ---------- third person (P) ----------
let thirdActive = false, tpT = 0;
export function toggleView() {
  G.settings.tp = !G.settings.tp;
  try { localStorage.setItem('arena_settings', JSON.stringify(G.settings)); } catch {}
  toast(G.settings.tp ? '🎥 Third person (P to switch)' : '👁️ First person (P to switch)');
}
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
// convert a point from view-model camera space into world space (so tracers start at the gun)
function toWorld(p) { return p.clone().applyMatrix4(G.camera.matrixWorld); }

export function updateCamera(dt) {
  const e = G.local, cam = G.camera; if (!e) return;
  if (G.camOverride) { G.camOverride(cam, dt); if (vm) vm.visible = false; return; }
  const eye = e.eye();
  cam.position.copy(eye);
  if (shakeAmt > 0) { cam.position.x += (Math.random() - .5) * shakeAmt; cam.position.y += (Math.random() - .5) * shakeAmt; shakeAmt = Math.max(0, shakeAmt - dt * 3); }
  const dir = e.lookDir(); dir.set(-Math.sin(G.cam.yaw) * Math.cos(G.cam.pitch), Math.sin(G.cam.pitch), -Math.cos(G.cam.yaw) * Math.cos(G.cam.pitch));
  const id = e.weaponId(), s = id ? e.stats_(id) : null;
  // third person: over-the-shoulder camera; scoped guns still go first person when you aim
  thirdActive = (!!G.settings.tp || !!G.forceTP) && e.alive && !(s?.scope && e.ads);
  tpT += ((thirdActive ? 1 : 0) - tpT) * Math.min(1, dt * 10);
  if (tpT > .02) {
    const right = _v1.set(Math.cos(G.cam.yaw), 0, -Math.sin(G.cam.yaw));
    const back = e.ads ? 5 : 8.5, side = e.ads ? 1.7 : 2.2;
    const want = eye.clone().addScaledVector(right, side).addScaledVector(_up, .7).addScaledVector(dir, -back);
    const v = want.clone().sub(eye), L = v.length(); v.normalize();
    const hit = rayWorld(eye, v, L + .6, false);
    const dist = hit ? Math.max(.4, hit.t - .6) : L;
    cam.position.copy(eye).addScaledVector(v, dist * tpT);
    // aim at whatever is under the crosshair, then shoot at it from the gun
    const ah = rayWorld(cam.position, dir, 500, true);
    const aimPt = ah ? ah.point : _v2.copy(cam.position).addScaledVector(dir, 500);
    G.aimDir = aimPt.clone().sub(eye).normalize();
  } else G.aimDir = null;
  cam.lookAt(cam.position.clone().add(dir));
  const showBody = tpT > .35 && e.alive;
  e.avatar.group.visible = showBody;
  if (showBody) {
    const g = id ? e.gearOf(id) : null; e.avatar.setHeld(id || null, g?.camo, g?.att);
    e.avatar.lookPitch = G.cam.pitch; e.avatar.crouch = e.crouch;
    e.avatar.animate(dt, Math.hypot(e.vel.x, e.vel.z) > 1 && e.onGround, !e.onGround);
  }
  // zoom
  adsT += ((e.ads ? 1 : 0) - adsT) * Math.min(1, dt * 14);
  const zoom = s && !s.melee && !s.utility ? 1 + ((thirdActive ? 1.35 : (s.zoom || 1.25)) - 1) * adsT : 1;
  curZoom = zoom;
  const fov = (G.settings.fov + (e.sprint ? 6 : 0) + (e.dashT > 0 ? 10 : 0)) / zoom;
  if (Math.abs(cam.fov - fov) > .01) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 16); cam.updateProjectionMatrix(); }
  // scope overlay
  const scoped = s?.scope && adsT > .9 && e.alive;
  $('scope').style.display = 'none';
  // red dot / holo / 2x: you look through the sight window (crisp reticle); 4x / 8x: full scope — see scopes.js
  const rk = !scoped && !thirdActive && e.alive && !G.buildMode && adsT > .72 && (isSight(s?.optic) || s?.optic === 'classic') ? s.optic : '';
  const ret = $('reticle'), sightKey = scoped ? s.optic : rk;
  if (ret.dataset.o !== sightKey) { ret.dataset.o = sightKey; ret.innerHTML = sightKey ? sightSVG(sightKey) : ''; ret.className = sightKey ? 'on ' + (scoped ? 'scope' : 'sight') : ''; }
  if (sightKey) ret.style.opacity = scoped ? 1 : Math.min(1, (adsT - .72) / .2);
  // crosshair size from spread
  const ch = $('xhair');
  if (s && !s.melee && !s.utility && e.alive && !G.uiOpen) {
    const px = Math.tan(currentSpread(e, s) * Math.PI / 180) / Math.tan(cam.fov * Math.PI / 360) * innerHeight / 2;
    ch.style.setProperty('--gap', Math.max(4, Math.min(80, px)) + 'px');
    ch.style.opacity = adsT > .6 && !thirdActive ? 0 : 1;
  } else ch.style.opacity = W_melee(id) && e.alive ? .6 : 0;
  recoil.back *= Math.exp(-12 * dt); recoil.rot *= Math.exp(-10 * dt);
  sway.x *= Math.exp(-8 * dt); sway.y *= Math.exp(-8 * dt);
  if (flashT > 0) { flashT -= dt; if (flashT <= 0) flashSprite.material.opacity = 0; }
  flashLight.intensity *= Math.exp(-30 * dt);
  updateViewModel(dt, e, id, s, scoped, isSight(rk) ? rk : ''); // Classic Holo keeps the normal gun + its 3D sight
}
const W_melee = (id) => !!WEAPONS[id]?.melee;
// where the bottom of each on-screen sight's mount is (screen units: 0 = centre, -1 = bottom edge)
const SIGHT_MOUNT_NDC = { reddot: -.55, holo: -.42, x2: -.77 };

function updateViewModel(dt, e, id, s, scoped, sight = '') {
  if (!vmScene) return;
  const g = id ? e.gearOf(id) : null;
  const key = id + '|' + (g?.camo || '') + '|' + JSON.stringify(g?.att || {});
  if (key !== vmKey) {
    if (vm) vmScene.remove(vm);
    vm = id ? buildGun(id, { camo: g.camo, att: g.att }) : null; vmKey = key;
    if (vm) { vm.scale.setScalar(.42); vmScene.add(vm); }
  }
  if (!vm) return;
  vm.visible = e.alive && !scoped && !G.camOverride && tpT < .35 && !G.buildMode;
  equipT = Math.min(1, equipT + dt * 4);
  const ws = e.ws[id], now = performance.now();
  const reloading = ws?.reloadEnd > now;
  const moving = Math.hypot(e.vel.x, e.vel.z) > 2 && e.onGround;
  bobT += dt * (moving ? (e.sprint ? 13 : 9) : 1.5);
  const bobA = moving ? (e.ads ? .004 : e.sprint ? .03 : .014) : .003;
  const sy = vm.userData.sightY * .42;
  const hip = new THREE.Vector3(.36, -.34, -.75);
  let ads = new THREE.Vector3(0, -sy, -.62);
  // aiming through a red dot / holo / 2x: the sight is drawn on screen (scopes.js) and the gun sits right under it,
  // so its rail meets the sight's mount — it looks like one rifle with the sight on top
  const onSight = !!sight && adsT > .72;
  if (sight) {
    const z = -.55, ndcY = SIGHT_MOUNT_NDC[sight] ?? -.5, rail = (vm.userData.baseSightY ?? vm.userData.sightY) * .42;
    const depth = -z - (vm.userData.sightZ || 0) * .42; ads = new THREE.Vector3(0, ndcY * depth * Math.tan(Math.PI / 6) - rail, z);
  }
  for (const part of vm.userData.opticParts || []) part.visible = !onSight;
  const p = hip.clone().lerp(ads, adsT);
  p.x += Math.cos(bobT) * bobA - sway.x; p.y += Math.abs(Math.sin(bobT)) * bobA + sway.y;
  p.z += recoil.back * .5;
  p.y -= (1 - equipT) * .6;
  if (onSight) { p.copy(hip.clone().lerp(ads, adsT)); p.z += recoil.back * .25; p.y -= (1 - equipT) * .6; } // steady under the sight
  let rx = onSight ? recoil.rot * .1 : recoil.rot * .6, ry = 0, rz = 0;
  if (e.sprint && !e.ads) { ry = .6; rz = .25; p.x -= .05; p.y -= .06; rx -= .2; }
  if (reloading) { const r = 1 - (ws.reloadEnd - now) / (s.reload * 1000); const k = Math.sin(Math.min(1, r) * Math.PI); rx -= k * .7; rz += k * .4; p.y -= k * .12; }
  if (W_melee(id)) { const sw = e.avatar.swingT < 1 ? Math.sin(e.avatar.swingT * Math.PI) : 0; ry = -.3 - sw * 1.2; rx = -.2 + sw * .4; p.x += .05 - sw * .25; }
  if (e.dashT > 0) rz += .2;
  vm.position.copy(p); vm.rotation.set(rx, ry, rz);
  if (vm.userData.spin) { const sp = ws?.spin || 0; for (const b of vm.userData.spin) b.rotation.z += dt * sp * 40; vm.userData.spinG = (vm.userData.spinG || 0) + dt * sp * 40; }
  // muzzle flash sprite follows the muzzle
  if (flashSprite.material.opacity > 0) { vm.updateMatrixWorld(true); vm.userData.muzzle.getWorldPosition(flashSprite.position); }
  vmCam.fov = 60; vmCam.position.set(0, 0, 0); vmCam.rotation.set(0, 0, 0); vmCam.updateMatrixWorld(true);
}

export function renderViewModel() {
  if (!vmScene || !vm || !vm.visible) return;
  G.renderer.clearDepth();
  G.renderer.render(vmScene, vmCam);
}
export function resetViewModel() { vmKey = ''; adsT = 0; equipT = 0; }
