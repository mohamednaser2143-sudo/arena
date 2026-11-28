// Entry point: boot, sign-in, main loop.
import { buildFront } from './frontend.js';
import { tickCamos } from './guns.js';
import { G, loadSettings, saveSettings } from './state.js';
import { initEngine, updateEnvironment, updateParticles } from './engine.js';
import { initInput, initViewModel, updateCamera, renderViewModel } from './player.js';
import { enterLobby, updateLobby, openPanel, closePanel } from './lobby.js';
import { authForm } from './menus.js';
import { A, restoreSession, signOut } from './account.js';
import { updateMatch, setMatchExit, leaveMatch, matchPresenceLeft } from './match.js';
import { $, show, hide } from './ui.js';
import * as net from './net.js';
import { initI18n } from './i18n.js';

loadSettings();
initI18n();
initEngine();
initViewModel();
initInput();
G.renderer.autoClear = false;
setMatchExit(() => enterLobby());
net.onPresenceLeave(matchPresenceLeft);

// ---------- buttons ----------
buildFront();
const btn = { btnPlay: 'play', btnMulti: 'multi', btnLoadout: 'loadout', btnArmory: 'armory', btnLocker: 'locker', btnPass: 'pass', btnMissions: 'missions', btnProfile: 'profile', btnLeader: 'leader', btnFriends: 'friends', btnSettings: 'settings', btnAdmin: 'admin' };
for (const [id, panel] of Object.entries(btn)) $(id).onclick = () => openPanel(panel);
$('panelClose').onclick = () => closePanel();
$('setBtn').onclick = () => openPanel('settings'); // change sensitivity etc. without leaving the match
$('menuPanel').addEventListener('pointerdown', (e) => { if (e.target.id === 'menuPanel') closePanel(); });
$('endBack').onclick = () => leaveMatch();
$('invBtn').onclick = () => G.onInvToggle?.();
addEventListener('keydown', (e) => { if (e.code === 'KeyO' && G.mode === 'match' && !G.uiOpen) openPanel('settings'); });
$('invClose').onclick = () => G.onInvToggle?.();
$('endSpec').onclick = () => { hide('endScreen'); show('brSpec'); }; // Battle Royale: keep watching after you're out
$('leaveBtn').onclick = () => {
  const b = $('leaveBtn');
  if (G.match?.over || b.dataset.arm) { delete b.dataset.arm; b.textContent = '⏏ Leave'; leaveMatch(); return; }
  b.dataset.arm = '1'; b.textContent = 'Click again to leave'; setTimeout(() => { delete b.dataset.arm; b.textContent = '⏏ Leave'; }, 3000);
};
$('clickToPlay').onclick = () => G.renderer.domElement.requestPointerLock?.()?.catch?.(() => {});

// ---------- start screen ----------
let started = false;
function begin() {
  hide('nameModal'); hide('loading'); saveSettings();
  enterLobby();
  if (!started) { started = true; loop.last = performance.now(); requestAnimationFrame(loop); }
}
async function boot() {
  if (await restoreSession()) {
    if (A.profile?.banned) { await signOut(); hide('loading'); show('bannedModal'); return; }
    begin(); return;
  }
  hide('loading'); show('nameModal');
  authForm($('authBody'), begin);
}
boot();

// ---------- main loop (fixed 60 Hz simulation, render every frame) ----------
const STEP = 1 / 60;
let acc = 0;
function loop(t) {
  requestAnimationFrame(loop);
  tickCamos(Math.min(.05, (t - (loop.lastCamo || t)) / 1000)); loop.lastCamo = t;
  const dt = Math.min(.25, (t - loop.last) / 1000); loop.last = t;
  acc += dt;
  let steps = 0;
  while (acc >= STEP && steps < 8) {
    if (G.mode === 'hub') updateLobby(STEP);
    else if (G.mode === 'match') updateMatch(STEP);
    G.time += STEP; acc -= STEP; steps++;
  }
  if (steps >= 8) acc = 0;
  const inMatch = G.mode === 'match'; if (loop.im !== inMatch) { loop.im = inMatch; $('leaveBtn').style.display = $('setBtn').style.display = inMatch ? 'block' : 'none'; }
  updateCamera(dt);
  updateEnvironment(dt);
  updateParticles(dt);
  G.renderer.clear();
  G.renderer.render(G.scene, G.camera);
  renderViewModel();
}

// handy for debugging from the browser console: ARENA.G
window.ARENA = { G };
