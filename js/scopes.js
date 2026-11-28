// Sights & scopes: the same drawings are used in game (when you aim) and in the Armory "scope view" preview,
// so what you pick is exactly what you get.
//  reddot / holo / x2 → you look through a sight window (the gun model steps aside so nothing clips)
//  x4 / x8           → a full sniper scope (black around the lens)
import { ATTACH } from './config.js';

const RED = '#ff2a2a', GREEN = '#6dff8a';
const MOUNT_Y = { reddot: 812, holo: 732, x2: 912, classicPreview: 662 }; // bottom of each sight's mount in the 1000-unit drawing
// all drawings use a 1000×1000 box centred on the screen (1 unit = 0.1% of the smaller screen side)
export function sightSVG(optic) {
  const head = '<svg viewBox="0 0 1000 1000" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">';
  const glow = (id, c) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  if (optic === 'reddot') return head + `<defs>${glow('g', RED)}<radialGradient id="gl" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="#bfe8ff" stop-opacity=".10"/><stop offset="1" stop-color="#0a1a2a" stop-opacity=".22"/></radialGradient></defs>
    <circle cx="500" cy="500" r="215" fill="url(#gl)"/>
    <circle cx="500" cy="500" r="232" fill="none" stroke="#14171c" stroke-width="36"/><circle cx="500" cy="500" r="250" fill="none" stroke="#2c323b" stroke-width="6"/>
    <path d="M500 268 v-30" stroke="#14171c" stroke-width="40"/>
    <path d="M410 735 L590 735 L620 812 L380 812 Z" fill="#1b1f25"/><rect x="360" y="800" width="280" height="12" rx="3" fill="#2a3038"/>
    <circle cx="500" cy="500" r="7" fill="${RED}" filter="url(#g)"/></svg>`;
  // Classic Holo: the real 3D sight on the gun is the frame — only the glowing reticle is drawn
  if (optic === 'classic') return head + `<defs>${glow('g', GREEN)}</defs><g filter="url(#g)" stroke="${GREEN}" stroke-width="3" fill="none"><circle cx="500" cy="500" r="22"/></g><circle cx="500" cy="500" r="3.5" fill="${GREEN}" filter="url(#g)"/></svg>`;
  if (optic === 'classicPreview') return head + `<defs>${glow('g', GREEN)}</defs><rect x="395" y="415" width="210" height="190" fill="none" stroke="#0c0d10" stroke-width="26"/><rect x="420" y="602" width="160" height="60" fill="#0c0d10"/>
    <g filter="url(#g)" stroke="${GREEN}" stroke-width="3" fill="none"><circle cx="500" cy="510" r="22"/></g><circle cx="500" cy="510" r="3.5" fill="${GREEN}"/></svg>`;
  if (optic === 'holo') return head + `<defs>${glow('g', GREEN)}<linearGradient id="gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8f4ff" stop-opacity=".12"/><stop offset="1" stop-color="#0a1a2a" stop-opacity=".2"/></linearGradient></defs>
    <rect x="270" y="345" width="460" height="320" rx="36" fill="url(#gl)"/>
    <rect x="252" y="327" width="496" height="356" rx="48" fill="none" stroke="#15181d" stroke-width="36"/>
    <rect x="236" y="300" width="528" height="30" rx="10" fill="#15181d"/>
    <path d="M300 690 L700 690 L680 732 L320 732 Z" fill="#1b1f25"/><rect x="290" y="722" width="420" height="10" rx="3" fill="#2a3038"/>
    <g filter="url(#g)" stroke="${GREEN}" stroke-width="4" fill="none"><circle cx="500" cy="500" r="46"/><path d="M500 440v18M500 542v18M440 500h18M542 500h18"/></g>
    <circle cx="500" cy="500" r="4" fill="${GREEN}" filter="url(#g)"/></svg>`;
  if (optic === 'x2') return head + `<defs>${glow('g', RED)}<radialGradient id="gl" cx="50%" cy="50%" r="50%"><stop offset=".75" stop-color="#0a1a2a" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient></defs>
    <circle cx="500" cy="500" r="300" fill="url(#gl)"/>
    <circle cx="500" cy="500" r="325" fill="none" stroke="#111418" stroke-width="54"/><circle cx="500" cy="500" r="353" fill="none" stroke="#2a3038" stroke-width="5"/>
    <path d="M440 860 L560 860 L590 912 L410 912 Z" fill="#1b1f25"/><rect x="390" y="902" width="220" height="10" rx="3" fill="#2a3038"/>
    <g filter="url(#g)" stroke="${RED}" stroke-width="5" fill="none" stroke-linecap="round"><path d="M470 530 L500 500 L530 530"/><path d="M420 500h30M550 500h30"/></g></svg>`;
  if (optic === 'x4' || optic === 'x8') {
    const fine = optic === 'x8', R = 470;
    const ticks = Array.from({ length: 9 }, (_, i) => i - 4).filter(i => i).map(i => `<path d="M${500 + i * 40} ${fine ? 494 : 492}v${fine ? 12 : 16}M${fine ? 494 : 492} ${500 + i * 40}h${fine ? 12 : 16}"/>`).join('');
    return head + `<defs><mask id="m"><rect width="1000" height="1000" fill="#fff"/><circle cx="500" cy="500" r="${R}" fill="#000"/></mask>
      <radialGradient id="v" cx="50%" cy="50%" r="50%"><stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></radialGradient>
      <radialGradient id="tint" cx="42%" cy="38%" r="70%"><stop offset="0" stop-color="#9fdcff" stop-opacity=".06"/><stop offset="1" stop-color="#001a10" stop-opacity=".12"/></radialGradient></defs>
      <circle cx="500" cy="500" r="${R}" fill="url(#tint)"/><circle cx="500" cy="500" r="${R}" fill="url(#v)"/>
      <rect width="1000" height="1000" fill="#000" mask="url(#m)"/>
      <circle cx="500" cy="500" r="${R}" fill="none" stroke="#1d2128" stroke-width="10"/>
      <g stroke="#000" fill="none"><path d="M500 ${500 - R}V${fine ? 380 : 420}M500 ${500 + R}V${fine ? 620 : 580}M${500 - R} 500H${fine ? 380 : 420}M${500 + R} 500H${fine ? 620 : 580}" stroke-width="${fine ? 12 : 16}"/>
        <path d="M500 ${fine ? 380 : 420}V${fine ? 620 : 580}M${fine ? 380 : 420} 500H${fine ? 620 : 580}" stroke-width="${fine ? 1.6 : 2.4}"/><g stroke-width="2">${ticks}</g></g>
      ${fine ? `<circle cx="500" cy="500" r="3.5" fill="${RED}"/>` : ''}</svg>`;
  }
  return '';
}
export const isSight = (o) => ['reddot', 'holo', 'x2'].includes(o);
export const isScope = (o) => !!ATTACH[o]?.scope;

// ---------- Armory preview: a little practice range seen through the optic ----------
const svgImg = new Map();
function svgImage(o) {
  if (svgImg.has(o)) return svgImg.get(o);
  const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sightSVG(o)); svgImg.set(o, im); return im;
}
function scene(x, w, h) {
  const sky = x.createLinearGradient(0, 0, 0, h * .62); sky.addColorStop(0, '#5aa2e6'); sky.addColorStop(1, '#d9ecff');
  x.fillStyle = sky; x.fillRect(0, 0, w, h);
  x.fillStyle = '#9db8c8'; x.beginPath(); x.moveTo(0, h * .55); for (let i = 0; i <= 10; i++) x.lineTo(i * w / 10, h * (.48 + .05 * Math.sin(i * 1.7))); x.lineTo(w, h * .62); x.lineTo(0, h * .62); x.fill();
  const g = x.createLinearGradient(0, h * .6, 0, h); g.addColorStop(0, '#7aa05a'); g.addColorStop(1, '#4a7034'); x.fillStyle = g; x.fillRect(0, h * .6, w, h * .4);
  const crate = (cx, cy, s) => { x.fillStyle = '#b07a40'; x.fillRect(cx - s / 2, cy - s, s, s); x.strokeStyle = '#5a3a1a'; x.lineWidth = s * .08; x.strokeRect(cx - s / 2, cy - s, s, s); };
  crate(w * .22, h * .66, h * .09); crate(w * .78, h * .64, h * .06); crate(w * .3, h * .7, h * .12);
  // target dummy far away, right in the middle
  const cx = w / 2, cy = h * .61, s = h * .055;
  x.fillStyle = '#2a3346'; x.fillRect(cx - s * .55, cy - s * 2.2, s * 1.1, s * 1.5); x.fillStyle = '#e0ac7e'; x.fillRect(cx - s * .38, cy - s * 3, s * .76, s * .76);
  x.fillStyle = '#3a4a6a'; x.fillRect(cx - s * .5, cy - s * .7, s * .4, s * .7); x.fillRect(cx + s * .1, cy - s * .7, s * .4, s * .7);
  x.fillStyle = '#ff3d5a'; x.fillRect(cx - s * .2, cy - s * 1.8, s * .4, s * .4);
}
// draws "what you see" through an optic onto a canvas (async-safe: redraws when the reticle image loads)
export function drawScopeView(cv, optic) {
  const x = cv.getContext('2d'); if (!x) return;
  const w = cv.width, h = cv.height, z = ATTACH[optic]?.zoom || 1.25;
  x.save(); x.translate(w / 2, h * .55); x.scale(z, z); x.translate(-w / 2, -h * .55); scene(x, w, h); x.restore();
  if (optic === 'iron') { // simple iron sights: rear notch + front post
    x.fillStyle = '#1a1d22'; x.fillRect(w / 2 - 4, h * .55, 8, h * .5); x.fillRect(w / 2 - 70, h * .62, 50, 26); x.fillRect(w / 2 + 20, h * .62, 50, 26);
  } else {
    const svgId = optic === 'classic' ? 'classicPreview' : optic;
    const im = svgImage(svgId), draw = () => { const s = Math.min(w, h) * 1.02, cy = h * .55; x.drawImage(im, (w - s) / 2, cy - s / 2, s, s);
      if (isScope(optic)) { x.fillStyle = '#000'; x.beginPath(); x.rect(0, 0, w, h); x.arc(w / 2, cy, s * .47, 0, Math.PI * 2, true); x.fill('evenodd'); }
      else { // the rifle the sight sits on, coming up from the bottom (same as in game)
        const mb = cy + s * ((MOUNT_Y[svgId] || 800) - 500) / 1000, bw = s * .36;
        const g = x.createLinearGradient(0, mb, 0, h); g.addColorStop(0, '#2a2f36'); g.addColorStop(1, '#14171b');
        x.fillStyle = g; x.beginPath(); x.moveTo(w / 2 - bw * .42, mb); x.lineTo(w / 2 + bw * .42, mb); x.lineTo(w / 2 + bw * .7, h); x.lineTo(w / 2 - bw * .7, h); x.fill();
        x.fillStyle = '#3a414a'; x.fillRect(w / 2 - bw * .44, mb - 2, bw * .88, 5);
        x.fillStyle = '#0e1013'; for (let i = 0; i < 6; i++) x.fillRect(w / 2 - bw * .4 + i * bw * .16, mb + 3, bw * .08, 3);
      }
      label(); };
    if (im.complete && im.naturalWidth) draw(); else im.onload = () => drawScopeView(cv, optic);
  }
  function label() { x.font = 'bold 18px Rajdhani, sans-serif'; const t = `ZOOM ×${z}`, tw = x.measureText(t).width; x.fillStyle = '#000b'; x.fillRect(10, 10, tw + 18, 30); x.fillStyle = '#fff'; x.fillText(t, 19, 32); }
  label();
}
