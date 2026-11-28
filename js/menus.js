// Every lobby menu: Play vs bots, Party, Quick Play, Loadout, Armory, Locker, Missions,
// Profile, Leaderboards, Friends, Settings, Account and Admin.
import { DANCES } from './avatar.js';
import { playMusic, stopMusic } from './audio.js';
import { gunThumb, lookThumb } from './thumbs.js';
import { sightSVG, drawScopeView } from './scopes.js';
import { icon } from './icons.js';
import { G, saveSettings } from './state.js';
import { PREVIEW, MODES, WEAPONS, ATTACH, ATTACH_SLOTS, CAMOS, COSMETICS, BOT_DIFF, BOT_NAMES, SLOT_ORDER, canAttach, UPGRADE_COST, MAX_WEAPON_LEVEL, upgradeMult, BATTLE_PASS, bpRewards, bpTier, SETS } from './config.js';
import { MAP_INFO, MAP_KEYS } from './maps.js';
import { weaponStats } from './entity.js';
import { startMatch } from './match.js';
import { $, show, hide, toast, esc, ask } from './ui.js';
import { tr, lang, langSwitchHtml, wireLangSwitch } from './i18n.js';
import { mountPreview, unmountPreview, showAvatar, showGun } from './preview.js';
import { sfx, setVolume } from './audio.js';
import * as net from './net.js';
import {
  A, resetPreview, signIn, signUp, signOut, playAsGuest, validName, levelProgress, myLevel, credits, owns, weaponLevel, upgradeCost,
  myLoadout, myGear, saveLoadout, buyItem, upgradeWeapon, myLook, equipCosmetic, getMissions, claimMission, leaderboard, history,
  myFriends, addFriend, respondFriend, removeFriend, isAdmin, adminFind, adminSetPassword, adminUpdate, adminArena, adminArenaGet, adminArenaReset, refreshProfile, buySet,
  bpXp, bpPremium, bpClaimed, bpBuy, bpClaimAll,
} from './account.js';

let hooks = { reenter: null, refreshCard: null, refreshGear: null };
let current = null;
const body = () => $('panelBody');
const title = (t) => { $('panelTitle').textContent = t; };
const seg = (id, opts, val) => `<div class="seg" id="${id}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(val) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const onSeg = (id, fn) => { const el = body().querySelector('#' + id); if (el) el.onclick = (e) => { const b = e.target.closest('button'); if (b) { sfx.click(); fn(b.dataset.v); } }; };
const needAccount = (what) => `<div class="empty">🔒 ${what} needs an account.<br><button class="btn" id="goAcc">Sign in / Sign up</button></div>`;
const wireNeed = () => { const b = body().querySelector('#goAcc'); if (b) b.onclick = () => openPanel('account'); };
const fmtTime = (s) => s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor(s % 3600 / 60)}m` : `${Math.floor(s / 60)}m`;
const cr = (n) => `🪙 ${n}`;
// "Buy X for N coins?" in the right language
const buyMsg = (name, price, every = false) => lang() === 'tr'
  ? `${tr(name)} ${price} coin karşılığında satın alınsın mı?${every ? ' (her silahta çalışır)' : ''}`
  : `Buy ${name} for ${price} coins?${every ? ' (works on every gun)' : ''}`;

export function setMenuHooks(h) {
  Object.assign(hooks, h);
  net.partyEvents.onStart = (msg) => { closePanel(); net.leaveHub(); startMatch({ online: true, hostId: msg.hostId, roster: msg.roster, mode: msg.mode, map: msg.map, seed: msg.seed, build: msg.build }); };
  net.partyEvents.onClosed = () => { toast('The party was closed'); if (current === 'party') openPanel('multi'); };
  net.partyEvents.onError = (r) => toast(r === 'full' ? 'Party is full' : 'That match already started');
  net.queueEvents.onGo = onQuickGo;
  net.queueEvents.onUpdate = () => {};
}

export function openPanel(which) {
  G.uiOpen = 'panel'; current = which; if (document.pointerLockElement) document.exitPointerLock();
  unmountPreview();
  show('menuPanel'); sfx.click(); body().onclick = null; $('menuPanel').classList.toggle('wide', ['loadout', 'armory', 'locker', 'pass', 'shop'].includes(which));
  const map = { play: renderPlay, multi: renderMulti, party: renderParty, quick: renderQuick, loadout: renderLoadout, armory: renderArmory, locker: renderLocker, pass: renderPass, shop: renderShop, missions: renderMissions, profile: renderProfile, leader: renderLeader, friends: renderFriends, settings: renderSettings, account: renderAccount, admin: renderAdmin };
  if (which === 'pass') { renderPass.scroll = null; bpSel = null; }
  (map[which] || renderPlay)();
}
export function closePanel() {
  if (current === 'quick' && net.Q.on) net.leaveQueue();
  hide('menuPanel'); if (G.uiOpen === 'panel') G.uiOpen = null; current = null; net.partyEvents.onUpdate = null;
  unmountPreview(); tryOn = null; stopMusic();
  hooks.onPanelClosed?.();
}

// ================= PLAY VS BOTS =================
export const solo = { mode: 'br', map: 'random', diff: 'normal', bots: 5, duel: 1, team: 4, brSize: 16, build: {} }; // build: per-mode Build / No Build choice
const buildOn = (mode, S) => S[mode] ?? !!MODES[mode]?.br;
export const soloBuild = (mode = solo.mode) => buildOn(mode, solo.build);
export function quickPlay(k) { quickMode = k; openPanel('quick'); }
const mapPicker = (id, cur, votes = null) => `<div class="mapPick" id="${id}">${[['random', '🎲', 'Random'], ...MAP_KEYS.map(k => [k, MAP_INFO[k].icon, MAP_INFO[k].name])].map(([k, ic, n]) => `<button data-v="${k}" class="${cur === k ? 'on' : ''}"><span>${ic}</span>${n}${votes ? `<small> • ${votes[k] || 0}</small>` : ''}</button>`).join('')}</div>`;
const modePicker = (id, cur) => `<div class="modePick" id="${id}">${Object.entries(MODES).map(([k, m]) => `<button data-v="${k}" class="${cur === k ? 'on' : ''}"><span>${m.icon}</span><b>${m.name}</b><small>${m.desc}</small></button>`).join('')}</div>`;
function renderPlay() {
  title('🎮 Play vs Bots');
  const M = MODES[solo.mode], mult = { easy: '×0.5', normal: '×1', hard: '×1.5', insane: '×2' };
  body().innerHTML = `
    <div class="lbl">MODE</div>${modePicker('pMode', solo.mode)}
    ${M.br ? `<div class="brInfo">🏝️ <b>The Island</b> — <span>glide in, loot guns and armor, stay inside the storm circle. No respawns!</span></div>` : `<div class="lbl">MAP</div>${mapPicker('pMap', solo.map)}`}
    <div class="lbl">BOT DIFFICULTY <span class="muted">— harder bots give more XP</span></div>
    ${seg('pDiff', Object.entries(BOT_DIFF).map(([k, d]) => [k, `${d.label} <small>${mult[k]}</small>`]), solo.diff)}
    ${solo.mode === 'duel' ? `<div class="lbl">DUEL SIZE</div>${seg('pDuel', [['1', '1v1'], ['2', '2v2 (bot teammate)']], solo.duel)}`
      : solo.mode === 'tdm' ? `<div class="lbl">TEAM SIZE</div>${seg('pTeam', [['2', '2v2'], ['3', '3v3'], ['4', '4v4']], solo.team)}`
      : M.br ? `<div class="lbl">PLAYERS (you + bots)</div>${seg('pBr', [['10', '10'], ['16', '16'], ['20', '20']], solo.brSize)}${M.squad > 1 ? '<p class="muted small">You get a bot teammate.</p>' : ''}`
      : `<div class="lbl">NUMBER OF BOTS</div>${seg('pBots', [['1', '1'], ['3', '3'], ['5', '5'], ['7', '7']], solo.bots)}`}
    <div class="lbl">🔨 BUILDING</div>${seg('pBuild', [['1', '🔨 Build'], ['0', '🚫 No Build']], buildOn(solo.mode, solo.build) ? '1' : '0')}
    <p class="muted small">${buildOn(solo.mode, solo.build) ? 'Everyone (bots too) can build walls, floors, ramps and roofs. Press Q in game.' : 'Pure gunfights — nobody can build.'}</p>
    <button class="bigBtn" id="soloGo">▶ START ${M.name.toUpperCase()}${buildOn(solo.mode, solo.build) ? ' • 🔨' : ''}</button>`;
  onSeg('pDiff', v => { solo.diff = v; renderPlay(); }); onSeg('pDuel', v => { solo.duel = +v; renderPlay(); });
  onSeg('pTeam', v => { solo.team = +v; renderPlay(); }); onSeg('pBots', v => { solo.bots = +v; renderPlay(); }); onSeg('pBr', v => { solo.brSize = +v; renderPlay(); }); onSeg('pBuild', v => { solo.build[solo.mode] = v === '1'; renderPlay(); });
  body().querySelector('#pMode').onclick = (e) => { const b = e.target.closest('button'); if (b) { sfx.click(); solo.mode = b.dataset.v; renderPlay(); } };
  body().querySelector('#pMap')?.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { sfx.click(); solo.map = b.dataset.v; renderPlay(); } });
  body().querySelector('#soloGo').onclick = startSolo;
}
function botRoster(n, team, diff, used) {
  const out = [];
  for (let i = 0; i < n; i++) { let nm; do nm = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)]; while (used.has(nm) && used.size < BOT_NAMES.length); used.add(nm); out.push({ id: `bot_${team}_${out.length}_${Math.random().toString(36).slice(2, 5)}`, name: nm + ' (Bot)', team, bot: true, diff, ...botGear(diff) }); }
  return out;
}
// bots carry a random loadout (better attachments on harder difficulties)
export function botGear(diff) {
  const prim = ['ar', 'smg', 'shotgun', 'sniper', 'burst', 'dmr', 'lmg', 'ar', 'smg'], sec = ['pistol', 'revolver', 'uzi'];
  const primary = prim[Math.floor(Math.random() * prim.length)], secondary = sec[Math.floor(Math.random() * sec.length)];
  const optic = primary === 'sniper' ? 'x8' : primary === 'dmr' ? 'x2' : diff === 'easy' ? 'iron' : ['reddot', 'holo', 'iron'][Math.floor(Math.random() * 3)];
  const lvl = { easy: 1, normal: 2, hard: 3, insane: 4 }[diff] || 1;
  const camos = Object.keys(CAMOS);
  const pick = (kind) => { const l = Object.keys(COSMETICS).filter(k => COSMETICS[k].kind === kind); return l[Math.floor(Math.random() * l.length)]; };
  const look = { outfit: pick('outfit'), skin: Math.random() < .6 ? pick('skin') : 'skin_default', name: 'name_white' };
  return { look, loadout: { primary, secondary, melee: Math.random() < .5 ? 'knife' : 'katana', utility: 'grenade' }, gear: { [primary]: { att: { optic }, camo: camos[Math.floor(Math.random() * camos.length)], lvl }, [secondary]: { att: {}, camo: 'none', lvl } } };
}
function me(team) { return { id: G.myId, name: G.name, team, lvl: myLevel(), look: myLook(), loadout: myLoadout(), gear: myGear() }; }
export function startSolo() {
  const used = new Set(); let roster;
  if (solo.mode === 'duel') roster = [me('red'), ...botRoster(solo.duel - 1, 'red', solo.diff, used), ...botRoster(solo.duel, 'blue', solo.diff, used)];
  else if (MODES[solo.mode].teams) roster = [me('red'), ...botRoster(solo.team - 1, 'red', solo.diff, used), ...botRoster(solo.team, 'blue', solo.diff, used)];
  else if (MODES[solo.mode].br) {
    roster = [me('ffa'), ...botRoster(solo.brSize - 1, 'ffa', solo.diff, used)];
    if (MODES[solo.mode].squad > 1) roster.forEach((r, i) => { r.team = 't' + (Math.floor(i / 2) + 1); }); // you + a bot buddy, then bot pairs
  }
  else roster = [me('ffa'), ...botRoster(solo.bots, 'ffa', solo.diff, used)];
  closePanel(); net.leaveHub();
  startMatch({ online: false, roster, mode: solo.mode, map: solo.map === 'random' ? null : solo.map, build: buildOn(solo.mode, solo.build) });
}

// ================= MULTIPLAYER =================
function renderMulti() {
  if (net.P.code) return renderParty();
  title('🌐 Online');
  if (PREVIEW) { body().innerHTML = '<p>🌐 Online play (Quick Play, parties, friends) is switched off in this preview. It works in the full version once it\'s on GitHub Pages with Supabase.</p><p class="muted">Try 🤖 Play vs Bots: every mode and map works here.</p>'; return; }
  if (!net.online) { body().innerHTML = '<p class="muted">Online play needs Supabase, which couldn\'t be reached. Check your internet (or ad-blocker / VPN) and refresh. Bots still work.</p>'; return; }
  const pubs = net.hubPeople().filter(p => p.pc);
  body().innerHTML = `
    <div class="lbl">⚡ QUICK PLAY — get matched with other players (bots fill empty spots)</div>
    <div class="qGrid">${[['br', '🪂 Battle Royale 🔨'], ['brz', '🪂 Battle Royale — No Build'], ['br2', '👥 BR Duos 🔨'], ['br2z', '👥 BR Duos — No Build'], ['ffa', '💀 Free For All'], ['tdm', '🤝 Team Deathmatch'], ['gungame', '🔄 Gun Game'], ['duel1', '⚔️ Duel 1v1'], ['duel2', '⚔️ Duel 2v2']].map(([k, n]) => `<button class="qBtn ${k.startsWith('br') ? 'br' : ''}" data-q="${k}">${n}</button>`).join('')}</div>
    <div class="twoCol">
      <div><div class="lbl">PRIVATE PARTY</div><button class="btn wide" id="mpCreate">＋ CREATE PARTY</button></div>
      <div><div class="lbl">JOIN WITH CODE</div><div class="row"><input id="mpCode" maxlength="6" placeholder="ABC123" autocomplete="off"><button class="btn" id="mpJoin">JOIN</button></div></div>
    </div>
    <div class="lbl">PUBLIC PARTIES</div>
    <div class="list">${pubs.length ? pubs.map(p => `<div class="li"><b>${esc(p.n)}'s party</b><span class="muted">${MODES[p.pm]?.name || ''} • ${p.pn}/${p.pcap}</span><button class="btn sm" data-code="${esc(p.pc)}">JOIN</button></div>`).join('') : '<div class="muted small">No public parties right now.</div>'}</div>
    <p class="muted small" id="mpStatus"></p>`;
  const b = body(), code = b.querySelector('#mpCode');
  code.oninput = () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  b.querySelectorAll('[data-q]').forEach(x => x.onclick = () => { quickMode = x.dataset.q; openPanel('quick'); });
  b.querySelector('#mpCreate').onclick = async () => { $('mpStatus').textContent = 'Creating party…'; try { await net.createParty(); openPanel('party'); toast('Party created — share the code!', 'good'); } catch { $('mpStatus').textContent = 'Could not create a party.'; } };
  const join = async (c) => { if (c.length !== 6) { $('mpStatus').textContent = 'Codes are 6 characters'; return; } $('mpStatus').textContent = 'Joining ' + c + '…'; try { await net.joinParty(c); openPanel('party'); toast('Joined the party!', 'good'); } catch (err) { if ($('mpStatus')) $('mpStatus').textContent = err.message === 'full' ? 'Party is full.' : err.message === 'started' ? 'Match already started.' : 'Party not found.'; } };
  b.querySelector('#mpJoin').onclick = () => join(code.value.trim());
  code.onkeydown = (e) => { if (e.key === 'Enter') join(code.value.trim()); };
  b.querySelectorAll('[data-code]').forEach(x => x.onclick = () => join(x.dataset.code));
}
export function inviteToast(from, code) {
  const d = document.createElement('div'); d.className = 'toast invite';
  d.innerHTML = `📨 <b>${esc(from)}</b> invited you to a party <button class="miniBtn">JOIN</button>`;
  d.querySelector('button').onclick = async () => { d.remove(); try { await net.joinParty(code); openPanel('party'); } catch { toast('That party is gone or full'); } };
  $('toasts').appendChild(d); setTimeout(() => d.remove(), 12000); sfx.pickup();
}

function renderParty() {
  const P = net.P; if (!P.code) return renderMulti();
  net.partyEvents.onUpdate = () => { if (current === 'party') renderParty(); };
  title('👥 Party');
  const S = P.settings, M = MODES[S.mode], teams = net.teamsFor(S.mode), cap = net.teamCap();
  const votes = {}; for (const p of Object.values(P.players)) if (p.vote) votes[p.vote] = (votes[p.vote] || 0) + 1;
  const col = (t) => { const ps = Object.entries(P.players).filter(([, p]) => p.team === t); const slots = []; const n = M.teams ? cap : M.br ? ps.length : Math.max(ps.length, S.size); for (let i = 0; i < n; i++) { const pl = ps[i]; slots.push(pl ? `<div class="ps ${pl[0] === G.myId ? 'me' : ''}"><span class="lv">${pl[1].lvl}</span>${esc(pl[1].name)}${pl[0] === P.hostId ? ' 👑' : ''} <small>${WEAPONS[pl[1].loadout?.primary]?.name || ''}</small></div>` : `<div class="ps empty">${S.bots ? '🤖 Bot' : 'Open'}</div>`); } return `<div class="pteam ${t}" data-t="${t}"><b>${t === 'ffa' ? 'PLAYERS' : t.toUpperCase() + ' TEAM'}</b>${slots.join('')}${M.br && S.bots && S.size > ps.length ? `<div class="ps empty">🤖 +${S.size - ps.length} bots</div>` : ''}${M.teams ? '<small>click to join</small>' : ''}</div>`; };
  body().innerHTML = `
    <div class="codeRow"><span>PARTY CODE</span><b>${P.code}</b><button class="btn" id="pcopy">COPY</button>${!A.guest ? '<button class="btn" id="pinv">INVITE FRIENDS</button>' : ''}</div>
    <div class="pteams c${teams.length}">${teams.map(col).join('')}</div>
    ${M.br ? `<div class="brInfo">🏝️ <b>The Island</b> — ${M.squad > 1 ? '<span>party members are teamed up in pairs.</span>' : '<span>everyone for themselves.</span>'}</div>` : `<div class="lbl">VOTE FOR A MAP</div>${mapPicker('pVote', P.players[G.myId]?.vote || '', votes)}`}
    ${P.isHost ? `
      <div class="lbl">MODE</div>${modePicker('hMode', S.mode)}
      ${M.br ? `<div class="lbl">PLAYERS (bots fill the rest)</div>${seg('hBrSize', [['10', '10'], ['16', '16'], ['20', '20']], S.size)}` : S.mode === 'duel' ? seg('hDuel', [['1', '1v1'], ['2', '2v2']], S.duelSize) : S.mode === 'tdm' ? seg('hTeam', [['2', '2v2'], ['3', '3v3'], ['4', '4v4']], S.teamSize) : `<div class="lbl">MATCH SIZE (with bots)</div>${seg('hSize', [['2', '2'], ['4', '4'], ['6', '6'], ['8', '8']], S.size)}`}
      <div class="lbl">EMPTY SPOTS</div>${seg('hBots', [['1', 'Fill with bots'], ['0', 'Real players only']], S.bots ? '1' : '0')}
      ${S.bots ? seg('hDiff', Object.entries(BOT_DIFF).map(([k, d]) => [k, d.label]), S.diff) : ''}
      <div class="lbl">🔨 BUILDING</div>${seg('hBuild', [['1', '🔨 Build'], ['0', '🚫 No Build']], (S.build ?? !!M.br) ? '1' : '0')}
      <div class="lbl">WHO CAN JOIN</div>${seg('hPub', [['0', '🔒 Private'], ['1', '🌍 Public']], S.public ? '1' : '0')}
      <button class="bigBtn" id="pStart">▶ START ${M.name.toUpperCase()}</button>` : `<p class="muted">Waiting for the host… (${M.icon} ${M.name} • ${(S.build ?? !!M.br) ? '🔨 Build' : '🚫 No Build'})</p>`}
    <button class="btn ghost" id="pLeave">← Leave party</button>`;
  const b = body();
  b.querySelector('#pcopy').onclick = async () => { try { await navigator.clipboard.writeText(P.code); toast('Code copied!'); } catch { toast('Code: ' + P.code); } };
  b.querySelector('#pinv')?.addEventListener('click', () => openPanel('friends'));
  b.querySelector('.pteams').onclick = (e) => { const t = e.target.closest('.pteam'); if (t && M.teams) { net.requestTeam(t.dataset.t); sfx.click(); } };
  b.querySelector('#pVote')?.addEventListener('click', (e) => { const x = e.target.closest('button'); if (!x) return; sfx.click(); const v = x.dataset.v === 'random' ? null : x.dataset.v; net.setMyPartyInfo({ vote: v }); if (!P.isHost && P.players[G.myId]) { P.players[G.myId].vote = v; renderParty(); } });
  b.querySelector('#pLeave').onclick = async () => { await net.leaveParty(); openPanel('multi'); };
  if (P.isHost) {
    b.querySelector('#hMode').onclick = (e) => { const x = e.target.closest('button'); if (!x) return; const br = MODES[x.dataset.v]?.br; net.setSettings({ mode: x.dataset.v, build: undefined, ...(br && S.size < 10 ? { size: 16 } : !br && S.size > 8 ? { size: 6 } : {}) }); };
    onSeg('hBrSize', v => net.setSettings({ size: +v }));
    onSeg('hBuild', v => net.setSettings({ build: v === '1' }));
    onSeg('hDuel', v => net.setSettings({ duelSize: +v })); onSeg('hTeam', v => net.setSettings({ teamSize: +v })); onSeg('hSize', v => net.setSettings({ size: +v }));
    onSeg('hBots', v => net.setSettings({ bots: v === '1' })); onSeg('hDiff', v => net.setSettings({ diff: v })); onSeg('hPub', v => net.setSettings({ public: v === '1' }));
    b.querySelector('#pStart').onclick = hostStart;
  }
}
function hostStart() {
  const P = net.P, S = P.settings;
  if (!S.bots && Object.keys(P.players).length < 2) { toast('Need at least 2 players (or turn on bots)'); return; }
  if (!S.bots && MODES[S.mode].teams && net.teamsFor(S.mode).some(t => !Object.values(P.players).some(p => p.team === t))) { toast('Both teams need a player (or turn on bots)'); return; }
  const msg = net.startPartyMatch(botGear); if (!msg) return; // bots get random loadouts before the roster is sent
  closePanel(); net.leaveHub();
  startMatch({ online: true, hostId: G.myId, roster: msg.roster, mode: msg.mode, map: msg.map, seed: msg.seed, build: msg.build });
}

// ================= QUICK PLAY =================
let quickMode = 'ffa', queuedAt = 0;
async function renderQuick() {
  const name = { br: '🪂 Battle Royale 🔨', brz: '🪂 Battle Royale — No Build', br2: '👥 BR Duos 🔨', br2z: '👥 BR Duos — No Build', ffa: '💀 Free For All', tdm: '🤝 Team Deathmatch', gungame: '🔄 Gun Game', duel1: '⚔️ Duel 1v1', duel2: '⚔️ Duel 2v2' }[quickMode];
  title('⚡ Quick Play — ' + name);
  const Q = net.Q;
  if (Q.on && Q.mode !== quickMode) await net.leaveQueue();
  if (!Q.on) { body().innerHTML = '<p class="muted">Joining the queue…</p>'; try { await net.leaveParty(); await net.joinQueue(quickMode); queuedAt = Date.now(); } catch { body().innerHTML = '<p class="muted">Could not join the queue.</p>'; return; } }
  const waited = Math.floor((Date.now() - queuedAt) / 1000);
  body().innerHTML = `<div class="queue"><div class="spin"></div><b>${Q.count <= 1 ? 'Searching for players…' : `${Q.count} players found`}</b>
    <p class="muted">${Q.count >= 2 ? (Q.left ? `Starting in ${Q.left}s` : 'Starting…') : `Waiting ${waited}s`}</p></div>
    ${waited > 20 && Q.count <= 1 ? '<button class="btn wide" id="qBots">Nobody around — play vs bots instead</button>' : ''}
    <button class="btn ghost" id="qCancel">Cancel</button>`;
  body().querySelector('#qCancel').onclick = async () => { await net.leaveQueue(); openPanel('multi'); };
  body().querySelector('#qBots')?.addEventListener('click', async () => { await net.leaveQueue(); solo.mode = quickMode.startsWith('duel') ? 'duel' : quickMode.replace(/z$/, ''); solo.build[solo.mode] = !quickMode.endsWith('z') && solo.mode.startsWith('br'); solo.duel = quickMode === 'duel2' ? 2 : 1; startSolo(); });
  clearTimeout(renderQuick._t); renderQuick._t = setTimeout(() => { if (current === 'quick' && net.Q.on) renderQuick(); }, 1000);
}
async function onQuickGo({ code, host, ids, mode }) {
  if (current === 'quick') body().innerHTML = '<div class="queue"><div class="spin"></div><b>Match found! Connecting…</b></div>';
  try {
    if (host) {
      const real = mode.startsWith('duel') ? 'duel' : mode.replace(/z$/, ''), build = real.startsWith('br') ? !mode.endsWith('z') : false;
      await net.createParty(code, { mode: real, bots: true, diff: 'normal', quick: true, duelSize: mode === 'duel2' ? 2 : 1, teamSize: 4, size: real.startsWith('br') ? 16 : 8, build });
      const t0 = Date.now(); while (Object.keys(net.P.players).length < ids.length && Date.now() - t0 < 8000) await new Promise(r => setTimeout(r, 250));
      net.setSettings({ mode: real }); hostStart();
    } else await net.joinParty(code);
  } catch { toast('Matchmaking failed — try again'); openPanel('multi'); }
}

// ================= LOADOUT =================
let editSlot = 'primary';
function renderLoadout() {
  title(tr('Loadout'));
  const lo = myLoadout(), gear = myGear();
  const opts = Object.entries(WEAPONS).filter(([, w]) => w.slot === editSlot && !w.brOnly);
  body().innerHTML = `
    <div class="lo2Slots">${SLOT_ORDER.map((sl, i) => { const id = lo[sl], w = WEAPONS[id]; return `<button class="lo2Slot ${sl === editSlot ? 'on' : ''}" data-s="${sl}"><small>${i + 1} · ${tr(sl.toUpperCase())}</small><div class="lo2Img">${gunThumb(id, gear[id] || {})}</div><b>${esc(tr(w.name))}</b></button>`; }).join('')}</div>
    <div class="lo2Grid">${opts.map(([id, w]) => {
      const own = owns('w:' + id), eq = lo[editSlot] === id, lv = weaponLevel(id);
      const btn = eq ? `<span class="tagOn">${icon('check')} ${tr('EQUIPPED')}</span>` : own ? `<button class="btn sm" data-eq="${id}">${tr('EQUIP')}</button>` : A.guest ? `<span class="price muted">${tr('Account needed')}</span>` : `<button class="btn sm buy" data-buy="${id}">${cr(w.price)}</button>`;
      return `<div class="wc2 ${eq ? 'eq' : ''} ${own ? '' : 'locked'}">
        <div class="wc2Img">${gunThumb(id, gear[id] || {})}${own ? '' : `<span class="lockBadge">${icon('lock')}</span>`}</div>
        <div class="wc2Body"><b>${esc(tr(w.name))}${lv > 1 ? ` <span class="stars">${'★'.repeat(lv)}</span>` : ''}</b>${statBars(id, gear[id]?.att, lv, true)}<small>${esc(tr(w.desc || ''))}</small>
        <div class="wc2Btns">${btn}${w.melee || w.utility ? '' : `<button class="btn sm ghost" data-try="${id}">${icon('play')} ${tr('TRY')}</button>`}</div></div></div>`;
    }).join('')}</div>
    <p class="muted small">${A.guest ? '' : `<b class="coins">${cr(credits())}</b> · `}${tr('Scopes, attachments, camos and upgrades are in the Armory.')}</p>`;
  body().onclick = async (e) => {
    const sl = e.target.closest('[data-s]'), eq = e.target.closest('[data-eq]'), buy = e.target.closest('[data-buy]'), tryb = e.target.closest('[data-try]');
    try {
      if (sl) { editSlot = sl.dataset.s; sfx.click(); renderLoadout(); return; }
      if (tryb) return tryGun(tryb.dataset.try, myGear()[tryb.dataset.try] || {});
      if (eq) { const lo2 = { ...myLoadout(), [editSlot]: eq.dataset.eq }; await saveLoadout(lo2, myGear()); sfx.click(); hooks.refreshGear?.(); renderLoadout(); }
      if (buy) { const w = WEAPONS[buy.dataset.buy]; if (!(await ask(buyMsg(w.name, w.price), { yes: '🪙 ' + w.price }))) return; await buyItem('w:' + buy.dataset.buy); sfx.buy(); toast(w.name + ' unlocked!', 'good'); hooks.refreshCard?.(); renderLoadout(); }
    } catch (err) { sfx.deny(); toast(err.message); }
  };
}
// stat bars (0-100) — with a "next level" ghost when upgrading
function statBars(id, att, lvl, compact = false, nextLvl = null) {
  const W = WEAPONS[id]; if (!W || W.melee || W.utility) return '';
  const st = weaponStats(id, att || {}, lvl), nx = nextLvl ? weaponStats(id, att || {}, nextLvl) : null;
  const rows = [
    ['DAMAGE', s => Math.min(100, s.dmg * (W.pellets || 1) / 1.1)], ['FIRE RATE', () => Math.min(100, W.rpm / 10)],
    ['RANGE', s => Math.min(100, Math.sqrt(s.range / 600) * 100)], ['CONTROL', s => Math.max(5, Math.min(100, 100 - s.recoil * 13))],
    ['MOBILITY', () => Math.min(100, (W.speed || 1) * 95)], ['MAGAZINE', s => Math.min(100, s.mag / 1.2)],
  ];
  return `<div class="sb2 ${compact ? 'compact' : ''}">${(compact ? rows.slice(0, 4) : rows).map(([n, f]) => { const v = f(st), v2 = nx ? f(nx) : v; return `<div class="sbRow"><i>${tr(n)}</i><span><b style="width:${v}%"></b>${v2 > v + .5 ? `<em style="left:${v}%;width:${v2 - v}%"></em>` : ''}</span></div>`; }).join('')}</div>`;
}
// TRY IT: a practice match with this exact gun (works before you buy it)
export function tryGun(id, g = {}) {
  const W = WEAPONS[id]; if (!W) return;
  const lo = { ...myLoadout() }; if (W.slot && lo[W.slot] !== undefined) lo[W.slot] = id; else lo.primary = id;
  const gear = { ...myGear(), [id]: { att: { ...(g.att || {}) }, camo: g.camo || 'none', lvl: weaponLevel(id) } };
  const used = new Set();
  const roster = [{ ...me('ffa'), loadout: lo, gear }, ...botRoster(5, 'ffa', 'easy', used)];
  closePanel(); net.leaveHub(); sfx.click();
  startMatch({ online: false, roster, mode: 'practice', map: 'warehouse', build: false });
  setTimeout(() => toast(tr('Practice: the targets never shoot back. Press Leave when you are done.')), 1500);
}

// ================= ARMORY: attachments, camos, upgrades =================
let armW = 'ar', armTab = 'upgrade', armOptic = null;
function renderArmory() {
  title(tr('Armory'));
  const guns = Object.entries(WEAPONS).filter(([, w]) => !w.utility && !w.brOnly);
  if (!WEAPONS[armW]) armW = 'ar';
  const W = WEAPONS[armW], gear = myGear(), g = gear[armW] || { att: {}, camo: 'none' }, lvl = weaponLevel(armW), own = owns('w:' + armW);
  if (W.melee && armTab !== 'camo' && armTab !== 'upgrade') armTab = 'upgrade';
  const curOptic = g.att?.optic || W.sight || 'iron', optics = Object.entries(ATTACH).filter(([id, a]) => a.slot === 'optic' && canAttach(armW, id));
  if (!armOptic || !optics.some(([id]) => id === armOptic)) armOptic = curOptic;
  const tabs = [['upgrade', 'upgrade', 'UPGRADE'], ...(W.melee ? [] : [['optic', 'scope', 'OPTIC'], ['att', 'bolt', 'ATTACHMENTS']]), ['camo', 'pass', 'CAMO']];
  let tabBody = '';
  if (armTab === 'upgrade') {
    tabBody = `<div class="upg"><div class="pips big">${Array.from({ length: MAX_WEAPON_LEVEL }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div>
      <p class="muted">${tr('Each level: +5% damage, −6% recoil, −5% reload time.')}</p>
      ${lvl < MAX_WEAPON_LEVEL ? (A.guest ? `<p class="muted small">${tr('Upgrades need an account.')}</p>` : own ? `<button class="btn buy big" id="upBtn">${icon('upgrade')} ${tr('Upgrade to')} ★${lvl + 1} — ${cr(UPGRADE_COST[lvl])}</button>` : `<p class="muted small">${tr('Unlock the gun first.')}</p>`) : `<span class="tagOn">${icon('check')} ${tr('MAX LEVEL')}</span>`}</div>`;
  } else if (armTab === 'optic') {
    const a = ATTACH[armOptic], o = owns('a:' + armOptic) || !a.price;
    tabBody = `<div class="opt2"><div class="opt2List">${optics.map(([id, at]) => { const ow = owns('a:' + id) || !at.price; return `<button class="opt2Card ${id === armOptic ? 'sel' : ''} ${id === curOptic ? 'eq' : ''} ${ow ? '' : 'locked'}" data-optic="${id}"><span class="ret">${id === 'iron' ? icon('target') : sightIcon(id)}</span><b>${esc(tr(at.name))}</b><small>×${at.zoom}${id === curOptic ? ' · ' + tr('EQUIPPED') : ow ? '' : ' · ' + cr(at.price)}</small></button>`; }).join('')}</div>
      <div class="opt2View"><canvas id="scopeCv" width="460" height="270"></canvas><div class="opt2Info"><div><b>${esc(tr(a.name))}</b><small>${esc(tr(a.desc || (armOptic === 'iron' ? 'Basic sights. Small zoom.' : '')))} ${a.scope ? tr('Full scope: hold right click to look through it.') : armOptic === 'iron' ? '' : tr('See-through sight: the reticle shows while you aim.')}</small></div>
      ${armOptic === curOptic ? `<span class="tagOn">${icon('check')} ${tr('EQUIPPED')}</span>` : o ? `<button class="btn" data-slot="optic" data-a="${armOptic}">${tr('EQUIP')}</button>` : A.guest ? '' : `<button class="btn buy" data-slot="optic" data-a="${armOptic}">${tr('BUY')} ${cr(a.price)}</button>`}</div></div></div>`;
  } else if (armTab === 'att') {
    tabBody = ATTACH_SLOTS.filter(sl => sl !== 'optic').map(slot => { const list = Object.entries(ATTACH).filter(([id, a]) => a.slot === slot && canAttach(armW, id)); if (!list.length) return ''; const cur = g.att?.[slot] || null;
      return `<div class="lbl">${tr(slot === 'barrel' ? 'BARREL' : slot === 'mag' ? 'MAGAZINE' : 'UNDERBARREL')}</div><div class="att2Row"><button class="att2 ${!cur ? 'eq' : ''}" data-slot="${slot}" data-a=""><b>${tr('None')}</b><small>${tr('Standard')}</small></button>${list.map(([id, a]) => { const ow = owns('a:' + id); return `<button class="att2 ${cur === id ? 'eq' : ''} ${ow ? '' : 'locked'}" data-slot="${slot}" data-a="${id}"><b>${esc(tr(a.name))}</b><small>${esc(tr(a.desc || ''))}</small>${ow ? '' : `<em>${cr(a.price)}</em>`}</button>`; }).join('')}</div>`; }).join('');
  } else {
    tabBody = `<div class="camo2">${Object.entries(CAMOS).map(([id, c]) => { const ow = owns('c:' + id); return `<button class="camo2Card ${g.camo === id ? 'eq' : ''} ${ow ? '' : 'locked'}" data-camo="${id}"><i class="${c.anim ? 'animSw' : ''}" style="background:${swatch(c)}">${c.anim ? '<em>ANIMATED</em>' : ''}</i><b>${esc(tr(c.name))}</b>${ow ? '' : c.set ? '<small>🛒 Set</small>' : c.bp ? '<small>⭐ Pass</small>' : `<small>${cr(c.price)}</small>`}</button>`; }).join('')}</div>`;
  }
  body().innerHTML = `<div class="ar2">
    <div class="ar2List">${guns.map(([id, w]) => `<button class="ar2Gun ${id === armW ? 'on' : ''} ${owns('w:' + id) ? '' : 'locked'}" data-w="${id}"><div class="ar2Img">${gunThumb(id, gear[id] || {})}</div><b>${esc(tr(w.name))}</b>${weaponLevel(id) > 1 ? `<span class="stars">${'★'.repeat(weaponLevel(id))}</span>` : ''}${owns('w:' + id) ? '' : `<span class="lockBadge">${icon('lock')}</span>`}</button>`).join('')}</div>
    <div class="ar2Main">
      <div class="ar2Head"><div><small>${tr((W.slot || '').toUpperCase())}</small><h3>${esc(tr(W.name))}</h3><span class="stars big">${'★'.repeat(lvl)}<i>${'★'.repeat(MAX_WEAPON_LEVEL - lvl)}</i></span></div>
        <div class="row">${own ? '' : A.guest ? '' : `<button class="btn buy" id="armBuy">${tr('UNLOCK')} ${cr(W.price)}</button>`}${W.utility ? '' : `<button class="btn tryBtn" id="armTry">${icon('play')} ${tr('TRY IT')}</button>`}</div></div>
      <div class="ar2Top"><div class="pvBox gunPv" id="pvBox"><span class="pvHint">${tr('Drag to spin')}</span></div>${statBars(armW, g.att, lvl, false, armTab === 'upgrade' && lvl < MAX_WEAPON_LEVEL ? lvl + 1 : null)}</div>
      <div class="ar2Tabs">${tabs.map(([k, ic, n]) => `<button class="${armTab === k ? 'on' : ''}" data-tab="${k}">${icon(ic)}${tr(n)}</button>`).join('')}</div>
      <div class="ar2Body">${tabBody}</div>
    </div></div>`;
  mountPreview($('pvBox')); showGun(armW, armTab === 'optic' ? { ...g, att: { ...g.att, optic: armOptic } } : g);
  if ($('scopeCv')) drawScopeView($('scopeCv'), armOptic);
  body().onclick = async (e) => {
    const w = e.target.closest('[data-w]'), at = e.target.closest('[data-slot]'), cm = e.target.closest('[data-camo]'), up = e.target.closest('#upBtn'), tb = e.target.closest('[data-tab]'), op = e.target.closest('[data-optic]');
    try {
      if (w) { armW = w.dataset.w; armOptic = null; sfx.click(); renderArmory(); return; }
      if (tb) { armTab = tb.dataset.tab; sfx.click(); renderArmory(); return; }
      if (op) { armOptic = op.dataset.optic; sfx.click(); renderArmory(); return; }
      if (e.target.closest('#armTry')) return tryGun(armW, armTab === 'optic' ? { ...g, att: { ...g.att, optic: armOptic } } : g);
      if (e.target.closest('#armBuy')) { if (!(await ask(buyMsg(W.name, W.price), { yes: '🪙 ' + W.price }))) return; await buyItem('w:' + armW); sfx.buy(); toast(W.name + ' unlocked!', 'good'); hooks.refreshCard?.(); renderArmory(); return; }
      if (up) { await upgradeWeapon(armW); sfx.buy(); toast(`${W.name} ★${weaponLevel(armW)}!`, 'good'); }
      if (at) {
        const id = at.dataset.a, slot = at.dataset.slot;
        if (id && !owns('a:' + id) && ATTACH[id].price) { if (A.guest) return toast('Attachments need an account'); if (!(await ask(buyMsg(ATTACH[id].name, ATTACH[id].price, true), { yes: '🪙 ' + ATTACH[id].price }))) return; await buyItem('a:' + id); sfx.buy(); }
        const gear2 = myGear(); gear2[armW] = { ...(gear2[armW] || {}), att: { ...(gear2[armW]?.att || {}) } }; if (id) gear2[armW].att[slot] = id; else delete gear2[armW].att[slot];
        await saveLoadout(myLoadout(), gear2); sfx.click();
      }
      if (cm) {
        const id = cm.dataset.camo;
        if (!owns('c:' + id) && CAMOS[id].set) { showGun(armW, { ...g, camo: id }); toast(`${tr('Part of the')} ${SETS[CAMOS[id].set].name} ${tr('set — see the Shop')}`); return; }
        if (!owns('c:' + id) && CAMOS[id].bp) { showGun(armW, { ...g, camo: id }); const r = BP_TIER_OF['c:' + id]; toast(tr('⭐ Battle Pass reward') + (r ? ` — ${r.track === 'premium' ? 'Premium' : 'Free'} ${tr('tier')} ${r.tier}` : '')); return; }
        if (!owns('c:' + id)) { if (A.guest) return toast('Camos need an account'); showGun(armW, { ...g, camo: id }); if (!(await ask(buyMsg(CAMOS[id].name, CAMOS[id].price, true), { yes: '🪙 ' + CAMOS[id].price }))) { showGun(armW, g); return; } await buyItem('c:' + id); sfx.buy(); }
        const gear2 = myGear(); gear2[armW] = { ...(gear2[armW] || {}), camo: id }; await saveLoadout(myLoadout(), gear2); sfx.click();
      }
      if (up || at || cm) { hooks.refreshGear?.(); hooks.refreshCard?.(); renderArmory(); }
    } catch (err) { sfx.deny(); toast(err.message); }
  };
}
const sightIcon = (o) => ATTACH[o]?.scope ? icon('scope') : sightSVG(o).replace('<svg ', '<svg class="retSvg" ');
const hx = (n) => '#' + (n ?? 0).toString(16).padStart(6, '0');
// where a Battle Pass item comes from
const BP_TIER_OF = Object.fromEntries(bpRewards().filter(r => !r.reward.startsWith('coins')).map(r => [r.reward, r]));
const setTag = (sid) => `<span class="price bpTag setTag" data-goshop="1">🛒 ${esc(SETS[sid]?.name || 'Set')}</span>`;
const bpTag = (key) => { const r = BP_TIER_OF[key]; return `<span class="price bpTag" title="${tr('Battle Pass reward')}">⭐ ${r ? (r.track === 'premium' ? 'Premium' : 'Free') + ' ' + r.tier : 'Pass'}</span>`; };
function swatch(c) {
  if (c.anim === 'flow') return 'linear-gradient(120deg,#2a1478,#8a3aff,#3ad8ff,#8a3aff,#2a1478)'; if (c.anim === 'rainbow') return 'linear-gradient(120deg,#ff3d5a,#ffd400,#39ff88,#3ee8ff,#b04dff,#ff3d5a)';
  if (c.anim === 'rain') return 'linear-gradient(180deg,#020a04,#1aff6a,#020a04,#1aff6a,#020a04)'; if (c.anim === 'pulse') return 'linear-gradient(120deg,#0a0e1e,#3ad8ff,#0a0e1e,#bff4ff,#0a0e1e)';
  if (c.anim === 'lava') return 'linear-gradient(120deg,#1c0f0c,#ff6a1a,#ffd24a,#ff6a1a,#1c0f0c)'; if (c.anim === 'drift') return 'linear-gradient(120deg,#120a2e,#6a3aff,#ff4dd2,#6a3aff,#120a2e)';
  if (c.tex === 'aurora') return 'linear-gradient(135deg,#1aff9a,#3a8bff,#c04dff)'; if (c.tex === 'lava') return 'linear-gradient(135deg,#1c0f0c 40%,#ff6a1a 50%,#1c0f0c 60%)'; if (c.tex === 'scales') return `radial-gradient(circle,${hx(c.b)},${hx(c.a)})`; if (c.tex === 'stars') return 'linear-gradient(135deg,#120a2e,#6a3aff)'; if (c.a) return `linear-gradient(135deg,${hx(c.a)} 50%,${hx(c.b)} 50%)`; return hx(c.color); }

// ================= LOCKER (hats, name colours, emotes) =================
let lockTab = 'outfit';
let tryOn = null; // { id, kind } being tried on in the Locker (not bought or equipped yet)
function renderLocker() {
  title(tr('Locker'));
  const look = myLook(), items = Object.entries(COSMETICS).filter(([, c]) => c.kind === lockTab);
  if (tryOn && COSMETICS[tryOn]?.kind !== lockTab) tryOn = null;
  const tc = tryOn ? COSMETICS[tryOn] : null;
  const tryLook = tc && tc.kind !== 'emote' ? { ...look, [tc.kind]: tryOn } : look;
  const tryOwned = tc ? owns('s:' + tryOn) : true, tryOnNow = tc && tc.kind !== 'emote' && look[tc.kind] === tryOn;
  const tryBtn = !tc ? '' : tryOnNow ? '<span class="price owned">EQUIPPED</span>'
    : tryOwned ? (tc.kind === 'emote' ? '<span class="price owned">OWNED</span>' : `<button class="btn buy" data-eq="${tryOn}">EQUIP</button>`)
    : tc.set ? setTag(tc.set) : tc.bp ? bpTag('s:' + tryOn) : A.guest ? '<span class="price muted">Account needed</span>' : `<button class="btn buy" data-buy="${tryOn}">${cr(tc.price)}</button>`;
  body().innerHTML = `<div class="lockWrap">
    <div class="pvCol">
      <div class="pvBox" id="pvBox"><span class="pvHint">Drag to spin</span></div>
      <div class="pvBar">${tc ? `<div><small class="muted">${tr('Trying on')}</small><b>${esc(tr(tc.name))}</b></div><div class="row">${tryBtn}<button class="btn ghost sm" id="pvReset">↺</button></div>` : '<small class="muted">Click any item to try it on</small>'}</div>
    </div>
    <div class="lockList">
      <p class="muted small">${A.guest ? 'Guests can only use the free ones.' : `You have <b class="coins">${cr(credits())}</b>`} ${lockTab === 'emote' ? 'Press <b>X</b> in the lobby to emote.' : ''}</p>
      ${seg('lkTab', [['outfit', tr('OUTFITS')], ['skin', tr('HATS')], ['emote', tr('EMOTES')], ['name', tr('NAME COLOURS')]], lockTab)}${lockTab === 'outfit' ? '<p class="muted small">In team modes your shirt shows your team colour.</p>' : ''}
      <div class="cards lockCards">${items.map(([id, c]) => {
        const o = owns('s:' + id), on = lockTab !== 'emote' && look[lockTab] === id;
        const st = on ? '<span class="price owned">EQUIPPED</span>' : o ? (lockTab === 'emote' ? '<span class="price owned">OWNED</span>' : `<button class="btn sm" data-eq="${id}">EQUIP</button>`) : c.set ? setTag(c.set) : c.bp ? bpTag('s:' + id) : A.guest ? '<span class="price muted">Account needed</span>' : `<button class="btn sm buy" data-buy="${id}">${cr(c.price)}</button>`;
        const sw = c.kind === 'outfit' ? `<i class="ofSw" style="background:linear-gradient(180deg,${hx(c.shirt)} 0 55%,${hx(c.pants)} 55%)"></i>` : c.kind === 'name' ? `<i class="ofSw" style="background:${c.color || '#fff'}"></i>` : '';
        const pic = c.kind === 'outfit' ? lookThumb({ ...look, outfit: id }) : c.kind === 'skin' ? lookThumb({ ...look, skin: id }, { bust: true }) : c.kind === 'emote' ? lookThumb(look, { emote: id, t: .9 }) : `<div class="nameSw" style="color:${c.color || '#fff'}">${esc(G.name || 'Name')}</div>`;
        const rar = c.bp ? 'rBp' : c.price >= 1500 ? 'rLeg' : c.price >= 800 ? 'rEpic' : c.price >= 300 ? 'rRare' : 'rCom';
        return `<div class="lk2 ${rar} ${on ? 'eq' : ''} ${tryOn === id ? 'trying' : ''}" data-try="${id}"><div class="lk2Img">${pic}${o ? '' : `<span class="lockBadge">${icon('lock')}</span>`}</div><b>${esc(tr(c.name))}</b>${st}</div>`;
      }).join('')}</div>
    </div></div>`;
  mountPreview($('pvBox'));
  const lo = myLoadout();
  showAvatar(tryLook, { name: G.name, held: lo.primary, gear: myGear(), emote: tc?.kind === 'emote' ? tryOn : null });
  if (tc?.kind === 'emote' && DANCES.has(tryOn)) playMusic(tryOn); else stopMusic();
  onSeg('lkTab', v => { lockTab = v; tryOn = null; renderLocker(); });
  body().onclick = async (e) => {
    const eq = e.target.closest('[data-eq]'), buy = e.target.closest('[data-buy]'), tr_ = e.target.closest('[data-try]');
    try {
      if (e.target.closest('#pvReset')) { tryOn = null; sfx.click(); renderLocker(); return; }
      if (eq) { await equipCosmetic(eq.dataset.eq); sfx.click(); tryOn = null; }
      else if (buy) {
        const id = buy.dataset.buy, c = COSMETICS[id];
        if (tryOn !== id) { tryOn = id; renderLocker(); }       // show it on you while you decide
        if (!(await ask(buyMsg(c.name, c.price), { yes: '🪙 ' + c.price }))) return;
        await buyItem('s:' + id); sfx.buy(); toast(c.name + ' unlocked!', 'good');
        if (c.kind !== 'emote') await equipCosmetic(id);        // wear it straight away
        tryOn = null;
      }
      else if (tr_) { tryOn = tr_.dataset.try === tryOn ? null : tr_.dataset.try; sfx.click(); renderLocker(); return; }
      else return;
      hooks.refreshGear?.(); hooks.refreshCard?.(); renderLocker();
    } catch (err) { sfx.deny(); toast(err.message); }
  };
}

// ================= 🛒 ITEM SHOP: sets =================
let shopSel = null;
function renderShop() {
  title(tr('Item Shop'));
  const ids = Object.keys(SETS); if (!shopSel || !SETS[shopSel]) shopSel = ids[0];
  const S = SETS[shopSel], [cKey, oKey] = S.items, camo = cKey.slice(2), outfit = oKey.slice(2);
  const ownAll = S.items.every(i => owns(i));
  body().innerHTML = `<div class="shop2">
    <div class="shopFeat" style="background:linear-gradient(135deg,${S.colors[0]},${S.colors[1]})">
      <div class="pvBox shopPv" id="pvBox"><span class="pvHint">${tr('Drag to spin')}</span></div>
      <div class="shopInfo"><small>${tr('ANIMATED SET')}</small><h3>${esc(tr(S.name))}</h3><p>${esc(tr(S.desc))}</p>
        <div class="shopItems"><div><i class="ofSw animSw" style="background:${swatch(CAMOS[camo])}"></i><span>${esc(tr(CAMOS[camo].name))}<small>${tr('Animated gun skin')}</small></span></div>
          <div><i class="ofSw animSw" style="background:linear-gradient(135deg,${S.colors[0]},${S.colors[1]})"></i><span>${esc(tr(COSMETICS[outfit].name))}<small>${tr('Animated outfit')}</small></span></div></div>
        ${ownAll ? `<span class="tagOn">${icon('check')} ${tr('OWNED')}</span>` : A.guest ? `<span class="price muted">${tr('Account needed')}</span>` : `<button class="btn buy big" id="setBuy">${tr('BUY SET')} — ${cr(S.price)}</button>`}
        ${ownAll ? `<button class="btn" id="setWear">${tr('WEAR IT')}</button>` : ''}</div>
    </div>
    <div class="shopGrid">${ids.map(k => { const T = SETS[k], own = T.items.every(i => owns(i)); return `<button class="shopCard ${k === shopSel ? 'on' : ''}" data-set="${k}" style="--a:${T.colors[0]};--b:${T.colors[1]}"><div class="scImg">${lookThumb({ ...myLook(), outfit: T.items[1].slice(2) })}</div><b>${esc(tr(T.name))}</b>${own ? `<span class="tagOn sm">${tr('OWNED')}</span>` : `<span class="scPrice">${cr(T.price)}</span>`}</button>`; }).join('')}</div>
  </div>`;
  mountPreview($('pvBox'));
  const lo = myLoadout();
  showAvatar({ ...myLook(), outfit }, { name: G.name, held: lo.primary, gear: { ...myGear(), [lo.primary]: { ...(myGear()[lo.primary] || {}), camo } } });
  body().onclick = async (e) => {
    const c = e.target.closest('[data-set]');
    try {
      if (c) { shopSel = c.dataset.set; sfx.click(); renderShop(); return; }
      if (e.target.closest('#setBuy')) {
        if (!(await ask(`${tr('Buy the')} ${S.name} ${tr('set for')} ${S.price} ${tr('coins')}? ${tr('You get the animated gun skin and the animated outfit.')}`, { yes: '🪙 ' + S.price }))) return;
        await buySet(shopSel); sfx.buy(); toast(`${S.name} ${tr('unlocked!')}`, 'good'); hooks.refreshCard?.(); renderShop(); return;
      }
      if (e.target.closest('#setWear')) {
        await equipCosmetic(outfit); const gear2 = myGear(); gear2[lo.primary] = { ...(gear2[lo.primary] || {}), camo }; await saveLoadout(myLoadout(), gear2);
        sfx.click(); toast(tr('Equipped!'), 'good'); hooks.refreshGear?.(); hooks.refreshCard?.(); renderShop();
      }
    } catch (err) { sfx.deny(); toast(err.message); }
  };
}

// ================= ⭐ BATTLE PASS =================
let bpSel = null; // reward being previewed: { tier, track, reward }
function rewardInfo(rw) {
  if (rw.startsWith('coins:')) return { icon: icon('coin', 'bpCoin'), name: `${rw.slice(6)} ${tr('coins')}`, kind: 'coins' };
  const t = rw[0], id = rw.slice(2), look = myLook();
  if (t === 'c') { const c = CAMOS[id]; return { icon: `<i class="ofSw ${c.anim ? 'animSw' : ''}" style="background:${swatch(c)}"></i>`, name: c.name, kind: c.anim ? 'animcamo' : 'camo', id }; }
  const c = COSMETICS[id]; if (!c) return { icon: '', name: id, kind: '?' };
  const pic = c.kind === 'outfit' ? lookThumb({ ...look, outfit: id }) : c.kind === 'skin' ? lookThumb({ ...look, skin: id }, { bust: true }) : c.kind === 'emote' ? lookThumb(look, { emote: id, t: .9 }) : `<i class="ofSw" style="background:${c.color}"></i>`;
  return { icon: pic, name: c.name, kind: c.kind, id };
}
const KIND_LABEL = { coins: 'Coins', camo: 'Gun skin', animcamo: 'Animated gun skin', skin: 'Hat', outfit: 'Outfit', emote: 'Emote', name: 'Name colour' };
function renderPass() {
  title('⭐ Battle Pass');
  const B = BATTLE_PASS;
  if (A.guest) { body().innerHTML = `<p><b>${B.name}</b></p>` + needAccount('The Battle Pass'); wireNeed(); return; }
  const xp = bpXp(), tier = bpTier(xp), prem = bpPremium(), claimed = bpClaimed(), maxed = xp >= (B.tiers - 1) * B.tierXp;
  const into = maxed ? B.tierXp : xp % B.tierXp, all = bpRewards();
  const can = (r) => r.tier <= tier && (r.track === 'free' || prem) && !claimed.has(r.track + ':' + r.tier);
  const ready = all.filter(can).length;
  if (!bpSel) bpSel = all.find(r => !r.reward.startsWith('coins') && r.tier >= tier) || all[0];
  const cell = (track, t) => {
    const r = all.find(x => x.tier === t && x.track === track);
    if (!r) return `<div class="bpCell empty"></div>`;
    const inf = rewardInfo(r.reward), got = claimed.has(track + ':' + t), state = got ? 'got' : can(r) ? 'ready' : t > tier ? 'locked' : 'needprem';
    return `<div class="bpCell ${track} ${state} ${bpSel && bpSel.tier === t && bpSel.track === track ? 'sel' : ''}" data-bp="${t}|${track}" title="${esc(inf.name)}"><div class="bpIco">${inf.icon}</div><small>${esc(inf.name)}</small>${got ? '<i class="bpMark">✓</i>' : state === 'locked' || state === 'needprem' ? '<i class="bpMark">🔒</i>' : ''}</div>`;
  };
  const sel = bpSel, si = rewardInfo(sel.reward);
  const selState = claimed.has(sel.track + ':' + sel.tier) ? `<span class="price owned">${tr('CLAIMED')}</span>` : sel.track === 'premium' && !prem ? `<span class="price muted">⭐ ${tr('Premium')}</span>` : sel.tier > tier ? `<span class="price muted">🔒 ${tr('Tier')} ${sel.tier}</span>` : `<span class="price owned">${tr('READY')}</span>`;
  body().innerHTML = `<div class="bpHead">
      <div><div class="bpSeason">${esc(B.name)}</div><div class="bpTierBig">${tr('TIER')} <b>${tier}</b> / ${B.tiers}</div>
        <div class="bar bpBar"><i style="width:${Math.round(into / B.tierXp * 100)}%"></i></div><small class="muted">${maxed ? tr('Battle Pass complete!') : `${into} / ${B.tierXp} XP • ${tr('every match gives Battle Pass XP')}`}</small></div>
      <div class="bpActions">${prem ? `<span class="bpPrem on">⭐ ${tr('PREMIUM ACTIVE')}</span>` : `<button class="btn buy bpBuy" id="bpBuy">⭐ ${tr('Unlock Premium')} — ${cr(B.price)}</button>`}
        <button class="btn ${ready ? 'good' : 'ghost'}" id="bpClaim" ${ready ? '' : 'disabled'}>🎁 ${tr('Claim')} ${ready ? '(' + ready + ')' : ''}</button></div>
    </div>
    <div class="lockWrap bpWrap">
      <div class="pvCol"><div class="pvBox" id="pvBox"><span class="pvHint">Drag to spin</span></div>
        <div class="pvBar"><div><small class="muted">${sel.track === 'premium' ? '⭐ Premium' : 'Free'} • ${tr('Tier')} ${sel.tier} • ${tr(KIND_LABEL[si.kind] || '')}</small><b>${si.icon} ${esc(si.name)}</b></div>${selState}</div></div>
      <div class="bpTrack" id="bpTrack">
        <div class="bpRowLbl"><span>⭐ Premium</span><span>Free</span></div>
        ${Array.from({ length: B.tiers }, (_, i) => i + 1).map(t => `<div class="bpCol ${t === tier ? 'cur' : ''} ${t <= tier ? 'reached' : ''}"><div class="bpNum">${t}</div>${cell('premium', t)}${cell('free', t)}</div>`).join('')}
      </div>
    </div>`;
  // preview the selected reward on your avatar / gun
  mountPreview($('pvBox'));
  const look = myLook(), lo = myLoadout(), gear = myGear();
  if (si.kind === 'camo' || si.kind === 'animcamo') showGun(lo.primary, { ...(gear[lo.primary] || {}), camo: si.id });
  else if (si.kind === 'coins') showAvatar(look, { name: G.name, held: lo.primary, gear, emote: 'emote_cheer' });
  else showAvatar(si.kind === 'emote' ? look : { ...look, [si.kind]: si.id }, { name: G.name, held: si.kind === 'emote' ? null : lo.primary, gear, emote: si.kind === 'emote' ? si.id : null });
  const tk = $('bpTrack'), cur = tk.querySelector('.bpCol.cur');
  tk.scrollLeft = current === 'pass' && renderPass.scroll != null ? renderPass.scroll : Math.max(0, (cur?.offsetLeft || 0) - tk.clientWidth / 2);
  tk.onscroll = () => { renderPass.scroll = tk.scrollLeft; };
  tk.onwheel = (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { tk.scrollLeft += e.deltaY; e.preventDefault(); } };
  body().onclick = async (e) => {
    const c = e.target.closest('[data-bp]');
    try {
      if (c) { const [t, track] = c.dataset.bp.split('|'); bpSel = all.find(r => r.tier === +t && r.track === track); sfx.click(); renderPass(); return; }
      if (e.target.closest('#bpBuy')) {
        if (!(await ask(lang() === 'tr' ? `Premium Battle Pass'i ${B.price} jetona aç? ${B.tiers} seviyede ekstra ödüller.` : `Unlock the Premium Battle Pass for ${B.price} coins? You get the premium reward on every tier you reach.`, { yes: '🪙 ' + B.price }))) return;
        await bpBuy(); sfx.buy(); toast(tr('⭐ Premium unlocked!'), 'good');
        await claimNow(); renderPass(); return;
      }
      if (e.target.closest('#bpClaim')) { await claimNow(); renderPass(); }
    } catch (err) { sfx.deny(); toast(err.message); }
  };
}
async function claimNow() {
  const r = await bpClaimAll(); const n = r?.rewards?.length || 0;
  if (n) { sfx.buy(); toast((lang() === 'tr' ? `${n} ödül alındı!` : `Claimed ${n} reward${n > 1 ? 's' : ''}!`) + (r.coins ? ` +🪙${r.coins}` : ''), 'good'); hooks.refreshCard?.(); hooks.refreshGear?.(); }
  return n;
}
export const bpReadyCount = () => { if (A.guest || !A.profile) return 0; const tier = bpTier(bpXp()), prem = bpPremium(), cl = bpClaimed(); return bpRewards().filter(r => r.tier <= tier && (r.track === 'free' || prem) && !cl.has(r.track + ':' + r.tier)).length; };

// ================= MISSIONS =================
async function renderMissions() {
  title('📜 Missions');
  if (PREVIEW) { body().innerHTML = '<p class="muted">📜 Daily and weekly missions are in the full version.</p>'; return; }
  if (A.guest) { body().innerHTML = needAccount('Missions'); wireNeed(); return; }
  body().innerHTML = '<p class="muted">Loading…</p>';
  let ms; try { ms = await getMissions(); } catch (err) { body().innerHTML = `<p class="muted">${esc(err.message)}</p>`; return; }
  if (current !== 'missions') return;
  const now = new Date(), endDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const dow = (now.getUTCDay() + 6) % 7, endWeek = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 7 - dow);
  const card = (m) => `<div class="mission ${m.claimed ? 'done' : m.progress >= m.goal ? 'ready' : ''}"><div class="mTop"><b>${esc(m.title)}</b><span class="rew">+${m.reward_xp} XP • ${cr(m.reward_credits)}</span></div><div class="xpBar"><div style="width:${Math.min(100, m.progress / m.goal * 100)}%"></div></div><div class="mBot"><small>${m.progress} / ${m.goal}</small>${m.claimed ? '<span class="price owned">CLAIMED ✓</span>' : m.progress >= m.goal ? `<button class="btn sm buy" data-claim="${m.id}">CLAIM</button>` : ''}</div></div>`;
  body().innerHTML = `<div class="lbl">DAILY <span class="muted">— resets in ${fmtTime((endDay - now) / 1000)}</span></div>${ms.filter(m => m.period === 'daily').map(card).join('')}
    <div class="lbl">WEEKLY <span class="muted">— resets in ${fmtTime((endWeek - now) / 1000)}</span></div>${ms.filter(m => m.period === 'weekly').map(card).join('')}`;
  body().onclick = async (e) => { const c = e.target.closest('[data-claim]'); if (!c) return; try { const r = await claimMission(c.dataset.claim); sfx.buy(); toast(`+${r.reward_xp} XP, +${r.reward_credits} credits!`, 'good'); hooks.refreshCard?.(); renderMissions(); } catch (err) { toast(err.message); } };
}

// ================= PROFILE + LEADERBOARD =================
async function renderProfile() {
  title('👤 Profile');
  if (A.guest) { body().innerHTML = needAccount('A profile'); wireNeed(); return; }
  try { await refreshProfile(); } catch {}
  const p = A.profile, lp = levelProgress();
  const kd = (p.kills / Math.max(1, p.deaths)).toFixed(2), hsr = p.kills ? Math.round(p.headshots / p.kills * 100) : 0, wr = p.matches ? Math.round(p.wins / p.matches * 100) : 0;
  body().innerHTML = `<div class="profTop"><div class="bigLvl">${lp.level}</div><div style="flex:1"><b class="pName">${esc(p.username)}</b>${p.is_admin ? ' <span class="adminTag">ADMIN</span>' : ''}<div class="xpBar"><div style="width:${lp.into / lp.need * 100}%"></div></div><small>${lp.into} / ${lp.need} XP • ${cr(p.credits)}</small></div></div>
    <div class="statGrid">${[['Matches', p.matches], ['Wins', p.wins], ['Win rate', wr + '%'], ['Kills', p.kills], ['Deaths', p.deaths], ['K/D', kd], ['Headshots', p.headshots], ['Headshot %', hsr + '%'], ['Damage', p.damage], ['Time played', fmtTime(p.play_seconds)], ['Unlocks', p.owned.length], ['Member since', new Date(p.created_at).toLocaleDateString()]].map(([k, v]) => `<div class="stat2"><small>${k}</small><b>${v}</b></div>`).join('')}</div>
    <div class="row" style="margin-top:10px"><button class="btn" id="toLb">🏆 Leaderboards</button><button class="btn" id="toMs">📜 Missions</button></div>
    <div class="lbl">RECENT MATCHES</div><div class="list" id="hist"><div class="muted small">Loading…</div></div>`;
  body().querySelector('#toLb').onclick = () => openPanel('leader'); body().querySelector('#toMs').onclick = () => openPanel('missions');
  try { const h = await history(); if (current !== 'profile') return; $('hist').innerHTML = h.length ? h.map(r => `<div class="li"><b class="${r.won ? 'win' : 'loss'}">${r.won ? 'WIN' : 'LOSS'}</b><span>${MODES[r.mode]?.icon} ${MODES[r.mode]?.name}${r.online ? '' : ` • ${r.diff || ''} bots`}</span><span class="muted">${r.kills}K ${r.deaths}D ${r.headshots}HS</span><span class="xpG">+${r.xp} XP</span></div>`).join('') : '<div class="muted small">No matches yet!</div>'; } catch { $('hist').innerHTML = '<div class="muted small">Could not load</div>'; }
}
let lb = { stat: 'xp', weekly: false };
async function renderLeader() {
  title('🏆 Leaderboards');
  const names = { xp: 'XP', kills: 'Kills', headshots: 'Headshots', wins: 'Wins', matches: 'Matches' };
  body().innerHTML = `${seg('lbS', Object.entries(names), lb.stat)}<div style="height:6px"></div>${seg('lbT', [['0', 'All time'], ['1', 'This week']], lb.weekly ? '1' : '0')}<div class="list lb" id="lbList"><div class="muted small">Loading…</div></div>`;
  onSeg('lbS', v => { lb.stat = v; renderLeader(); }); onSeg('lbT', v => { lb.weekly = v === '1'; renderLeader(); });
  if (!net.online) { $('lbList').innerHTML = '<div class="muted small">Offline</div>'; return; }
  try { const rows = await leaderboard(lb.stat, lb.weekly, 50); if (current !== 'leader') return; $('lbList').innerHTML = rows.length ? rows.map((r, i) => `<div class="li ${r.username === A.profile?.username ? 'me' : ''}"><b class="rank r${i + 1}">${i + 1}</b><span class="lv">${r.level}</span><b>${esc(r.username)}</b><span class="val">${r.value} ${names[lb.stat]}</span></div>`).join('') : '<div class="muted small">Nobody yet!</div>'; } catch (err) { $('lbList').innerHTML = `<div class="muted small">${esc(err.message)}</div>`; }
}

// ================= FRIENDS =================
async function renderFriends() {
  title('🤝 Friends');
  if (PREVIEW) { body().innerHTML = '<p class="muted">🤝 Friends work in the full version (online).</p>'; return; }
  if (A.guest) { body().innerHTML = needAccount('Friends'); wireNeed(); return; }
  body().innerHTML = `<div class="row"><input id="frName" maxlength="16" placeholder="Add a friend by username"><button class="btn" id="frAdd">ADD</button></div><div class="list" id="frList"><div class="muted small">Loading…</div></div>`;
  const b = body();
  b.querySelector('#frAdd').onclick = async () => { const n = b.querySelector('#frName').value.trim(); if (!n) return; try { const r = await addFriend(n); toast(r === 'ok' ? 'You are now friends!' : 'Friend request sent', 'good'); renderFriends(); } catch (err) { toast(err.message); } };
  let fr; try { fr = await myFriends(); } catch (err) { $('frList').innerHTML = `<div class="muted small">${esc(err.message)}</div>`; return; }
  if (current !== 'friends') return;
  const online = new Set(net.hubPeople().map(p => p.uid).filter(Boolean));
  $('frList').innerHTML = fr.length ? fr.map(f => `<div class="li"><span class="dot ${online.has(f.id) ? 'on' : ''}"></span><b>${esc(f.username)}</b>${f.incoming ? `<button class="btn sm buy" data-acc="${f.id}">ACCEPT</button><button class="btn sm" data-dec="${f.id}">DECLINE</button>` : f.status === 'pending' ? '<span class="muted small">request sent</span>' : `<span class="muted small">${online.has(f.id) ? 'in the Arena lobby' : 'offline'}</span>${net.P.code && online.has(f.id) ? `<button class="btn sm buy" data-inv="${f.id}">INVITE</button>` : ''}<button class="btn sm ghost" data-rm="${f.id}">✕</button>`}</div>`).join('') : '<div class="muted small">No friends yet. Add someone by username! (Friends are shared with Fight On A Baseplate.)</div>';
  if (!net.P.code) $('frList').insertAdjacentHTML('beforeend', '<p class="muted small">Create a party first to invite online friends.</p>');
  b.onclick = async (e) => { const t = e.target.closest('button'); if (!t) return; try { if (t.dataset.acc) await respondFriend(t.dataset.acc, true); else if (t.dataset.dec) await respondFriend(t.dataset.dec, false); else if (t.dataset.rm) { if (!(await ask('Remove this friend?', { danger: true }))) return; await removeFriend(t.dataset.rm); } else if (t.dataset.inv) { net.sendInvite(t.dataset.inv, net.P.code); toast('Invite sent!'); return; } else return; renderFriends(); } catch (err) { toast(err.message); } };
}

// ================= ACCOUNT =================
export function authForm(el, onDone, { allowGuest = true } = {}) {
  let mode = (PREVIEW || !net.online) && allowGuest ? 'guest' : 'login';
  const draw = () => {
    el.innerHTML = `${langSwitchHtml('authLang')}<div style="height:8px"></div>${seg('authTab', [['login', 'Log in'], ['signup', 'Create account'], ...(allowGuest ? [['guest', 'Play as guest']] : [])], mode)}
      ${mode === 'guest' ? `<p class="muted small">Guests can play everything, but XP, coins and unlocks are <b>not saved</b>.</p><input id="auName" maxlength="16" placeholder="Pick a name" value="${esc(G.name || '')}"><button class="bigBtn" id="auGo">PLAY AS GUEST ▶</button>`
      : !net.online ? '<p class="muted">Accounts need Supabase, which couldn\'t be reached. You can still play as a guest.</p>'
      : `<p class="muted small">Already play <b>Fight On A Baseplate</b>? Use the same username and password.</p>
        <input id="auName" maxlength="16" placeholder="Username" autocomplete="username"><input id="auPass" type="password" maxlength="64" placeholder="Password${mode === 'signup' ? ' (6+ characters)' : ''}">
        ${mode === 'signup' ? '<input id="auPass2" type="password" maxlength="64" placeholder="Repeat password">' : ''}
        <button class="bigBtn" id="auGo">${mode === 'signup' ? 'CREATE ACCOUNT ▶' : 'LOG IN ▶'}</button>`}
      <p class="authErr" id="auErr"></p>`;
    wireLangSwitch(el);
    el.querySelector('#authTab').onclick = (e) => { const b = e.target.closest('button'); if (b) { mode = b.dataset.v; draw(); } };
    const go = el.querySelector('#auGo'); if (!go) return;
    const err = (t) => { el.querySelector('#auErr').textContent = t; };
    const submit = async () => {
      const name = el.querySelector('#auName').value.trim();
      if (mode === 'guest') { const n = name.replace(/\s+/g, ' ').slice(0, 16); if (n.length < 2) return err('Pick a name with at least 2 characters'); playAsGuest(n); saveSettings(); onDone(); return; }
      const pw = el.querySelector('#auPass').value;
      if (mode === 'signup') { if (!validName(name)) return err('Username: 3–16 letters, numbers or _'); if (pw !== el.querySelector('#auPass2').value) return err("Passwords don't match"); }
      go.disabled = true; go.textContent = 'Please wait…'; err('');
      try { if (mode === 'signup') await signUp(name, pw); else await signIn(name, pw); if (A.profile?.banned) { await signOut(); go.disabled = false; draw(); return err('This account is banned.'); } }
      catch (e) { go.disabled = false; go.textContent = mode === 'signup' ? 'CREATE ACCOUNT ▶' : 'LOG IN ▶'; return err(e.message); }
      saveSettings(); onDone();
    };
    go.onclick = submit; el.querySelectorAll('input').forEach(i => i.onkeydown = (e) => { if (e.key === 'Enter') submit(); }); el.querySelector('input')?.focus();
  };
  draw();
}
function renderAccount() {
  title(A.guest ? '🔑 Sign in' : '🔑 Account');
  if (A.guest) { authForm(body(), () => { closePanel(); toast('Welcome, ' + G.name + '!', 'good'); hooks.reenter?.(); }, { allowGuest: false }); return; }
  body().innerHTML = `<p>Signed in as <b>${esc(A.profile.username)}</b>.</p><button class="btn" id="logout">Log out</button>`;
  body().querySelector('#logout').onclick = async () => { await net.leaveParty(); await signOut(); location.reload(); };
}

// ================= SETTINGS =================
const CONTROLS = [['W A S D', 'Move'], ['Mouse', 'Aim'], ['Left click', 'Shoot'], ['Right click', 'Aim down sights'], ['Shift', 'Sprint'],
  ['Ctrl (or C)', 'Dash'], ['Space', 'Jump'], ['R', 'Reload'], ['1 2 3 4 / Wheel', 'Switch weapon'], ['Q', 'Last weapon'],
  ['E', 'Throw utility'], ['P', 'Switch camera (1st / 3rd person)'], ['F', 'Pick up (hold: open chests)'], ['Q', 'Build mode (Battle Royale)'], ['G', 'Drop the item you hold'], ['I', 'Inventory (drag to reorder)'], ['N', 'Full map (Battle Royale)'], ['Tab', 'Scoreboard'], ['T', 'Chat'], ['X', 'Emotes (lobby)'], ['M', 'Mute'], ['B', 'Fullscreen'], ['Esc', 'Free your mouse']];
function renderSettings() {
  title('⚙️ Settings');
  const s = G.settings;
  body().innerHTML = `
    <div class="lbl">🌐 LANGUAGE</div>${langSwitchHtml('sLang')}
    <div class="lbl">ACCOUNT</div><div class="row">${A.guest ? `<span>Guest: <b data-noi18n>${esc(G.name)}</b></span><button class="btn" id="sAcc">Sign in / Sign up</button>` : PREVIEW ? `<span><b data-noi18n>${esc(G.name)}</b> • <b class="coins">${cr(credits())}</b></span><button class="btn danger" id="sReset">Reset preview progress</button>` : `<span>Signed in as <b data-noi18n>${esc(A.profile.username)}</b></span><button class="btn" id="sAcc">Log out</button>`}</div>
    <div class="lbl">🎥 CAMERA <span class="muted">(press P in game)</span></div>${seg('sCam', [['1', 'First person'], ['3', 'Third person']], s.tp ? '3' : '1')}
    <div class="sensBox"><div class="lbl">🖱️ MOUSE SENSITIVITY</div>
      ${[['sens', 'Look', 0.1, 4, 0.01], ['adsSens', 'Aiming (right click)', 0.2, 2, 0.01], ['scopeSens', 'Scopes (4× / 8×)', 0.2, 2, 0.01]].map(([k, n, lo, hi, st]) => `<div class="sensRow"><span>${n}</span><input type="range" data-sens="${k}" min="${lo}" max="${hi}" step="${st}" value="${s[k] ?? 1}"><input type="number" data-sensn="${k}" min="${lo}" max="${hi}" step="${st}" value="${(s[k] ?? 1).toFixed(2)}"></div>`).join('')}
      <div class="sensRow"><span>Invert Y (up/down)</span>${seg('sInv', [['0', 'Off'], ['1', 'On']], s.invertY ? '1' : '0')}</div>
      <div class="row"><button class="btn ghost sm" id="sensReset">↺ Reset to default</button><span class="muted small">Tip: test it on the dummies in the lobby range.</span></div>
    </div>
    <div class="lbl">FIELD OF VIEW <span id="fovV">${s.fov}</span></div><input type="range" id="sFov" min="60" max="110" step="1" value="${s.fov}">
    <div class="lbl">VOLUME <span id="volV">${Math.round(s.volume * 100)}%</span></div><input type="range" id="sVol" min="0" max="1" step="0.05" value="${s.volume}">
    <div class="lbl">SHADOWS</div>${seg('sSh', [['1', 'On'], ['0', 'Off (faster)']], s.shadows ? '1' : '0')}
    <div class="lbl">🎮 CONTROLS</div><div class="ctlGrid">${CONTROLS.map(([k, d]) => `<kbd>${k}</kbd><span>${d}</span>`).join('')}</div>`;
  const b = body();
  wireLangSwitch(b, () => renderSettings());
  b.querySelector('#sAcc')?.addEventListener('click', async () => { if (A.guest) openPanel('account'); else { await net.leaveParty(); await signOut(); location.reload(); } });
  b.querySelector('#sReset')?.addEventListener('click', async () => { if (await ask('Reset all preview coins, unlocks and upgrades?', { danger: true })) { resetPreview(); location.reload(); } });
  onSeg('sCam', v => { s.tp = v === '3'; saveSettings(); renderSettings(); });
  const setSens = (k, v, from) => { const r = b.querySelector(`[data-sens="${k}"]`), lo = +r.min, hi = +r.max; v = Math.max(lo, Math.min(hi, +v || 1)); s[k] = v; if (from !== 'r') r.value = v; const nEl = b.querySelector(`[data-sensn="${k}"]`); if (from !== 'n') nEl.value = v.toFixed(2); saveSettings(); };
  b.querySelectorAll('[data-sens]').forEach(r => r.oninput = () => setSens(r.dataset.sens, r.value, 'r'));
  b.querySelectorAll('[data-sensn]').forEach(n => n.onchange = () => setSens(n.dataset.sensn, n.value, 'n'));
  onSeg('sInv', v => { s.invertY = v === '1'; saveSettings(); renderSettings(); });
  b.querySelector('#sensReset').onclick = () => { for (const k of ['sens', 'adsSens', 'scopeSens']) setSens(k, 1); s.invertY = false; saveSettings(); renderSettings(); };
  b.querySelector('#sFov').oninput = (e) => { s.fov = +e.target.value; $('fovV').textContent = s.fov; saveSettings(); };
  b.querySelector('#sVol').oninput = (e) => { setVolume(+e.target.value); $('volV').textContent = Math.round(s.volume * 100) + '%'; saveSettings(); };
  onSeg('sSh', v => { s.shadows = v === '1'; G.renderer.shadowMap.enabled = s.shadows; G.scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); }); saveSettings(); renderSettings(); });
}

// ================= ADMIN =================
let adQ = '', adSel = null;
// one-click admin tools (work on yourself or on any player)
const QUICK = [['coins', '💰', '+1,000,000 coins'], ['unlock', '🔓', 'Unlock everything'], ['max', '⭐', 'Max all guns (★5)'], ['bp', '🎫', 'Battle Pass: premium + all tiers'], ['all', '👑', 'All of the above']];
async function quickTool(uid, k, self) {
  const ch = k === 'coins' ? { add_credits: 1000000 } : k === 'unlock' ? { unlock_all: true } : k === 'max' ? { max_weapons: true } : k === 'bp' ? { bp_max: true } : { add_credits: 1000000, unlock_all: true, max_weapons: true, bp_max: true };
  try {
    await adminArena(uid, ch); sfx.buy();
    toast(k === 'coins' ? '+1,000,000 coins!' : k === 'unlock' ? 'Everything unlocked!' : k === 'max' ? 'All guns are ★5!' : k === 'bp' ? 'Battle Pass maxed — claim your rewards!' : 'Coins, every item, ★5 guns and the Battle Pass!', 'good');
    if (self) { await refreshProfile(); hooks.refreshGear?.(); hooks.refreshCard?.(); } else renderAdmin();
  } catch (err) { toast(err.message); }
}
// wipe someone's Arena progress (coins, level, guns, skins, battle pass, stats) so they start like a new player
async function resetAccount(u, self) {
  const msg = self ? 'Reset YOUR account? Coins, level, guns, upgrades, skins, Battle Pass and stats all go back to a brand-new player. Your login and admin rights stay. This cannot be undone.'
    : `Reset ${u.username}'s account? Their coins, level, guns, upgrades, skins, Battle Pass and stats go back to a brand-new player. This cannot be undone.`;
  if (!(await ask(msg, { danger: true, yes: '♻️ Reset' }))) return;
  if (!(await ask(self ? 'Are you sure? Last chance.' : `Really reset ${u.username}?`, { danger: true, yes: 'Yes, reset' }))) return;
  try {
    await adminArenaReset(u.id); sfx.buy?.(); toast(self ? 'Your account was reset — fresh start!' : `${u.username} was reset`, 'good');
    if (self) { await refreshProfile(); hooks.refreshGear?.(); hooks.refreshCard?.(); }
    renderAdmin();
  } catch (err) { toast(err.message); }
}
async function renderAdmin() {
  title('🛠️ Admin');
  if (!isAdmin()) { body().innerHTML = '<p class="muted">Admins only.</p>'; return; }
  body().innerHTML = `<div class="adQuick"><div class="lbl">⚡ QUICK TOOLS — FOR YOU</div>
    <div class="qTools">${QUICK.map(([k, ic, n]) => `<button class="qTool" data-self="${k}"><span>${ic}</span>${n}</button>`).join('')}<button class="qTool danger" id="adResetMe"><span>♻️</span>Reset MY account</button></div></div>
    <div class="lbl">PLAYERS</div><div class="row"><input id="adQ" placeholder="Search username" value="${esc(adQ)}"><button class="btn" id="adGo">SEARCH</button></div><div class="list" id="adList"><div class="muted small">Searching…</div></div><div id="adUser"></div>`;
  const b = body(); const go = () => { adQ = b.querySelector('#adQ').value.trim(); renderAdmin(); };
  b.querySelectorAll('[data-self]').forEach(x => x.onclick = () => quickTool(A.user.id, x.dataset.self, true));
  b.querySelector('#adResetMe').onclick = () => resetAccount({ id: A.user.id, username: G.name }, true);
  b.querySelector('#adGo').onclick = go; b.querySelector('#adQ').onkeydown = (e) => { if (e.key === 'Enter') go(); };
  let users; try { users = await adminFind(adQ); } catch (err) { $('adList').innerHTML = `<div class="muted small">${esc(err.message)}</div>`; return; }
  if (current !== 'admin') return;
  $('adList').innerHTML = users.length ? users.map(u => `<div class="li click ${adSel === u.id ? 'me' : ''}" data-u="${u.id}"><b>${esc(u.username)}</b>${u.is_admin ? '<span class="adminTag">ADMIN</span>' : ''}${u.banned ? '<span class="banTag">BANNED</span>' : ''}</div>`).join('') : '<div class="muted small">No players found</div>';
  $('adList').onclick = (e) => { const r = e.target.closest('[data-u]'); if (r) { adSel = r.dataset.u; showUser(users.find(u => u.id === adSel)); } };
  if (adSel) { const u = users.find(x => x.id === adSel); if (u) showUser(u); }
}
async function showUser(u) {
  const el = $('adUser'); if (!el || !u) return;
  let f = null; try { f = await adminArenaGet(u.id); } catch {}
  el.innerHTML = `<div class="adCard"><b class="pName">${esc(u.username)}</b>
    <p class="small">Arena: level ${f?.level ?? 1} • ${f?.xp ?? 0} XP • ${cr(f?.credits ?? 0)} • ${(f?.owned || []).length} items • ${f?.kills ?? 0} kills • ${f?.matches ?? 0} matches</p>
    <div class="lbl">RESET PASSWORD (works for both games)</div><div class="row"><input id="adPw" placeholder="New password (6+ characters)"><button class="btn buy" id="adPwGo">SET</button></div>
    <p class="muted small">Tell the player their username and this new password.</p>
    <div class="lbl">⚡ QUICK TOOLS</div><div class="qTools">${QUICK.map(([k, ic, n]) => `<button class="qTool sm" data-q="${k}"><span>${ic}</span>${n}</button>`).join('')}</div>
    <div class="lbl">COINS / XP</div><div class="row"><input id="adCr" type="number" placeholder="Coins (+/-)"><input id="adXp" type="number" placeholder="XP (+/-)"><button class="btn" id="adGive">APPLY</button></div>
    <div class="lbl">UNLOCK ITEM</div><div class="row"><select id="adItem">${[...Object.entries(WEAPONS).filter(([, w]) => w.price).map(([k, w]) => [`w:${k}`, `${w.icon} ${w.name}`]), ...Object.entries(ATTACH).filter(([, a]) => a.price).map(([k, a]) => [`a:${k}`, `${a.icon} ${a.name}`]), ...Object.entries(CAMOS).filter(([, c]) => c.price).map(([k, c]) => [`c:${k}`, `🎨 ${c.name} camo`]), ...Object.entries(COSMETICS).filter(([, c]) => c.price).map(([k, c]) => [`s:${k}`, `${c.icon} ${c.name}`])].map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select><button class="btn" id="adItemGo">GIVE</button></div>
    <div class="lbl">WEAPON LEVEL</div><div class="row"><select id="adW">${Object.entries(WEAPONS).filter(([, w]) => !w.utility).map(([k, w]) => `<option value="${k}">${w.name}</option>`).join('')}</select><select id="adWl">${[1, 2, 3, 4, 5].map(l => `<option>${l}</option>`).join('')}</select><button class="btn" id="adWGo">SET</button></div>
    <div class="row" style="margin-top:12px"><button class="btn ${u.banned ? '' : 'danger'}" id="adBan">${u.banned ? 'Unban' : 'Ban player'}</button><button class="btn" id="adAdm">${u.is_admin ? 'Remove admin' : 'Make admin'}</button><button class="btn danger" id="adReset">♻️ Reset account</button></div></div>`;
  const run = async (fn, msg) => { try { await fn(); toast(msg, 'good'); renderAdmin(); } catch (err) { toast(err.message); } };
  el.querySelectorAll('[data-q]').forEach(x => x.onclick = () => quickTool(u.id, x.dataset.q, u.id === A.user?.id));
  el.querySelector('#adPwGo').onclick = () => { const pw = el.querySelector('#adPw').value; if (pw.length < 6) return toast('At least 6 characters'); run(() => adminSetPassword(u.id, pw), `Password for ${u.username} changed`); };
  el.querySelector('#adGive').onclick = () => run(() => adminArena(u.id, { add_credits: +el.querySelector('#adCr').value || 0, add_xp: +el.querySelector('#adXp').value || 0 }), 'Updated');
  el.querySelector('#adItemGo').onclick = () => run(() => adminArena(u.id, { give_item: el.querySelector('#adItem').value }), 'Item given');
  el.querySelector('#adWGo').onclick = () => run(() => adminArena(u.id, { weapon: el.querySelector('#adW').value, weapon_level: +el.querySelector('#adWl').value }), 'Weapon level set');
  el.querySelector('#adBan').onclick = async () => { if (!u.banned && !(await ask(`Ban ${u.username}? (both games)`, { danger: true }))) return; run(() => adminUpdate(u.id, { banned: !u.banned }), u.banned ? 'Unbanned' : 'Banned'); };
  el.querySelector('#adReset').onclick = () => resetAccount(u, u.id === A.user?.id);
  el.querySelector('#adAdm').onclick = async () => { if (!(await ask(u.is_admin ? `Remove admin from ${u.username}?` : `Make ${u.username} an admin?`))) return; run(() => adminUpdate(u.id, { is_admin: !u.is_admin }), 'Updated'); };
}
