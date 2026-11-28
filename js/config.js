// ============================================================
//  BASEPLATE ARENA — game configuration (weapons, modes, maps, shop)
//  Uses the SAME Supabase project as Fight On A Baseplate,
//  so one account works in both games.
// ============================================================
export const SUPABASE_URL = 'https://peztvgqqsffcztdfqchx.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBlenR2Z3Fxc2ZmY3p0ZGZxY2h4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU1MTIyOTEsImV4cCI6MjExMTA4ODI5MX0.jSOjHRIFnxLFZgnlTQRJKFEBjm3ybPrP9CD02a_0rsw';
export const VERSION = '2.2';
// PREVIEW = true builds the offline demo: no Supabase, everything unlocked, upgrades saved on this device
export const PREVIEW = false;
export const GAME_NAME = 'BASEPLATE ARENA';

export const PHYS = {
  gravity: 70, jump: 21, walk: 17, sprint: 25, crouch: 8, adsMult: .62,
  slideSpeed: 34, slideTime: .75, halfW: .8, height: 5.2, crouchHeight: 3.4, eye: 4.55, crouchEye: 2.9,
  step: .9, voidY: -40, airControl: 5,
  // dash (Ctrl): a quick burst in the direction you're moving
  dashSpeed: 78, dashTime: .17, dashCooldown: 1.4,
};

export const TEAMS = {
  red:  { name: 'Red',  color: 0xff4757, css: '#ff4757' },
  blue: { name: 'Blue', color: 0x2f8cff, css: '#2f8cff' },
  ffa:  { name: 'FFA',  color: 0xffb13b, css: '#ffb13b' },
};

// ---------- WEAPONS ----------
// slot: primary | secondary | melee | utility
// dmg = body damage, hs = headshot multiplier, rpm = rounds per minute, mag = magazine size,
// reload = seconds, spread = hip-fire spread (degrees), ads = aiming spread, recoil = vertical kick (degrees),
// range = distance before damage falls off (units), pellets, auto, burst, speed = move speed multiplier,
// sight = default optic, model = which 3D model to build, price = coins to unlock (0 = free). You start with AR + Handgun + Knife + Frag
export const WEAPONS = {
  ar:       { name: 'Assault Rifle', slot: 'primary', icon: '🔫', dmg: 22, hs: 1.6, rpm: 620, mag: 30, reload: 2.0, spread: 3.2, ads: .45, recoil: 1.05, range: 140, auto: true, speed: .95, sight: 'iron', model: 'rifle', price: 0, desc: 'Reliable all-rounder.' },
  smg:      { name: 'SMG',           slot: 'primary', icon: '🔫', dmg: 15, hs: 1.5, rpm: 920, mag: 35, reload: 1.7, spread: 3.8, ads: 1.1, recoil: .65, range: 70, auto: true, speed: 1.06, sight: 'iron', model: 'smg', price: 300, desc: 'Shreds up close, fast handling.' },
  shotgun:  { name: 'Shotgun',       slot: 'primary', icon: '💥', dmg: 11, hs: 1.4, rpm: 80, mag: 6, reload: 2.4, spread: 7.5, ads: 5.2, recoil: 4.5, range: 30, pellets: 9, speed: 1, sight: 'iron', model: 'shotgun', price: 450, desc: '9 pellets. Devastating in close range.' },
  sniper:   { name: 'Sniper',        slot: 'primary', icon: '🎯', dmg: 92, hs: 2.2, rpm: 46, mag: 5, reload: 2.8, spread: 9, ads: 0, recoil: 6.5, range: 600, speed: .88, sight: 'x8', model: 'sniper', price: 600, desc: 'One headshot, one kill. Body shots never one-shot.', hsKill: true, bodyCap: 85 },
  burst:    { name: 'Burst Rifle',   slot: 'primary', icon: '🔫', dmg: 24, hs: 1.7, rpm: 800, mag: 24, reload: 2.1, spread: 2.6, ads: .3, recoil: .9, range: 160, burst: 3, burstDelay: .32, speed: .95, sight: 'iron', model: 'rifle', price: 400, desc: '3-round bursts, deadly accurate.' },
  dmr:      { name: 'Marksman Rifle',slot: 'primary', icon: '🎯', dmg: 42, hs: 1.9, rpm: 260, mag: 12, reload: 2.3, spread: 3.5, ads: .15, recoil: 2.2, range: 260, speed: .92, sight: 'x2', model: 'dmr', price: 500, desc: 'Semi-auto precision at range.' },
  lmg:      { name: 'Minigun',       slot: 'primary', icon: '🌀', dmg: 13, hs: 1.4, rpm: 1150, mag: 120, reload: 4.2, spread: 4.5, ads: 2.2, recoil: .45, range: 110, auto: true, spinUp: .45, speed: .8, sight: 'iron', model: 'minigun', price: 900, desc: 'Spins up, then never stops.' },
  rpg:      { name: 'Rocket Launcher', slot: 'primary', icon: '🚀', dmg: 95, hs: 1, rpm: 40, mag: 1, reload: 2.6, spread: 1, ads: .2, recoil: 5, range: 999, rocket: true, splash: 9, speed: .88, sight: 'iron', model: 'rpg', price: 1000, desc: 'Splash damage. Rocket-jump for style.' },

  pistol:   { name: 'Handgun',       slot: 'secondary', icon: '🔫', dmg: 24, hs: 1.8, rpm: 420, mag: 12, reload: 1.3, spread: 2, ads: .4, recoil: 1.6, range: 90, speed: 1.05, sight: 'iron', model: 'pistol', price: 0, desc: 'Quick semi-auto sidearm.' },
  revolver: { name: 'Revolver',      slot: 'secondary', icon: '🤠', dmg: 52, hs: 2, rpm: 150, mag: 6, reload: 2.2, spread: 2.4, ads: .2, recoil: 4.5, range: 120, speed: 1.02, sight: 'iron', model: 'revolver', price: 350, desc: 'Big hits, slow and steady.' },
  uzi:      { name: 'Machine Pistol',slot: 'secondary', icon: '🔫', dmg: 13, hs: 1.5, rpm: 1000, mag: 25, reload: 1.5, spread: 4.2, ads: 1.8, recoil: .6, range: 55, auto: true, speed: 1.05, sight: 'iron', model: 'uzi', price: 300, desc: 'Full-auto backup.' },

  knife:    { name: 'Knife',         slot: 'melee', icon: '🔪', dmg: 50, melee: true, rpm: 140, reach: 7, speed: 1.12, model: 'knife', price: 0, desc: 'Fast stabs. Hits from behind do double.' },
  katana:   { name: 'Katana',        slot: 'melee', icon: '⚔️', dmg: 65, melee: true, rpm: 90, reach: 9, speed: 1.08, model: 'katana', price: 450, desc: 'Long reach, heavy slash.' },
  bat:      { name: 'Baseball Bat',  slot: 'melee', icon: '🏏', dmg: 40, melee: true, rpm: 110, reach: 8, kb: 2.2, speed: 1.1, model: 'bat', price: 250, desc: 'Sends people flying.' },

  grenade:  { name: 'Frag Grenade',  slot: 'utility', icon: '💣', dmg: 110, utility: 'frag', count: 2, model: 'grenade', price: 0, desc: 'Explodes after 2 seconds.' },
  flash:    { name: 'Flashbang',     slot: 'utility', icon: '⚡', dmg: 0, utility: 'flash', count: 2, model: 'flash', price: 200, desc: 'Blinds everyone looking at it.' },
  smoke:    { name: 'Smoke Grenade', slot: 'utility', icon: '💨', dmg: 0, utility: 'smoke', count: 2, model: 'smoke', price: 200, desc: 'Blocks vision for 10 seconds.' },
  medkit:   { name: 'Medkit',        slot: 'utility', icon: '❤️', dmg: 0, utility: 'heal', count: 1, model: 'medkit', price: 300, desc: 'Heals 60 health over 2 seconds.' },
  // Battle Royale only (never in the shop)
  pickaxe:  { name: 'Pickaxe',       slot: 'melee', icon: '⛏️', dmg: 20, melee: true, rpm: 130, reach: 7, speed: 1.1, model: 'pickaxe', price: 0, brOnly: true, desc: 'Harvests wood. Can\'t be dropped.' },
  overdrive:{ name: 'Overdrive Grenade', slot: 'utility', icon: '🌀', dmg: 0, utility: 'overdrive', count: 2, model: 'overdrive', price: 0, brOnly: true, desc: 'Launches everyone nearby into the air and gives a speed boost.' },
};
export const SLOT_ORDER = ['primary', 'secondary', 'melee', 'utility'];
export const DEFAULT_LOADOUT = { primary: 'ar', secondary: 'pistol', melee: 'knife', utility: 'grenade' };

// ---------- ATTACHMENTS ----------
// slot: optic | barrel | mag | under. Bought once, usable on any gun that allows that slot.
export const ATTACH = {
  iron:   { slot: 'optic', name: 'Iron Sights', icon: '⚪', zoom: 1.25, price: 0 },
  reddot: { slot: 'optic', name: 'Red Dot',     icon: '🔴', zoom: 1.4,  price: 150, desc: 'Clean dot, slight zoom.' },
  holo:   { slot: 'optic', name: 'Holographic', icon: '⭕', zoom: 1.55, price: 200, desc: 'Ring reticle, fast target pickup.' },
  classic:{ slot: 'optic', name: 'Classic Holo', icon: '⬛', zoom: 1.55, price: 0, desc: 'The original holo sight built right onto the gun. Free for everyone.' },
  x2:     { slot: 'optic', name: '2× Scope',    icon: '🔭', zoom: 2.1,  price: 300, desc: 'Medium range zoom.' },
  x4:     { slot: 'optic', name: '4× Scope',    icon: '🔭', zoom: 3.8,  price: 450, scope: true, desc: 'Long range scope.' },
  x8:     { slot: 'optic', name: '8× Sniper Scope', icon: '🎯', zoom: 7,  price: 600, scope: true, desc: 'Maximum zoom.' },
  comp:   { slot: 'barrel', name: 'Compensator', icon: '🔩', price: 250, recoil: .72, desc: '−28% recoil.' },
  supp:   { slot: 'barrel', name: 'Suppressor',  icon: '🔇', price: 300, quiet: true, range: .85, desc: 'Quiet shots, no tracers. −15% range.' },
  longb:  { slot: 'barrel', name: 'Long Barrel', icon: '📏', price: 250, range: 1.35, desc: '+35% range.' },
  extmag: { slot: 'mag', name: 'Extended Mag',   icon: '📦', price: 250, magMult: 1.5, reloadMult: 1.12, desc: '+50% ammo, slightly slower reload.' },
  fastmag:{ slot: 'mag', name: 'Fast Mag',       icon: '⚡', price: 250, reloadMult: .68, desc: '32% faster reloads.' },
  grip:   { slot: 'under', name: 'Vertical Grip', icon: '✊', price: 200, recoil: .8, desc: '−20% recoil.' },
  laser:  { slot: 'under', name: 'Laser Sight',   icon: '🔺', price: 200, hip: .65, desc: '−35% hip-fire spread.' },
};
export const ATTACH_SLOTS = ['optic', 'barrel', 'mag', 'under'];
export const canAttach = (w, a) => {
  const W = WEAPONS[w], A = ATTACH[a]; if (!W || !A || W.melee || W.utility) return false;
  if (W.rocket) return false;
  if (A.slot === 'optic' && W.slot === 'secondary' && (A.scope || a === 'x2')) return false;
  if (W.model === 'minigun' && A.slot === 'optic' && A.scope) return false;
  if (W.pellets && (A.scope)) return false;
  return true;
};

// Weapon upgrade levels (coins). Each level: +5% damage, −6% recoil, −5% reload time.
export const UPGRADE_COST = [0, 250, 500, 850, 1300]; // cost to go from level i to i+1 (index = current level)
export const MAX_WEAPON_LEVEL = 5;
export const upgradeMult = (lvl) => ({ dmg: 1 + .05 * (lvl - 1), recoil: 1 - .06 * (lvl - 1), reload: 1 - .05 * (lvl - 1) });

// ---------- CAMOS (weapon skins) ----------
export const CAMOS = {
  none:    { name: 'Factory',   price: 0,    color: 0x2b2f36 },
  forest:  { name: 'Forest',    price: 150,  tex: 'camo', a: 0x3d5a2a, b: 0x6b7f3a },
  desert:  { name: 'Desert',    price: 150,  tex: 'camo', a: 0xb9965a, b: 0xe0c48a },
  urban:   { name: 'Urban',     price: 200,  tex: 'camo', a: 0x5d636b, b: 0xa8afb8 },
  tiger:   { name: 'Tiger',     price: 300,  tex: 'stripes', a: 0xff8a1f, b: 0x1b1b1b },
  neon:    { name: 'Neon',      price: 450,  color: 0x14ffd6, emissive: 0x0aa88c },
  ruby:    { name: 'Ruby',      price: 500,  color: 0xd91c4a, metal: .6 },
  gold:    { name: 'Gold',      price: 900,  color: 0xffc93c, metal: .95, rough: .2 },
  diamond: { name: 'Diamond',   price: 1400, color: 0x8ef2ff, metal: .5, rough: .1, emissive: 0x1aa6c4 },
  galaxy:  { name: 'Galaxy',    price: 1800, tex: 'stars' },
  // ⭐ Battle Pass only (price -1 = can't be bought in the shop)
  snowcamo:{ name: 'Snowdrift',  price: -1, bp: true, tex: 'camo', a: 0xe9eef3, b: 0x9aa8b8 },
  sandstorm:{ name: 'Sandstorm', price: -1, bp: true, tex: 'camo', a: 0xd9b77a, b: 0x8a6a3e },
  autumn:  { name: 'Autumn',     price: -1, bp: true, tex: 'camo', a: 0xb8501e, b: 0x5a3a1a },
  jungle:  { name: 'Jungle Tiger',price: -1, bp: true, tex: 'stripes', a: 0x2f6a2a, b: 0x0e1f0c },
  toxic:   { name: 'Toxic',      price: -1, bp: true, color: 0x7dff2a, emissive: 0x3aa800 },
  ice:     { name: 'Glacier',    price: -1, bp: true, color: 0xbfefff, metal: .6, rough: .12, emissive: 0x2a7aa8 },
  lava:    { name: 'Molten',     price: -1, bp: true, tex: 'lava' },
  aurora:  { name: 'Aurora',     price: -1, bp: true, tex: 'aurora' },
  dragon:  { name: 'Dragon Scale',price: -1, bp: true, tex: 'scales', a: 0xb01822, b: 0xffc13a },
  void:    { name: 'Void',       price: -1, bp: true, color: 0x14081f, metal: .4, rough: .2, emissive: 0x7a2aff },
  // ✨ ANIMATED (Battle Pass) — they move in game
  plasma:  { name: 'Plasma Flow',  price: -1, bp: true, anim: 'flow',    tex: 'plasma' },
  prism:   { name: 'Prism',        price: -1, bp: true, anim: 'rainbow', tex: 'prism' },
  matrix:  { name: 'Digital Rain', price: -1, bp: true, anim: 'rain',    tex: 'code' },
  storm:   { name: 'Thunderstorm', price: -1, bp: true, anim: 'pulse',   tex: 'circuit' },
  inferno: { name: 'Inferno',      price: -1, bp: true, anim: 'lava',    tex: 'lava' },
  nebula:  { name: 'Nebula',       price: -1, bp: true, anim: 'drift',   tex: 'stars' },
  // 🛒 SET-ONLY animated skins (Item Shop sets)
  biohazard: { name: 'Biohazard',     price: -1, set: 'toxic',   anim: 'flow',    tex: 'bio',     glow: 0x6aff2a },
  cyberwave: { name: 'Cyber Wave',    price: -1, set: 'cyber',   anim: 'rain',    tex: 'hexgrid', glow: 0xff2ad4 },
  hellfire:  { name: 'Hellfire',      price: -1, set: 'inferno', anim: 'lava',    tex: 'lava' },
  icecrystal:{ name: 'Ice Crystal',   price: -1, set: 'frost',   anim: 'shimmer', tex: 'ice',     glow: 0x8fe8ff },
  voidrift:  { name: 'Void Rift',     price: -1, set: 'void',    anim: 'drift',   tex: 'stars',   glow: 0x9a3aff },
  golddragon:{ name: 'Golden Dragon', price: -1, set: 'dragon',  anim: 'rainbow', tex: 'scales2' },
  neonstrike:{ name: 'Neon Strike',   price: -1, set: 'neon',    anim: 'scan',    tex: 'cyber',   glow: 0xd4ff2a },
  solarflare:{ name: 'Solar Flare',   price: -1, set: 'solar',   anim: 'lava',    tex: 'solar',   glow: 0xff7a1a },
  shadowsmoke:{ name: 'Shadow Reaper',price: -1, set: 'reaper',  anim: 'smoke',   tex: 'smoke',   glow: 0x8a3aff },
};
// 🛒 ITEM SHOP SETS — an animated gun skin + a matching animated avatar, only sold together
export const SETS = {
  toxic:   { name: 'Toxic Hazard',  price: 3500, items: ['c:biohazard', 's:outfit_hazmat'],     colors: ['#2a5a0a', '#8dff3a'], desc: 'Bubbling bio-green skin + hazmat suit with a glowing visor.' },
  cyber:   { name: 'Cyber Pulse',   price: 4000, items: ['c:cyberwave', 's:outfit_cybersuit'],  colors: ['#3a0a4a', '#ff2ad4'], desc: 'Scrolling neon grid skin + cyber suit with pulsing lights.' },
  inferno: { name: 'Inferno Lord',  price: 4500, items: ['c:hellfire', 's:outfit_infernolord'], colors: ['#4a0a00', '#ff6a1a'], desc: 'Burning hellfire skin + lava armour with flickering flames.' },
  frost:   { name: 'Frost Emperor', price: 5000, items: ['c:icecrystal', 's:outfit_frostlord'], colors: ['#0a2a4a', '#8fe8ff'], desc: 'Shimmering ice skin + ice armour with frost spikes.' },
  void:    { name: 'Void Walker',   price: 5500, items: ['c:voidrift', 's:outfit_voidwalker'],  colors: ['#12062a', '#9a3aff'], desc: 'Swirling dark-rift skin + hooded void walker with glowing orbs.' },
  dragon:  { name: 'Golden Dragon', price: 6000, items: ['c:golddragon', 's:outfit_golddragon'], colors: ['#4a2a00', '#ffd400'], desc: 'Rainbow-shimmering gold scales + dragon armour with horns and wings.' },
  neon:    { name: 'Neon Strike',   price: 3500, items: ['c:neonstrike', 's:outfit_neonstrike'], colors: ['#1a2a06', '#d4ff2a'], desc: 'Scrolling acid-green circuits on your gun + a dark suit with pulsing neon lines.' },
  solar:   { name: 'Solar Flare',   price: 4000, items: ['c:solarflare', 's:outfit_solar'],      colors: ['#4a1a00', '#ffb020'], desc: 'A burning sun swirling on your gun + a glowing solar mech suit.' },
  reaper:  { name: 'Shadow Reaper', price: 5000, items: ['c:shadowsmoke', 's:outfit_reaper'],    colors: ['#0e0a14', '#a04dff'], desc: 'Drifting purple smoke on your gun + a hooded reaper with glowing eyes.' },
};

// ---------- MODES ----------
export const MODES = {
  ffa:     { name: 'Free For All', icon: '💀', desc: 'Everyone for themselves. Most kills when time runs out wins.', teams: false, time: 300, limit: 30, max: 8, respawn: 3 },
  tdm:     { name: 'Team Deathmatch', icon: '🤝', desc: 'Red vs Blue. First team to 40 kills.', teams: true, time: 420, limit: 40, max: 8, respawn: 3 },
  gungame: { name: 'Gun Game', icon: '🔄', desc: 'Every kill gives you a new weapon. First to 25 kills wins. Knife kills set people back!', teams: false, time: 600, limit: 25, max: 8, respawn: 2.5 },
  duel:    { name: 'Duels', icon: '⚔️', desc: '1v1 or 2v2 rounds. No respawns in a round. First to 5 rounds.', teams: true, rounds: 5, max: 4, respawn: 0 },
  br:      { name: 'Battle Royale', icon: '🪂', desc: 'Drop in, loot guns, outrun the storm. Last one standing wins.', teams: false, br: true, squad: 1, max: 20, respawn: 0 },
  snipers: { name: 'Sniper Showdown', icon: '🎯', desc: 'Snipers and knives only. One headshot, one kill. First to 20.', teams: false, time: 360, limit: 20, max: 8, respawn: 3, snipers: true, tag: 'NEW' },
  hardpoint:{ name: 'Hardpoint', icon: '🚩', desc: 'Hold the zone to score. It moves every minute. First team to 150 wins.', teams: true, time: 600, limit: 150, max: 10, respawn: 3, hardpoint: true, tag: 'NEW' },
  kc:      { name: 'Kill Confirmed', icon: '🏷️', desc: 'Kills drop dog tags. Grab enemy tags to score, grab your own team\'s to deny. First to 40.', teams: true, time: 480, limit: 40, max: 10, respawn: 3, kc: true, tag: 'NEW' },
  practice:{ name: 'Practice', icon: '🎯', desc: 'Try any gun with any attachments on moving targets that never shoot back. Leave whenever you want.', teams: false, time: 900, limit: 9999, max: 6, respawn: 1, practice: true, hidden: true },
  br2:     { name: 'Battle Royale Duos', icon: '👥', desc: 'Battle Royale in teams of two. Last team standing wins.', teams: false, br: true, squad: 2, max: 20, respawn: 0 },
};

// ---------- BATTLE ROYALE ----------
// loot rarity → upgrade level + attachments the gun comes with
export const RARITY = [
  { name: 'Common',    color: 0xb8c0cc, css: '#b8c0cc', lvl: 1 },
  { name: 'Rare',      color: 0x3d8bff, css: '#3d8bff', lvl: 2 },
  { name: 'Epic',      color: 0xb04dff, css: '#b04dff', lvl: 4 },
  { name: 'Legendary', color: 0xffb020, css: '#ffb020', lvl: 5 },
];
// guns that can drop (weighted) — melee stays whatever you brought
export const BR_LOOT_GUNS = [['ar', 10], ['smg', 9], ['shotgun', 8], ['pistol', 8], ['revolver', 5], ['uzi', 6], ['burst', 6], ['dmr', 5], ['sniper', 4], ['lmg', 3], ['rpg', 2]];
export const BR_LOOT_UTIL = [['grenade', 5], ['medkit', 6], ['overdrive', 4], ['smoke', 2], ['flash', 2]];
// building: grid size, pieces, materials (hp + look)
export const BUILD = {
  cell: 8, cost: 10,
  pieces: [{ id: 'wall', name: 'Wall', icon: '🧱' }, { id: 'floor', name: 'Floor', icon: '⬛' }, { id: 'ramp', name: 'Ramp', icon: '📐' }, { id: 'cone', name: 'Roof', icon: '🔺' }],
  mats: { wood: { name: 'Wood', icon: '🪵', hp: 150, color: 0xb98a52 }, stone: { name: 'Stone', icon: '🪨', hp: 300, color: 0x9aa0a8 }, metal: { name: 'Metal', icon: '🔩', hp: 450, color: 0x7f8c9a } },
};
// Battle Royale hotbar: slot 1 is the pickaxe (can't drop it), slots 2-5 hold anything
export const HOTBAR = ['h1', 'h2', 'h3', 'h4', 'h5'];
export const STACK = { medkit: 3, grenade: 6, flash: 6, smoke: 6, overdrive: 4 };
export const BR = {
  players: 16,            // default lobby size (players + bots)
  dropHeight: 210,        // everyone glides in from here
  glideFall: 24, glideSpeed: 42, diveFall: 64,
  radius: 900,            // island radius (the storm starts outside it) — a HUGE island with 4 biomes
  armorMax: 100,
  matsMax: 999, buildCost: 10,
  // pickaxe hits: which material each kind of object gives, and how much per hit (each object runs dry eventually)
  harvest: { tree: ['wood', 12], crate: ['wood', 15], wood: ['wood', 12], house: ['stone', 9], rock: ['stone', 12], ice: ['stone', 10], snow: ['stone', 4], cactus: ['wood', 8], metal: ['metal', 10] }, harvestCap: 90,
  pickaxeStruct: 50,      // damage a pickaxe swing does to walls, roofs, trees, rocks and crates
  chestHold: 1.0,         // seconds you hold F to open a chest
  // storm: wait (s), shrink time (s), radius after this phase, damage/sec outside
  phases: [[100, 70, 600, 1], [60, 55, 400, 2], [50, 50, 260, 4], [40, 45, 160, 6], [32, 40, 95, 8], [25, 32, 50, 11], [20, 25, 20, 15], [15, 25, 0, 20]],
};
// Gun Game ladder: 25 kills = 25 weapons (last one is the knife)
export const GUN_GAME = ['ar', 'burst', 'smg', 'lmg', 'shotgun', 'dmr', 'sniper', 'rpg', 'uzi', 'revolver', 'ar', 'smg', 'burst', 'shotgun', 'dmr', 'sniper', 'lmg', 'uzi', 'pistol', 'revolver', 'shotgun', 'sniper', 'pistol', 'revolver', 'knife'];
export const GUN_GAME_SIGHTS = { sniper: 'x8', dmr: 'x2', ar: 'reddot', burst: 'holo' };

export const BOT_DIFF = {
  // react: ms before the first shot • aim: how far off (in world units at the target) the first shot is • track: how fast they follow you
  // hs: headshot chance • strafe: dodge movement • dodge: chance to dash/jump away when shot at • sight: how far they can spot you
  // dmg: how hard their bullets hit (1 = same as you)
  easy:   { label: 'Easy',   react: 900, aim: 3.6, track: 2.6, xp: .5,  hs: .03, strafe: .45, dodge: .06, sight: .85, dmg: .55, wobble: 1.5, burstOn: .55, burstOff: .9 },
  normal: { label: 'Normal', react: 560, aim: 2.4, track: 4.2, xp: 1,   hs: .1,  strafe: .7,  dodge: .2,  sight: 1.05, dmg: .75, wobble: .9, burstOn: .9, burstOff: .55 },
  hard:   { label: 'Hard',   react: 300, aim: 1.1, track: 7.5, xp: 1.5, hs: .25, strafe: 1,   dodge: .5,  sight: 1.35, dmg: .9, wobble: .4, burstOn: 1.6, burstOff: .35 },
  insane: { label: 'Insane', react: 150, aim: .5,  track: 12,  xp: 2,   hs: .45, strafe: 1.2, dodge: .85, sight: 1.7, dmg: 1 },
};
export const BOT_NAMES = ['Viper', 'Ghost', 'Rogue', 'Blitz', 'Nova', 'Echo', 'Havoc', 'Raven', 'Jinx', 'Talon', 'Kodiak', 'Pyro', 'Zero', 'Atlas', 'Onyx', 'Sable', 'Falcon', 'Ember', 'Frost', 'Wraith', 'Bolt', 'Cobra', 'Drift', 'Fang', 'Hex', 'Lynx', 'Nyx', 'Orbit', 'Quill', 'Rook'];

export const levelNeed = (l) => 120 + (l - 1) * 45;

export const TIPS = [
  'Right click to aim down sights — much more accurate.',
  'Press Ctrl to dash — great for dodging snipers.',
  'Battle Royale: land on a roof and smash through it with your pickaxe to loot the house first.',
  'Every match gives Battle Pass XP — check the ⭐ Battle Pass for free rewards.',
  'The island has 4 biomes: snow, forest, desert and green valley. The pyramid in the desert hides a treasure room!',
  'Headshots do a lot more damage. Aim high!',
  'Upgrade your favourite gun in the Armory for more damage and less recoil.',
  'Snipers need the 8× scope: hold right click to zoom.',
  'Rocket-jump: shoot a rocket at your feet while jumping.',
  'Knife kills in Gun Game send your victim back a weapon.',
  'Flashbangs blind anyone looking toward them.',
  'Harder bots give more XP. Insane bots give 2×!',
  'Your reload carries on if you switch weapons and come back.',
  'Test your guns on the dummies in the lobby shooting range.',
];

// ---------- COSMETICS (hats, outfits, name colours, emotes) — camos are above ----------
export const COSMETICS = {
  skin_default:  { kind:'skin', name:'No Hat',        icon:'🙂', price:0 },
  skin_cap:      { kind:'skin', name:'Baseball Cap',  icon:'🧢', price:150 },
  skin_ninja:    { kind:'skin', name:'Ninja Band',    icon:'🥷', price:300 },
  skin_wizard:   { kind:'skin', name:'Wizard Hat',    icon:'🧙', price:400 },
  skin_viking:   { kind:'skin', name:'Viking Helmet', icon:'🪖', price:500 },
  skin_knight:   { kind:'skin', name:'Knight Helmet', icon:'⚔️', price:600 },
  skin_robot:    { kind:'skin', name:'Robot Head',    icon:'🤖', price:800 },
  skin_crown:    { kind:'skin', name:'Royal Crown',   icon:'👑', price:1000 },
  skin_halo:     { kind:'skin', name:'Halo',          icon:'😇', price:1200 },



  name_white:    { kind:'name', name:'White',         icon:'⚪', price:0,   color:'#ffffff' },
  name_cyan:     { kind:'name', name:'Ice Blue',      icon:'🔵', price:200, color:'#62e7ff' },
  name_pink:     { kind:'name', name:'Bubblegum',     icon:'🩷', price:200, color:'#ff7ad9' },
  name_red:      { kind:'name', name:'Crimson',       icon:'🔴', price:200, color:'#ff5252' },
  name_purple:   { kind:'name', name:'Royal Purple',  icon:'🟣', price:250, color:'#b47dff' },
  name_gold:     { kind:'name', name:'Gold',          icon:'🟡', price:300, color:'#ffd34e' },
  name_rainbow:  { kind:'name', name:'Rainbow',       icon:'🌈', price:1000, color:'rainbow' },

  // outfits = your avatar's body. In team modes your shirt still shows your team colour.
  outfit_default: { kind:'outfit', name:'Classic',      icon:'🧍', price:0,    shirt:0x3a7bd5, pants:0x24324a, skin:0xf5cd2f },
  outfit_soldier: { kind:'outfit', name:'Soldier',      icon:'🪖', price:250,  shirt:0x4b5a32, pants:0x3a4426, skin:0xe0ac7e, extra:'vest', ex:0x8a7a52 },
  outfit_arctic:  { kind:'outfit', name:'Arctic Ops',   icon:'❄️', price:300,  shirt:0xe8eef5, pants:0xc9d3de, skin:0xffdbac, extra:'vest', ex:0x9fb3c8 },
  outfit_desert:  { kind:'outfit', name:'Desert Nomad', icon:'🏜️', price:300,  shirt:0xc8a66a, pants:0x8a6a3e, skin:0x8d5524, extra:'scarf', ex:0xb5452a },
  outfit_ninja:   { kind:'outfit', name:'Shadow Ninja', icon:'🥷', price:400,  shirt:0x151515, pants:0x151515, skin:0xf1c27d, extra:'sash', ex:0xd02a2a },
  outfit_agent:   { kind:'outfit', name:'Secret Agent', icon:'🕴️', price:450,  shirt:0x1b1d22, pants:0x1b1d22, skin:0xc68642, extra:'tie', ex:0xeeeeee },
  outfit_zombie:  { kind:'outfit', name:'Zombie',       icon:'🧟', price:500,  shirt:0x5a6e3a, pants:0x3b3b5a, skin:0x7fa36a, extra:'torn', ex:0x3d4a28 },
  outfit_neon:    { kind:'outfit', name:'Neon Runner',  icon:'💡', price:700,  shirt:0x101418, pants:0x101418, skin:0xe0ac7e, extra:'neon', ex:0x14ffd6 },
  outfit_robot:   { kind:'outfit', name:'Mech Suit',    icon:'🤖', price:800,  shirt:0x9aa1ab, pants:0x6f7680, skin:0xb8bec6, extra:'core', ex:0x38e0ff, metal:true },
  outfit_royal:   { kind:'outfit', name:'Royal Guard',  icon:'🫅', price:1000, shirt:0x6a1b9a, pants:0x2a0c3d, skin:0xffdbac, extra:'cape', ex:0xffc93c },
  outfit_gold:    { kind:'outfit', name:'Golden Legend',icon:'🏆', price:1500, shirt:0xffc93c, pants:0xd9a520, skin:0xffe08a, extra:'cape', ex:0xfff2a0, metal:true },

  emote_wave:    { kind:'emote', name:'Wave',         icon:'👋', price:0 },
  emote_cheer:   { kind:'emote', name:'Cheer',        icon:'🙌', price:0 },
  emote_sit:     { kind:'emote', name:'Sit',          icon:'🪑', price:150 },
  emote_bow:     { kind:'emote', name:'Bow',          icon:'🙇', price:150 },
  emote_laugh:   { kind:'emote', name:'Laugh',        icon:'😂', price:200 },
  emote_groove:  { kind:'emote', name:'Groove',       icon:'🕺', price:0 },
  emote_dance:   { kind:'emote', name:'Party Dance',  icon:'🕺', price:250 },
  emote_hype:    { kind:'emote', name:'Hype',         icon:'🔥', price:400 },
  emote_wiggle:  { kind:'emote', name:'Wiggle',       icon:'🌊', price:500 },
  emote_runman:  { kind:'emote', name:'Running Man',  icon:'🏃', price:600 },
  emote_disco:   { kind:'emote', name:'Disco Point',  icon:'🪩', price:700 },
  emote_twist:   { kind:'emote', name:'Twist',        icon:'🌀', price:800 },
  emote_flex:    { kind:'emote', name:'Flex',         icon:'💪', price:300 },
  emote_spin:    { kind:'emote', name:'Spin',         icon:'🌀', price:300 },

  // ---------- ⭐ BATTLE PASS ONLY (price -1 → only from the Battle Pass) ----------
  skin_beanie:     { kind:'skin', name:'Snow Beanie',    icon:'🧶', price:-1, bp:true },
  skin_cowboy:     { kind:'skin', name:'Cowboy Hat',     icon:'🤠', price:-1, bp:true },
  skin_antlers:    { kind:'skin', name:'Forest Antlers', icon:'🦌', price:-1, bp:true },
  skin_tophat:     { kind:'skin', name:'Top Hat',        icon:'🎩', price:-1, bp:true },
  skin_headphones: { kind:'skin', name:'Headphones',     icon:'🎧', price:-1, bp:true },
  skin_flame:      { kind:'skin', name:'Flame Crown',    icon:'🔥', price:-1, bp:true },
  name_frost:      { kind:'name', name:'Frostbite',      icon:'🧊', price:-1, bp:true, color:'#a8ecff' },
  name_lava:       { kind:'name', name:'Lava',           icon:'🌋', price:-1, bp:true, color:'#ff7a1a' },
  name_toxic:      { kind:'name', name:'Toxic',          icon:'☢️', price:-1, bp:true, color:'#8dff3a' },
  outfit_explorer: { kind:'outfit', name:'Explorer',      icon:'🧭', price:-1, bp:true, shirt:0xb89a6a, pants:0x5a4a32, skin:0xe0ac7e, extra:'pack', ex:0x6a4a2a },
  outfit_ranger:   { kind:'outfit', name:'Forest Ranger', icon:'🌲', price:-1, bp:true, shirt:0x2f5a2a, pants:0x3a3020, skin:0xc68642, extra:'pack', ex:0x4a6a2a },
  outfit_lumber:   { kind:'outfit', name:'Lumberjack',    icon:'🪓', price:-1, bp:true, shirt:0xb8261e, pants:0x2a3a5a, skin:0xffdbac, extra:'plaid', ex:0x1a1a1a },
  outfit_sand:     { kind:'outfit', name:'Sand Raider',   icon:'🐪', price:-1, bp:true, shirt:0xe0c48a, pants:0xa8874e, skin:0x8d5524, extra:'scarf', ex:0x2a6ab8 },
  outfit_yeti:     { kind:'outfit', name:'Yeti',          icon:'🦍', price:-1, bp:true, shirt:0xf4f8ff, pants:0xdfe8f2, skin:0x9ab8d0, extra:'fur', ex:0xffffff },
  outfit_lava:     { kind:'outfit', name:'Magma Walker',  icon:'🌋', price:-1, bp:true, shirt:0x1e1412, pants:0x1e1412, skin:0x3a2a26, extra:'neon', ex:0xff6a1a },
  outfit_astro:    { kind:'outfit', name:'Astronaut',     icon:'🧑‍🚀', price:-1, bp:true, shirt:0xeef2f6, pants:0xdfe4ea, skin:0xffdbac, extra:'astro', ex:0xffb020 },
  outfit_pharaoh:  { kind:'outfit', name:'Pharaoh',       icon:'🏺', price:-1, bp:true, shirt:0xf0e6c8, pants:0x2a4a9a, skin:0x8d5524, extra:'pharaoh', ex:0xffc83a },
  outfit_mecha:    { kind:'outfit', name:'Mecha Unit',    icon:'🤖', price:-1, bp:true, shirt:0x4a525e, pants:0x2a3038, skin:0x9aa4b0, extra:'mecha', ex:0xff3d5a, metal:true },
  outfit_phantom:  { kind:'outfit', name:'Neon Phantom',  icon:'👻', price:-1, bp:true, shirt:0x0c0c18, pants:0x0c0c18, skin:0x1a1a2a, extra:'phantom', ex:0x3ee8ff, pulse:true },
  // 🛒 SET-ONLY animated avatars (glow = colour of the lights, anim = how they move)
  outfit_hazmat:      { kind:'outfit', name:'Hazmat',        icon:'☣️', price:-1, set:'toxic',   shirt:0xe8d020, pants:0xc8b010, skin:0x9aa4b0, extra:'hazmat', ex:0x6aff2a, anim:'pulse' },
  outfit_cybersuit:   { kind:'outfit', name:'Cyber Suit',    icon:'💜', price:-1, set:'cyber',   shirt:0x1a1024, pants:0x1a1024, skin:0x2a2a3a, extra:'glowsuit', ex:0xff2ad4, anim:'rainbowish' },
  outfit_infernolord: { kind:'outfit', name:'Inferno Lord',  icon:'🔥', price:-1, set:'inferno', shirt:0x2a0c06, pants:0x1a0804, skin:0x3a1a10, extra:'inferno', ex:0xff6a1a, anim:'flicker' },
  outfit_frostlord:   { kind:'outfit', name:'Frost Emperor', icon:'❄️', price:-1, set:'frost',   shirt:0xcfeeff, pants:0x3a6aa8, skin:0xe8f8ff, extra:'frostlord', ex:0x8fe8ff, anim:'pulse', metal:true },
  outfit_voidwalker:  { kind:'outfit', name:'Void Walker',   icon:'🌌', price:-1, set:'void',    shirt:0x0c0618, pants:0x0c0618, skin:0x1a1028, extra:'voidwalker', ex:0x9a3aff, anim:'pulse' },
  outfit_golddragon:  { kind:'outfit', name:'Golden Dragon', icon:'🐉', price:-1, set:'dragon',  shirt:0xd8a020, pants:0x8a1a1a, skin:0xc89a4a, extra:'dragon', ex:0xffd400, anim:'rainbow', metal:true },
  outfit_neonstrike:{ kind:'outfit', name:'Neon Strike',    icon:'🕶️', price:-1, set:'neon',   shirt:0x0e1406, pants:0x0a0e04, skin:0x1a2410, extra:'phantom', ex:0xd4ff2a, pulse:true },
  outfit_solar:    { kind:'outfit', name:'Solar Flare',    icon:'☀️', price:-1, set:'solar',  shirt:0x3a2418, pants:0x2a1a12, skin:0x8a5a3a, extra:'mecha', ex:0xff8a1a, pulse:true, metal:true },
  outfit_reaper:   { kind:'outfit', name:'Shadow Reaper',  icon:'💀', price:-1, set:'reaper', shirt:0x0e0a14, pants:0x0e0a14, skin:0x1a1424, extra:'reaper', ex:0xa04dff, pulse:true },
  outfit_frostking:{ kind:'outfit', name:'Frost King',    icon:'❄️', price:-1, bp:true, shirt:0x9ad8ff, pants:0x3a6aa8, skin:0xd8f2ff, extra:'cape', ex:0xe8f8ff, metal:true },
  emote_salute:    { kind:'emote', name:'Salute',        icon:'🫡', price:-1, bp:true },
  emote_shiver:    { kind:'emote', name:'Brrr!',         icon:'🥶', price:-1, bp:true },
  emote_jacks:     { kind:'emote', name:'Jumping Jacks', icon:'🤸', price:-1, bp:true },
  emote_robot:     { kind:'emote', name:'The Robot',     icon:'🤖', price:-1, bp:true },
  emote_chicken:   { kind:'emote', name:'Chicken Dance', icon:'🐔', price:-1, bp:true },
  emote_pushups:   { kind:'emote', name:'Push-ups',      icon:'💪', price:-1, bp:true },
  emote_guitar:    { kind:'emote', name:'Air Guitar',    icon:'🎸', price:-1, bp:true },
  emote_floss:     { kind:'emote', name:'Floss',         icon:'🦷', price:-1, bp:true },
  emote_backflip:  { kind:'emote', name:'Backflip',      icon:'🤸‍♂️', price:-1, bp:true },
  emote_victory:   { kind:'emote', name:'Crown Rise',    icon:'👑', price:-1, bp:true },
};

// ---------- ⭐ BATTLE PASS ----------
// Earn Battle Pass XP from every match (the same XP you get for your level, plus mission XP).
// Each tier needs `tierXp`. Free rewards are for everyone with an account, Premium ones need the pass (bought with coins).
// A reward is 's:cosmetic', 'c:camo' or 'coins:N'. Change these and re-run the SQL to make a new season (bump `season`).
export const BATTLE_PASS = {
  season: 1, name: 'Season 1: Four Kingdoms', tiers: 40, tierXp: 500, price: 3000,
  free: {
    1: 's:emote_salute', 3: 'coins:150', 5: 's:skin_beanie', 7: 'c:snowcamo', 9: 'coins:200', 11: 's:name_frost', 13: 's:emote_shiver',
    15: 'c:sandstorm', 17: 'coins:250', 19: 's:outfit_explorer', 21: 's:emote_jacks', 23: 'coins:250', 25: 'c:autumn', 27: 's:skin_cowboy',
    29: 'coins:300', 31: 's:name_toxic', 33: 'coins:300', 35: 'c:jungle', 37: 'c:plasma', 40: 's:emote_robot',
  },
  premium: {
    1: 's:outfit_ranger', 2: 'coins:100', 3: 's:emote_chicken', 4: 'c:toxic', 5: 'coins:150', 6: 's:skin_antlers', 7: 's:outfit_lumber', 8: 'c:prism',
    9: 's:emote_pushups', 10: 'c:ice', 11: 'coins:200', 12: 's:skin_headphones', 13: 's:outfit_astro', 14: 's:outfit_sand', 15: 's:emote_guitar',
    16: 'coins:200', 17: 'c:lava', 18: 's:name_lava', 19: 'c:matrix', 20: 's:outfit_yeti', 21: 'coins:250', 22: 's:emote_floss', 23: 'c:aurora',
    24: 's:outfit_pharaoh', 25: 's:skin_tophat', 26: 'c:storm', 27: 's:outfit_lava', 28: 'coins:300', 29: 's:emote_backflip', 30: 'c:dragon',
    31: 's:outfit_mecha', 32: 'coins:350', 33: 'c:void', 34: 'c:inferno', 35: 's:skin_flame', 36: 'coins:400', 37: 's:emote_victory', 38: 's:outfit_phantom',
    39: 'c:nebula', 40: 's:outfit_frostking',
  },
};
// list of {tier, track, reward} in order
export const bpRewards = () => ['free', 'premium'].flatMap(track => Object.entries(BATTLE_PASS[track]).map(([t, r]) => ({ tier: +t, track, reward: r }))).sort((a, b) => a.tier - b.tier || (a.track === 'free' ? -1 : 1));
export const FREE_COSMETICS = Object.keys(COSMETICS).filter(k => COSMETICS[k].price === 0);
export const bpTier = (xp) => Math.min(BATTLE_PASS.tiers, Math.floor(Math.max(0, xp || 0) / BATTLE_PASS.tierXp) + 1);
export const DEFAULT_LOOK = { skin: 'skin_default', name: 'name_white', outfit: 'outfit_default' };
