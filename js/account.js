// Accounts (shared with Fight On A Baseplate) + Arena progression: XP, credits, unlocks, loadouts.
// Every rule (prices, XP) is checked by the database functions in supabase/arena.sql.
import { sb, online } from './net.js';
import { G } from './state.js';
import { WEAPONS, ATTACH, CAMOS, COSMETICS, FREE_COSMETICS, DEFAULT_LOOK, DEFAULT_LOADOUT, levelNeed, UPGRADE_COST, MAX_WEAPON_LEVEL, PREVIEW, BATTLE_PASS, bpTier, bpRewards, SETS } from './config.js';

export const A = { user: null, profile: null, guest: true };
const EMAIL_DOMAIN = 'players.example.com';   // same as BedWars so the same login works
const toEmail = (u) => `${u.trim().toLowerCase()}@${EMAIL_DOMAIN}`;
export const validName = (u) => /^[A-Za-z0-9_]{3,16}$/.test(u);

function errText(e) {
  const m = (e?.message || String(e || '')).toLowerCase();
  if (m.includes('invalid login')) return 'Wrong username or password';
  if (m.includes('already registered')) return 'That username is taken';
  if (m.includes('at least 6')) return 'Password must be at least 6 characters';
  if (m.includes('email not confirmed')) return 'Turn OFF "Confirm email" in Supabase';
  if (m.includes('could not find the function') || m.includes('does not exist')) return 'Database not set up — run supabase/arena.sql';
  if (m.includes('failed to fetch')) return 'Could not reach the server';
  if (m.includes('not enough coins')) return 'Not enough coins';
  return e?.message || 'Something went wrong';
}
async function rpc(name, args) {
  if (PREVIEW) return localRpc(name, args || {});
  if (!sb) throw new Error('offline');
  const { data, error } = await sb.rpc(name, args);
  if (error) throw new Error(errText(error));
  return data;
}

export async function restoreSession() {
  if (PREVIEW) { const p = pLoad(); if (!p) return false; A.user = { id: 'preview' }; A.guest = false; A.profile = p; G.name = p.username; return true; }
  if (!online || !sb) return false;
  try {
    const { data } = await sb.auth.getSession();
    if (!data?.session) return false;
    A.user = data.session.user; A.guest = false;
    await refreshProfile(); return !!A.profile;
  } catch { return false; }
}
export async function refreshProfile() {
  if (!A.user) return null;
  A.profile = await rpc('fps_me');
  G.name = A.profile.username;
  return A.profile;
}
export async function signUp(username, password) {
  username = username.trim();
  if (!validName(username)) throw new Error('Username: 3–16 letters, numbers or _');
  if (password.length < 6) throw new Error('Password must be at least 6 characters');
  if (!(await rpc('username_available', { name: username }))) throw new Error('That username is taken');
  const { data, error } = await sb.auth.signUp({ email: toEmail(username), password, options: { data: { username } } });
  if (error) throw new Error(errText(error));
  if (!data.session) { const r = await sb.auth.signInWithPassword({ email: toEmail(username), password }); if (r.error) throw new Error(errText(r.error)); A.user = r.data.user; }
  else A.user = data.user;
  A.guest = false;
  for (let i = 0; i < 6; i++) { try { await refreshProfile(); if (A.profile) break; } catch (e) { if (i === 5) throw e; await new Promise(r => setTimeout(r, 400)); } }
}
export async function signIn(username, password) {
  if (!username.trim() || !password) throw new Error('Enter your username and password');
  const { data, error } = await sb.auth.signInWithPassword({ email: toEmail(username), password });
  if (error) throw new Error(errText(error));
  A.user = data.user; A.guest = false; await refreshProfile();
}
export async function signOut() { try { await sb?.auth.signOut(); } catch {} A.user = null; A.profile = null; A.guest = true; }
export function playAsGuest(name) {
  if (PREVIEW) { const p = pLoad() || newPreviewProfile(name); p.username = name; pSave(p); A.user = { id: 'preview' }; A.guest = false; A.profile = p; G.name = name; return; }
  A.user = null; A.profile = null; A.guest = true; G.name = name;
}

// ---------- PREVIEW: a tiny local "server" so the demo has a real coin wallet (same rules as arena.sql) ----------
const PKEY = 'arena_preview_profile';
function pLoad() { try { return JSON.parse(localStorage.getItem(PKEY) || 'null'); } catch { return null; } }
function pSave(p) { try { localStorage.setItem(PKEY, JSON.stringify(p)); } catch {} }
export function resetPreview() { try { localStorage.removeItem(PKEY); localStorage.removeItem('arena_guest_loadout'); localStorage.removeItem('arena_guest_gear'); } catch {} }
function newPreviewProfile(username) {
  return { username, xp: 0, level: 1, credits: 1500, owned: [], weapon_levels: {}, loadout: null, gear: {}, equipped: {}, kills: 0, deaths: 0, headshots: 0,
    wins: 0, matches: 0, damage: 0, play_seconds: 0, bp_season: BATTLE_PASS.season, bp_xp: 0, bp_premium: false, bp_claimed: [], created_at: new Date().toISOString(), is_admin: true, banned: false, history: [] };
}
const priceOf = (key) => { const [t, id] = [key.slice(0, 1), key.slice(2)]; const src = { w: WEAPONS, a: ATTACH, c: CAMOS, s: COSMETICS }[t]; return src?.[id] ? (src[id].price < 0 ? 'bp' : src[id].price || 0) : null; };
function levelFor(xp) { let l = 1; while (xp >= levelNeed(l) && l < 300) { xp -= levelNeed(l); l++; } return l; }
async function localRpc(name, a) {
  const p = A.profile; if (!p) throw new Error('not signed in');
  const fail = (m) => { throw new Error(m); };
  let out;
  switch (name) {
    case 'fps_me': p.is_admin = true; if (p.bp_season !== BATTLE_PASS.season) Object.assign(p, { bp_season: BATTLE_PASS.season, bp_xp: 0, bp_premium: false, bp_claimed: [] }); out = p; break;
    case 'fps_buy_set': { const st = SETS[a.set_id]; if (!st) fail('unknown set'); if (st.items.every(i => p.owned.includes(i))) fail('you already own this set'); if (p.credits < st.price) fail('Not enough coins');
      p.credits -= st.price; for (const i of st.items) if (!p.owned.includes(i)) p.owned.push(i); out = { credits: p.credits, owned: p.owned }; break; }
    case 'fps_bp_buy': { if (p.bp_premium) fail('you already have the battle pass'); if (p.credits < BATTLE_PASS.price) fail('Not enough coins'); p.credits -= BATTLE_PASS.price; p.bp_premium = true; out = { credits: p.credits, bp_premium: true }; break; }
    case 'fps_bp_claim_all': {
      const tierNow = bpTier(p.bp_xp), got = []; let coins = 0; p.bp_claimed = p.bp_claimed || [];
      for (const r of bpRewards()) { const k = r.track + ':' + r.tier; if (r.tier > tierNow || (r.track === 'premium' && !p.bp_premium) || p.bp_claimed.includes(k)) continue;
        p.bp_claimed.push(k); if (r.reward.startsWith('coins:')) coins += +r.reward.slice(6); else if (!p.owned.includes(r.reward)) p.owned.push(r.reward); got.push(r); }
      p.credits += coins; out = { rewards: got, coins }; break;
    }
    case 'fps_buy': {
      const price = priceOf(a.item); if (price == null) fail('unknown item'); if (price === 'bp') fail('battle pass reward');
      if (owns(a.item)) fail('already owned'); if (p.credits < price) fail('Not enough coins');
      p.credits -= price; p.owned.push(a.item); out = { credits: p.credits }; break;
    }
    case 'fps_upgrade_weapon': {
      if (!owns('w:' + a.weapon)) fail('unlock the weapon first');
      const lvl = p.weapon_levels[a.weapon] || 1; if (lvl >= MAX_WEAPON_LEVEL) fail('already max level');
      const cost = UPGRADE_COST[lvl]; if (p.credits < cost) fail('Not enough coins');
      p.credits -= cost; p.weapon_levels[a.weapon] = lvl + 1; out = { credits: p.credits, level: lvl + 1 }; break;
    }
    case 'fps_save_loadout': p.loadout = a.loadout; p.gear = a.gear; out = true; break;
    case 'fps_equip': { const c = COSMETICS[a.item]; if (!c || c.kind === 'emote' || !owns('s:' + a.item)) fail('cannot equip that'); p.equipped = { ...p.equipped, [c.kind]: a.item }; out = p.equipped; break; }
    case 'fps_submit_match': {
      const r = a.p, secs = Math.min(3600, Math.max(0, r.seconds | 0)), k = Math.max(0, r.kills | 0), hs = Math.min(k, Math.max(0, r.headshots | 0)), dmg = Math.max(0, r.damage | 0);
      const won = !!r.won && secs >= 60;
      const mult = r.online ? 1.3 : ({ insane: 2, hard: 1.5, normal: 1, easy: .5 }[r.diff] ?? .5);
      let xp = secs < 40 ? 0 : Math.min(800, Math.round((Math.min(secs, 1800) / 10 + k * 12 + hs * 4 + dmg / 40) * mult));
      const isBR = r.mode === 'br' || r.mode === 'br2';
      if (isBR && secs >= 40) { const players = Math.min(24, Math.max(2, r.players | 0)), place = won ? 1 : Math.min(players, Math.max(1, r.place | 0)); xp = Math.min(1100, xp + Math.round((players - place) * 160 / (players - 1) * mult)); }
      const cg = Math.round(xp * .8) + (won ? (isBR ? 100 : 25) : 0), old = p.level;
      p.xp += xp; p.bp_xp = (p.bp_xp || 0) + xp; p.level = levelFor(p.xp); p.credits += cg; p.kills += k; p.deaths += Math.max(0, r.deaths | 0); p.headshots += hs; p.damage += dmg;
      p.wins += won ? 1 : 0; p.matches += secs >= 40 ? 1 : 0; p.play_seconds += secs;
      p.history = [{ won, mode: r.mode, online: false, diff: r.diff, kills: k, deaths: r.deaths | 0, headshots: hs, xp, created_at: new Date().toISOString() }, ...(p.history || [])].slice(0, 15);
      out = { xp_gain: xp, credit_gain: cg, level: p.level, leveled_up: p.level > old, mult }; break;
    }
    // admin tools work on yourself in the preview, so you can try them
    case 'admin_find': out = [{ id: 'preview', username: p.username, is_admin: true, banned: false }]; break;
    case 'fps_admin_get': out = p; break;
    case 'fps_admin_reset': { const name = p.username; const f = newPreviewProfile(name); Object.keys(p).forEach(k => delete p[k]); Object.assign(p, f); out = p; break; }
    case 'fps_admin_update': {
      if (a.target !== 'preview') fail('Not available in the preview');
      const c = a.changes || {};
      p.credits = Math.min(2e9, Math.max(0, p.credits + (c.add_credits | 0))); p.xp = Math.max(0, p.xp + (c.add_xp | 0)); p.level = levelFor(p.xp);
      const all = [...Object.keys(WEAPONS).map(k => 'w:' + k), ...Object.keys(ATTACH).map(k => 'a:' + k), ...Object.keys(CAMOS).map(k => 'c:' + k), ...Object.keys(COSMETICS).map(k => 's:' + k)];
      if (c.unlock_all) p.owned = all; else if (c.give_item && !p.owned.includes(c.give_item)) p.owned.push(c.give_item);
      if (c.bp_max) { p.bp_xp = Math.max(p.bp_xp || 0, BATTLE_PASS.tiers * BATTLE_PASS.tierXp); p.bp_premium = true; }
      if (c.max_weapons) for (const k of Object.keys(WEAPONS)) p.weapon_levels[k] = MAX_WEAPON_LEVEL;
      else if (c.weapon) p.weapon_levels[c.weapon] = Math.max(1, Math.min(MAX_WEAPON_LEVEL, c.weapon_level | 0));
      out = p; break;
    }
    default: fail('Not available in the preview');
  }
  pSave(p); return JSON.parse(JSON.stringify(out));
}

// ---------- progression ----------
export function levelProgress(p = A.profile) {
  if (!p) return { level: 1, into: 0, need: levelNeed(1) };
  let xp = p.xp, l = 1; while (xp >= levelNeed(l) && l < 300) { xp -= levelNeed(l); l++; }
  return { level: l, into: xp, need: levelNeed(l) };
}
export const myLevel = () => A.profile?.level || 1;
export const credits = () => A.profile?.credits || 0;

// ownership: weapons "w:id", attachments "a:id", camos "c:id", cosmetics "s:id"
const FREE = new Set([...Object.keys(WEAPONS).filter(k => !WEAPONS[k].price).map(k => 'w:' + k), ...Object.keys(ATTACH).filter(k => !ATTACH[k].price).map(k => 'a:' + k), 'c:none', ...FREE_COSMETICS.map(k => 's:' + k)]);
export const owns = (key) => FREE.has(key) || (!A.guest && !!A.profile?.owned?.includes(key));
export const weaponLevel = (w) => Math.max(1, Math.min(MAX_WEAPON_LEVEL, A.profile?.weapon_levels?.[w] || 1));
export const upgradeCost = (w) => UPGRADE_COST[weaponLevel(w)] ?? null;

// loadout + per-weapon gear (attachments + camo). Guests keep theirs on this device.
export function myLoadout() {
  const src = A.guest ? JSON.parse(localStorage.getItem('arena_guest_loadout') || 'null') : A.profile?.loadout;
  const lo = { ...DEFAULT_LOADOUT, ...(src || {}) };
  for (const k of Object.keys(lo)) if (!WEAPONS[lo[k]] || !owns('w:' + lo[k]) || WEAPONS[lo[k]].slot !== k) lo[k] = DEFAULT_LOADOUT[k];
  return lo;
}
export function myGear() {
  const src = A.guest ? JSON.parse(localStorage.getItem('arena_guest_gear') || '{}') : (A.profile?.gear || {});
  const out = {};
  for (const w of Object.keys(WEAPONS)) {
    const g = src[w] || {}, att = {};
    for (const [sl, a] of Object.entries(g.att || {})) if (ATTACH[a]?.slot === sl && owns('a:' + a)) att[sl] = a;
    out[w] = { att, camo: CAMOS[g.camo] && owns('c:' + g.camo) ? g.camo : 'none', lvl: weaponLevel(w) };
  }
  return out;
}
export async function saveLoadout(loadout, gear) {
  const slim = {}; for (const [w, g] of Object.entries(gear)) if (Object.keys(g.att || {}).length || (g.camo && g.camo !== 'none')) slim[w] = { att: g.att, camo: g.camo };
  if (A.guest) { localStorage.setItem('arena_guest_loadout', JSON.stringify(loadout)); localStorage.setItem('arena_guest_gear', JSON.stringify(slim)); return; }
  await rpc('fps_save_loadout', { loadout, gear: slim });
  A.profile.loadout = loadout; A.profile.gear = slim;
}
export async function buyItem(key) { const r = await rpc('fps_buy', { item: key }); await refreshProfile(); return r; }
export async function upgradeWeapon(w) { const r = await rpc('fps_upgrade_weapon', { weapon: w }); await refreshProfile(); return r; }

export function myLook() { return A.guest ? { ...DEFAULT_LOOK } : { ...DEFAULT_LOOK, ...(A.profile?.equipped || {}) }; }
export async function equipCosmetic(id) { const r = await rpc('fps_equip', { item: id }); A.profile.equipped = r; return r; }
export const myEmotes = () => Object.keys(COSMETICS).filter(k => COSMETICS[k].kind === 'emote' && owns('s:' + k));

// ⭐ battle pass
export const bpXp = () => (A.profile?.bp_season ?? BATTLE_PASS.season) === BATTLE_PASS.season ? (A.profile?.bp_xp || 0) : 0;
export const bpPremium = () => !!A.profile?.bp_premium && (A.profile?.bp_season ?? BATTLE_PASS.season) === BATTLE_PASS.season;
export const bpClaimed = () => new Set(A.profile?.bp_claimed || []);
export async function buySet(id) { const r = await rpc('fps_buy_set', { set_id: id }); await refreshProfile(); return r; }
export async function bpBuy() { const r = await rpc('fps_bp_buy'); await refreshProfile(); return r; }
export async function bpClaimAll() { const r = await rpc('fps_bp_claim_all'); await refreshProfile(); return r; }
export async function submitMatch(stats) { if (A.guest || !A.user) return null; const r = await rpc('fps_submit_match', { p: stats }); await refreshProfile(); return r; }
export const getMissions = () => rpc('fps_get_missions');
export async function claimMission(id) { const r = await rpc('fps_claim_mission', { mission_id: id }); await refreshProfile(); return r; }
export const leaderboard = (stat = 'xp', weekly = false, lim = 10) => rpc('fps_leaderboard', { stat, weekly, lim });
export async function history() {
  if (A.guest) return [];
  if (PREVIEW) return A.profile?.history || [];
  const { data, error } = await sb.from('fps_matches').select('*').eq('user_id', A.user.id).order('created_at', { ascending: false }).limit(15);
  if (error) throw new Error(errText(error)); return data;
}
// friends (shared with BedWars)
export const myFriends = () => rpc('my_friends');
export const addFriend = (name) => rpc('send_friend_request', { friend_name: name });
export const respondFriend = (id, accept) => rpc('respond_friend', { other: id, accept });
export const removeFriend = (id) => rpc('remove_friend', { other: id });
// admin (shared tools + Arena extras)
export const isAdmin = () => !!A.profile?.is_admin;
export const adminFind = (q) => rpc('admin_find', { q });
export const adminSetPassword = (id, pw) => rpc('admin_set_password', { target: id, new_password: pw });
export const adminUpdate = (id, changes) => rpc('admin_update', { target: id, changes });
export const adminArena = (id, changes) => rpc('fps_admin_update', { target: id, changes });
export const adminArenaGet = (id) => rpc('fps_admin_get', { target: id });
export async function adminArenaReset(target) { const r = await rpc('fps_admin_reset', { target }); if (target === A.user?.id || PREVIEW) await refreshProfile(); return r; }
