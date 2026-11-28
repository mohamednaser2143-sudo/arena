// Tiny synth so the game has sound without any audio files.
import { G } from './state.js';

let ctx = null, master = null, noiseBuf = null;
export let muted = false;
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : G.settings.volume; return muted; }
export function setVolume(v) { G.settings.volume = v; if (master && !muted) master.gain.value = v; }

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = G.settings.volume; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  } catch { return false; }
}
addEventListener('pointerdown', ensure, { once: false });

function tone(f, dur, type = 'square', vol = .2, slide = 0, delay = 0) {
  if (!ensure() || muted) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .02);
}
function noise(dur, vol = .3, freq = 1200, type = 'bandpass', delay = 0) {
  if (!ensure() || muted) return;
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + .02);
}

// gunshots: vol 0..1 (quieter for far away / suppressed)
export function gunSound(model, vol = 1) {
  const v = Math.max(0, Math.min(1, vol)); if (v < .02) return;
  switch (model) {
    case 'shotgun': noise(.32, .55 * v, 380, 'lowpass'); tone(70, .3, 'sine', .4 * v, .5); break;
    case 'sniper': noise(.5, .6 * v, 900, 'lowpass'); tone(90, .45, 'sine', .45 * v, .4); noise(.6, .12 * v, 300, 'lowpass', .12); break;
    case 'dmr': noise(.25, .45 * v, 1100, 'lowpass'); tone(110, .2, 'sine', .3 * v, .5); break;
    case 'rpg': noise(.6, .35 * v, 500, 'bandpass'); tone(160, .5, 'sawtooth', .08 * v, .3); break;
    case 'pistol': case 'revolver': noise(.14, .4 * v, model === 'revolver' ? 700 : 1500, 'lowpass'); tone(150, .12, 'sine', .25 * v, .5); break;
    case 'smg': case 'uzi': noise(.07, .3 * v, 2200, 'lowpass'); tone(200, .06, 'sine', .15 * v, .5); break;
    case 'minigun': noise(.05, .25 * v, 1800, 'lowpass'); break;
    case 'supp': noise(.06, .18 * v, 900, 'lowpass'); break;
    default: noise(.11, .38 * v, 1700, 'lowpass'); tone(130, .1, 'sine', .22 * v, .5);
  }
}

export const sfx = {
  hitmark: () => tone(1800, .03, 'square', .07),
  headshot: () => { tone(2400, .05, 'square', .09); tone(3200, .08, 'square', .07, 1, .04); },
  medal: (lvl = 0) => { const b = 660 + lvl * 220; tone(b, .07, 'triangle', .1); tone(b * 1.5, .12, 'triangle', .09, 1, .06); if (lvl > 1) tone(b * 2, .2, 'triangle', .08, 1, .13); },
  killConfirm: () => { tone(880, .06, 'square', .1); tone(1320, .1, 'square', .1, 1, .07); tone(1760, .14, 'square', .08, 1, .15); },
  reload: () => { noise(.04, .2, 1200, 'bandpass'); noise(.05, .25, 900, 'bandpass', .35); noise(.04, .3, 1500, 'bandpass', .6); },
  empty: () => tone(900, .03, 'square', .08),
  equip: () => noise(.06, .15, 1400, 'bandpass'),
  knife: () => noise(.09, .2, 3500, 'highpass'),
  spin: () => tone(300, .4, 'sawtooth', .04, 2),
  flash: () => { tone(4000, .9, 'sine', .08, .9); noise(.3, .4, 2000, 'highpass'); },
  slide: () => noise(.4, .12, 600, 'lowpass'),
  roundStart: () => { tone(440, .15, 'square', .1); tone(440, .15, 'square', .1, 1, .5); tone(880, .3, 'square', .12, 1, 1); },
  swing: () => noise(.08, .12, 2600, 'highpass'),
  hit: () => { noise(.09, .35, 900); tone(140, .12, 'sine', .3, .5); },
  hurt: () => { tone(220, .18, 'sawtooth', .12, .55); noise(.1, .2, 500); },
  place: () => { noise(.05, .25, 700); tone(260, .05, 'triangle', .1); },
  break: () => { noise(.16, .35, 450); noise(.08, .2, 1600, 'bandpass', .03); },
  mineTick: () => noise(.04, .08, 1100),
  pickup: () => { tone(880, .06, 'square', .06); tone(1320, .07, 'square', .05, 0, .05); },
  buy: () => { tone(660, .07, 'square', .08); tone(990, .1, 'square', .08, 0, .07); },
  deny: () => tone(150, .15, 'square', .1),
  bow: () => { tone(420, .12, 'triangle', .14, .45); noise(.06, .1, 3000, 'highpass'); },
  boom: () => { noise(.7, .6, 220, 'lowpass'); tone(70, .5, 'sine', .4, .4); },
  crack: () => { noise(.22, .32, 700, 'lowpass'); tone(140, .14, 'square', .07, .5); },
  bed: () => { tone(520, .2, 'sawtooth', .14, .5); tone(330, .45, 'sawtooth', .14, .4, .18); noise(.4, .25, 300, 'lowpass', .1); },
  kill: () => { tone(988, .08, 'square', .09); tone(1480, .16, 'square', .08, 0, .08); },
  death: () => { tone(300, .5, 'sawtooth', .14, .3); },
  click: () => tone(720, .03, 'square', .05),
  eat: () => { noise(.06, .2, 900); noise(.06, .2, 900, 'bandpass', .12); tone(600, .15, 'sine', .08, 1.5, .25); },
  alarm: () => { for (let i = 0; i < 3; i++) { tone(880, .12, 'square', .1, 1, i * .25); tone(660, .12, 'square', .1, 1, i * .25 + .12); } },
  win: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, .3, 'square', .09, 1, i * .14)); },
  pearl: () => tone(300, .3, 'sine', .15, 3),
  step: () => noise(.05, .05 + Math.random() * .03, 300 + Math.random() * 250, 'lowpass'),
  jump: () => noise(.06, .06, 700, 'bandpass'),
  land: (h = 1) => { noise(.12, Math.min(.35, .1 * h), 220, 'lowpass'); },
  pop: () => { noise(.06, .4, 2500, 'highpass'); tone(900, .06, 'square', .08, .4); },
};

// ---------- emote music: a little beat for every dance (drums + bass + a catchy lead), made on the fly ----------
let mus = null;
const SCALES = { minor: [0, 3, 5, 7, 10, 12, 15], major: [0, 2, 4, 7, 9, 12, 14], dorian: [0, 2, 3, 7, 9, 10, 14], blues: [0, 3, 5, 6, 7, 10, 12] };
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function musicFor(id) {
  const h = hashStr(id), names = Object.keys(SCALES);
  return { bpm: 104 + (h % 5) * 8, root: 41 + (h >> 3) % 7, scale: SCALES[names[(h >> 7) % names.length]], seed: h };
}
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
function note(t, f, dur, type, vol, dest) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  o.connect(g).connect(dest); o.start(t); o.stop(t + dur + .02);
}
function drum(t, kind, dest) {
  if (kind === 'k') { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .14); g.gain.setValueAtTime(.55, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g).connect(dest); o.start(t); o.stop(t + .22); return; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf;
  f.type = kind === 'h' ? 'highpass' : 'bandpass'; f.frequency.value = kind === 'h' ? 7000 : 1800;
  const d = kind === 'h' ? .04 : .16; g.gain.setValueAtTime(kind === 'h' ? .12 : .32, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
  s.connect(f).connect(g).connect(dest); s.start(t); s.stop(t + d + .02);
}
// start (or switch) the beat for an emote; stopMusic() ends it
export function playMusic(id) {
  if (!ensure() || muted) return;
  if (mus?.id === id) return;
  stopMusic();
  const M = musicFor(id), step = 60 / M.bpm / 2, bus = ctx.createGain(); bus.gain.value = .0001; bus.connect(master);
  bus.gain.exponentialRampToValueAtTime(.5, ctx.currentTime + .4);
  // 16-step patterns picked from the seed so every dance sounds different
  let r = M.seed; const rnd = () => ((r = Math.imul(r ^ (r >>> 15), 2246822519) >>> 0) / 4294967296);
  const lead = Array.from({ length: 16 }, (_, i) => (i % 2 === 0 || rnd() < .35) && rnd() < .8 ? M.scale[Math.floor(rnd() * M.scale.length)] : null);
  const bassP = [0, null, 0, null, 7, null, 5, null, 0, null, 0, 12, 7, null, 3, null].map(n => n == null ? null : n);
  let i = 0, next = ctx.currentTime + .05;
  const tick = () => {
    if (!mus) return;
    while (next < ctx.currentTime + .25) {
      const s = i % 16, bar = Math.floor(i / 16) % 4, tr = [0, 0, 5, 7][bar];
      if (s % 4 === 0) drum(next, 'k', bus);
      if (s % 8 === 4) drum(next, 's', bus);
      if (s % 2 === 1 || rnd() < .2) drum(next, 'h', bus);
      if (bassP[s] != null) note(next, mtof(M.root + bassP[s] + tr), step * 1.6, 'sawtooth', .12, bus);
      if (lead[s] != null && i >= 16) note(next, mtof(M.root + 24 + lead[s] + tr), step * 1.4, 'square', .05, bus);
      next += step; i++;
    }
  };
  mus = { id, bus, iv: setInterval(tick, 60) }; tick();
}
export function stopMusic() {
  if (!mus) return; const m = mus; mus = null; clearInterval(m.iv);
  try { m.bus.gain.cancelScheduledValues(ctx.currentTime); m.bus.gain.setValueAtTime(m.bus.gain.value, ctx.currentTime); m.bus.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + .35); setTimeout(() => m.bus.disconnect(), 500); } catch {}
}
