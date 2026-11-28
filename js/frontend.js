// The main menu ("front end"): your character on a stage, tabs along the top, the selected mode + a big PLAY button.
// The old shooting-range lobby is still there — FIRING RANGE drops you into it, Esc brings you back.
import { G } from './state.js';
import { $, esc, toast } from './ui.js';
import { icon } from './icons.js';
import { mountPreview, unmountPreview, showAvatar } from './preview.js';
import { A, levelProgress, credits, myLook, myLoadout, myGear, isAdmin, bpXp } from './account.js';
import { openPanel, solo, soloBuild, startSolo, quickPlay, bpReadyCount } from './menus.js';
import { MODES, BOT_DIFF, BATTLE_PASS, SETS, bpTier, PREVIEW, COSMETICS } from './config.js';
import { MAP_INFO, MAP_KEYS, mapPreviewUrl } from './maps.js';
import { tr } from './i18n.js';
import { sfx, playMusic, stopMusic } from './audio.js';
import { DANCES } from './avatar.js';
import * as net from './net.js';

const SKEY = 'arena_front_sel';
export const sel = Object.assign({ online: false }, (() => { try { return JSON.parse(localStorage.getItem(SKEY) || '{}'); } catch { return {}; } })());
if (sel.solo) Object.assign(solo, sel.solo);
if (!MODES[solo.mode]) solo.mode = 'br';
const save = () => { try { localStorage.setItem(SKEY, JSON.stringify({ online: sel.online, solo })); } catch {} };

let hooks = {}, emoteTimer = 0;
export function setFrontHooks(h) { Object.assign(hooks, h); }
const isMenu = () => G.mode === 'hub' && G.hubView === 'menu';

// mode art: each mode gets its own colours + a big icon in the card
export const MODE_ART = {
  br: ['#1e6fd9', '#62e7ff', 'pass'], br2: ['#2a8a4a', '#9cff6a', 'users'], ffa: ['#b0182a', '#ff6a3d', 'skull'], tdm: ['#1d3fa8', '#ff3d5a', 'users'],
  gungame: ['#6a1db0', '#ff4dd2', 'swap'], duel: ['#a86a10', '#ffd34e', 'target'], kc: ['#0f7a6a', '#ffd34e', 'shield'], hardpoint: ['#a8401d', '#ffb020', 'map'],
  infected: ['#2f6a12', '#a8ff3a', 'skull'], snipers: ['#203048', '#8fd0ff', 'scope'], range: ['#283246', '#62e7ff', 'target'],
};
export const modeArtCss = (k) => { const [a, b] = MODE_ART[k] || ['#25324a', '#62e7ff']; return `linear-gradient(135deg,${a},${b})`; };
// the text under the mode name: "VS BOTS • NORMAL • BUILD • 16 PLAYERS"
export function modeSummary() {
  const M = MODES[solo.mode], parts = [sel.online ? tr('ONLINE') : tr('VS BOTS')];
  if (!sel.online) parts.push(tr(BOT_DIFF[solo.diff]?.label || ''));
  if (M?.br) parts.push(soloBuild() ? tr('BUILD') : tr('NO BUILD'));
  if (!sel.online) parts.push(M?.br ? `${solo.brSize} ${tr('PLAYERS')}` : solo.mode === 'duel' ? (solo.duel === 2 ? '2v2' : '1v1') : solo.mode === 'tdm' ? `${solo.team}v${solo.team}` : `${solo.bots} ${tr('BOTS')}`);
  if (!M?.br && !sel.online && solo.map !== 'random') parts.push(MAP_INFO[solo.map]?.name || '');
  return parts.filter(Boolean).map(s => String(s).toUpperCase()).join(' • ');
}

// ---------- build the screen ----------
export function buildFront() {
  const el = $('front'); if (!el) return;
  const tabs = [['btnPlayTab', 'play', 'PLAY'], ['btnLoadout', 'loadout', 'LOADOUT'], ['btnLocker', 'locker', 'LOCKER'], ['btnArmory', 'armory', 'ARMORY'], ['btnShop', 'shop', 'SHOP'], ['btnPass', 'pass', 'BATTLE PASS'], ['btnMissions', 'missions', 'MISSIONS'], ['btnProfile', 'career', 'CAREER']];
  el.innerHTML = `
  <div class="fBg"><i class="ray r1"></i><i class="ray r2"></i><i class="ray r3"></i><i class="grid"></i></div>
  <header class="fTop">
    <div class="fLogo">BASEPLATE<b>ARENA</b></div>
    <nav class="fNav">${tabs.map(([id, ic, n], i) => `<button class="fTab ${i === 0 ? 'on' : ''}" id="${id}" data-tab="${ic}">${tr(n)}</button>`).join('')}</nav>
    <div class="fRight">
      <div class="fCoins" id="fCoins" title="Coins">${icon('coin')}<b>0</b></div>
      <div class="fLvl" id="fLvl" title="Level"></div>
      <button class="fIco" id="btnFriends" title="${tr('Friends')}">${icon('friends')}</button>
      <button class="fIco" id="btnLeader" title="${tr('Leaders')}">${icon('trophy')}</button>
      <button class="fIco" id="btnSettings" title="${tr('Settings')}">${icon('gear')}</button>
      <button class="fIco adminIco" id="btnAdmin" title="Admin">${icon('shield')}</button>
    </div>
  </header>
  <div class="fStage" id="fStage"></div>
  <div class="fPlate"><b id="hubName"></b><span id="fPlateLvl"></span></div>
  <button class="fEmote" id="fEmote" title="${tr('Emotes')} (X)">${icon('dance')}<span>${tr('EMOTE')}</span></button>
  <aside class="fLeft">
    <div class="fCard fParty" id="fParty"></div>
    <button class="fCard fBp" id="fBp"></button>
    <button class="fCard fSetCard" id="fSet"></button>
    <button class="fCard fRangeBtn" id="fRange">${icon('target')}<div><b>${tr('FIRING RANGE')}</b><small>${tr('Walk around, test guns on dummies, meet players')}</small></div></button>
  </aside>
  <div class="fPlay">
    <button class="fMode" id="fMode"></button>
    <button class="fPlayBtn" id="fPlayGo">${tr('PLAY')}</button>
  </div>
  <div class="fStatus"><span id="hubNet" class="net">●</span> <span id="hubOnline"></span> <span id="hubVer" class="muted"></span></div>
  <div id="hubLevel" style="display:none"></div>`;
  // tabs
  const panel = { play: null, loadout: 'loadout', locker: 'locker', armory: 'armory', shop: 'shop', pass: 'pass', missions: 'missions', career: 'profile' };
  el.querySelectorAll('.fTab').forEach(b => b.onclick = () => { sfx.click(); const p = panel[b.dataset.tab]; if (p) openPanel(p); });
  for (const [id, p] of [['btnFriends', 'friends'], ['btnLeader', 'leader'], ['btnSettings', 'settings'], ['btnAdmin', 'admin']]) $(id).onclick = () => openPanel(p);
  $('fMode').onclick = () => openModeSelect();
  $('fPlayGo').onclick = () => playNow();
  $('fRange').onclick = () => hooks.toRange?.();
  $('fBp').onclick = () => openPanel('pass');
  $('fSet').onclick = () => openPanel('shop');
  $('fEmote').onclick = () => hooks.openWheel?.();
  refreshFront();
}

// keeps the numbers / cards in sync (coins, level, battle pass, party, mode card)
export function refreshFront() {
  if (!$('fCoins')) return;
  $('fCoins').querySelector('b').textContent = A.guest ? '—' : credits().toLocaleString();
  const lp = levelProgress();
  $('fLvl').innerHTML = A.guest ? `<button class="fGuest" id="guestSignIn">${tr('Sign in / Sign up')}</button>`
    : `<div class="ring" style="--p:${Math.round(lp.into / lp.need * 100)}"><b>${lp.level}</b></div><small>${lp.into}/${lp.need} XP</small>`;
  if ($('guestSignIn')) $('guestSignIn').onclick = () => openPanel('account');
  $('hubName').textContent = G.name || '';
  $('fPlateLvl').textContent = A.guest ? tr('GUEST') : `${tr('LEVEL')} ${lp.level}`;
  $('btnAdmin').style.display = isAdmin() ? 'grid' : 'none';
  // battle pass card
  const xp = bpXp(), tier = bpTier(xp), into = xp % BATTLE_PASS.tierXp, ready = bpReadyCount();
  $('fBp').innerHTML = `${icon('pass')}<div><b>${tr('BATTLE PASS')}</b><small>${A.guest ? tr('Sign in to earn rewards') : `${tr('Tier')} ${tier} / ${BATTLE_PASS.tiers}`}</small><div class="bar"><i style="width:${A.guest ? 0 : Math.round(into / BATTLE_PASS.tierXp * 100)}%"></i></div></div>${ready ? `<span class="fBadge">${ready}</span>` : ''}`;
  $('btnPass').classList.toggle('hasNew', ready > 0);
  // featured set card (rotates daily)
  const setIds = Object.keys(SETS), fs = SETS[setIds[Math.floor(Date.now() / 864e5) % setIds.length]];
  if (fs) $('fSet').innerHTML = `<i class="fSetSw" style="background:linear-gradient(135deg,${fs.colors[0]},${fs.colors[1]})"></i><div><b>${tr('ITEM SHOP')}</b><small>${tr('Featured set')}: ${esc(fs.name)} • ${fs.price.toLocaleString()} ${tr('coins')}</small></div>`;
  // party card
  const P = net.P, mem = P.code ? (P.members || []) : [];
  const slots = [{ n: G.name, me: true }, ...mem.filter(m => m.id !== G.myId).map(m => ({ n: m.name }))].slice(0, 4);
  while (slots.length < 4) slots.push(null);
  $('fParty').innerHTML = `<div class="fpHead"><b>${tr('PARTY')}</b><small>${P.code ? `${tr('Code')}: <b class="code">${esc(P.code)}</b>` : tr('Play with friends online')}</small></div>
    <div class="fpSlots">${slots.map(s => s ? `<div class="fpS ${s.me ? 'me' : ''}">${icon('user')}<span>${esc(s.n)}</span></div>` : `<button class="fpS add" data-add="1">${icon('plus')}</button>`).join('')}</div>`;
  $('fParty').onclick = (e) => { if (e.target.closest('[data-add]') || e.target.closest('.fpHead')) openPanel('multi'); };
  // mode card
  const M = MODES[solo.mode] || MODES.ffa;
  $('fMode').innerHTML = `<div class="fmArt" style="background:${modeArtCss(solo.mode)}">${icon(MODE_ART[solo.mode]?.[2] || 'target')}</div>
    <div class="fmTxt"><small>${esc(modeSummary())}</small><b>${esc(tr(M.name)).toUpperCase()}</b></div><span class="fmChange">${tr('CHANGE')}</span>`;
  $('fPlayGo').textContent = sel.online ? tr('PLAY ONLINE') : tr('PLAY');
}

// ---------- character on the stage ----------
export function mountStage() {
  if (!isMenu() || G.uiOpen === 'panel') return;
  const st = $('fStage'); if (!st) return;
  mountPreview(st);
  const lo = myLoadout();
  showAvatar(myLook(), { name: '', held: lo.primary, gear: myGear(), emote: null });
}
export function stageEmote(id) {
  if (!isMenu()) return false;
  const lo = myLoadout();
  showAvatar(myLook(), { name: '', held: null, gear: myGear(), emote: id }); sfx.click();
  const dance = DANCES.has(id); if (dance) playMusic(id); else stopMusic();
  clearTimeout(emoteTimer); emoteTimer = setTimeout(() => { stopMusic(); if (isMenu() && G.uiOpen !== 'panel') showAvatar(myLook(), { name: '', held: lo.primary, gear: myGear(), emote: null }); }, dance ? 16000 : 6500);
  return true;
}
export function frontShown(on) {
  const el = $('front'); if (!el) return;
  el.style.display = on ? 'block' : 'none';
  if (on) { refreshFront(); mountStage(); } else { unmountPreview(); stopMusic(); clearTimeout(emoteTimer); }
}

// ---------- PLAY ----------
function playNow() {
  sfx.click();
  if (sel.online) {
    if (PREVIEW || !net.online) { toast(PREVIEW ? tr('Online play is off in the preview — playing vs bots') : tr('Offline — playing vs bots')); sel.online = false; refreshFront(); return startSolo(); }
    if (net.P.code) return openPanel('party');
    const M = MODES[solo.mode];
    const q = M.br ? solo.mode + (soloBuild() ? '' : 'z') : solo.mode === 'duel' ? 'duel' + solo.duel : solo.mode;
    if (!net.QMAX?.[q]) { toast(tr('This mode is vs bots only for now')); return; }
    return quickPlay(q);
  }
  startSolo();
}

// ---------- mode select screen ----------
const ONLINE_OK = ['br', 'br2', 'ffa', 'tdm', 'gungame', 'duel'];
export function openModeSelect() {
  const el = $('modeSel'); if (!el) return;
  G.uiOpen = 'modes'; el.style.display = 'flex'; sfx.click();
  renderModeSelect();
}
function closeModeSelect() { $('modeSel').style.display = 'none'; G.uiOpen = isMenu() ? 'front' : null; save(); refreshFront(); mountStage(); }
function chips(id, opts, cur) { return `<div class="chips" id="${id}">${opts.map(([v, n]) => `<button data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div>`; }
function renderModeSelect() {
  const el = $('modeSel'), M = MODES[solo.mode];
  const modes = Object.entries(MODES).filter(([k, m]) => !m.hidden && (!sel.online || ONLINE_OK.includes(k)));
  if (!modes.some(([k]) => k === solo.mode)) solo.mode = modes[0][0];
  const b = soloBuild();
  el.innerHTML = `<div class="msWrap">
    <div class="msHead"><button class="fIco" id="msBack">${icon('back')}</button><h2>${tr('SELECT MODE')}</h2>
      <div class="msSwitch">${[[0, 'bot', 'VS BOTS'], [1, 'globe', 'ONLINE']].map(([v, ic, n]) => `<button data-on="${v}" class="${+sel.online === v ? 'on' : ''}">${icon(ic)}${tr(n)}</button>`).join('')}</div></div>
    <div class="msBody">
      <div class="msGrid">${modes.map(([k, m]) => `<button class="msCard ${solo.mode === k ? 'on' : ''}" data-m="${k}">
        <div class="msArt" style="background:${modeArtCss(k)}">${icon(MODE_ART[k]?.[2] || 'target')}${m.br ? `<span class="tag">${tr('BATTLE ROYALE')}</span>` : m.tag ? `<span class="tag">${tr(m.tag)}</span>` : ''}</div>
        <b>${esc(tr(m.name)).toUpperCase()}</b><small>${esc(tr(m.desc))}</small></button>`).join('')}</div>
      <div class="msSide">
        <div class="msSel" style="background:${modeArtCss(solo.mode)}">${icon(MODE_ART[solo.mode]?.[2] || 'target')}<div><small>${sel.online ? tr('ONLINE') : tr('VS BOTS')}</small><b>${esc(tr(M.name)).toUpperCase()}</b></div></div>
        <p class="muted">${esc(tr(M.desc))}</p>
        ${M.br || M.buildable !== false ? `<div class="lbl">${tr('BUILDING')}</div>${chips('msBuild', [['1', icon('hammer') + tr('BUILD')], ['0', icon('nobuild') + tr('NO BUILD')]], b ? 1 : 0)}` : ''}
        ${sel.online ? `<p class="muted small">${tr('You get matched with other players. Bots fill the empty spots.')}</p>` : `
          <div class="lbl">${tr('BOT DIFFICULTY')}</div>${chips('msDiff', Object.entries(BOT_DIFF).map(([k, d]) => [k, tr(d.label)]), solo.diff)}
          ${M.br ? `<div class="lbl">${tr('PLAYERS')}</div>${chips('msBr', [[10, '10'], [16, '16'], [20, '20']], solo.brSize)}`
            : solo.mode === 'duel' ? `<div class="lbl">${tr('SIZE')}</div>${chips('msDuel', [[1, '1v1'], [2, '2v2']], solo.duel)}`
            : M.teams ? `<div class="lbl">${tr('TEAM SIZE')}</div>${chips('msTeam', [[2, '2v2'], [3, '3v3'], [4, '4v4'], [5, '5v5']], solo.team)}`
            : `<div class="lbl">${tr('BOTS')}</div>${chips('msBots', [[1, '1'], [3, '3'], [5, '5'], [7, '7']], solo.bots)}`}
          ${M.br ? '' : `<div class="lbl">${tr('MAP')}</div><div class="msMaps">${['random', ...MAP_KEYS].map(k => { const url = k === 'random' ? '' : mapPreviewUrl(k); return `<button class="msMap ${solo.map === k ? 'on' : ''}" data-map="${k}"><div class="mmImg" ${url ? `style="background-image:url(${url})"` : ''}>${k === 'random' ? icon('swap') : ''}</div><b>${k === 'random' ? tr('Random') : esc(tr(MAP_INFO[k].name))}</b></button>`; }).join('')}</div>`}`}
      </div>
    </div>
    <div class="msFoot"><button class="fPlayBtn" id="msGo">${tr('CONFIRM')}</button></div></div>`;
  el.querySelector('#msBack').onclick = closeModeSelect;
  el.querySelector('#msGo').onclick = closeModeSelect;
  el.querySelectorAll('[data-on]').forEach(x => x.onclick = () => { sel.online = x.dataset.on === '1'; sfx.click(); renderModeSelect(); });
  el.querySelectorAll('[data-m]').forEach(x => x.onclick = () => { solo.mode = x.dataset.m; sfx.click(); renderModeSelect(); });
  el.querySelectorAll('[data-map]').forEach(x => x.onclick = () => { solo.map = x.dataset.map; sfx.click(); renderModeSelect(); });
  const on = (id, fn) => el.querySelector('#' + id)?.addEventListener('click', (e) => { const t = e.target.closest('[data-v]'); if (t) { fn(t.dataset.v); sfx.click(); renderModeSelect(); } });
  on('msBuild', v => { solo.build[solo.mode] = v === '1'; }); on('msDiff', v => { solo.diff = v; });
  on('msBr', v => { solo.brSize = +v; }); on('msDuel', v => { solo.duel = +v; }); on('msTeam', v => { solo.team = +v; }); on('msBots', v => { solo.bots = +v; });
  save();
}
export function modeSelectOpen() { return $('modeSel')?.style.display === 'flex'; }
export { closeModeSelect };
