// In-match HUD: health, ammo, weapons, crosshair hit markers, damage direction, kill feed, banners.
import { gunThumb } from './thumbs.js';
import { THREE } from './engine.js';
import { G } from './state.js';
import { WEAPONS, SLOT_ORDER, TEAMS, RARITY, PHYS } from './config.js';
import { $, esc } from './ui.js';
import { sfx } from './audio.js';

export function hudShow(on) { $('hud').style.display = on ? 'block' : 'none'; }

let lastSig = '';
export function renderHud() {
  { // dash cooldown
    const e0 = G.local, cd = PHYS.dashCooldown * 1000, k = e0 ? Math.min(1, 1 - ((e0.dashReady || 0) - performance.now()) / cd) : 1;
    const f = document.getElementById('dashFill'); if (f) { f.style.width = (k * 100) + '%'; f.parentElement.parentElement.classList.toggle('ready', k >= 1); }
  }
  const e = G.local; if (!e) return;
  const id = e.weaponId(), W = WEAPONS[id], s = id ? e.stats_(id) : null, ws = id ? e.wstate(id) : null, now = performance.now();
  $('hpFill').style.width = Math.max(0, e.hp / e.maxHp * 100) + '%';
  $('hpFill').style.background = e.hp > 60 ? '#3ddc6b' : e.hp > 30 ? '#ffc23d' : '#ff4b4b';
  $('hpNum').textContent = Math.ceil(e.hp);
  const reloading = ws?.reloadEnd > now;
  let ammo = '';
  if (W?.melee) ammo = '<span class="inf">∞</span>';
  else if (W?.utility) ammo = `<b>${e.hotbar ? (e.cnt[e.slot] || 0) : e.util}</b>`;
  else if (s) ammo = reloading ? `<span class="rl">RELOADING<i style="width:${(1 - (ws.reloadEnd - now) / (s.reload * 1000)) * 100}%"></i></span>` : `<b class="${ws.mag <= Math.ceil(s.mag * .25) ? 'low' : ''}">${ws.mag}</b><small>/ ${s.mag}</small>`;
  const sig = id + '|' + ammo + '|' + e.slot + '|' + e.util + '|' + JSON.stringify(e.loadout) + '|' + (s?.lvl || 0) + '|' + (G.buildMode ? 'B' : '');
  if (sig !== lastSig) {
    lastSig = sig;
    $('ammo').innerHTML = ammo;
    $('wName').textContent = (W?.name || '') + (s?.lvl > 1 ? `  ★${s.lvl}` : '');
    if (!e.hotbar) $('slots').innerHTML = SLOT_ORDER.filter(k => e.loadout[k]).map((k) => { const i = SLOT_ORDER.indexOf(k); const w = WEAPONS[e.loadout[k]]; return `<div class="sl ${e.slot === k ? 'on' : ''}" style="${G.match?.br && (k === 'primary' || k === 'secondary') ? (() => { const l = e.gearOf(e.loadout[k]).lvl || 1; return 'border-color:' + RARITY[l >= 5 ? 3 : l >= 4 ? 2 : l >= 2 ? 1 : 0].css; })() : ''}"><span>${i + 1}</span><div class="slImg">${gunThumb(e.loadout[k], e.gearOf(e.loadout[k]) || {})}</div><small>${w.name}${k === 'utility' ? ' ×' + e.util : ''}</small></div>`; }).join('');
  }
}

export function hitMarker(head, kill) {
  const h = $('hitmark'); h.className = 'on' + (kill ? ' kill' : head ? ' head' : ''); void h.offsetWidth;
  clearTimeout(h._t); h._t = setTimeout(() => { h.className = ''; }, kill ? 260 : 140);
}

// red arrow pointing toward whoever hit you
export function damageFrom(src) {
  const e = G.local; if (!e || src.x == null) return;
  const d = new THREE.Vector3(src.x - e.pos.x, 0, src.z - e.pos.z); if (d.lengthSq() < 1) return;
  const ang = Math.atan2(d.x, d.z), yaw = e.yaw; const rel = ang - (yaw + Math.PI);
  const el = document.createElement('div'); el.className = 'dmgInd'; el.style.transform = `translate(-50%,-50%) rotate(${-rel}rad)`;
  $('dmgInds').appendChild(el); setTimeout(() => el.remove(), 900);
  const v = $('hurtFx'); v.classList.remove('on'); void v.offsetWidth; v.classList.add('on');
}

export function killfeedLine(ev) {
  const kc = TEAMS[ev.killerTeam]?.css || '#fff', vc = TEAMS[ev.victimTeam]?.css || '#fff';
  const w = WEAPONS[ev.weapon];
  const d = document.createElement('div'); d.className = 'kf' + (ev.killer === G.myId || ev.victim === G.myId ? ' me' : '');
  d.innerHTML = ev.killer ? `<b data-noi18n style="color:${kc}">${esc(ev.killerName)}</b> <span class="kw">${w ? `<span class="kwImg">${gunThumb(ev.weapon, {})}</span>` : '💀'}${ev.hs ? ' <b class="kwHs">HEADSHOT</b>' : ''}</span> <b data-noi18n style="color:${vc}">${esc(ev.victimName)}</b>` : `<b data-noi18n style="color:${vc}">${esc(ev.victimName)}</b> <span class="kw">☠️</span>`;
  $('killfeed').appendChild(d); setTimeout(() => d.remove(), 6000);
  while ($('killfeed').children.length > 6) $('killfeed').firstChild.remove();
}

export function banner(text, sub = '', cls = '') {
  const b = $('banner'); b.className = cls; b.innerHTML = `<div class="bT">${esc(text)}</div>${sub ? `<div class="bS">${esc(sub)}</div>` : ''}`;
  b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
}
export function killBanner(name, hs, streak) {
  const k = $('killBanner');
  k.innerHTML = `<b>ELIMINATED</b> ${esc(name)}${hs ? ' <span class="hs">HEADSHOT</span>' : ''}${streak >= 3 ? `<div class="streak">${streak >= 10 ? 'UNSTOPPABLE' : streak >= 7 ? 'RAMPAGE' : streak >= 5 ? 'KILLING SPREE' : 'TRIPLE KILL'} • ${streak}</div>` : ''}`;
  k.classList.remove('on'); void k.offsetWidth; k.classList.add('on');
}
export function flashScreen(amt) { const f = $('flashFx'); f.style.transition = 'none'; f.style.opacity = Math.min(1, amt * 1.3); void f.offsetWidth; f.style.transition = `opacity ${1.5 + amt * 3}s ease-in`; f.style.opacity = 0; }

// ---------- medals (CoD style): pop in above the hotbar with points + a chime ----------
const MEDAL = {
  kill: ['ELIMINATION', 100, '#ffffff'], hs: ['HEADSHOT', 50, '#ffd400'], double: ['DOUBLE KILL', 100, '#3ee8ff'], triple: ['TRIPLE KILL', 200, '#3ee8ff'],
  multi: ['MULTI KILL', 300, '#b04dff'], first: ['FIRST BLOOD', 100, '#ff3d5a'], revenge: ['REVENGE', 75, '#ff8a3d'], long: ['LONGSHOT', 75, '#39ff88'],
  melee: ['HUMILIATION', 75, '#ff8a3d'], spree: ['KILLING SPREE', 150, '#ffb020'], rampage: ['RAMPAGE', 250, '#ff6a1a'], unstop: ['UNSTOPPABLE', 400, '#ff3d5a'],
  comeback: ['COMEBACK', 50, '#62e7ff'], confirm: ['KILL CONFIRMED', 50, '#ffd400'], deny: ['KILL DENIED', 50, '#3ee8ff'], last: ['LAST ONE STANDING', 500, '#ffd400'],
};
let medalQ = [], medalBusy = false;
export function medals(keys) {
  const el = $('medals'); if (!el) return;
  let total = 0;
  for (const k of keys) { const M = MEDAL[k]; if (!M) continue; total += M[1]; medalQ.push(k); }
  if (total) { const t = document.createElement('div'); t.className = 'ptPop'; t.textContent = '+' + total; el.appendChild(t); setTimeout(() => t.remove(), 1600); }
  if (!medalBusy) nextMedal();
}
function nextMedal() {
  const k = medalQ.shift(), el = $('medals'); if (!k || !el) { medalBusy = false; return; }
  medalBusy = true; const [name, pts, col] = MEDAL[k];
  const d = document.createElement('div'); d.className = 'medal ' + k; d.style.setProperty('--mc', col);
  d.innerHTML = `<div class="mHex"><i></i></div><b>${name}</b><small>+${pts}</small>`;
  el.appendChild(d); sfx.medal?.(k === 'kill' ? 0 : ['double', 'triple', 'multi', 'unstop', 'rampage', 'last'].includes(k) ? 2 : 1);
  setTimeout(() => d.classList.add('out'), 1250); setTimeout(() => d.remove(), 1650);
  setTimeout(nextMedal, 380);
}
