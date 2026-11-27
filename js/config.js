// ============================================================
//  BASEPLATE ARENA — game configuration (weapons, modes, maps, shop)
//  Uses the SAME Supabase project as Fight On A Baseplate,
//  so one account works in both games.
// ============================================================
export const SUPABASE_URL = 'https://peztvgqqsffcztdfqchx.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBlenR2Z3Fxc2ZmY3p0ZGZxY2h4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU1MTIyOTEsImV4cCI6MjExMTA4ODI5MX0.jSOjHRIFnxLFZgnlTQRJKFEBjm3ybPrP9CD02a_0rsw';
export const VERSION = '1.4';
// PREVIEW = true builds the offline demo: no Supabase, everything unlocked, upgrades saved on this device
export const PREVIEW = false;
export const GAME_NAME = 'BASEPLATE ARENA';

export const PHYS = {
  gravity: 70, jump: 21, walk: 17, sprint: 25, crouch: 8, adsMult: .62,
  slideSpeed: 34, slideTime: .75, halfW: .8, height: 5.2, crouchHeight: 3.4, eye: 4.55, crouchEye: 2.9,
  step: .9, voidY: -40, airControl: 5,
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
  sniper:   { name: 'Sniper',        slot: 'primary', icon: '🎯', dmg: 92, hs: 2.2, rpm: 46, mag: 5, reload: 2.8, spread: 9, ads: 0, recoil: 6.5, range: 600, speed: .88, sight: 'x8', model: 'sniper', price: 600, desc: 'One headshot, one kill.' },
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
};

// ---------- MODES ----------
export const MODES = {
  ffa:     { name: 'Free For All', icon: '💀', desc: 'Everyone for themselves. Most kills when time runs out wins.', teams: false, time: 300, limit: 30, max: 8, respawn: 3 },
  tdm:     { name: 'Team Deathmatch', icon: '🤝', desc: 'Red vs Blue. First team to 40 kills.', teams: true, time: 420, limit: 40, max: 8, respawn: 3 },
  gungame: { name: 'Gun Game', icon: '🔄', desc: 'Every kill gives you a new weapon. First to 25 kills wins. Knife kills set people back!', teams: false, time: 600, limit: 25, max: 8, respawn: 2.5 },
  duel:    { name: 'Duels', icon: '⚔️', desc: '1v1 or 2v2 rounds. No respawns in a round. First to 5 rounds.', teams: true, rounds: 5, max: 4, respawn: 0 },
  br:      { name: 'Battle Royale', icon: '🪂', desc: 'Drop in, loot guns, outrun the storm. Last one standing wins.', teams: false, br: true, squad: 1, max: 20, respawn: 0 },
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
  dropHeight: 170,        // everyone glides in from here
  glideFall: 24, glideSpeed: 34, diveFall: 60,
  radius: 360,            // island radius (the storm starts outside it)
  armorMax: 100,
  matsMax: 999, buildCost: 10,
  // pickaxe hits: which material each kind of object gives, and how much per hit (each object runs dry eventually)
  harvest: { tree: ['wood', 12], crate: ['wood', 15], house: ['stone', 9], rock: ['stone', 12], metal: ['metal', 10] }, harvestCap: 90,
  chestHold: 1.0,         // seconds you hold F to open a chest
  // storm: wait (s), shrink time (s), radius after this phase, damage/sec outside
  phases: [[80, 45, 240, 2], [45, 40, 160, 3], [35, 35, 100, 5], [30, 30, 60, 8], [25, 25, 32, 11], [20, 20, 12, 15], [15, 25, 0, 20]],
};
// Gun Game ladder: 25 kills = 25 weapons (last one is the knife)
export const GUN_GAME = ['ar', 'burst', 'smg', 'lmg', 'shotgun', 'dmr', 'sniper', 'rpg', 'uzi', 'revolver', 'ar', 'smg', 'burst', 'shotgun', 'dmr', 'sniper', 'lmg', 'uzi', 'pistol', 'revolver', 'shotgun', 'sniper', 'pistol', 'revolver', 'knife'];
export const GUN_GAME_SIGHTS = { sniper: 'x8', dmr: 'x2', ar: 'reddot', burst: 'holo' };

export const BOT_DIFF = {
  easy:   { label: 'Easy',   react: 650, aim: 4.5, track: 2.5, xp: .5,  hs: .05, strafe: .4 },
  normal: { label: 'Normal', react: 420, aim: 2.6, track: 4,   xp: 1,   hs: .15, strafe: .7 },
  hard:   { label: 'Hard',   react: 260, aim: 1.4, track: 6.5, xp: 1.5, hs: .3,  strafe: 1 },
  insane: { label: 'Insane', react: 150, aim: .7,  track: 10,  xp: 2,   hs: .45, strafe: 1.2 },
};
export const BOT_NAMES = ['Viper', 'Ghost', 'Rogue', 'Blitz', 'Nova', 'Echo', 'Havoc', 'Raven', 'Jinx', 'Talon', 'Kodiak', 'Pyro', 'Zero', 'Atlas', 'Onyx', 'Sable', 'Falcon', 'Ember', 'Frost', 'Wraith', 'Bolt', 'Cobra', 'Drift', 'Fang', 'Hex', 'Lynx', 'Nyx', 'Orbit', 'Quill', 'Rook'];

export const levelNeed = (l) => 120 + (l - 1) * 45;

export const TIPS = [
  'Right click to aim down sights — much more accurate.',
  'Sprint (Shift) then crouch (C) to slide.',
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
  emote_dance:   { kind:'emote', name:'Dance',        icon:'🕺', price:250 },
  emote_flex:    { kind:'emote', name:'Flex',         icon:'💪', price:300 },
  emote_spin:    { kind:'emote', name:'Spin',         icon:'🌀', price:300 },
};
export const FREE_COSMETICS = Object.keys(COSMETICS).filter(k => COSMETICS[k].price === 0);
export const DEFAULT_LOOK = { skin: 'skin_default', name: 'name_white', outfit: 'outfit_default' };
