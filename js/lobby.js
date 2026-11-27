import { tr } from './i18n.js';
// The lobby: everyone online spawns here, can walk around, chat, and test guns on the range dummies.
import { THREE, disposeGroup, applyTheme, textSprite } from './engine.js';
import { G } from './state.js';
import { VERSION, WEAPONS } from './config.js';
import { clearWorld, moveBody } from './world.js';
import { buildLobby } from './maps.js';
import { Entity } from './entity.js';
import { updateLocal, setPlayerHooks, resetViewModel } from './player.js';
import { updateCombatFx, clearCombat, remoteShot } from './combat.js';
import { hudShow, renderHud, hitMarker } from './hud.js';
import { $, show, hide, toast, chatLine, setChatHandler, canChat } from './ui.js';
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
    d.avatar.setName('🎯 Dummy', 'ffa'); d.pos.copy(p); d.yaw = 0; d.avatar.group.rotation.y = 0; d.home = p.clone();
    d.addToWorld(); L.dummies.push(d);
  });
  hudShow(true); $('topBar').innerHTML = '<span class="tTime">LOBBY</span>'; $('modeTag').textContent = '🎯 Shooting range — shoot the dummies to test your guns';
  hide('endScreen'); hide('deathScreen'); show('hubHud', 'block');
  $('hubVer').textContent = 'v' + VERSION;
  renderAccountCard(); setNetStatus();
  setChatHandler(text => { if (!canChat()) return; chatLine(G.name, text, '#8feaff'); net.sendHubChat(text); });
  setPlayerHooks({ onTab: null, onEscape: () => { closeWheel(); closePanel(); }, onEmote: toggleWheel, onDigit: (n) => wheelPick(n) });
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
  if (net.P.code && net.P.status === 'lobby') openPanel('party');
}

export function applyGear(e) {
  if (!e) return;
  e.loadout = myLoadout(); e.gear = myGear(); e.slot = 'primary'; e.resetAmmo();
  e.avatar.setLook(myLook());
  resetViewModel();
  net.setMyPartyInfo({ loadout: e.loadout, gear: e.gear, look: myLook() });
}

export function renderAccountCard() {
  $('hubName').textContent = G.name;
  const lp = levelProgress();
  if (A.guest) {
    $('hubLevel').innerHTML = `<span class="lvlBadge guest">GUEST</span> <span class="muted small">Progress isn't saved</span> <button class="miniBtn" id="guestSignIn">Sign in / Sign up</button>`;
    $('guestSignIn').onclick = () => openPanel('account');
  } else $('hubLevel').innerHTML = `<span class="lvlBadge">LV ${lp.level}</span><div class="xpBar small"><div style="width:${lp.into / lp.need * 100}%"></div></div><span class="small">${lp.into}/${lp.need} XP</span> <span class="coins">🪙 ${credits()}</span>`;
  $('btnAdmin').style.display = isAdmin() ? 'inline-flex' : 'none';
  { const n = bpReadyCount(), b = $('btnPass'); if (b) { let d = b.querySelector('.bpDot'); if (!d) { d = document.createElement('i'); d.className = 'bpDot'; b.appendChild(d); } d.textContent = n || ''; d.style.display = n ? 'flex' : 'none'; } }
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
  if (em && em[1] !== r.emoteSeen) { r.emoteSeen = em[1]; r.avatar.playEmote(em[0]); r.emoteUntil = performance.now() + 4000; }
}

// ---------- emotes (X opens the wheel, 1-8 picks; camera goes third-person while you emote) ----------
let wheelOpen = false, emoteSeq = 0;
function toggleWheel() { if (wheelOpen) return closeWheel(); if (G.uiOpen || G.mode !== 'hub') return;
  const list = myEmotes().slice(0, 8); const el = $('emoteWheel');
  el.innerHTML = `<b>EMOTES</b>${list.map((k, i) => `<button data-e="${k}"><small>${i + 1}</small>${COSMETICS[k].icon} ${esc(COSMETICS[k].name)}</button>`).join('')}<small class="muted">Unlock more in the Locker • X to close</small>`;
  el.onclick = (ev) => { const b = ev.target.closest('[data-e]'); if (b) doEmote(b.dataset.e); };
  el.style.display = 'flex'; wheelOpen = true; }
function closeWheel() { wheelOpen = false; const el = $('emoteWheel'); if (el) el.style.display = 'none'; }
function wheelPick(n) { if (!wheelOpen) return false; const k = myEmotes()[n - 1]; if (k) doEmote(k); return true; }
function doEmote(id) {
  closeWheel(); const e = G.local; if (!e) return;
  e.emote = { id, seq: ++emoteSeq }; e.emoteUntil = performance.now() + 4000; e.avatar.playEmote(id);
  const yaw0 = G.cam.yaw;
  G.camOverride = (cam) => { const t = (performance.now() - (e.emoteUntil - 4000)) / 1000; const a = yaw0 + Math.PI + t * .4;
    cam.position.set(e.pos.x - Math.sin(a) * 11, e.pos.y + 6, e.pos.z - Math.cos(a) * 11); cam.lookAt(e.pos.x, e.pos.y + 3, e.pos.z); };
  e.avatar.group.visible = true;
}
function endEmote(e) { e.emote = null; e.emoteUntil = 0; e.avatar.stopEmote(); G.camOverride = null; }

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
  for (const d of L.dummies) {
    if (d.dead) { if (!d.backAt) d.backAt = now + 1500; if (now > d.backAt) { d.dead = false; d.hp = 100; d.avatar.group.visible = true; d.backAt = 0; } }
    else if (now - d.lastHurt > 2500) d.hp = Math.min(100, d.hp + 40 * dt);
    d.avatar.animate(dt, false, false);
  }
  updateCombatFx(dt);
  renderHud();
  $('clickToPlay').style.display = !G.input.locked && !G.uiOpen ? 'block' : 'none';
}
