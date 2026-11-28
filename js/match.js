// Match flow for every mode: FFA, Team Deathmatch, Gun Game and Duels.
import { THREE, disposeGroup, applyTheme } from './engine.js';
import { G } from './state.js';
import { DEFAULT_LOADOUT, MODES, WEAPONS, GUN_GAME, GUN_GAME_SIGHTS, TEAMS, PHYS, BOT_DIFF, TIPS, SLOT_ORDER } from './config.js';
import { clearWorld, moveBody } from './world.js';
import { buildMap, MAP_INFO, MAP_KEYS } from './maps.js';
import { Entity } from './entity.js';
import { initBot, updateBot } from './bots.js';
import { applyHit, updateCombatFx, clearCombat, remoteShot, remoteProj, remoteBoom } from './combat.js';
import { updateLocal, setPlayerHooks, resetViewModel, switchSlot, shake } from './player.js';
import { hudShow, renderHud, hitMarker, damageFrom, killfeedLine, banner, killBanner, flashScreen, medals } from './hud.js';
import { $, show, hide, toast, esc, chatLine, setChatHandler, canChat } from './ui.js';
import { sfx } from './audio.js';
import { A, submitMatch, levelProgress, bpXp } from './account.js';
import { BATTLE_PASS, bpTier } from './config.js';
import * as net from './net.js';
import { setupBREntity, initBR, clearBR, startDrops, updateBR, brAfterDeath, brWinner, brNet, startSpectate, aliveGroups } from './br.js';
import { tr } from './i18n.js';
import { structNet } from './structs.js';
import { frontShown } from './frontend.js';
import { setupModeEntity, initMode, updateMode, onModeKill, modeTop, clearMode } from './modes.js';
import { buildNet, initBuild, clearBuild, updateBuild, resetBuilds, giveModeMats } from './build.js';

let onExit = null;
export function setMatchExit(fn) { onExit = fn; }

// cfg: { online, hostId, mode, map, roster:[{id,name,team,bot,diff,loadout,gear,lvl,look}] }
export function startMatch(cfg) {
  // leaving the main menu: it must not keep blocking input in the match
  G.hubView = null; if (G.uiOpen === 'front' || G.uiOpen === 'modes') G.uiOpen = null; frontShown(false); const msEl = document.getElementById('modeSel'); if (msEl) msEl.style.display = 'none';
  G.mode = 'match';
  if (G.world) { G.scene.remove(G.world); disposeGroup(G.world); }
  G.world = new THREE.Group(); G.scene.add(G.world);
  G.entities.clear(); clearWorld(); clearCombat(); resetViewModel();
  const mode = MODES[cfg.mode] ? cfg.mode : 'ffa', M = MODES[mode];
  const seed = Number.isFinite(cfg.seed) ? cfg.seed : Math.floor(Math.random() * 1e9);
  const mapId = M.br ? 'island' : MAP_INFO[cfg.map] ? cfg.map : MAP_KEYS[Math.floor(Math.random() * MAP_KEYS.length)];
  const map = buildMap(mapId, seed);
  const mapInfo = MAP_INFO[mapId] || { name: 'The Island', icon: '🏝️' };
  applyTheme(map.theme);
  const m = G.match = {
    online: !!cfg.online, hostId: cfg.hostId || G.myId, mode, M, mapId, map, seed, over: false, frozen: false,
    build: cfg.build ?? !!M.br, // Build / No Build
    startedAt: performance.now(), endsAt: M.time ? performance.now() + M.time * 1000 : 0,
    teamScore: { red: 0, blue: 0 }, roundWins: { red: 0, blue: 0 }, round: 0, roster: cfg.roster, diffs: [],
    stats: {}, submitted: false, damage: 0,
    send: (k, d) => { if (m.online) net.sendMatch(k, d); },
    isAuth: () => !m.online || net.authorityId(m.hostId) === G.myId,
    onKill,
  };
  m.wasAuth = m.isAuth();
  const myTeam = cfg.roster.find(r => r.id === G.myId)?.team;
  for (const r of cfg.roster) {
    const kind = r.id === G.myId ? 'local' : r.bot && m.isAuth() ? 'bot' : 'remote';
    const team = M.br ? (M.squad > 1 ? r.team : 'ffa') : M.teams ? r.team : 'ffa';
    const e = new Entity({ id: r.id, name: r.name, team, kind });
    e.isBot = !!r.bot; e.diff = r.diff || 'normal'; if (r.bot) m.diffs.push(e.diff);
    e.loadout = { ...DEFAULT_LOADOUT }; for (const [k, v] of Object.entries(r.loadout || {})) if (WEAPONS[v]?.slot === k) e.loadout[k] = v; e.gear = r.gear && typeof r.gear === 'object' ? r.gear : {};
    if (M.br) setupBREntity(e, r);
    e.avatar.setLook(r.look);
    const mate = M.br && M.squad > 1 && r.team === myTeam;
    if (kind !== 'local') e.avatar.setName((mate ? '🤝 ' : '') + (r.lvl ? `[${r.lvl}] ${r.name}` : r.name), M.br ? 'ffa' : team, !M.br && team !== 'ffa');
    if (mode === 'gungame') setGunGame(e, 0);
    setupModeEntity(m, e);
    e.resetAmmo();
    if (kind === 'bot') initBot(e, e.diff);
    m.stats[e.id] = { name: e.name, team, kills: 0, deaths: 0, hs: 0, gg: 0 };
    e.addToWorld();
    if (kind === 'local') G.local = e;
  }
  G.cam.pitch = 0;
  if (M.br) { initBR(m); startDrops(m); $('arRow').style.display = ''; }
  else {
    $('arRow').style.display = 'none';
    if (m.build) { initBuild(m); for (const e of G.entities.values()) giveModeMats(e); }
    for (const e of G.entities.values()) spawn(e, true);
    initMode(m); m.onScore = () => { if (m.isAuth()) checkWin(); }; m.onMedal = (l) => medals(l);
  }
  // UI
  hide('hubHud'); hide('menuPanel'); hide('endScreen'); hide('deathScreen'); hudShow(true);
  $('modeTag').textContent = `${M.icon} ${M.name} • ${mapInfo.icon} ${mapInfo.name}`;
  setChatHandler(text => { if (!canChat()) return; chatLine(G.name, text, TEAMS[G.local.team]?.css); m.send('chat', { n: G.name, t: text, tm: G.local.team }); });
  setPlayerHooks({ onTab: (on) => { if (on) renderScoreboard(); $('scoreboard').style.display = on ? 'block' : 'none'; }, onEscape: null });
  G.onHitMarker = hitMarker; G.onLocalHurt = (src) => { damageFrom(src); shake(.15); }; G.onFlash = flashScreen;
  G.onWeaponChange = () => sendState(true);
  if (m.online) net.onMatch(onNet);
  if (mode === 'duel') startRound(true);
  else if (!M.br) banner(M.name, M.desc, 'big');
  setTimeout(() => { if (G.match === m) toast('💡 ' + TIPS[Math.floor(Math.random() * TIPS.length)]); }, 5000);
  G.renderer.domElement.focus();
}

function setGunGame(e, tier) {
  e.gg = Math.max(0, Math.min(GUN_GAME.length - 1, tier));
  const w = GUN_GAME[e.gg];
  e.loadout = { primary: WEAPONS[w].slot === 'melee' ? null : w, secondary: null, melee: 'knife', utility: null };
  e.slot = WEAPONS[w].slot === 'melee' ? 'melee' : 'primary';
  const g = e.gear[w] || { att: {}, camo: 'none', lvl: 1 };
  e.gear = { ...e.gear, [w]: { ...g, att: { ...g.att, optic: g.att?.optic || GUN_GAME_SIGHTS[w] } } };
  e.ws[w] = null; delete e.ws[w];
}

// ---------- SPAWNING ----------
function spawnPoint(e, first = false) {
  const m = G.match, sp = m.map.spawns;
  if (first && m.mode !== 'duel') { // every client agrees on starting spots: spread by roster order
    const list = m.M.teams ? sp[e.team] : sp.ffa, mates = m.roster.filter(r => (m.M.teams ? r.team === e.team : true));
    const i = Math.max(0, mates.findIndex(r => r.id === e.id)); return list[i % list.length];
  }
  if (m.mode === 'duel') { const list = sp[e.team] || sp.ffa; const mates = m.roster.filter(r => r.team === e.team); const i = Math.max(0, mates.findIndex(r => r.id === e.id)); return list[i % list.length]; }
  const list = m.M.teams ? sp[e.team] : sp.ffa;
  // pick the spawn furthest from living enemies
  let best = list[0], bd = -1;
  for (const p of list) {
    let near = 1e9;
    for (const o of G.entities.values()) if (o !== e && o.alive && (e.team === 'ffa' || o.team !== e.team)) near = Math.min(near, o.pos.distanceTo(p));
    let sc = Math.min(near, 120) + Math.random() * 15;
    for (const o of G.entities.values()) if (o !== e && o.alive && o.pos.distanceTo(p) < 4) sc -= 60; // don't stack on someone
    if (sc > bd) { bd = sc; best = p; }
  }
  return best;
}
function spawn(e, first = false) {
  const p = spawnPoint(e, first);
  e.pos.copy(p); e.vel.set(0, 0, 0); e.kb.set(0, 0, 0); e.target.copy(p);
  e.hp = e.maxHp; e.dead = false; e.avatar.group.visible = e.kind !== 'local';
  e.invulnUntil = performance.now() + (G.match.mode === 'duel' ? 0 : 1500);
  e.resetAmmo(); e.slot = G.match.mode === 'gungame' ? e.slot : 'primary'; e.slideT = 0; e.healUntil = 0; e.dashT = 0;
  if (G.match.build && !G.match.M.br) giveModeMats(e); // building modes: fresh materials every life
  const look = new THREE.Vector3(-p.x, 0, -p.z).normalize();
  e.yaw = Math.atan2(-look.x, -look.z); e.pitch = 0; e.targetYaw = e.yaw;
  if (e.kind === 'local') { G.cam.yaw = e.yaw; G.cam.pitch = 0; hide('deathScreen'); resetViewModel(); sendState(true); }
}

// ---------- KILLS ----------
function onKill(ev, fromHere = false) {
  const m = G.match; if (!m) return;
  killfeedLine(ev);
  const ks = m.stats[ev.killer], vs = m.stats[ev.victim];
  if (vs) vs.deaths++;
  if (ks && ev.killer !== ev.victim) { ks.kills++; if (ev.hs) ks.hs++; }
  const victim = G.entities.get(ev.victim), killer = G.entities.get(ev.killer);
  if (victim) { victim.dead = true; victim.avatar.group.visible = false; victim.respawnAt = m.M.br ? Infinity : performance.now() + (m.M.respawn || 3) * 1000; victim.stats.streak = 0; }
  const brOut = m.M.br ? brAfterDeath(m, ev, victim) : null;
  if (m.M.teams && ev.killer && ev.killerTeam !== ev.victimTeam && m.mode === 'tdm') m.teamScore[ev.killerTeam] = (m.teamScore[ev.killerTeam] || 0) + 1;
  onModeKill(m, ev);
  // gun game: a kill on the last tier (knife) wins. Killers we simulate move up a weapon; knife kills knock the victim back one.
  if (m.mode === 'gungame' && ev.killer && ev.killer !== ev.victim) {
    const prev = killer ? killer.gg : (ks?.gg ?? 0);
    if (prev >= GUN_GAME.length - 1) { if (ks) ks.ggWin = true; }
    else if (killer && (killer.kind === 'local' || killer.kind === 'bot')) {
      setGunGame(killer, killer.gg + 1); if (ks) ks.gg = killer.gg;
      if (killer.kind === 'local') { banner(`${killer.gg + 1}/25  ${WEAPONS[GUN_GAME[killer.gg]].name}`, killer.gg === GUN_GAME.length - 1 ? 'FINAL WEAPON — get a knife kill to win!' : 'New weapon!', 'small'); resetViewModel(); sendState(true); }
    }
    if (victim && (victim.kind === 'local' || victim.kind === 'bot') && ev.melee) { setGunGame(victim, victim.gg - 1); if (vs) vs.gg = victim.gg; if (victim.kind === 'local') toast('🔪 Knifed! You lost a weapon'); }
  }
  if (killer) { killer.stats.streak++; killer.stats.kills++; }
  if (ev.killer === G.myId && ev.victim !== G.myId) {
    sfx.killConfirm(); killBanner(ev.victimName, ev.hs, G.local.stats.streak);
    // medals
    const now = performance.now(), me = G.local, list = ['kill'];
    if (ev.hs) list.push('hs');
    if (ev.melee) list.push('melee');
    m.multi = now - (m.lastMyKill || 0) < 4500 ? (m.multi || 1) + 1 : 1; m.lastMyKill = now;
    if (m.multi === 2) list.push('double'); else if (m.multi === 3) list.push('triple'); else if (m.multi >= 4) list.push('multi');
    if (!m.firstBlood) list.push('first');
    if (m.nemesis && m.nemesis === ev.victim) { list.push('revenge'); m.nemesis = null; }
    if (ev.at && me && Math.hypot(ev.at[0] - me.pos.x, ev.at[2] - me.pos.z) > 120) list.push('long');
    if (me && me.hp < 25) list.push('comeback');
    const st = me?.stats.streak || 0; if (st === 3) list.push('spree'); else if (st === 6) list.push('rampage'); else if (st === 10) list.push('unstop');
    medals(list);
  }
  if (ev.killer && ev.killer !== ev.victim) m.firstBlood = true;
  if (ev.victim === G.myId && ev.killer && ev.killer !== G.myId) m.nemesis = ev.killer;
  if (ev.victim === G.myId && !m.M.br) localDeath(ev);
  if (brOut === 'eliminated') brEliminated(ev);
  if (m.isAuth()) checkWin(ev);
}
function localDeath(ev) {
  const m = G.match, e = G.local;
  show('deathScreen');
  const W = WEAPONS[ev.weapon], kc = TEAMS[ev.killerTeam]?.css || '#fff';
  const killer = G.entities.get(ev.killer);
  $('killedBy').innerHTML = ev.killer && ev.killer !== ev.victim
    ? `<span>Killed by</span> <b data-noi18n style="color:${kc}">${esc(ev.killerName)}</b> <span>with</span> ${W ? W.icon + ' ' + W.name : '???'}${ev.hs ? ' <span class="hs">🎯 HEADSHOT</span>' : ''}${killer ? `<div class="kHp"><span>They had</span> <b>${Math.ceil(killer.hp)}</b> <span>health left</span></div>` : ''}`
    : ev.killer === ev.victim ? '💥 You blew yourself up' : '☠️ You fell out of the map';
  if (m.mode === 'duel') $('deathText').textContent = 'Waiting for the round to end…';
  else { const t0 = performance.now(), dur = (m.M.respawn || 3) * 1000; const tick = () => { if (!G.match || !G.local.dead) return; $('deathText').textContent = `Respawning in ${Math.max(0, Math.ceil((dur - (performance.now() - t0)) / 1000))}…`; requestAnimationFrame(tick); }; tick(); }
  sendState(true);
}

// Battle Royale: your squad is out — show your placement (you can keep watching)
function brEliminated(ev) {
  const m = G.match, B = m.br, place = B.myPlace;
  if (document.pointerLockElement) document.exitPointerLock();
  sfx.death();
  const killer = ev.killer === 'storm' ? `⚡ ${tr('The Storm')}` : ev.killerName ? esc(ev.killerName) : null;
  $('endTitle').innerHTML = `#${place} <small>/ ${B.total}</small>`; $('endTitle').style.color = place <= 3 ? '#ffd34e' : '#ff5252';
  $('endSub').innerHTML = `${place <= 3 ? '🔥 <span>Top 3! So close.</span>' : '💀 <span>Eliminated</span>'}${killer ? ` • <span>by</span> <b data-noi18n>${killer}</b>` : ''} • ${m.M.icon} ${m.M.name}`;
  $('endStats').innerHTML = scoreTable();
  show('endSpec'); show('endScreen');
  if (!G.camOverride) startSpectate();
  sendResults(false);
}

// ---------- WIN CONDITIONS (host decides) ----------
function checkWin() {
  const m = G.match; if (m.over) return;
  if (m.M.br) { const w = brWinner(m); if (w) finish(w); return; }
  if (!m.M.teams && m.mode !== 'gungame' && !m.M.practice) { const top = Object.entries(m.stats).sort((a, b) => b[1].kills - a[1].kills)[0]; if (top && top[1].kills >= m.M.limit) finish({ player: top[0] }); }
  if (m.M.teams && m.mode !== 'duel') { for (const t of ['red', 'blue']) if (m.teamScore[t] >= m.M.limit) { finish({ team: t }); return; } }
  if (m.mode === 'duel') {
    const alive = (t) => [...G.entities.values()].some(e => e.team === t && e.alive && e.connected);
    if (!m.roundOver && (!alive('red') || !alive('blue'))) {
      m.roundOver = true;
      const w = alive('red') ? 'red' : alive('blue') ? 'blue' : null;
      if (w) m.roundWins[w]++;
      m.send('round', { end: true, winner: w, wins: m.roundWins }); roundEnd(w);
      if (w && m.roundWins[w] >= m.M.rounds) setTimeout(() => finish({ team: w }), 2200);
      else setTimeout(() => { if (G.match === m && !m.over) { m.send('round', { start: true, round: m.round + 1 }); startRound(false); } }, 3200);
    }
  }
}
function timeUp() {
  const m = G.match;
  if (m.M.teams && m.mode !== 'duel') finish({ team: m.teamScore.red === m.teamScore.blue ? null : m.teamScore.red > m.teamScore.blue ? 'red' : 'blue' });
  else { const top = Object.entries(m.stats).sort((a, b) => (b[1].gg - a[1].gg) || (b[1].kills - a[1].kills))[0]; finish({ player: top?.[0] }); }
}
function startRound(first) {
  if (G.match?.build) resetBuilds(); // every duel round starts on a clean map
  const m = G.match; m.round++; m.roundOver = false; m.frozen = true;
  for (const e of G.entities.values()) if (e.connected) spawn(e);
  banner(`ROUND ${m.round}`, `${TEAMS.red.name} ${m.roundWins.red} — ${m.roundWins.blue} ${TEAMS.blue.name}  •  first to ${m.M.rounds}`, 'big');
  sfx.roundStart();
  setTimeout(() => { if (G.match === m) { m.frozen = false; banner('FIGHT!', '', 'small'); } }, 3000);
}
function roundEnd(w) {
  const m = G.match;
  banner(w ? `${TEAMS[w].name.toUpperCase()} WINS THE ROUND` : 'DRAW', `${m.roundWins.red} — ${m.roundWins.blue}`, w === G.local.team ? 'win' : 'lose');
}
function finish(res) {
  const m = G.match; if (m.over) return;
  m.send('end', res); endMatch(res);
}
function endMatch(res) {
  const m = G.match; if (!m || m.over) return;
  m.over = true; if (document.pointerLockElement) document.exitPointerLock();
  const won = res.team ? res.team === G.local.team : res.player === G.myId;
  if (m.M.br) {
    const names = Object.entries(m.stats).filter(([id, st]) => res.team ? st.team === res.team : id === res.player).map(([, st]) => st.name);
    const wn = names.length ? names.join(' & ') : 'Nobody';
    if (won) { m.br.myPlace = 1; sfx.win(); $('endTitle').innerHTML = '🏆 #1 <span>VICTORY ROYALE!</span>'; $('endTitle').style.color = '#ffd34e'; $('endSub').innerHTML = `<b data-noi18n>${esc(wn)}</b> <span>wins</span> • ${m.M.icon} ${m.M.name} • ${m.br.total} <span>players</span>`; }
    else $('endSub').innerHTML = `#${m.br.myPlace || '?'} • 🏆 <b data-noi18n>${esc(wn)}</b> <span>wins</span> • ${m.M.icon} ${m.M.name}`;
    hide('endSpec'); hide('brSpec'); G.camOverride = null;
    $('endStats').innerHTML = scoreTable(); show('endScreen');
    if (!m.submitted) sendResults(won);
    return;
  }
  if (won) sfx.win(); else sfx.death();
  hide('deathScreen');
  $('endTitle').textContent = won ? 'VICTORY!' : res.team === null && !res.player ? 'DRAW' : 'DEFEAT';
  $('endTitle').style.color = won ? '#ffd34e' : '#ff5252';
  const winnerName = res.player ? m.stats[res.player]?.name : res.team ? TEAMS[res.team].name + ' Team' : 'Nobody';
  $('endSub').innerHTML = `<b>${esc(winnerName)}</b> wins • ${m.M.icon} ${m.M.name}`;
  $('endStats').innerHTML = scoreTable();
  show('endScreen');
  sendResults(won);
}

async function sendResults(won) {
  const m = G.match; if (!m || m.submitted) return; m.submitted = true;
  const box = $('endRewards'), st = m.stats[G.myId] || {};
  const seconds = Math.round((performance.now() - m.startedAt) / 1000);
  if (MODES[m.mode]?.practice) { box.innerHTML = '<div class="muted">Practice — no XP or coins.</div>'; return; }
  if (A.guest) { box.innerHTML = '<div class="muted">Playing as a guest — create an account to earn XP, coins and unlocks.</div>'; return; }
  if (seconds < 40) { box.innerHTML = '<div class="muted">Match too short for XP.</div>'; return; }
  const order = ['easy', 'normal', 'hard', 'insane'];
  const diff = m.online ? null : m.diffs.sort((a, b) => order.indexOf(b) - order.indexOf(a))[0] || 'normal';
  box.innerHTML = '<div class="muted">Saving progress…</div>';
  try {
    const br = m.br ? { place: won ? 1 : (m.br.myPlace || aliveGroups(m).size + 1), players: m.br.total } : {};
    const bp0 = bpTier(bpXp());
    const r = await submitMatch({ mode: m.mode, online: m.online, diff, won, kills: st.kills || 0, deaths: st.deaths || 0, headshots: st.hs || 0, damage: Math.round(m.damage), seconds, ...br });
    if (!r) return;
    const bx = bpXp(), bp1 = bpTier(bx), bpInto = bx >= (BATTLE_PASS.tiers - 1) * BATTLE_PASS.tierXp ? BATTLE_PASS.tierXp : bx % BATTLE_PASS.tierXp;
    const lp = levelProgress();
    box.innerHTML = `<div class="rw"><span class="xpG">+${r.xp_gain} XP</span><span class="coinG">+${r.credit_gain} 🪙</span>${r.mult !== 1 ? `<span class="muted">×${r.mult} bonus</span>` : ''}</div>
      <div class="lvlRow"><b>Level ${lp.level}</b><div class="xpBar"><div style="width:${lp.into / lp.need * 100}%"></div></div><small>${lp.into} / ${lp.need}</small></div>
      ${r.leveled_up ? `<div class="lvlUp">⭐ LEVEL UP! Level ${r.level} ⭐</div>` : ''}
      ${r.xp_gain ? `<div class="lvlRow bpRow"><b>⭐ ${tr('Battle Pass')} ${tr('Tier')} ${bp1}</b><div class="xpBar"><div style="width:${bpInto / BATTLE_PASS.tierXp * 100}%"></div></div><small>+${r.xp_gain}</small></div>` : ''}
      ${bp1 > bp0 ? `<div class="lvlUp">🎁 ${tr('Battle Pass tier')} ${bp1}! ${tr('Claim your rewards in the Battle Pass')}</div>` : ''}`;
  } catch (err) { box.innerHTML = `<div class="muted">Couldn't save: ${esc(err.message)}</div>`; }
}

function scoreTable() {
  const m = G.match;
  if (m.M.br) {
    const B = m.br, pl = (id) => B.place[B.groupOf[id]] || (G.entities.get(id)?.alive ? 0 : 99);
    const rows = Object.entries(m.stats).sort((a, b) => ((pl(a[0]) || .5) - (pl(b[0]) || .5)) || (b[1].kills - a[1].kills));
    return `<table><tr><th>#</th><th>Player</th><th>Kills</th><th>Headshots</th></tr>${rows.map(([id, s]) => `<tr class="${id === G.myId ? 'me' : ''} ${pl(id) ? 'dead' : ''}"><td>${pl(id) && pl(id) < 99 ? '#' + pl(id) : pl(id) ? '—' : '🧍'}</td><td data-noi18n>${esc(s.name)}</td><td>${s.kills}</td><td>${s.hs}</td></tr>`).join('')}</table>`;
  }
  const rows = Object.entries(m.stats).sort((a, b) => (b[1].gg - a[1].gg) || (b[1].kills - a[1].kills) || (a[1].deaths - b[1].deaths));
  const extra = m.mode === 'gungame' ? '<th>Weapon</th>' : '';
  return `<table><tr><th>Player</th><th>Kills</th><th>Deaths</th><th>K/D</th><th>Headshots</th>${extra}</tr>${rows.map(([id, s]) => `<tr class="${id === G.myId ? 'me' : ''}"><td style="color:${TEAMS[s.team]?.css}">${esc(s.name)}</td><td>${s.kills}</td><td>${s.deaths}</td><td>${(s.kills / Math.max(1, s.deaths)).toFixed(2)}</td><td>${s.hs}</td>${m.mode === 'gungame' ? `<td>${s.gg + 1}/25</td>` : ''}</tr>`).join('')}</table>`;
}
function renderScoreboard() { $('scoreboard').innerHTML = `<div class="sbT">${G.match.M.icon} ${G.match.M.name} — hold Tab</div>` + scoreTable(); }

export function leaveMatch() {
  const m = G.match;
  if (m && !m.submitted && !m.over) sendResults(false);
  hide('endScreen'); hide('deathScreen'); hudShow(false); hide('scoreboard'); $('scope').style.display = 'none'; clearMode(m); { const rt = $('reticle'); rt.className = ''; rt.innerHTML = ''; rt.dataset.o = ''; }
  if (m?.online) net.leaveParty();
  if (m?.br) clearBR(); else if (m?.build) clearBuild(); hide('brSpec'); hide('endSpec');
  G.match = null; G.camOverride = null;
  for (const e of [...G.entities.values()]) e.removeFromWorld();
  clearCombat();
  onExit?.();
}

// ---------- NETWORK ----------
let lastSend = 0, lastBots = 0, lastScore = 0;
function stateOf(e) {
  const shots = e.shotQueue.splice(0, 4);
  return [+e.pos.x.toFixed(2), +e.pos.y.toFixed(2), +e.pos.z.toFixed(2), +e.yaw.toFixed(3), +e.pitch.toFixed(3), Math.round(e.hp), e.dead ? 1 : 0, e.weaponId() || '', e.crouch ? 1 : 0, e.ads ? 1 : 0, e.gg, shots.length ? shots : 0, e.dropping ? 1 : 0];
}
function sendState(force = false) {
  const m = G.match; if (!m?.online) return; const now = performance.now();
  if (!force && now - lastSend < 100) return; lastSend = now;
  m.send('s', { d: stateOf(G.local), g: force ? G.local.gear : undefined, lo: force ? G.local.loadout : undefined });
}
function sendBots() {
  const m = G.match, now = performance.now(); if (!m.online || now - lastBots < 110) return; lastBots = now;
  const l = []; for (const e of G.entities.values()) if (e.kind === 'bot') l.push([e.id, ...stateOf(e)]);
  if (l.length) m.send('bots', { l });
}
function applyState(e, d, gear, lo) {
  const [x, y, z, yaw, pitch, hp, dead, wid, cr, ads, gg, shots, drop] = d;
  // Battle Royale: players are untouchable while gliding. When THEY land, their copy here must become hittable too
  // (only their own game runs land(), so without this they'd stay invincible on everyone else's screen).
  if (e.dropping && !drop) e.invulnUntil = Math.min(e.invulnUntil, performance.now() + 600);
  else if (drop) e.invulnUntil = Infinity;
  e.dropping = !!drop;
  if (gear) e.gear = gear; if (lo) e.loadout = lo;
  const jump = e.target.distanceTo(new THREE.Vector3(x, y, z)) > 20;
  e.target.set(x, y, z); e.targetYaw = yaw; e.targetPitch = pitch;
  if (jump) e.pos.copy(e.target);
  e.hp = hp; if (!dead && e.dead) { e.dead = false; } e.dead = !!dead;
  e.crouch = !!cr; e.ads = !!ads; e.gg = gg; if (G.match.stats[e.id]) G.match.stats[e.id].gg = Math.max(G.match.stats[e.id].gg || 0, gg);
  e.remoteWeapon = wid;
  const g = e.gearOf(wid); e.avatar.setHeld(wid || null, g.camo, g.att);
  e.avatar.group.visible = !e.dead;
  if (shots) for (const s of shots) remoteShot(e, s);
}
function onNet(p) {
  const m = G.match; if (!m || p.from === G.myId) return;
  switch (p.k) {
    case 's': { const e = G.entities.get(p.from); if (e && e.kind === 'remote') applyState(e, p.d, p.g, p.lo); break; }
    case 'bots': for (const d of p.l) { const e = G.entities.get(d[0]); if (e && e.kind === 'remote') applyState(e, d.slice(1)); } break;
    case 'hit': { const v = G.entities.get(p.v); if (v && (v.kind === 'local' || v.kind === 'bot')) applyHit(v, p.dmg, p.src); break; }
    case 'kill': onKill(p); break;
    case 'proj': remoteProj(p, m.stats[p.from] ? { id: p.from, name: m.stats[p.from].name, team: m.stats[p.from].team } : null); break;
    case 'boom': remoteBoom(p); break;
    case 'score': if (!m.isAuth()) { m.teamScore = p.ts; m.roundWins = p.rw; m.endsAt = performance.now() + p.left * 1000; if (m.br && p.el != null) { const t0 = performance.now() - p.el * 1000; if (Math.abs(t0 - m.br.t0) > 1200) m.br.t0 = t0; } } break;
    case 'loot': brNet(p); break;
    case 'build': if (p.sh != null) structNet(p); else buildNet(p); break;
    case 'round': if (p.end) { m.roundWins = p.wins; roundEnd(p.winner); } if (p.start) startRound(false); break;
    case 'end': endMatch(p); break;
    case 'chat': chatLine(p.n, p.t, TEAMS[p.tm]?.css); break;
    case 'left': playerLeft(p.id); break;
  }
}
function playerLeft(id) {
  const e = G.entities.get(id), m = G.match;
  if (e && e.kind === 'remote' && !e.isBot) { e.connected = false; e.dead = true; e.avatar.group.visible = false; toast(`${e.name} left the match`); }
  if (m.isAuth() && !m.wasAuth) {
    m.wasAuth = true;
    for (const b of G.entities.values()) if (b.isBot && b.kind === 'remote') { b.kind = 'bot'; b.pos.copy(b.target); initBot(b, b.diff); }
    toast('You are now hosting this match');
  }
  if (m.isAuth()) checkWin();
}
export function matchPresenceLeft(id) { if (G.mode === 'match' && G.match) onNet({ k: 'left', id, from: '_' }); }

// ---------- UPDATE ----------
export function updateMatch(dt) {
  const m = G.match; if (!m) return;
  const now = performance.now(), auth = m.isAuth();
  if (auth && !m.wasAuth) playerLeft(null);
  if (!m.over) updateLocal(dt);
  if (!m.over) updateMode(m, dt);
  for (const e of G.entities.values()) {
    if (e.kind === 'remote') {
      const gap = e.pos.distanceTo(e.target);
      e.pos.lerp(e.target, 1 - Math.exp(-16 * dt));
      let d = e.targetYaw - e.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); e.yaw += d * Math.min(1, dt * 16);
      e.pitch += (e.targetPitch - e.pitch) * Math.min(1, dt * 16);
      e.avatar.group.rotation.y = e.yaw + Math.PI; e.avatar.lookPitch = e.pitch; e.avatar.crouch = e.crouch;
      e.avatar.animate(dt, gap > .12, false);
      continue;
    }
    if (e.dead) { if (m.mode !== 'duel' && !m.M.br && now >= e.respawnAt && !m.over && e.connected) spawn(e); continue; }
    if (e.kind === 'bot') {
      updateBot(e, dt);
      const g = e.gearOf(e.weaponId()); e.avatar.setHeld(e.weaponId(), g.camo, g.att);
      e.avatar.lookPitch = e.pitch; e.avatar.crouch = e.crouch;
      e.avatar.animate(dt, Math.hypot(e.vel.x, e.vel.z) > 1, !e.onGround);
    }
    if (e.kind === 'local' || e.kind === 'bot') {
      if (e.pos.y < (m.map.void ? -25 : PHYS.voidY) && !m.over) applyHit(e, 999, { id: e.lastHit?.id || e.id, name: e.lastHit?.name || e.name, team: e.lastHit?.team || 'none', weapon: e.lastHit?.weapon || null, x: e.pos.x, y: 0, z: e.pos.z });
    }
    if (e.kind === 'dummy') e.avatar.animate(dt, false, false);
  }
  updateCombatFx(dt);
  // timer
  if (!m.over && m.endsAt && now >= m.endsAt && auth) timeUp();
  if (auth && m.online && now - lastScore > 1000) { lastScore = now; m.send('score', { ts: m.teamScore, rw: m.roundWins, left: m.endsAt ? Math.max(0, (m.endsAt - now) / 1000) : 0, el: m.br ? (now - m.br.t0) / 1000 : undefined }); }
  if (!m.over) { sendState(); if (auth) sendBots(); }
  // gun game: finishing the ladder (killing with the knife on the last tier) wins
  if (auth && m.mode === 'gungame' && !m.over) for (const [id, s] of Object.entries(m.stats)) if (s.ggWin) finish({ player: id });
  if (m.br) updateBR(dt); else { renderTop(); if (m.build) updateBuild(dt); }
  renderHud();
}
function renderTop() {
  const m = G.match, now = performance.now();
  const left = m.endsAt ? Math.max(0, Math.ceil((m.endsAt - now) / 1000)) : null;
  const tm = left != null ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '';
  let html = '';
  const mtop = modeTop(m, tm);
  if (mtop) html = mtop;
  else if (m.mode === 'tdm') html = `<span class="tR">${m.teamScore.red}</span><span class="tTime">${tm}</span><span class="tB">${m.teamScore.blue}</span>`;
  else if (m.mode === 'duel') html = `<span class="tR">${m.roundWins.red}</span><span class="tTime"><i>ROUND</i> ${m.round}</span><span class="tB">${m.roundWins.blue}</span>`;
  else {
    const me = m.stats[G.myId] || {}; const top = Object.values(m.stats).sort((a, b) => (b.gg - a.gg) || (b.kills - a.kills))[0] || {};
    html = m.mode === 'gungame' ? `<span class="tMe"><i>You</i> ${me.gg + 1}/25</span><span class="tTime">${tm}</span><span class="tTop"><i>Leader</i> <b data-noi18n>${esc(top.name || '')}</b> ${top.gg + 1}/25</span>` : `<span class="tMe"><i>You</i> ${me.kills || 0}</span><span class="tTime">${tm}</span><span class="tTop"><i>Top</i> <b data-noi18n>${esc(top.name || '')}</b> ${top.kills || 0}/${m.M.limit}</span>`;
  }
  if ($('topBar')._h !== html) { $('topBar')._h = html; $('topBar').innerHTML = html; }
}
