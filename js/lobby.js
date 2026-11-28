import { DANCES } from './avatar.js';
import { playMusic, stopMusic } from './audio.js';
import { buildFront, refreshFront, mountStage, stageEmote, frontShown, setFrontHooks, modeSelectOpen, closeModeSelect } from './frontend.js';
import { tr } from './i18n.js';
// The lobby: everyone online spawns here, can walk around, chat, and test guns on the range dummies.
import { THREE, disposeGroup, applyTheme, textSprite } from './engine.js';
import { G } from './state.js';
import { VERSION, WEAPONS } from './config.js';
import { clearWorld, moveBody, addBox, removeBox } from './world.js';
import { buildLobby } from './maps.js';
import { Entity } from './entity.js';
import { updateLocal, setPlayerHooks, resetViewModel } from './player.js';
import { updateCombatFx, clearCombat, remoteShot } from './combat.js';
import { hudShow, renderHud, hitMarker } from './hud.js';
import { $, show, hide, toast, chatLine, setChatHandler, canChat, bigMessage } from './ui.js';
import { sfx } from './audio.js';
import { A, levelProgress, myLevel, myLoadout, myGear, myLook, myEmotes, leaderboard, isAdmin, credits } from './account.js';
import { COSMETICS } from './config.js';
import { esc } from './ui.js';
import { openPanel, closePanel, setMenuHooks, inviteToast, bpReadyCount } from './menus.js';
import * as net from './net.js';

let L = null;
export { openPanel, closePanel };

export function enterLobby() {
  G.mode = 'hub'; G.match = null; G.camOverride = null;
  if (G.world) { G.scene.remove(G.world); disposeGroup(G.world); }
  G.world = new THREE.Group(); G.scene.add(G.world);
  G.entities.clear(); clearWorld(); clearCombat(); resetViewModel();
  const info = buildLobby(); applyTheme(info.theme);
  L = { info, remotes: new Map(), dummies: [], board: null };
  const e = new Entity({ id: G.myId, name: G.name, team: 'lobby', kind: 'local' });
  applyGear(e);
  e.pos.copy(info.spawn); e.addToWorld(); G.local = e;
  G.cam.yaw = 0; G.cam.pitch = 0;
  // range dummies
  info.dummies.forEach((p, i) => {
    const d = new Entity({ id: 'dummy' + i, name: 'Target Dummy', team: 'dummy', kind: 'dummy' });
    d.avatar.setName('🎯 Dummy', 'ffa'); d.pos.copy(p); d.yaw = 0; d.avatar.group.rotation.y = 0; d.home = p.clone(); d.size = info.targetSize || 1; d.avatar.group.scale.setScalar(d.size);
    d.addToWorld(); L.dummies.push(d);
  });
  // moving + jumping targets
  (info.movers || []).forEach((mv, i) => {
    const d = new Entity({ id: 'mover' + i, name: 'Target', team: 'dummy', kind: 'dummy' });
    d.avatar.setName(mv.kind === 'jump' ? '⤴ Jumper' : '↔ Mover', 'ffa'); d.home = new THREE.Vector3(mv.x, 0, mv.z); d.pos.copy(d.home); d.yaw = 0; d.avatar.group.rotation.y = (mv.face || 0) * Math.PI / 2; d.motion = mv; d.size = info.targetSize || 1; d.avatar.group.scale.setScalar(d.size);
    d.addToWorld(); L.dummies.push(d);
  });
  initDrill(info.drill);
  hudShow(true); $('topBar').innerHTML = '<span class="tTime">LOBBY</span>'; $('modeTag').textContent = '🎯 Shooting range — shoot the dummies to test your guns';
  hide('endScreen'); hide('deathScreen'); show('hubHud', 'block');
  setFrontHooks({ toRange, openWheel: toggleWheel });
  setMenuHooks({ onPanelClosed: () => { if (G.mode === 'hub' && G.hubView === 'menu') { G.uiOpen = 'front'; refreshFront(); mountStage(); } } });
  $('rangeBack').onclick = toMenu;
  $('hubVer').textContent = 'v' + VERSION;
  renderAccountCard(); setNetStatus();
  setChatHandler(text => { if (!canChat()) return; chatLine(G.name, text, '#8feaff'); net.sendHubChat(text); });
  setPlayerHooks({ onTab: null, onEscape: () => { if (wheelOpen) return closeWheel(); if (G.uiOpen === 'panel') return closePanel(); if (modeSelectOpen()) return closeModeSelect(); if (G.hubView === 'range') toMenu(); }, onEmote: toggleWheel, onDigit: (n) => wheelPick(n) });
  G.onHitMarker = hitMarker; G.onLocalHurt = null; G.onWeaponChange = null;
  setMenuHooks({ reenter: () => net.leaveHub().then(enterLobby), refreshCard: renderAccountCard, refreshGear: () => applyGear(G.local) });
  net.hubEvents.onPos = onHubPos; net.hubEvents.onLeave = (id) => { const r = L?.remotes.get(id); if (r) { r.removeFromWorld(); L.remotes.delete(id); } };
  net.hubEvents.onChat = (n, t) => chatLine(n, t, '#cfe0f2');
  net.hubEvents.onCount = (c) => { $('hubOnline').textContent = c + ' online'; };
  net.hubEvents.onInvite = (p) => { if (A.user && p.to === A.user.id) inviteToast(p.n, p.code); };
  const lk = myLook();
  net.setHubMeta({ uid: A.user?.id || null, lvl: myLevel(), lk: [lk.skin, lk.name] });
  net.setMyPartyInfo({ lvl: myLevel(), look: lk, uid: A.user?.id || null, loadout: myLoadout(), gear: myGear() });
  net.joinHub().then(ok => setNetStatus(ok));
  refreshBoard();
  toMenu();
  if (net.P.code && net.P.status === 'lobby') openPanel('party');
}
// ---------- reaction drill: shoot the green cube, then the 3 cubes that pop up, as fast as you can (5 rounds) ----------
let D = null;
const DRILL_KEY = 'arena_drill_best';
function cube(p, color, size = 1.8, reuse = null) {
  const m = reuse || new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .7 }));
  if (!reuse) { m.position.copy(p); G.world.add(m); }
  const h = size / 2, b = addBox([p.x - h, p.y - h, p.z - h], [p.x + h, p.y + h, p.z + h], { mesh: m, kind: 'target' });
  return { m, b };
}
function initDrill(cfg) {
  if (!cfg) { D = null; return; }
  D = { cfg, start: cube(cfg.start, 0x39ff88, cfg.startSize || 1.6), cubes: [], round: 0, times: [], t0: 0, next: 0, best: +(localStorage.getItem(DRILL_KEY) || 0) || null };
  G.drill = D;
  G.onTargetHit = (b) => {
    if (!D) return;
    if (b === D.start.b) { if (D.round) return; sfx.click(); removeBox(D.start.b); D.start.m.visible = false; D.round = 1; D.times = []; D.next = performance.now() + 900; drillPanel(); return; }
    const c = D.cubes.find(x => x.b === b); if (!c) return;
    removeBox(c.b); G.world.remove(c.m); D.cubes = D.cubes.filter(x => x !== c); sfx.hitmark?.();
    if (!D.cubes.length) {
      const t = (performance.now() - D.t0) / 1000; D.times.push(t); sfx.medal?.(t < .9 ? 2 : 1);
      bigMessage(t.toFixed(2) + 's', t < .8 ? 'INSANE!' : t < 1.2 ? 'Great!' : t < 1.8 ? 'Good' : 'Keep practising', t < 1.2 ? '#7dffae' : '#fff', 900);
      if (D.round >= 5) { const avg = D.times.reduce((a, b) => a + b, 0) / D.times.length; if (!D.best || avg < D.best) { D.best = avg; try { localStorage.setItem(DRILL_KEY, avg.toFixed(3)); } catch {} toast('🏆 New best: ' + avg.toFixed(2) + 's', 'good'); } D.round = 0; D.start.m.visible = true; D.start.b = cube(D.cfg.start, 0x39ff88, D.cfg.startSize || 1.6, D.start.m).b; }
      else { D.round++; D.next = performance.now() + 1000; }
      drillPanel();
    }
  };
  drillPanel();
}
function updateDrill(now) {
  if (!D) return;
  D.start.m.rotation.y += .02; D.start.m.material.emissiveIntensity = D.round ? .15 : .5 + Math.sin(now / 200) * .3;
  for (const c of D.cubes) c.m.rotation.y += .03;
  if (D.round && !D.cubes.length && D.next && now > D.next) {
    D.next = 0; const [x0, y0, x1, y1, z] = D.cfg.area;
    for (let i = 0; i < 3; i++) D.cubes.push(cube(new THREE.Vector3(x0 + Math.random() * (x1 - x0), y0 + Math.random() * (y1 - y0), z + Math.random() * 8), [0xff3d5a, 0xffd400, 0x3ee8ff][i], D.cfg.size || 1.6));
    D.t0 = now;
  }
}
function drillPanel() {
  const el = $('drillPanel'); if (!el || !D) return;
  const avg = D.times.length ? D.times.reduce((a, b) => a + b, 0) / D.times.length : null;
  el.innerHTML = `<b>${tr('REACTION DRILL')}</b><span>${D.round ? `${tr('Round')} ${D.round}/5` : tr('Shoot the green cube to start')}</span>
    <div>${D.times.map((t, i) => `<i>${i + 1}: ${t.toFixed(2)}s</i>`).join('')}</div>${avg ? `<small>${tr('Average')} ${avg.toFixed(2)}s</small>` : ''}<small>${tr('Best')}: ${D.best ? D.best.toFixed(2) + 's' : '—'}</small>`;
}

// main menu ⇄ firing range
export function toMenu() {
  G.hubView = 'menu'; closeWheel();
  if (document.pointerLockElement) document.exitPointerLock();
  hudShow(false); hide('rangeBar'); hide('drillPanel'); hide('clickToPlay');
  G.uiOpen = 'front'; frontShown(true);
}
function toRange() {
  if (G.local && L?.info) { G.local.pos.copy(L.info.spawn); G.local.vel.set(0, 0, 0); G.cam.yaw = 0; G.cam.pitch = 0; }
  G.hubView = 'range'; frontShown(false); G.uiOpen = null;
  hudShow(true); show('rangeBar', 'flex'); show('drillPanel', 'flex'); drillPanel();
  G.renderer.domElement.requestPointerLock?.()?.catch?.(() => {});
}

export function applyGear(e) {
  if (!e) return;
  e.loadout = myLoadout(); e.gear = myGear(); e.slot = 'primary'; e.resetAmmo();
  e.avatar.setLook(myLook());
  resetViewModel();
  net.setMyPartyInfo({ loadout: e.loadout, gear: e.gear, look: myLook() });
}

export function renderAccountCard() {
  refreshFront();
  $('hubName').textContent = G.name;
  const lp = levelProgress();
  if (A.guest) {
    $('hubLevel').innerHTML = `<span class="lvlBadge guest">GUEST</span> <span class="muted small">Progress isn't saved</span> <button class="miniBtn" id="guestSignIn">Sign in / Sign up</button>`;
    $('guestSignIn').onclick = () => openPanel('account');
  } else $('hubLevel').innerHTML = `<span class="lvlBadge">LV ${lp.level}</span><div class="xpBar small"><div style="width:${lp.into / lp.need * 100}%"></div></div><span class="small">${lp.into}/${lp.need} XP</span> <span class="coins">🪙 ${credits()}</span>`;
  $('btnAdmin').style.display = isAdmin() ? 'inline-flex' : 'none';
  net.setHubMeta({ lvl: myLevel() });
}
function setNetStatus(ok) {
  const el = $('hubNet');
  if (!net.online) { el.textContent = '● OFFLINE — vs bots only'; el.className = 'net off'; }
  else if (ok === false) { el.textContent = '● Could not reach Supabase'; el.className = 'net off'; }
  else { el.textContent = '● ONLINE'; el.className = 'net on'; }
}
function onHubPos(id, name, d, lvl, lk, em) {
  if (G.mode !== 'hub' || !L) return;
  let r = L.remotes.get(id);
  if (!r) { r = new Entity({ id, name, team: 'lobby', kind: 'remote' }); r.avatar.setName(`[${lvl || 1}] ${name}`, 'ffa'); r.pos.set(d[0], d[1], d[2]); r.addToWorld(); L.remotes.set(id, r); }
  if (lk) r.avatar.setLook({ skin: lk[0], name: lk[1] });
  r.target.set(d[0], d[1], d[2]); r.targetYaw = d[3]; r.targetPitch = d[4] || 0;
  if (d[5] && WEAPONS[d[5]]) r.avatar.setHeld(d[5]);
  if (d[6]) for (const s of d[6]) remoteShot(r, s);
  if (em && em[1] !== r.emoteSeen) { r.emoteSeen = em[1]; r.avatar.playEmote(em[0]); r.emoteUntil = performance.now() + (DANCES.has(em[0]) ? 1e9 : 4000); }
}

// ---------- emotes (X opens the wheel, 1-8 picks; camera goes third-person while you emote) ----------
let wheelOpen = false, emoteSeq = 0;
function toggleWheel() { if (wheelOpen) return closeWheel(); if ((G.uiOpen && G.uiOpen !== 'front') || G.mode !== 'hub') return;
  const list = myEmotes().slice(0, 8); const el = $('emoteWheel');
  el.innerHTML = `<b>EMOTES</b>${list.map((k, i) => `<button data-e="${k}"><small>${i + 1}</small>${COSMETICS[k].icon} ${esc(COSMETICS[k].name)}</button>`).join('')}<small class="muted">Unlock more in the Locker • X to close</small>`;
  el.onclick = (ev) => { const b = ev.target.closest('[data-e]'); if (b) doEmote(b.dataset.e); };
  el.style.display = 'flex'; wheelOpen = true; }
function closeWheel() { wheelOpen = false; const el = $('emoteWheel'); if (el) el.style.display = 'none'; }
function wheelPick(n) { if (!wheelOpen) return false; const k = myEmotes()[n - 1]; if (k) doEmote(k); return true; }
function doEmote(id) {
  closeWheel(); if (stageEmote(id)) return; const e = G.local; if (!e) return;
  const loop = DANCES.has(id), t0 = performance.now();
  e.emote = { id, seq: ++emoteSeq }; e.emoteUntil = t0 + (loop ? 1e9 : 4000); e.avatar.playEmote(id);
  if (loop) playMusic(id);
  const yaw0 = G.cam.yaw;
  G.camOverride = (cam) => { const t = (performance.now() - t0) / 1000; const a = yaw0 + Math.PI + t * .4;
    cam.position.set(e.pos.x - Math.sin(a) * 11, e.pos.y + 6, e.pos.z - Math.cos(a) * 11); cam.lookAt(e.pos.x, e.pos.y + 3, e.pos.z); };
  e.avatar.group.visible = true;
}
function endEmote(e) { e.emote = null; e.emoteUntil = 0; e.avatar.stopEmote(); G.camOverride = null; stopMusic(); }

// 3D top-players board
async function refreshBoard() {
  if (!net.online || !L) return;
  let rows = []; try { rows = await leaderboard('xp', false, 8); } catch {}
  if (!L) return;
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d'); if (!x) return;
  x.fillStyle = '#0b1424'; x.fillRect(0, 0, 512, 512);
  x.fillStyle = '#ffd34e'; x.font = 'bold 40px Segoe UI'; x.textAlign = 'center'; x.fillText(tr('🏆 TOP PLAYERS'), 256, 60);
  x.textAlign = 'left'; x.font = 'bold 26px Segoe UI';
  rows.forEach((r, i) => { const y = 120 + i * 48; x.fillStyle = ['#ffd34e', '#d9e2ec', '#e3a36b'][i] || '#fff'; x.fillText(`${i + 1}. ${String(r.username).slice(0, 14)}`, 40, y); x.fillStyle = '#62e7ff'; x.textAlign = 'right'; x.fillText(`Lv ${r.level}`, 470, y); x.textAlign = 'left'; });
  if (!rows.length) { x.fillStyle = '#7d8ea3'; x.fillText(tr('No players yet!'), 40, 140); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ map: t }));
  board.position.set(-59.4, 9, 20); board.rotation.y = Math.PI / 2; G.world.add(board);
}

export function updateLobby(dt) {
  if (!L) return;
  const e = G.local;
  if (e.emoteUntil) { const moving = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].some(k => G.input.keys[k]) || G.input.mouseL;
    if (moving || performance.now() > e.emoteUntil) endEmote(e); else e.avatar.animate(dt, false, false); }
  updateLocal(dt);
  if (e.pos.y < -30) { e.pos.copy(L.info.spawn); e.vel.set(0, 0, 0); }
  // send position + weapon + shots for others to see
  const shots = e.shotQueue.splice(0, 4);
  net.sendHubPos({ pos: e.pos, yaw: e.yaw, emote: e.emote, extra: [+e.pitch.toFixed(2), e.weaponId(), shots.length ? shots : 0] }, shots.length > 0);
  for (const r of L.remotes.values()) {
    const gap = r.pos.distanceTo(r.target); r.pos.lerp(r.target, 1 - Math.exp(-12 * dt));
    let d = r.targetYaw - r.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); r.yaw += d * Math.min(1, dt * 12);
    r.pitch += (r.targetPitch - r.pitch) * Math.min(1, dt * 12);
    r.avatar.group.rotation.y = r.yaw + Math.PI; r.avatar.lookPitch = r.pitch; if (r.emoteUntil && (gap > .3 || performance.now() > r.emoteUntil)) { r.emoteUntil = 0; r.avatar.stopEmote(); } r.avatar.animate(dt, gap > .15, false);
  }
  // dummies heal up and come back after "dying"
  const now = performance.now();
  updateDrill(now);
  const tt = now / 1000;
  for (const d of L.dummies) {
    if (d.motion && !d.dead) {
      const mv = d.motion;
      if (mv.kind === 'slide') d.pos[mv.axis || 'x'] = d.home[mv.axis || 'x'] + Math.sin(tt * mv.speed) * mv.amp;
      else d.pos.y = d.home.y + Math.max(0, Math.sin(tt * mv.speed)) * mv.amp;
      d.avatar.group.position.copy(d.pos);
    }
    if (d.dead) { if (!d.backAt) d.backAt = now + 1500; if (now > d.backAt) { d.dead = false; d.hp = 100; d.avatar.group.visible = true; d.backAt = 0; } }
    else if (now - d.lastHurt > 2500) d.hp = Math.min(100, d.hp + 40 * dt);
    d.avatar.animate(dt, false, false);
  }
  updateCombatFx(dt);
  renderHud();
  $('clickToPlay').style.display = G.hubView === 'range' && !G.input.locked && !G.uiOpen ? 'block' : 'none';
}
