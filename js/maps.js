import { tr } from './i18n.js';
// Arena maps + the lobby. Every solid is a box (see world.js) so bullets, collision and bots all agree.
import { THREE, mat, box, tex, repeatTex, textSprite } from './engine.js';
import { G } from './state.js';
import { BR } from './config.js';
import { addBox, groundAt, fits, rayWorld, lineOfSight } from './world.js';
import { addStruct, clearStructs } from './structs.js';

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
  logs: (c) => ctex('logs' + c, (x, s) => { noiseFill(x, s, c, .12); for (let j = 0; j < s; j += 8) { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, j, s, 1); x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(0, j + 1, s, 2); } x.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 6; i++) x.fillRect(rnd() * s, rnd() * s, 6, 1); }),
  planks: (c) => ctex('planks' + c, (x, s) => { noiseFill(x, s, c, .1); x.fillStyle = 'rgba(0,0,0,.3)'; for (let i = 0; i < s; i += 10) x.fillRect(i, 0, 1, s); for (let i = 0; i < 6; i++) x.fillRect((rnd() * 6 | 0) * 10, rnd() * s, 10, 1); }),
  plaster: (c) => ctex('plaster' + c, (x, s) => { noiseFill(x, s, c, .06); x.fillStyle = 'rgba(120,80,40,.12)'; for (let i = 0; i < 10; i++) { x.beginPath(); x.arc(rnd() * s, rnd() * s, 2 + rnd() * 5, 0, 7); x.fill(); } }),
  snow: (c) => ctex('snow' + c, (x, s) => { noiseFill(x, s, c, .05); x.fillStyle = 'rgba(160,190,220,.18)'; for (let i = 0; i < 14; i++) x.fillRect(rnd() * s, rnd() * s, 3, 2); }),
  metal: (c) => ctex('metal' + c, (x, s) => { noiseFill(x, s, c, .08); x.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 6; i++) x.fillRect(rnd() * s, rnd() * s, 3, 3); }),
};

// ---------- builders ----------
let currentGroup = null;
// big maps: meshes go into ~150-unit chunks so far-away ones can be skipped every frame (see updateChunks)
let chunks = null; const CH = 150;
function groupAt(x, z) {
  if (!chunks) return currentGroup;
  const k = Math.floor(x / CH) + ',' + Math.floor(z / CH);
  let c = chunks.get(k); if (!c) { const g = new THREE.Group(); currentGroup.add(g); c = { g, x: (Math.floor(x / CH) + .5) * CH, z: (Math.floor(z / CH) + .5) * CH }; chunks.set(k, c); }
  return c.g;
}
const matCache = new Map(); // same texture + same tiling → share one material (thousands of wall panels)
function tiled(m, rx, ry) {
  const k = m.uuid + '|' + rx + '|' + ry; let t = matCache.get(k);
  if (!t) { t = m.clone(); t.map = repeatTex(m.map, rx, ry); matCache.set(k, t); }
  return t;
}
let lastBox = null;
function solid(x0, y0, z0, x1, y1, z1, material, { rx = null, shoot = true, walk = true, cast = true, kind } = {}) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  let m = material;
  if (m?.map && rx !== false) m = tiled(m, Math.max(1, Math.round((rx ?? Math.max(w, d)) / 8)), Math.max(1, Math.round(h / 8)));
  const mesh = box(w, h, d, m); mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  mesh.castShadow = cast; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
  groupAt((x0 + x1) / 2, (z0 + z1) / 2).add(mesh);
  lastBox = addBox([x0, y0, z0], [x1, y1, z1], { mesh, shoot, walk, kind });
  return mesh;
}
// a breakable piece (pickaxe / explosions). extra = more meshes that go with it (windows, snow on top)
function piece(x0, y0, z0, x1, y1, z1, material, kind, hp, extra = [], opts = {}) {
  const mesh = solid(x0, y0, z0, x1, y1, z1, material, { kind, ...opts });
  return addStruct(kind, hp, [lastBox], [mesh, ...extra]);
}
// distance culling for chunked maps
export function updateChunks(map, pos) {
  if (!map?.chunks) return;
  const R2 = map.cullR * map.cullR;
  for (const c of map.chunks) c.g.visible = (c.x - pos.x) ** 2 + (c.z - pos.z) ** 2 < R2;
}
const floorM = (t, rep) => { const m = mat(0xffffff, { map: repeatTex(t, rep, rep) }); return m; };
function floor(x0, z0, x1, z1, y, t, thick = 2, kind = 'ground') { const m = mat(0xffffff, { map: repeatTex(t, Math.max(1, Math.round((x1 - x0) / 10)), Math.max(1, Math.round((z1 - z0) / 10))) }); const mesh = box(x1 - x0, thick, z1 - z0, m); mesh.position.set((x0 + x1) / 2, y - thick / 2, (z0 + z1) / 2); mesh.receiveShadow = true; mesh.castShadow = false; (x1 - x0 > CH * 2 ? currentGroup : groupAt((x0 + x1) / 2, (z0 + z1) / 2)).add(mesh); addBox([x0, y - thick, z0], [x1, y, z1], { mesh, kind }); }
// stairs going from (x,z) in direction dir ('+x','-x','+z','-z'), rising `height`
let navLinks = [], lastStairs = null; // stairs are linked for bots by hand (the nav grid is too coarse to see each step)
function stairs(x, z, dir, width, height, material, y = 0) {
  const n = Math.ceil(height / .8), sh = height / n, depth = 1.3;
  { const [ux, uz] = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] }[dir], pts = [];
    for (let i = 0; i < n; i++) pts.push([x + ux * (i + .5) * depth, y + sh * (i + 1), z + uz * (i + .5) * depth]);
    lastStairs = { pts, start: [x - ux * 1.8, y, z - uz * 1.8], end: [x + ux * (n * depth + 1.2), y + height, z + uz * (n * depth + 1.2)] }; navLinks.push(lastStairs); }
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
function light(x, y, z, color = 0xffffff) { const l = box(1.4, .4, 1.4, mat(color, { emissive: color, ei: 1 })); l.position.set(x, y, z); l.castShadow = false; groupAt(x, z).add(l); }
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
// Four biomes (one per corner) + Crater City in the middle. Every house wall, roof, tree, rock and crate can be broken.
export const ISLAND_THEME = { sky: [0x3d8ce0, 0xcfe8ff, 0x9ac4e8], fog: 0xcfe2f2, sun: 0xfff4dc, hemi: [0xeaf4ff, 0x4a6a3a], clouds: 0xffffff, fogNear: 170, fogFar: 470 };
export const BIOMES = {
  snow:   { name: 'Frozen North',     icon: '❄️', mm: '#e9eff6', fog: 0xe6eef7 },
  forest: { name: 'Deep Forest',      icon: '🌲', mm: '#3f7434', fog: 0xb9d2b4 },
  desert: { name: 'Sunscorch Desert', icon: '🏜️', mm: '#e3c98c', fog: 0xf2dcb0 },
  grass:  { name: 'Green Valley',     icon: '🌾', mm: '#6aa84a', fog: 0xcfe2f2 },
};
// x < 0, z < 0 is the top-left of the map
export const biomeAt = (x, z) => (x < 0 ? (z < 0 ? 'snow' : 'grass') : (z < 0 ? 'forest' : 'desert'));
function seeded(seed) { let s = (seed >>> 0) % 2147483646 + 1; return () => ((s = (s * 48271) % 2147483647) / 2147483647); }
const texMats = new Map();
const tm = (t, o = {}) => { const k = t.uuid + JSON.stringify(o); let m = texMats.get(k); if (!m) { m = mat(0xffffff, { map: t, ...o }); texMats.set(k, m); } return m; };
const colMats = new Map();
const cm = (c, o = {}) => { const k = c + JSON.stringify(o); let m = colMats.get(k); if (!m) { m = mat(c, o); colMats.set(k, m); } return m; };

function island(seed = 1) {
  const R = seeded(seed), rr = (a, b) => a + R() * (b - a), pick = (l) => l[Math.floor(R() * l.length)];
  const RAD = BR.radius - 10, loot = [], towns = [], spawns = [], chests = [], blds = [];
  chunks = new Map();
  // ---- sea, beach and the four biome grounds ----
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(3400, 3400), mat(0x2a7fc0, { rough: .3 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -1.2; sea.receiveShadow = true; currentGroup.add(sea);
  const SB = RAD + 30, GB = RAD - 5, EW = RAD + 36;
  floor(-SB, -SB, SB, SB, -.15, TEX.concrete(0xe2cf96), 2);
  floor(-GB, -GB, 0, 0, 0, TEX.snow(0xeef3f8), 2);
  floor(0, -GB, GB, 0, 0, TEX.concrete(0x3d6e32), 2);
  floor(0, 0, GB, GB, 0, TEX.concrete(0xe2c98a), 2);
  floor(-GB, 0, 0, GB, 0, TEX.concrete(0x6aa84a), 2);
  for (const [x0, z0, x1, z1] of [[-EW, -EW - 6, EW, -EW], [-EW, EW, EW, EW + 6], [-EW - 6, -EW, -EW, EW], [EW, -EW, EW + 6, EW]]) { const w = solid(x0, -2, z0, x1, 80, z1, mat(0xffffff), { cast: false, kind: 'edge' }); w.visible = false; }
  const used = []; // footprints, so things don't overlap
  const free = (x0, z0, x1, z1, pad = 3) => !used.some(([a, b, c, d]) => x0 < c + pad && x1 > a - pad && z0 < d + pad && z1 > b - pad);
  const inside = (x, z, m = 20) => Math.hypot(x, z) < RAD - m;

  // ---- building styles per biome ----
  const STY = {
    snow:   () => ({ wall: tm(TEX.logs(pick([0x8a5a34, 0x6e4a2e, 0x9a6a40]))), roof: tm(TEX.snow(0xf6f9fc)), floorT: TEX.planks(0x9a7a52), kind: 'wood', hp: 180, ov: 1.2 }),
    forest: () => ({ wall: tm(TEX.logs(pick([0x7a5030, 0x5e3e24, 0x8a6038]))), roof: tm(TEX.concrete(pick([0x3a5a2a, 0x5a3a2a, 0x2e4a2e]))), floorT: TEX.planks(0x8a6a44), kind: 'wood', hp: 180, ov: 1 }),
    desert: () => ({ wall: tm(TEX.plaster(pick([0xe0c08a, 0xd8b070, 0xe8d0a0, 0xc89a68, 0xe6b88a]))), roof: null, floorT: TEX.tiles(0xc8905a), kind: 'house', hp: 220, ov: 0, parapet: true }),
    grass:  () => ({ wall: tm(TEX.brick(pick([0xe6d2a8, 0xd7e3ea, 0xe8c4b0, 0xc8d8b8, 0xf0e6d0, 0xb8c8e0]))), roof: tm(TEX.concrete(pick([0x8a3a2e, 0x3a4a6a, 0x5a3a2a, 0x4a5a3a, 0x6a2a3a]))), floorT: TEX.tiles(0xa88a68), kind: 'house', hp: 200, ov: .8 }),
    city:   () => ({ wall: tm(TEX.concrete(pick([0x9aa4b0, 0xb8bcc4, 0x7a8490, 0xc8c0b0, 0x8a9aa8]))), roof: tm(TEX.metal(0x4a5058)), floorT: TEX.tiles(0xbfc4ca), kind: 'metal', hp: 280, ov: .3, glassy: true }),
    barn:   () => ({ wall: tm(TEX.planks(0xa8302a)), roof: tm(TEX.metal(0x5a5a62)), floorT: TEX.planks(0x9a7a52), kind: 'wood', hp: 180, ov: 1 }),
    metal:  () => ({ wall: tm(TEX.container(pick([0x8a9098, 0x6a8a9a, 0x9a8a6a]))), roof: tm(TEX.metal(0x4a5058)), floorT: TEX.concrete(0x8a8a8a), kind: 'metal', hp: 300, ov: .5 }),
  };
  const winM = cm(0x24364a, { rough: .2 }), winLit = cm(0x6aa8d8, { rough: .1, metal: .3 }), lootFloor = new Map();
  // a wall from (ax,az) to (bx,bz) (axis-aligned), split into breakable panels; door = gap in the middle
  function wallRun(ax, az, bx, bz, y0, h, t, S, door, f) {
    const alongX = az === bz, L = alongX ? bx - ax : bz - az, mid = L / 2, DW = 7, DH = Math.min(6.6, h - .8);
    const segs = [];
    if (door) { segs.push([0, mid - DW / 2, 0, h], [mid + DW / 2, L, 0, h], [mid - DW / 2, mid + DW / 2, DH, h]); }
    else segs.push([0, L, 0, h]);
    for (const [s0, s1, h0, h1] of segs) {
      const n = Math.max(1, Math.round((s1 - s0) / 8)), step = (s1 - s0) / n;
      for (let i = 0; i < n; i++) {
        const a = s0 + i * step, b = a + step, extra = [];
        // window on most full-height panels
        if (h0 === 0 && step >= 5 && R() < .6) {
          const wm = S.glassy ? winLit : winM, ww = Math.min(3, step - 2), wy = y0 + Math.min(4.6, h * .55);
          const g = box(alongX ? ww : t + .1, 1.9, alongX ? t + .1 : ww, wm); g.castShadow = false; const c = (a + b) / 2; // one pane through the wall, seen from both sides
          if (alongX) g.position.set(ax + c, wy, az + t / 2); else g.position.set(ax + t / 2, wy, az + c); g.matrixAutoUpdate = false; g.updateMatrix(); groupAt(g.position.x, g.position.z).add(g); extra.push(g);
        }
        if (alongX) piece(ax + a, y0 + h0, az, ax + b, y0 + h1, az + t, S.wall, S.kind, S.hp, extra);
        else piece(ax, y0 + h0, az + a, ax + t, y0 + h1, az + b, S.wall, S.kind, S.hp, extra);
      }
    }
  }
  // a house / building. floors = storeys, fh = storey height. Returns false if it doesn't fit.
  function building(cx, cz, w, d, { floors = 1, fh = 8.5, style = 'grass', tier = 0, chestN = null, lootN = null } = {}) {
    if (floors > 1 && w < 22) w = 22; if (floors > 1 && d < 14) d = 14; // the stairs need room
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    if (!free(x0, z0, x1, z1) || !inside(cx, cz, Math.max(w, d) / 2 + 16)) return false; used.push([x0, z0, x1, z1]);
    const S = STY[style](), t = 1, door = Math.floor(R() * 4), stairZone = [];
    blds.push({ x0, z0, x1, z1, floors, fh, door, style });
    { // walk-through link for bots: outside → doorway → inside
      const [ox, oz, nx2, nz2] = door === 0 ? [cx, z0, 0, -1] : door === 1 ? [cx, z1, 0, 1] : door === 2 ? [x0, cz, -1, 0] : [x1, cz, 1, 0];
      navLinks.push({ start: [ox + nx2 * 3.5, 0, oz + nz2 * 3.5], pts: [[ox, .12, oz]], end: [ox - nx2 * 4, .12, oz - nz2 * 4] }); }
    const inStairs = (x, z) => stairZone.some(([a, b, c, d]) => x > a && x < c && z > b && z < d);
    floor(x0, z0, x1, z1, .12, S.floorT, .2, 'ground');
    for (let f = 0; f < floors; f++) {
      const y0 = f * fh;
      wallRun(x0, z0, x1, z0, y0, fh, t, S, f === 0 && door === 0, f);
      wallRun(x0, z1 - t, x1, z1 - t, y0, fh, t, S, f === 0 && door === 1, f);
      wallRun(x0, z0 + t, x0, z1 - t, y0, fh, t, S, f === 0 && door === 2, f);
      wallRun(x1 - t, z0 + t, x1 - t, z1 - t, y0, fh, t, S, f === 0 && door === 3, f);
      if (f > 0) {
        // the floor above + stairs up to it along the back wall (the floor itself can't be broken, so loot never falls)
        // odd floors use one wall, even floors the opposite one, so stairs never run into each other (and never block the front door)
        const useZ1 = (f % 2 === 1) !== (door === 1);
        const sl = Math.ceil(fh / .8) * 1.3, sz = useZ1 ? z1 - t - 2 : z0 + t + 2, sx = (f % 2 ? x0 + t + 3.4 : x1 - t - 3.4 - sl); // room at the foot of the stairs to walk onto them
        stairs(f % 2 ? sx : sx + sl, sz, f % 2 ? '+x' : '-x', 3.4, fh, tm(TEX.planks(0x6a4a2a)), y0 - fh);
        const hz0 = useZ1 ? z1 - t - 4 : z0 + t, hz1 = hz0 + 4, hx0 = f % 2 ? x0 + t : sx, hx1 = f % 2 ? sx + sl : x1 - t;
        stairZone.push([hx0 - 1, hz0 - 1, hx1 + 1, hz1 + 1]);
        const fm = tm(S.floorT);
        if (hz0 > z0 + t) solid(x0 + t, y0 - .6, z0 + t, x1 - t, y0, hz0, fm, { cast: false, kind: 'ground' });
        if (hz1 < z1 - t) solid(x0 + t, y0 - .6, hz1, x1 - t, y0, z1 - t, fm, { cast: false, kind: 'ground' });
        if (hx0 > x0 + t) solid(x0 + t, y0 - .6, hz0, hx0, y0, hz1, fm, { cast: false, kind: 'ground' });
        if (hx1 < x1 - t) solid(hx1, y0 - .6, hz0, x1 - t, y0, hz1, fm, { cast: false, kind: 'ground' });
      }
      // loot + chests on every floor
    }
    // the stairs + holes are known now: loot and chests on every floor, kept off the stairs
    for (let f = 0; f < floors; f++) {
      const y0 = f * fh, ly = f === 0 ? undefined : y0 + .05, nL = lootN ?? (w * d > 380 ? 4 : w * d > 220 ? 3 : 2);
      for (let i = 0, tries = 0; i < nL && tries < 30; tries++) { const x = rr(x0 + 3, x1 - 3), z = rr(z0 + 3, z1 - 3); if (inStairs(x, z)) continue; loot.push({ x, z, y: ly, tier, in: true }); i++; }
      const nC = chestN ?? (f === 0 ? (R() < .7 ? 1 : 0) : 1);
      const corners = [[x1 - 2.4, z0 + 2.6], [x0 + 2.4, z0 + 2.6], [x1 - 2.4, z1 - 2.6], [x0 + 2.4, z1 - 2.6]].filter(([x, z]) => !inStairs(x, z));
      for (let i = 0; i < Math.min(nC, corners.length); i++) { const [px, pz] = corners[(i + f + door) % corners.length]; chests.push({ x: px, z: pz, y: f === 0 ? .12 : y0, tier: tier + (f > 0 ? 1 : 0), rot: 0 }); }
      // furniture-ish cover
      if (w > 14 && f === 0 && floors === 1) breakCrate(x0 + 3.2, (door === 0 ? z1 - 3.2 : z0 + 3.2), 3, .12);
    }
    // roof: breakable panels (land on it, smash through, loot the top floor)
    const H = floors * fh, ov = S.ov, rx0 = x0 - ov, rx1 = x1 + ov, rz0 = z0 - ov, rz1 = z1 + ov;
    const nx = Math.max(1, Math.round((rx1 - rx0) / 8)), nz = Math.max(1, Math.round((rz1 - rz0) / 8)), px = (rx1 - rx0) / nx, pz = (rz1 - rz0) / nz;
    const roofM = S.roof || S.wall;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) piece(rx0 + i * px, H, rz0 + j * pz, rx0 + (i + 1) * px, H + .9, rz0 + (j + 1) * pz, roofM, S.kind, 150);
    if (S.parapet) for (const [a0, b0, a1, b1] of [[x0, z0, x1, z0 + .6], [x0, z1 - .6, x1, z1], [x0, z0 + .6, x0 + .6, z1 - .6], [x1 - .6, z0 + .6, x1, z1 - .6]]) piece(a0, H + .9, b0, a1, H + 1.9, b1, S.wall, S.kind, 120, [], { cast: false });
    // chimney on cosy houses
    if ((style === 'snow' || style === 'grass' || style === 'forest') && R() < .5) piece(x1 - 4, H + .9, z0 + 2, x1 - 2.4, H + 3.6, z0 + 3.6, tm(TEX.brick(0x8a5a4a)), 'house', 120);
    // a roof hatch... no — you break in! (loot on the roof sometimes)
    if (R() < .25) loot.push({ x: cx, z: cz, y: H + .95, tier, in: false });
    return true;
  }
  const crateM = tm(TEX.crate()), hayM = tm(TEX.planks(0xe0c060)), cratesAt = [];
  function breakCrate(x, z, s = 4, y = 0, m = crateM) { piece(x - s / 2, y, z - s / 2, x + s / 2, y + s, z + s / 2, m, 'crate', 100); }
  function tower(cx, cz, tier, style = 'forest') {
    if (!free(cx - 5, cz - 5, cx + 5, cz + 5) || !inside(cx, cz)) return; used.push([cx - 5, cz - 5, cx + 5, cz + 5]);
    const wood = tm(TEX.planks(style === 'snow' ? 0x8a6a4a : 0x9a7040)), H = 16;
    for (const [px, pz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) piece(cx + px - .5, 0, cz + pz - .5, cx + px + .5, H, cz + pz + .5, wood, 'wood', 260);
    solid(cx - 5, H, cz - 5, cx + 5, H + 1, cz + 5, wood, { kind: 'wood' });
    for (const [a, b, c, d] of [[-5, -5, 5, -4.6], [-5, 4.6, 5, 5], [-5, -5, -4.6, 5]]) piece(cx + a, H + 1, cz + b, cx + c, H + 2.4, cz + d, wood, 'wood', 120);
    stairsDown(cx + 5, cz, '+x', 3.4, H + 1, wood);
    used.push([cx + 5, cz - 2, cx + 5 + Math.ceil((H + 1) / .8) * 1.3, cz + 2]);
    chests.push({ x: cx - 2, z: cz - 2, y: H + 1, tier: tier + 1, rot: 0 }); loot.push({ x: cx + 1.5, z: cz + 1.5, y: H + 1, tier: tier + 1, in: true });
  }
  // terraced hill / mountain: rings of .85-high steps you can walk up
  function hill(cx, cz, r0, layers, t, shrink = [3, 6]) {
    if (!free(cx - r0, cz - r0, cx + r0, cz + r0, 2) || !inside(cx, cz, r0 + 10)) return false; used.push([cx - r0, cz - r0, cx + r0, cz + r0]);
    let hx = r0, hz = r0 * rr(.7, 1), ox = 0, oz = 0;
    const m = tm(t);
    for (let i = 0; i < layers && hx > 4 && hz > 4; i++) {
      solid(cx + ox - hx, i * .85, cz + oz - hz, cx + ox + hx, (i + 1) * .85, cz + oz + hz, m, { kind: 'rock', cast: i > layers - 4 });
      const sx = rr(...shrink), sz = rr(...shrink); hx -= sx; hz -= sz; ox += rr(-1, 1); oz += rr(-1, 1);
    }
    return true;
  }
  // stepped pyramid with a treasure room inside (walk in through the door, or climb the steps to the top chest)
  function pyramid(cx, cz, tier) {
    const H0 = 34, L = 26, ch = 13, door = 4;
    if (!free(cx - H0, cz - H0, cx + H0, cz + H0) || !inside(cx, cz, H0 + 12)) return false; used.push([cx - H0, cz - H0, cx + H0, cz + H0]);
    const m = tm(TEX.brick(0xd8b878)), dm = tm(TEX.brick(0xb89858));
    for (let i = 0; i < L; i++) {
      const h = H0 - i * 1.22, y0 = i * .85, y1 = y0 + .85, mm = i % 4 === 3 ? dm : m;
      if (h < 3) break;
      if (y1 <= 7.6) {
        // hollow: a ring around the chamber with a doorway on the +z side
        solid(cx - h, y0, cz - h, cx + h, y1, cz - ch, mm, { kind: 'rock' });
        solid(cx - h, y0, cz - ch, cx - ch, y1, cz + h, mm, { kind: 'rock' });
        solid(cx + ch, y0, cz - ch, cx + h, y1, cz + h, mm, { kind: 'rock' });
        if (y1 <= 6) { solid(cx - ch, y0, cz + ch, cx - door, y1, cz + h, mm, { kind: 'rock' }); solid(cx + door, y0, cz + ch, cx + ch, y1, cz + h, mm, { kind: 'rock' }); }
        else solid(cx - ch, y0, cz + ch, cx + ch, y1, cz + h, mm, { kind: 'rock' });
      } else solid(cx - h, y0, cz - h, cx + h, y1, cz + h, mm, { kind: 'rock' });
    }
    floor(cx - ch, cz - ch, cx + ch, cz + ch, .1, TEX.tiles(0xc8a060), .2);
    for (const [x, z] of [[-9, -9], [9, -9], [0, -10]]) chests.push({ x: cx + x, z: cz + z, y: .1, tier: tier + 1, rot: 0 });
    for (let i = 0; i < 5; i++) loot.push({ x: cx + rr(-10, 10), z: cz + rr(-10, 8), y: .1, tier: tier + 1, in: true });
    chests.push({ x: cx, z: cz, y: null, tier: 3, rot: 0 });
    light(cx, 7, cz, 0xffc070);
    return true;
  }
  function snowman(x, z) {
    if (!free(x - 2, z - 2, x + 2, z + 2)) return; used.push([x - 2, z - 2, x + 2, z + 2]);
    const w = cm(0xffffff), e = [];
    const b1 = box(2.4, 1.2, 2.4, w); b1.position.set(x, 3.2, z); const hd = box(1.6, 1.6, 1.6, w); hd.position.set(x, 4.6, z); const nose = box(.3, .3, .9, cm(0xff8a2a)); nose.position.set(x, 4.6, z + 1);
    for (const m of [b1, hd, nose]) { m.matrixAutoUpdate = false; m.updateMatrix(); groupAt(x, z).add(m); e.push(m); }
    const base = solid(x - 1.7, 0, z - 1.7, x + 1.7, 2.6, z + 1.7, w, { kind: 'snow' }), b0 = lastBox;
    addStruct('snow', 80, [b0, addBox([x - 1.2, 2.6, z - 1.2], [x + 1.2, 5.4, z + 1.2], { kind: 'snow' })], [base, ...e]);
  }

  // ---- towns: Crater City in the middle, 5 per biome ----
  const k = RAD / 890;
  const QUAD = { snow: -Math.PI * .75, forest: -Math.PI * .25, desert: Math.PI * .25, grass: Math.PI * .75 };
  const NAMES = {
    snow: [['Polar Lodge', 'lodge'], ['Frostbite Peak', 'peak'], ['Icicle Inn', 'houses'], ['Glacier Gate', 'depot'], ['Snowy Summit', 'peak']],
    forest: [['Lumber Mill', 'depot'], ['Pine Village', 'houses'], ['Timber Hollow', 'towers'], ['Mossy Glade', 'houses'], ['Ranger Outpost', 'towers']],
    desert: [['Sunbaked Ruins', 'pyramid'], ['Dusty Depot', 'depot'], ['Cactus Canyon', 'mesa'], ['Oasis Springs', 'houses'], ['Mirage Market', 'houses']],
    grass: [['Hilltop Farm', 'farm'], ['Windy Mills', 'farm'], ['Harbor', 'depot'], ['Misty Meadows', 'houses'], ['Maple Grove', 'houses']],
  };
  const SLOTS = [[300, -.42], [300, .42], [520, 0], [700, -.5], [700, .5]];
  const TOWNS = [['Crater City', 0, 0, 2, 'city', 'city']];
  for (const [bio, list] of Object.entries(NAMES)) list.forEach(([n, f], i) => { const [dd, da] = SLOTS[i], a = QUAD[bio] + da; TOWNS.push([n, Math.cos(a) * dd * k, Math.sin(a) * dd * k, i < 2 ? 1 : i === 2 ? 1 : 0, bio, f]); });
  for (const [name, bx, bz, tier, bio, feat] of TOWNS) {
    const tx = bx + rr(-10, 10), tz = bz + rr(-10, 10); towns.push({ name, x: tx, z: tz, biome: bio === 'city' ? biomeAt(tx || 1, tz || 1) : bio });
    const roadT = bio === 'desert' ? TEX.tiles(0xb89870) : bio === 'snow' ? TEX.tiles(0x8a96a4) : TEX.tiles(0x6d6f73), RL = bio === 'city' ? 70 : 46;
    floor(tx - RL, tz - 3.5, tx + RL, tz + 3.5, .08, roadT, .2); floor(tx - 3.5, tz - RL, tx + 3.5, tz + RL, .09, roadT, .2);
    used.push([tx - RL, tz - 3.5, tx + RL, tz + 3.5], [tx - 3.5, tz - RL, tx + 3.5, tz + RL]);
    const style = bio === 'city' ? 'city' : bio, q = (dx, dz) => [tx + dx, tz + dz];
    // the town's landmark
    if (feat === 'city') { for (const [dx, dz] of [[-24, -24], [24, -24], [-24, 24], [24, 24]]) building(...q(dx + rr(-3, 3), dz + rr(-3, 3)), 24, 22, { floors: 3, fh: 8, style: 'city', tier: 2, chestN: 1, lootN: 3 }); }
    if (feat === 'lodge') building(...q(22, 22), 32, 24, { floors: 2, fh: 8.5, style: 'snow', tier: 1, chestN: 2, lootN: 5 });
    if (feat === 'peak') { hill(...q(-38, 34), 34, 16, TEX.snow(0xf2f6fa)); building(...q(24, -22), 24, 18, { floors: 2, style: 'snow', tier: 1 }); }
    if (feat === 'depot') { const st = bio === 'forest' ? 'barn' : 'metal'; building(...q(24, 22), 34, 22, { floors: 1, fh: 11, style: st, tier: tier + 1, chestN: 2, lootN: 6 }); building(...q(-26, -22), 30, 20, { floors: 1, fh: 11, style: 'metal', tier, chestN: 1, lootN: 5 }); for (let i = 0; i < 4; i++) breakCrate(tx + rr(-30, 30), tz + rr(8, 14) * (R() < .5 ? 1 : -1), 4); }
    if (feat === 'towers') { tower(...q(28, -30), tier); tower(...q(-30, 28), tier); tower(...q(30, 30), tier); }
    if (feat === 'pyramid') pyramid(...q(0, -48), tier);
    if (feat === 'mesa') { hill(...q(-36, -30), 30, 12, TEX.concrete(0xc8784a), [2, 3.5]); hill(...q(36, 32), 24, 10, TEX.concrete(0xb86a40), [2, 3.5]); }
    if (feat === 'farm') { building(...q(26, 24), 26, 20, { floors: 2, fh: 8, style: 'barn', tier: tier + 1, chestN: 1, lootN: 4 }); for (let i = 0; i < 6; i++) { const hx = tx - 40 + i * 6, hz = tz - 30; if (free(hx - 2, hz - 2, hx + 2, hz + 2)) { breakCrate(hx, hz, 3.5, 0, hayM); used.push([hx - 2, hz - 2, hx + 2, hz + 2]); } } }
    // houses around the crossroads
    const count = bio === 'city' ? 7 : 6;
    for (let i = 0, tries = 0; i < count && tries < 90; tries++) {
      const ang = R() * Math.PI * 2, dist = rr(15, bio === 'city' ? 60 : 44);
      const big = R() < .45, w = big ? pick([20, 22, 24]) : pick([14, 16, 18]), d = big ? pick([14, 16, 18]) : pick([12, 14]);
      const hx = tx + Math.cos(ang) * dist, hz = tz + Math.sin(ang) * dist;
      if (Math.abs(hx - tx) < 3.5 + w / 2 + 1.5 || Math.abs(hz - tz) < 3.5 + d / 2 + 1.5) continue; // keep the streets clear
      if (building(hx, hz, w, d, { floors: bio === 'city' ? 2 + (R() < .4 ? 1 : 0) : big ? 2 : 1, fh: bio === 'city' ? 8 : 8.5, style: bio === 'city' && R() < .3 ? 'grass' : style, tier })) i++;
    }
    if (bio === 'snow') for (let i = 0; i < 2; i++) snowman(tx + rr(-30, 30), tz + rr(-30, 30));
    for (let i = 0; i < 4; i++) loot.push({ x: tx + rr(-30, 30), z: tz + rr(-30, 30), tier }); // street loot
  }
  // a few lone cabins / shacks out in the wild
  for (let i = 0, tries = 0; i < 26 && tries < 400; tries++) {
    const x = rr(-RAD + 40, RAD - 40), z = rr(-RAD + 40, RAD - 40); if (!inside(x, z, 50) || towns.some(t => Math.hypot(t.x - x, t.z - z) < 110)) continue;
    if (building(x, z, pick([12, 14, 16]), pick([10, 12]), { floors: 1, style: biomeAt(x, z), tier: 0, chestN: 1, lootN: 2 })) i++;
  }
  // hills and mountains (big ones in the snow)
  for (let i = 0, tries = 0; i < 16 && tries < 300; tries++) {
    const x = rr(-RAD + 60, RAD - 60), z = rr(-RAD + 60, RAD - 60), b = biomeAt(x, z); if (towns.some(t => Math.hypot(t.x - x, t.z - z) < 120)) continue;
    const ok = b === 'snow' ? hill(x, z, rr(34, 48), 22, TEX.snow(0xf2f6fa)) : b === 'desert' ? hill(x, z, rr(22, 32), 12, TEX.concrete(0xc8784a), [2, 3.5]) : hill(x, z, rr(26, 40), 9, TEX.concrete(b === 'forest' ? 0x36652c : 0x5f9a45), [3.5, 6]);
    if (ok) { i++; if (R() < .6) chests.push({ x: x + rr(-2, 2), z: z + rr(-2, 2), y: null, tier: 1, rot: 0 }); }
  }

  // ---- nature: instanced (one draw call per part), every tree/rock/cactus is still its own breakable piece ----
  const parts = { trunk: [], leaf: [], cap: [], rock: [], cactus: [] };
  const addPart = (list, p) => list.push(p) - 1;
  const instRefs = []; // [struct, [[list, idx]]]
  function tree(x, z, b) {
    const pine = b === 'snow' || (b === 'forest' && R() < .6), h = pine ? rr(9, 15) : rr(7, 12), s = pine ? rr(6, 9) : rr(5, 8);
    const tb = addBox([x - .7, 0, z - .7], [x + .7, h, z + .7], { kind: 'tree' }), lb = addBox([x - s / 2, h - 1, z - s / 2], [x + s / 2, h + s * .8, z + s / 2], { walk: false, kind: 'tree' });
    const refs = [['trunk', addPart(parts.trunk, [x, h / 2, z, 1.4, h, 1.4])]];
    const lc = b === 'snow' ? pick([0x2e5a3a, 0x335f40]) : b === 'forest' ? pick([0x2f6a2a, 0x3a7a30, 0x285a26]) : pick([0x3f7a34, 0x4c8a3a, 0x5a9440, 0x6a9a3a]);
    if (pine) { refs.push(['leaf', addPart(parts.leaf, [x, h - 1 + s * .3, z, s, s * .6, s, lc])], ['leaf', addPart(parts.leaf, [x, h - 1 + s * .8, z, s * .6, s * .5, s * .6, lc])]); if (b === 'snow') refs.push(['cap', addPart(parts.cap, [x, h - 1 + s * 1.1, z, s * .62, .5, s * .62])]); }
    else refs.push(['leaf', addPart(parts.leaf, [x, h - 1 + s * .45, z, s, s * .9, s, lc])]);
    instRefs.push([addStruct('tree', 200, [tb, lb]), refs]);
    used.push([x - 1, z - 1, x + 1, z + 1]);
  }
  function rock(x, z, b, sMin = 3, sMax = 9) {
    const s = rr(sMin, sMax), h = s * rr(.4, .8), c = b === 'snow' ? pick([0xcfe6f2, 0xbcd8ea, 0xe0eef6]) : b === 'desert' ? pick([0xc8784a, 0xb86a40, 0xd89060]) : pick([0x8a8d92, 0x7a7d80, 0x9a9488]);
    const rb = addBox([x - s / 2, 0, z - s * .4], [x + s / 2, h, z + s * .4], { kind: 'rock' });
    instRefs.push([addStruct(b === 'snow' ? 'ice' : 'rock', 300, [rb]), [['rock', addPart(parts.rock, [x, h / 2, z, s, h, s * .8, c])]]]);
    used.push([x - s / 2, z - s / 2, x + s / 2, z + s / 2]);
  }
  function cactus(x, z) {
    const h = rr(5, 9), cb = addBox([x - .7, 0, z - .7], [x + .7, h, z + .7], { kind: 'tree' }), refs = [['cactus', addPart(parts.cactus, [x, h / 2, z, 1.4, h, 1.4])]];
    for (const sx of [-1, 1]) if (R() < .75) { const ay = rr(h * .35, h * .6); refs.push(['cactus', addPart(parts.cactus, [x + sx * 1.3, ay, z, 1.4, .8, .8])], ['cactus', addPart(parts.cactus, [x + sx * 1.6, ay + 1.3, z, .8, 2.6, .8])]); }
    instRefs.push([addStruct('cactus', 120, [cb]), refs]);
    used.push([x - 2, z - 1, x + 2, z + 1]);
  }
  const DENS = { snow: [210, 120], forest: [520, 60], desert: [0, 160], grass: [190, 90] };
  for (const [b, [nTrees, nRocks]] of Object.entries(DENS)) {
    const sx = b === 'snow' || b === 'grass' ? -1 : 1, sz = b === 'snow' || b === 'forest' ? -1 : 1;
    const rp = () => [sx * rr(8, RAD - 12), sz * rr(8, RAD - 12)];
    for (let i = 0, tries = 0; i < nTrees && tries < nTrees * 8; tries++) { const [x, z] = rp(); if (!inside(x, z, 10) || !free(x - 2, z - 2, x + 2, z + 2)) continue; tree(x, z, b); i++; }
    for (let i = 0, tries = 0; i < nRocks && tries < nRocks * 10; tries++) { const [x, z] = rp(); if (!inside(x, z, 12) || !free(x - 5, z - 5, x + 5, z + 5)) continue; rock(x, z, b); i++; }
    if (b === 'desert') for (let i = 0, tries = 0; i < 230 && tries < 2500; tries++) { const [x, z] = rp(); if (!inside(x, z, 10) || !free(x - 2, z - 2, x + 2, z + 2)) continue; cactus(x, z); i++; }
  }
  const inst = (list, material, colored) => {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, list.length), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), col = new THREE.Color();
    list.forEach((p, i) => { m4.compose(new THREE.Vector3(p[0], p[1], p[2]), q4, new THREE.Vector3(p[3], p[4], p[5])); im.setMatrixAt(i, m4); if (colored) im.setColorAt(i, col.setHex(p[6])); });
    im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    currentGroup.add(im); return im;
  };
  const IM = { trunk: inst(parts.trunk, mat(0x6a4a2a)), leaf: inst(parts.leaf, mat(0xffffff), true), cap: inst(parts.cap, mat(0xffffff)), rock: inst(parts.rock, mat(0xffffff, { map: TEX.concrete(0x9a9a9a) }), true), cactus: inst(parts.cactus, mat(0x4a9a3a, { map: TEX.concrete(0x4a9a3a) })) };
  for (const [st, refs] of instRefs) st.inst = refs.map(([l, i]) => [IM[l], i]);
  // lone crates with loot out in the open
  for (let i = 0, tries = 0; i < 190 && tries < 2500; tries++) {
    const x = rr(-RAD + 15, RAD - 15), z = rr(-RAD + 15, RAD - 15); if (!inside(x, z, 15) || !free(x - 3, z - 3, x + 3, z + 3)) continue;
    breakCrate(x, z, 4); loot.push({ x: x + 3.5, z, tier: 0 }); used.push([x - 2, z - 2, x + 2, z + 2]); i++;
  }
  // chests on hills / the pyramid top sit on whatever is there
  for (const c of chests) if (c.y == null) c.y = Math.max(0, groundAt(c.x, c.z, 60) ?? 0);
  // a few spawn points (only used if a drop goes wrong)
  for (const t of towns) spawns.push([t.x + 6, 0, t.z + 6]);
  const chunkList = [...chunks.values()]; chunks = null;
  return { spawns: { ffa: spawns, red: spawns, blue: spawns }, bounds: [-RAD, -RAD, RAD, RAD], theme: ISLAND_THEME, loot, chests, towns, radius: RAD, br: true, buildings: blds, chunks: chunkList, cullR: ISLAND_THEME.fogFar + 130 };
}

const BUILDERS = { warehouse, town, neon: neonArena, rooftops, island };
export function buildMap(id, seed) {
  currentGroup = G.world; clearStructs(); chunks = null; navLinks = [];
  const info = (BUILDERS[id] || warehouse)(seed);
  info.id = id;
  info.spawns.ffa = info.spawns.ffa.map(s => fixSpawn(s)); info.spawns.red = info.spawns.red.map(fixSpawn); info.spawns.blue = info.spawns.blue.map(fixSpawn);
  info.nav = buildNav(info.bounds, info.radius);
  // grid index for fast nearest-node lookups
  { const nav = info.nav, S = info.radius > 700 ? 6 : info.radius > 400 ? 5 : 4; nav.S = S; nav.grid = new Map(); nav.forEach((n, i) => { const k = Math.round(n.x / S) * 100000 + Math.round(n.z / S); if (!nav.grid.has(k)) nav.grid.set(k, []); nav.grid.get(k).push(i); }); }
  linkStairs(info.nav, navLinks); navLinks = [];
  return info;
}
function fixSpawn([x, y, z]) { const g = groundAt(x, z, (y || 0) + 8); return new THREE.Vector3(x, (g ?? y) + .05, z); }

// ---------- NAV GRAPH for bots ----------
// sample the floor every 4 units (several layers so floors under catwalks count), link neighbours you can walk between
function buildNav([x0, z0, x1, z1], radius = 0) {
  const S = radius > 700 ? 6 : radius > 400 ? 5 : 4, nodes = [], idx = new Map(); // the huge BR island uses a coarser grid
  for (let x = x0 + 2; x < x1; x += S) for (let z = z0 + 2; z < z1; z += S) {
    if (radius && Math.hypot(x, z) > radius) continue;
    let from = 70;
    for (let layer = 0; layer < 4; layer++) {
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
// chain of nodes up each staircase, hooked onto the nearest grid nodes at the bottom and the top
function linkStairs(nav, links) {
  const S = nav.S || 4, add = (x, y, z) => { const i = nav.push({ x, y, z, n: [] }) - 1; const k = Math.round(x / S) * 100000 + Math.round(z / S); if (!nav.grid.has(k)) nav.grid.set(k, []); nav.grid.get(k).push(i); return i; };
  const join = (a, b) => { nav[a].n.push(b); nav[b].n.push(a); };
  const hook = (i, base, maxD = 13) => { // nearest node (not part of this same chain) on the same level with a clear walk to it
    const p = nav[i], cx = Math.round(p.x / S), cz = Math.round(p.z / S); let best = -1, bd = maxD * maxD;
    for (let x = cx - 3; x <= cx + 3; x++) for (let z = cz - 3; z <= cz + 3; z++) for (const j of nav.grid.get(x * 100000 + z) || []) {
      if (j >= base || Math.abs(nav[j].y - p.y) > 1) continue; const d = (nav[j].x - p.x) ** 2 + (nav[j].z - p.z) ** 2; if (d >= bd) continue;
      if (!lineOfSight(new THREE.Vector3(p.x, p.y + 2, p.z), new THREE.Vector3(nav[j].x, nav[j].y + 2, nav[j].z))) continue; best = j; bd = d; }
    if (best >= 0) join(i, best); return best >= 0;
  };
  const st = nav.stairStats = { total: links.length, blocked: 0, hookedA: 0, hookedB: 0 };
  for (const L of links) {
    for (const P of [L.start, L.end]) { const g = groundAt(P[0], P[2], P[1] + 1.3); if (g != null && Math.abs(g - P[1]) < 1.3) P[1] = g; }
    L.okA = fits(L.start[0], L.start[1] + .2, L.start[2]); L.okB = fits(L.end[0], L.end[1] + .2, L.end[2]);
    if (!L.okA || !L.okB) { st.blocked++; (st.bad = st.bad || []).push(L); continue; }
    const a = add(...L.start); let prev = a;
    for (const [x, y, z] of L.pts) { const i = add(x, y, z); join(prev, i); prev = i; }
    const b = add(...L.end); join(prev, b);
    if (hook(a, a)) st.hookedA++; if (hook(b, a)) st.hookedB++;
  }
}
// nearest walkable node — uses a grid index on big maps instead of scanning every node
export function nearestNode(nav, p) {
  let best = -1, bd = 1e9;
  const score = (i) => { const n = nav[i]; if (!n.n.length) return; const d = (n.x - p.x) ** 2 + (n.z - p.z) ** 2 + ((n.y - p.y) * 3) ** 2; if (d < bd) { bd = d; best = i; } };
  if (nav.grid) {
    const S = nav.S, cx = Math.round(p.x / S), cz = Math.round(p.z / S);
    for (let r = 0; r <= 6 && best < 0; r += 2) for (let x = cx - r - 1; x <= cx + r + 1; x++) for (let z = cz - r - 1; z <= cz + r + 1; z++) for (const i of nav.grid.get(x * 100000 + z) || []) score(i);
    if (best >= 0) return best;
  }
  for (let i = 0; i < nav.length; i++) score(i);
  return best;
}
// A* with a binary heap
export function findPath(nav, from, to) {
  const a = nearestNode(nav, from), b = nearestNode(nav, to); if (a < 0 || b < 0) return [];
  const tx = nav[b].x, tz = nav[b].z, h = (i) => Math.hypot(nav[i].x - tx, nav[i].z - tz);
  const g = new Map([[a, 0]]), came = new Map(), closed = new Set(), heap = [[h(a), a]];
  const push = (it) => { heap.push(it); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  let guard = 0; const limit = nav.length > 5000 ? 20000 : 4000;
  while (heap.length && guard++ < limit) {
    const [, cur] = pop(); if (closed.has(cur)) continue;
    if (cur === b) { let c = cur; const path = [c]; while (came.has(c)) { c = came.get(c); path.push(c); } return path.reverse().map(i => nav[i]); }
    closed.add(cur);
    const gc = g.get(cur), nc = nav[cur];
    for (const j of nc.n) {
      if (closed.has(j)) continue;
      const nj = nav[j], ng = gc + Math.hypot(nj.x - nc.x, nj.z - nc.z) + Math.abs(nj.y - nc.y);
      if (ng < (g.get(j) ?? 1e9)) { g.set(j, ng); came.set(j, cur); push([ng + h(j), j]); }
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
