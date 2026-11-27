import { tr } from './i18n.js';
// Arena maps + the lobby. Every solid is a box (see world.js) so bullets, collision and bots all agree.
import { THREE, mat, box, tex, repeatTex, textSprite } from './engine.js';
import { G } from './state.js';
import { BR } from './config.js';
import { addBox, groundAt, fits, rayWorld } from './world.js';

// ---------- textures ----------
const cache = {};
function ctex(key, draw, size = 64) {
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); draw(x, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter;
  return (cache[key] = t);
}
const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
function noiseFill(x, s, base, amt) { const r = (base >> 16) & 255, g = (base >> 8) & 255, b = base & 255; for (let i = 0; i < s; i += 2) for (let j = 0; j < s; j += 2) { const f = 1 - amt / 2 + rnd() * amt; x.fillStyle = `rgb(${r * f | 0},${g * f | 0},${b * f | 0})`; x.fillRect(i, j, 2, 2); } }
const TEX = {
  concrete: (c) => ctex('concrete' + c, (x, s) => { noiseFill(x, s, c, .14); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, 0, s, 1); x.fillRect(0, 0, 1, s); }),
  tiles: (c) => ctex('tiles' + c, (x, s) => { noiseFill(x, s, c, .08); x.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < s; i += 16) { x.fillRect(0, i, s, 1); x.fillRect(i, 0, 1, s); } }),
  crate: () => ctex('crate', (x, s) => { noiseFill(x, s, 0xb07a40, .2); x.strokeStyle = '#5a3a1a'; x.lineWidth = 5; x.strokeRect(2, 2, s - 4, s - 4); x.beginPath(); x.moveTo(4, 4); x.lineTo(s - 4, s - 4); x.moveTo(s - 4, 4); x.lineTo(4, s - 4); x.stroke(); }),
  container: (c) => ctex('cont' + c, (x, s) => { noiseFill(x, s, c, .1); x.fillStyle = 'rgba(0,0,0,.22)'; for (let i = 0; i < s; i += 6) x.fillRect(i, 0, 2, s); }),
  brick: (c) => ctex('brick' + c, (x, s) => { noiseFill(x, s, c, .16); x.fillStyle = 'rgba(0,0,0,.3)'; for (let j = 0; j < s; j += 8) { x.fillRect(0, j, s, 1); const o = (j / 8) % 2 ? 8 : 0; for (let i = o; i < s; i += 16) x.fillRect(i, j, 1, 8); } }),
  grid: (c, line) => ctex('grid' + c + line, (x, s) => { x.fillStyle = '#' + c.toString(16).padStart(6, '0'); x.fillRect(0, 0, s, s); x.fillStyle = '#' + line.toString(16).padStart(6, '0'); x.fillRect(0, 0, s, 2); x.fillRect(0, 0, 2, s); }),
  metal: (c) => ctex('metal' + c, (x, s) => { noiseFill(x, s, c, .08); x.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 6; i++) x.fillRect(rnd() * s, rnd() * s, 3, 3); }),
};

// ---------- builders ----------
let currentGroup = null;
function solid(x0, y0, z0, x1, y1, z1, material, { rx = null, shoot = true, walk = true, cast = true, kind } = {}) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  let m = material;
  if (m?.map && rx !== false) { m = m.clone(); m.map = repeatTex(m.map, Math.max(1, Math.round((rx ?? Math.max(w, d)) / 8)), Math.max(1, Math.round(h / 8))); }
  const mesh = box(w, h, d, m); mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  mesh.castShadow = cast; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
  currentGroup.add(mesh);
  addBox([x0, y0, z0], [x1, y1, z1], { mesh, shoot, walk, kind });
  return mesh;
}
const floorM = (t, rep) => { const m = mat(0xffffff, { map: repeatTex(t, rep, rep) }); return m; };
function floor(x0, z0, x1, z1, y, t, thick = 2, kind = 'ground') { const m = mat(0xffffff, { map: repeatTex(t, Math.round((x1 - x0) / 10), Math.round((z1 - z0) / 10)) }); const mesh = box(x1 - x0, thick, z1 - z0, m); mesh.position.set((x0 + x1) / 2, y - thick / 2, (z0 + z1) / 2); mesh.receiveShadow = true; mesh.castShadow = false; currentGroup.add(mesh); addBox([x0, y - thick, z0], [x1, y, z1], { mesh, kind }); }
// stairs going from (x,z) in direction dir ('+x','-x','+z','-z'), rising `height`
function stairs(x, z, dir, width, height, material, y = 0) {
  const n = Math.ceil(height / .8), sh = height / n, depth = 1.3;
  for (let i = 0; i < n; i++) {
    const top = y + sh * (i + 1), a = i * depth, b = a + depth;
    if (dir === '+x') solid(x + a, y, z - width / 2, x + b, top, z + width / 2, material, { cast: false });
    if (dir === '-x') solid(x - b, y, z - width / 2, x - a, top, z + width / 2, material, { cast: false });
    if (dir === '+z') solid(x - width / 2, y, z + a, x + width / 2, top, z + b, material, { cast: false });
    if (dir === '-z') solid(x - width / 2, y, z - b, x + width / 2, top, z - a, material, { cast: false });
  }
  return n * depth;
}
// stairs whose TOP is at (x,z) and that go DOWN in direction dirDown
function stairsDown(x, z, dirDown, width, height, material, y = 0) {
  const L = Math.ceil(height / .8) * 1.3, opp = { '+x': '-x', '-x': '+x', '+z': '-z', '-z': '+z' }[dirDown];
  const sx = dirDown === '+x' ? x + L : dirDown === '-x' ? x - L : x, sz = dirDown === '+z' ? z + L : dirDown === '-z' ? z - L : z;
  return stairs(sx, sz, opp, width, height, material, y);
}
function wallsAround(x0, z0, x1, z1, h, m, t = 2) {
  solid(x0 - t, 0, z0 - t, x1 + t, h, z0, m); solid(x0 - t, 0, z1, x1 + t, h, z1 + t, m);
  solid(x0 - t, 0, z0, x0, h, z1, m); solid(x1, 0, z0, x1 + t, h, z1, m);
}
const crate = (x, z, s = 5, y = 0) => solid(x - s / 2, y, z - s / 2, x + s / 2, y + s, z + s / 2, mat(0xffffff, { map: TEX.crate() }), { rx: false, kind: 'crate' });
function light(x, y, z, color = 0xffffff) { const l = box(1.4, .4, 1.4, mat(color, { emissive: color, ei: 1 })); l.position.set(x, y, z); l.castShadow = false; currentGroup.add(l); }
function neon(x0, y0, z0, x1, y1, z1, color) { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.MeshBasicMaterial({ color })); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); currentGroup.add(m); }

// ---------- MAPS ----------
// Each returns { spawns: {ffa:[...], red:[...], blue:[...]}, bounds, theme }
export const MAP_INFO = {
  warehouse: { name: 'Warehouse', icon: '📦', desc: 'Crates, containers and a catwalk.' },
  town:      { name: 'Desert Town', icon: '🏜️', desc: 'Streets, rooftops and alleys.' },
  neon:      { name: 'Neon Arena', icon: '🌆', desc: 'Small, fast, symmetric — perfect for duels.' },
  rooftops:  { name: 'Skyline', icon: '🏙️', desc: 'Rooftops over a deadly drop.' },
};
export const MAP_KEYS = Object.keys(MAP_INFO);

const THEMES = {
  warehouse: { sky: [0x6a88b0, 0xc8d6e4, 0x8a98a8], fog: 0xb8c4d0, sun: 0xfff0dc, hemi: [0xe8eef6, 0x5a5a52], clouds: 0xffffff },
  town:      { sky: [0x3d8ce0, 0xffe2b0, 0xd9a873], fog: 0xf0d8ac, sun: 0xfff0c8, hemi: [0xfff2d8, 0x8a6b45], clouds: 0xfff8ee },
  neon:      { sky: [0x07051a, 0x2a1050, 0x05030f], fog: 0x1a0c33, sun: 0xb8a0ff, hemi: [0x8a7aff, 0x1a1030], clouds: null },
  rooftops:  { sky: [0xff8a5a, 0xffd0a0, 0x4a3a6a], fog: 0xe8b090, sun: 0xffd2a0, hemi: [0xffe0c8, 0x4a3a5a], clouds: 0xffe6d6 },
};

function warehouse() {
  const conc = mat(0xffffff, { map: TEX.concrete(0x8a8d92) }), wall = mat(0xffffff, { map: TEX.brick(0x8a5a44) }), steel = mat(0xffffff, { map: TEX.metal(0x5a6068) });
  floor(-70, -50, 70, 50, 0, TEX.tiles(0x7d8288));
  wallsAround(-70, -50, 70, 50, 20, wall);
  solid(-72, 20, -52, 72, 21, 52, steel, { cast: false }); // roof
  for (let x = -60; x <= 60; x += 20) light(x, 19.6, 0, 0xfff2d0);
  // containers
  const cont = (x, z, rot, c) => rot ? solid(x - 3, 0, z - 9, x + 3, 6.5, z + 9, mat(0xffffff, { map: TEX.container(c) })) : solid(x - 9, 0, z - 3, x + 9, 6.5, z + 3, mat(0xffffff, { map: TEX.container(c) }));
  cont(-45, -30, false, 0xb03a2e); cont(45, 30, false, 0x2e6ab0); cont(-50, 25, true, 0x3a8a3a); cont(50, -25, true, 0xb0882e);
  solid(-54, 6.5, -33, -36, 13, -27, mat(0xffffff, { map: TEX.container(0x7a3aa0) }));
  // crate clusters
  for (const [x, z] of [[-20, -20], [20, 20], [-25, 18], [25, -18], [0, -35], [0, 35]]) { crate(x, z); crate(x + 5, z); crate(x + 2.5, z, 5, 5); }
  for (const [x, z] of [[-60, 0], [60, 0], [-10, 0], [10, 0]]) crate(x, z, 4);
  // catwalk across the middle with stairs at each end
  solid(-30, 9, -3, 30, 10, 3, steel); // platform
  for (const x of [-28, 28]) solid(x - .4, 0, -.4, x + .4, 9, .4, steel);
  stairsDown(-30, 0, '-x', 6, 9.6, steel);
  solid(-30, 10, -3.2, 30, 11.6, -3, steel, { shoot: true }); solid(-30, 10, 3, 30, 11.6, 3.2, steel);
  stairsDown(30, 0, '+x', 6, 9.6, steel);
  return {
    spawns: { ffa: [[-62, -42], [62, 42], [-62, 42], [62, -42], [0, -44], [0, 44], [-62, 0], [62, 0]].map(([x, z]) => [x, 0, z]), red: [[-60, -40], [-62, -30], [-55, -42], [-64, -20]].map(([x, z]) => [x, 0, z]), blue: [[60, 40], [62, 30], [55, 42], [64, 20]].map(([x, z]) => [x, 0, z]) },
    bounds: [-70, -50, 70, 50], theme: THEMES.warehouse,
  };
}

function town() {
  const sand = TEX.concrete(0xd8bf8a), sstone = mat(0xffffff, { map: TEX.brick(0xc9a46a) }), plaster = mat(0xffffff, { map: TEX.concrete(0xe6d2a8) }), wood = mat(0xffffff, { map: TEX.crate() });
  floor(-90, -90, 90, 90, 0, sand);
  wallsAround(-90, -90, 90, 90, 14, sstone);
  // buildings (solid blocks) with rooftops reachable by stairs
  const bld = (x0, z0, x1, z1, h, stair) => { solid(x0, 0, z0, x1, h, z1, plaster); if (stair) stairsDown(...stair, 5, h, sstone); else { solid(x0 - .4, h, z0 - .4, x1 + .4, h + 1.2, z0 + .4, sstone); solid(x0 - .4, h, z1 - .4, x1 + .4, h + 1.2, z1 + .4, sstone); solid(x0 - .4, h, z0, x0 + .4, h + 1.2, z1, sstone); solid(x1 - .4, h, z0, x1 + .4, h + 1.2, z1, sstone); } };
  bld(-70, -70, -40, -40, 10, [-40, -55, '+x']); bld(40, 40, 70, 70, 10, [40, 55, '-x']);
  bld(40, -70, 70, -40, 14); bld(-70, 40, -40, 70, 14);
  bld(-25, -70, 5, -50, 8, [5, -60, '+x']); bld(-5, 50, 25, 70, 8, [-5, 60, '-x']);
  bld(-70, -20, -55, 20, 9); bld(55, -20, 70, 20, 9);
  // market stalls + crates in the street
  for (const [x, z] of [[-15, -15], [15, 15], [20, -25], [-20, 25], [0, 0]]) { crate(x, z, 4.5); }
  for (const [x, z] of [[-30, 0], [30, 0], [0, -30], [0, 30]]) solid(x - 6, 0, z - 1, x + 6, 2.8, z + 1, wood); // sandbag walls
  // arch in the middle
  solid(-12, 0, -2, -8, 12, 2, sstone); solid(8, 0, -2, 12, 12, 2, sstone); solid(-12, 12, -2, 12, 15, 2, sstone);
  return {
    spawns: { ffa: [[-80, -80], [80, 80], [-80, 80], [80, -80], [0, -80], [0, 80], [-80, 0], [80, 0]].map(([x, z]) => [x, 0, z]), red: [[-80, -80], [-75, -60], [-60, -80], [-80, -50]].map(([x, z]) => [x, 0, z]), blue: [[80, 80], [75, 60], [60, 80], [80, 50]].map(([x, z]) => [x, 0, z]) },
    bounds: [-90, -90, 90, 90], theme: THEMES.town,
  };
}

function neonArena() {
  const dark = mat(0xffffff, { map: TEX.grid(0x15122a, 0x3a2a7a) }), panel = mat(0xffffff, { map: TEX.metal(0x22203a) });
  floor(-50, -50, 50, 50, 0, TEX.grid(0x100c22, 0x6a2aff));
  wallsAround(-50, -50, 50, 50, 16, panel);
  for (const [x0, z0, x1, z1] of [[-50, -50.2, 50, -49.8], [-50, 49.8, 50, 50.2]]) neon(x0, 3, z0, x1, 3.4, z1, 0xff2ad4);
  for (const [x0, z0, x1, z1] of [[-50.2, -50, -49.8, 50], [49.8, -50, 50.2, 50]]) neon(x0, 3, z0, x1, 3.4, z1, 0x2ad4ff);
  // symmetric cover
  const sym = (fn) => { fn(1, 1); fn(-1, -1); };
  sym((sx, sz) => { solid(sx * 20 - 3, 0, sz * 30 - 3, sx * 20 + 3, 6, sz * 30 + 3, dark); solid(sx * -20 - 3, 0, sz * 30 - 3, sx * -20 + 3, 3, sz * 30 + 3, dark); });
  sym((sx, sz) => { solid(sx * 35 - 1.5, 0, sz * 10 - 6, sx * 35 + 1.5, 7, sz * 10 + 6, dark); neon(sx * 35 - 1.6, 6.6, sz * 10 - 6, sx * 35 + 1.6, 7, sz * 10 + 6, sx > 0 ? 0x2ad4ff : 0xff2ad4); });
  // central tower with two staircases
  solid(-6, 0, -6, 6, 8, 6, dark); neon(-6.1, 7.6, -6.1, 6.1, 8, 6.1, 0xffe02a);
  stairsDown(6, 0, '+x', 5, 8, dark); stairsDown(-6, 0, '-x', 5, 8, dark);
  solid(-6, 8, -6, 6, 9.5, -5.6, dark); solid(-6, 8, 5.6, 6, 9.5, 6, dark);
  for (const [x, z] of [[-40, -40], [40, 40], [40, -40], [-40, 40]]) { solid(x - 2, 0, z - 2, x + 2, 16, z + 2, panel); neon(x - 2.1, 15, z - 2.1, x + 2.1, 15.4, z + 2.1, 0xff2ad4); }
  return {
    spawns: { ffa: [[-44, 0], [44, 0], [0, -44], [0, 44], [-30, -44], [30, 44], [-44, 30], [44, -30]].map(([x, z]) => [x, 0, z]), red: [[-44, -44], [-44, -38], [-38, -44], [-44, -30]].map(([x, z]) => [x, 0, z]), blue: [[44, 44], [44, 38], [38, 44], [44, 30]].map(([x, z]) => [x, 0, z]) },
    bounds: [-50, -50, 50, 50], theme: THEMES.neon,
  };
}

function rooftops() {
  const roof = TEX.concrete(0x6a6e78), brick = mat(0xffffff, { map: TEX.brick(0x9a4a3a) }), steel = mat(0xffffff, { map: TEX.metal(0x4a505a) }), plank = mat(0xffffff, { map: TEX.crate() });
  const top = (x0, z0, x1, z1, y) => { floor(x0, z0, x1, z1, y, roof, 2); solid(x0 + 1, y - 60, z0 + 1, x1 - 1, y - 2, z1 - 1, brick, { cast: false }); };
  top(-75, -75, -25, -25, 0); top(25, 25, 75, 75, 0); top(-75, 25, -25, 75, 0); top(25, -75, 75, -25, 0); top(-18, -18, 18, 18, 4);
  const walk = (x0, z0, x1, z1) => solid(x0, -1, z0, x1, 0, z1, plank, { cast: false });
  // bridges between the four corner roofs
  walk(-25.5, -54, 25.5, -46); walk(-54, -25.5, -46, 25.5); walk(46, -25.5, 54, 25.5); walk(-25.5, 46, 25.5, 54);
  // walkways from two bridges up to the middle roof
  walk(-3, -46.5, 3, -18); walk(-3, 18, 3, 46.5);
  stairsDown(0, -18, '-z', 6, 4, steel); stairsDown(0, 18, '+z', 6, 4, steel);
  // cover: AC units, vents and water towers
  for (const [x, z, y] of [[-60, -60, 0], [60, 60, 0], [-40, 60, 0], [40, -60, 0], [8, 8, 4], [-8, -8, 4], [-60, -35, 0], [60, 35, 0], [-35, -55, 0], [35, 55, 0]]) solid(x - 3, y, z - 2, x + 3, y + 3.5, z + 2, steel);
  for (const [x, z] of [[-40, 40], [40, -40]]) solid(x - 4, 0, z - 4, x + 4, 10, z + 4, plank);
  return {
    spawns: { ffa: [[-65, -65], [65, 65], [-65, 65], [65, -65], [-40, -30], [40, 30], [-30, 40], [30, -40]].map(([x, z]) => [x, 0, z]).concat([[0, 4, 0]]), red: [[-65, -65], [-55, -65], [-65, -55], [-45, -45]].map(([x, z]) => [x, 0, z]), blue: [[65, 65], [55, 65], [65, 55], [45, 45]].map(([x, z]) => [x, 0, z]) },
    bounds: [-75, -75, 75, 75], theme: THEMES.rooftops, void: true,
  };
}

// ---------- BATTLE ROYALE ISLAND ----------
// Built from a seed so every player in an online match gets the exact same island.
export const ISLAND_THEME = { sky: [0x3d8ce0, 0xcfe8ff, 0x9ac4e8], fog: 0xcfe2f2, sun: 0xfff4dc, hemi: [0xeaf4ff, 0x4a6a3a], clouds: 0xffffff, fogNear: 170, fogFar: 470 };
function seeded(seed) { let s = (seed >>> 0) % 2147483646 + 1; return () => ((s = (s * 48271) % 2147483647) / 2147483647); }
function island(seed = 1) {
  const R = seeded(seed), rr = (a, b) => a + R() * (b - a), pick = (l) => l[Math.floor(R() * l.length)];
  const grassT = TEX.concrete(0x5f9a45), sandT = TEX.concrete(0xe2cf96), dirtT = TEX.concrete(0x9a7a52), roadT = TEX.tiles(0x6d6f73);
  const RAD = BR.radius - 10, loot = [], towns = [], spawns = [], chests = [];
  // sea + beach + grass
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), mat(0x2a7fc0, { rough: .3 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -1.2; sea.receiveShadow = true; currentGroup.add(sea);
  const SB = RAD + 30, GB = RAD - 5, EW = RAD + 36;
  floor(-SB, -SB, SB, SB, -.15, sandT, 2);
  floor(-GB, -GB, GB, GB, 0, grassT, 2);
  // invisible edge walls so nobody walks into the sea
  for (const [x0, z0, x1, z1] of [[-EW, -EW - 6, EW, -EW], [-EW, EW, EW, EW + 6], [-EW - 6, -EW, -EW, EW], [EW, -EW, EW + 6, EW]]) { const w = solid(x0, -2, z0, x1, 80, z1, mat(0xffffff), { cast: false, kind: 'edge' }); w.visible = false; }
  // houses & buildings
  const wallCols = [0xe6d2a8, 0xd7e3ea, 0xe8c4b0, 0xc8d8b8, 0xf0e6d0, 0xb8c8e0], roofCols = [0x8a3a2e, 0x3a4a6a, 0x5a3a2a, 0x4a5a3a, 0x6a2a3a];
  const used = []; // footprints, so things don't overlap
  const free = (x0, z0, x1, z1) => !used.some(([a, b, c, d]) => x0 < c + 3 && x1 > a - 3 && z0 < d + 3 && z1 > b - 3);
  function house(cx, cz, w, d, h, tier) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    if (!free(x0, z0, x1, z1) || Math.hypot(cx, cz) > RAD - 20) return false; used.push([x0, z0, x1, z1]);
    const wm = mat(0xffffff, { map: TEX.brick(pick(wallCols)) }), t = 1, door = 6.2, dh = 6.4, H = { kind: 'house' };
    floor(x0, z0, x1, z1, .12, TEX.tiles(0xa88a68), .2);
    const side = Math.floor(R() * 4); // which wall has the door
    const wallZ = (z, hasDoor) => { if (!hasDoor) { solid(x0, 0, z, x1, h, z + t, wm, H); return; } const m = (x0 + x1) / 2; solid(x0, 0, z, m - door / 2, h, z + t, wm, H); solid(m + door / 2, 0, z, x1, h, z + t, wm, H); solid(m - door / 2, dh, z, m + door / 2, h, z + t, wm, H); };
    const wallX = (x, hasDoor) => { if (!hasDoor) { solid(x, 0, z0 + t, x + t, h, z1 - t, wm, H); return; } const m = (z0 + z1) / 2; solid(x, 0, z0 + t, x + t, h, m - door / 2, wm, H); solid(x, 0, m + door / 2, x + t, h, z1 - t, wm, H); solid(x, dh, m - door / 2, x + t, h, m + door / 2, wm, H); };
    wallZ(z0, side === 0); wallZ(z1 - t, side === 1); wallX(x0, side === 2); wallX(x1 - t, side === 3);
    solid(x0 - .8, h, z0 - .8, x1 + .8, h + .9, z1 + .8, mat(0xffffff, { map: TEX.concrete(pick(roofCols)) }), { kind: 'house' });
    // windows (dark panes, just for looks)
    const win = mat(0x24364a, { rough: .2 });
    for (const wx of [x0 + w * .25, x0 + w * .75]) { const a = box(2.4, 1.8, .15, win); a.position.set(wx, 4.6, z0 - .05); currentGroup.add(a); const b2 = box(2.4, 1.8, .15, win); b2.position.set(wx, 4.6, z1 + .05); currentGroup.add(b2); }
    // furniture cover + loot inside
    if (w > 12) crate(x0 + 3, z0 + 3, 3);
    const n = w * d > 260 ? 4 : w * d > 160 ? 3 : 2;
    for (let i = 0; i < n; i++) loot.push({ x: rr(x0 + 2.5, x1 - 2.5), z: rr(z0 + 2.5, z1 - 2.5), tier, in: true });
    if (R() < .55) chests.push({ x: x1 - 2.2, z: z1 - 2.6, y: .12, tier, rot: 0 }); // most houses hide a chest in a corner
    return true;
  }
  function tower(cx, cz, tier) {
    if (!free(cx - 5, cz - 5, cx + 5, cz + 5)) return; used.push([cx - 5, cz - 5, cx + 5, cz + 5]);
    const wood = mat(0xffffff, { map: TEX.crate() }), H = 14, K = { kind: 'crate' };
    for (const [px, pz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) solid(cx + px - .5, 0, cz + pz - .5, cx + px + .5, H, cz + pz + .5, wood, K);
    solid(cx - 5, H, cz - 5, cx + 5, H + 1, cz + 5, wood, K);
    for (const [a, b, c, d] of [[-5, -5, 5, -4.6], [-5, 4.6, 5, 5], [-5, -5, -4.6, 5]]) solid(cx + a, H + 1, cz + b, cx + c, H + 2.4, cz + d, wood);
    stairsDown(cx + 5, cz, '+x', 3.4, H + 1, wood);
    used.push([cx + 5, cz - 2, cx + 5 + Math.ceil((H + 1) / .8) * 1.3, cz + 2]);
    chests.push({ x: cx - 2, z: cz - 2, y: H + 1, tier: tier + 1, rot: 0 }); loot.push({ x: cx + 1.5, z: cz + 1.5, y: H + 1, tier: tier + 1, in: true });
  }
  function warehouseBld(cx, cz, tier) {
    const w = 34, d = 22, x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    if (!free(x0, z0, x1, z1)) return; used.push([x0, z0, x1, z1]);
    const m = mat(0xffffff, { map: TEX.container(0x8a9098) }), h = 11, door = 7, MK = { kind: 'metal' };
    solid(x0, 0, z0, x1, h, z0 + 1, m, MK); solid(x0, 0, z1 - 1, x1, h, z1, m, MK);
    for (const x of [x0, x1 - 1]) { solid(x, 0, z0 + 1, x + 1, h, cz - door / 2, m, MK); solid(x, 0, cz + door / 2, x + 1, h, z1 - 1, m, MK); solid(x, 8, cz - door / 2, x + 1, h, cz + door / 2, m, MK); }
    solid(x0 - .5, h, z0 - .5, x1 + .5, h + 1, z1 + .5, mat(0xffffff, { map: TEX.metal(0x4a5058) }), MK);
    chests.push({ x: cx - 12, z: cz + 7, y: 0, tier: tier + 1, rot: 0 });
    for (const [px, pz] of [[-9, -5], [9, 5], [0, 0], [-9, 6], [9, -6]]) { crate(cx + px, cz + pz, 4); }
    crate(cx, cz, 4, 4);
    for (let i = 0; i < 6; i++) loot.push({ x: rr(x0 + 3, x1 - 3), z: rr(z0 + 3, z1 - 3), tier, in: true });
  }
  // towns (named spots) — positions jitter a little per seed
  const TOWNS = [['Pine Village', -215, -195, 0], ['Dusty Depot', 200, -210, 1], ['Harbor', 225, 185, 0], ['Old Factory', -225, 170, 1], ['Crater City', 0, 0, 2], ['Hilltop Farm', -15, 250, 0],
    ['Sunny Shores', 10, -260, 0], ['Lumber Mill', -270, -10, 0], ['Rocky Ridge', 270, -5, 1], ['Lazy Lagoon', -115, -95, 0], ['Tilted Square', 120, 95, 1]];
  for (const [name, bx, bz, tier] of TOWNS) {
    const tx = bx + rr(-12, 12), tz = bz + rr(-12, 12); towns.push({ name, x: tx, z: tz });
    // streets
    floor(tx - 40, tz - 3.5, tx + 40, tz + 3.5, .08, roadT, .2); floor(tx - 3.5, tz - 40, tx + 3.5, tz + 40, .09, roadT, .2);
    if (name === 'Dusty Depot' || name === 'Old Factory') { warehouseBld(tx + 18, tz + 18, tier + 1); warehouseBld(tx - 20, tz - 18, tier); }
    const count = name === 'Crater City' ? 11 : 6;
    for (let i = 0, tries = 0; i < count && tries < 80; tries++) {
      const ang = R() * Math.PI * 2, dist = rr(13, name === 'Crater City' ? 52 : 40);
      const w = pick([12, 14, 16, 18]), d = pick([10, 12, 14]), h = pick([8, 8, 9, 10]);
      let hx = tx + Math.cos(ang) * dist, hz = tz + Math.sin(ang) * dist;
      if (Math.abs(hx - tx) < 3.5 + w / 2 + 1 || Math.abs(hz - tz) < 3.5 + d / 2 + 1) continue; // keep the streets clear
      if (house(hx, hz, w, d, h, tier)) i++;
    }
    tower(tx + rr(-30, 30) + 34, tz + rr(-30, 30) - 34, tier);
    for (let i = 0; i < 3; i++) loot.push({ x: tx + rr(-30, 30), z: tz + rr(-30, 30), tier }); // street loot
  }
  // countryside: trees, rocks, lone crates with loot
  // trees + rocks are drawn as a handful of instanced meshes (one draw call each) — the island has hundreds of them
  const leafCols = [0x3f7a34, 0x4c8a3a, 0x356b2e, 0x5a9440], trees = [], rocks = [];
  for (let i = 0, tries = 0; i < 280 && tries < 2400; tries++) {
    const x = rr(-RAD + 10, RAD - 10), z = rr(-RAD + 10, RAD - 10); if (Math.hypot(x, z) > RAD - 8 || !free(x - 2, z - 2, x + 2, z + 2)) continue;
    const h = rr(7, 12), s = rr(5, 8);
    const tb = addBox([x - .7, 0, z - .7], [x + .7, h, z + .7], { kind: 'tree' }); addBox([x - s / 2, h - 1, z - s / 2], [x + s / 2, h + s * .8, z + s / 2], { walk: false, kind: 'tree' });
    trees.push({ x, z, h, s, c: pick(leafCols) }); used.push([x - 1, z - 1, x + 1, z + 1]); i++;
  }
  for (let i = 0, tries = 0; i < 100 && tries < 1200; tries++) {
    const x = rr(-RAD + 10, RAD - 10), z = rr(-RAD + 10, RAD - 10), s = rr(3, 9); if (Math.hypot(x, z) > RAD - 10 || !free(x - s / 2, z - s / 2, x + s / 2, z + s / 2)) continue;
    const h = s * rr(.4, .8); addBox([x - s / 2, 0, z - s * .4], [x + s / 2, h, z + s * .4], { kind: 'rock' });
    rocks.push({ x, z, w: s, h, d: s * .8, c: pick([0x8a8d92, 0x7a7d80, 0x9a9488]) }); used.push([x - s / 2, z - s / 2, x + s / 2, z + s / 2]); i++;
  }
  const inst = (list, material, place) => {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
    list.forEach((it, i) => { const [px, py, pz, sx, sy, sz, c] = place(it); m4.compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(sx, sy, sz)); im.setMatrixAt(i, m4); if (c != null) im.setColorAt(i, col.setHex(c)); });
    im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    currentGroup.add(im);
  };
  if (trees.length) {
    inst(trees, mat(0x6a4a2a), (t) => [t.x, t.h / 2, t.z, 1.4, t.h, 1.4]);
    inst(trees, mat(0xffffff), (t) => [t.x, t.h - 1 + t.s * .9 / 2, t.z, t.s, t.s * .9, t.s, t.c]);
  }
  if (rocks.length) inst(rocks, mat(0xffffff, { map: TEX.concrete(0x9a9a9a) }), (r) => [r.x, r.h / 2, r.z, r.w, r.h, r.d, r.c]);
  for (let i = 0, tries = 0; i < 55 && tries < 800; tries++) {
    const x = rr(-RAD + 15, RAD - 15), z = rr(-RAD + 15, RAD - 15); if (Math.hypot(x, z) > RAD - 15 || !free(x - 3, z - 3, x + 3, z + 3)) continue;
    crate(x, z, 4); loot.push({ x: x + 3.5, z, tier: 0 }); used.push([x - 2, z - 2, x + 2, z + 2]); i++;
  }
  // a few spawn points (only used if a drop goes wrong)
  for (const t of towns) spawns.push([t.x + 6, 0, t.z + 6]);
  return { spawns: { ffa: spawns, red: spawns, blue: spawns }, bounds: [-RAD, -RAD, RAD, RAD], theme: ISLAND_THEME, loot, chests, towns, radius: RAD, br: true };
}

const BUILDERS = { warehouse, town, neon: neonArena, rooftops, island };
export function buildMap(id, seed) {
  currentGroup = G.world;
  const info = (BUILDERS[id] || warehouse)(seed);
  info.id = id;
  info.spawns.ffa = info.spawns.ffa.map(s => fixSpawn(s)); info.spawns.red = info.spawns.red.map(fixSpawn); info.spawns.blue = info.spawns.blue.map(fixSpawn);
  info.nav = buildNav(info.bounds, info.radius);
  return info;
}
function fixSpawn([x, y, z]) { const g = groundAt(x, z, (y || 0) + 8); return new THREE.Vector3(x, (g ?? y) + .05, z); }

// ---------- NAV GRAPH for bots ----------
// sample the floor every 4 units (several layers so floors under catwalks count), link neighbours you can walk between
function buildNav([x0, z0, x1, z1], radius = 0) {
  const S = 4, nodes = [], idx = new Map();
  for (let x = x0 + 2; x < x1; x += S) for (let z = z0 + 2; z < z1; z += S) {
    if (radius && Math.hypot(x, z) > radius) continue;
    let from = 60;
    for (let layer = 0; layer < 3; layer++) {
      const h = rayWorld(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0), from + 30, false);
      if (!h || h.point.y < -5) break;
      const y = h.point.y;
      if (fits(x, y + .05, z)) { const i = nodes.push({ x, y, z, n: [] }) - 1; idx.set(`${x},${z},${layer}`, i); }
      from = y - 5.5; if (from < 0) break;
    }
  }
  // link
  const byCol = new Map(); nodes.forEach((n, i) => { const k = `${n.x},${n.z}`; if (!byCol.has(k)) byCol.set(k, []); byCol.get(k).push(i); });
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    for (const [dx, dz] of [[S, 0], [0, S], [S, S], [S, -S]]) {
      for (const j of byCol.get(`${a.x + dx},${a.z + dz}`) || []) {
        const b = nodes[j], dy = b.y - a.y;
        if (Math.abs(dy) > 3.2) continue;
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, top = Math.max(a.y, b.y) + 1.2;
        const mh = rayWorld(new THREE.Vector3(mx, top, mz), new THREE.Vector3(0, -1, 0), 6, false);
        if (!mh || Math.abs(mh.point.y - (a.y + b.y) / 2) > 1.8) continue;
        if (!fits(mx, mh.point.y + .05, mz)) continue;
        if (dx && dz && (!fits(a.x + dx, a.y + .9, a.z) || !fits(a.x, a.y + .9, a.z + dz))) continue;
        a.n.push(j); b.n.push(i);
      }
    }
  }
  return nodes;
}
export function nearestNode(nav, p) {
  let best = -1, bd = 1e9;
  for (let i = 0; i < nav.length; i++) { const n = nav[i]; const d = (n.x - p.x) ** 2 + (n.z - p.z) ** 2 + ((n.y - p.y) * 3) ** 2; if (d < bd && n.n.length) { bd = d; best = i; } }
  return best;
}
export function findPath(nav, from, to) {
  const a = nearestNode(nav, from), b = nearestNode(nav, to); if (a < 0 || b < 0) return [];
  const open = new Map([[a, 0]]), came = new Map(), g = new Map([[a, 0]]), h = (i) => Math.hypot(nav[i].x - nav[b].x, nav[i].z - nav[b].z);
  let guard = 0;
  while (open.size && guard++ < (nav.length > 5000 ? 14000 : 4000)) {
    let cur = -1, cf = 1e9; for (const [i, f] of open) if (f < cf) { cf = f; cur = i; }
    if (cur === b) { const path = [cur]; while (came.has(cur)) { cur = came.get(cur); path.push(cur); } return path.reverse().map(i => nav[i]); }
    open.delete(cur);
    for (const j of nav[cur].n) {
      const ng = g.get(cur) + Math.hypot(nav[j].x - nav[cur].x, nav[j].z - nav[cur].z) + Math.abs(nav[j].y - nav[cur].y);
      if (ng < (g.get(j) ?? 1e9)) { g.set(j, ng); came.set(j, cur); open.set(j, ng + h(j)); }
    }
  }
  return [];
}

// ---------- LOBBY with shooting range ----------
export function buildLobby() {
  currentGroup = G.world;
  const plaza = TEX.tiles(0xcfd4da), wall = mat(0xffffff, { map: TEX.brick(0x5a6070) }), dark = mat(0xffffff, { map: TEX.metal(0x2a2f38) });
  floor(-60, -40, 60, 70, 0, plaza);
  wallsAround(-60, -40, 60, 70, 10, wall);
  // range lane at the back (negative z): targets at different distances
  floor(-25, -40, 25, -10, .01, TEX.grid(0x2a3040, 0x46516a));
  solid(-26, 0, -12, -25, 4, 0, dark); solid(25, 0, -12, 26, 4, 0, dark);
  solid(-25, 0, -12.5, 25, 2.6, -11.5, dark); // counter
  const sign = textSprite(tr('🎯 SHOOTING RANGE — test your loadout'), { color: '#ffd34e', bg: 'rgba(6,12,22,.85)', scale: .9 }); sign.position.set(0, 9, -12); G.world.add(sign);
  const title = textSprite('BASEPLATE ARENA', { color: '#ffffff', bg: 'rgba(6,14,28,.75)', scale: 1.7, font: 'bold 54px "Segoe UI",Arial' }); title.position.set(0, 16, 69); G.world.add(title);
  for (const x of [-45, 45]) for (const z of [-30, 30, 60]) light(x, 9.6, z);
  const dummies = [[-15, -22], [0, -26], [15, -22], [-8, -35], [8, -35]].map(([x, z]) => new THREE.Vector3(x, 0, z));
  // a little parkour/stairs corner
  stairs(40, 20, '+z', 6, 6, dark); solid(37, 0, 30, 59, 6, 50, dark);
  for (const [x, z] of [[-40, 20], [-30, 35], [-45, 45]]) crate(x, z, 5);
  return { spawn: new THREE.Vector3(0, .05, 40), dummies, bounds: [-60, -40, 60, 70], theme: THEMES.warehouse };
}
