import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { seeded } from '../sim/math';
import { LOOK } from './look';

type Paint = (c: CanvasRenderingContext2D, w: number, h: number) => void;

/** Woven cloth. White areas take the colour of whoever wears it. */
export const fabric = (kind: 'plain' | 'check' | 'saree' | 'gamcha') => {
  const t = paint(256, 256, (c, w, h) => {
    c.fillStyle = kind === 'gamcha' ? LOOK.vanRed : '#f2f0ec'; c.fillRect(0, 0, w, h);
    const bars = (color: string, places: number[], size: number, across: boolean) => { c.fillStyle = color; for (const at of places) if (across) c.fillRect(0, at, w, size); else c.fillRect(at, 0, size, h); };
    if (kind === 'check') for (const across of [true, false]) { bars('rgba(20,28,50,.42)', [0, 128], 34, across); bars('rgba(255,255,255,.75)', [60, 188], 7, across); bars('rgba(160,50,40,.5)', [84, 212], 5, across); }
    if (kind === 'gamcha') for (const across of [true, false]) { bars('rgba(255,244,220,.5)', [0, 64, 128, 192], 22, across); bars('rgba(70,14,12,.5)', [40, 168], 6, across); }
    if (kind === 'saree') {
      const random = seeded(12);
      c.fillStyle = 'rgba(255,214,120,.85)';
      for (let y = 40; y < h; y += 32) for (let x = (y / 32) % 2 < 1 ? 16 : 32; x < w; x += 32) { c.beginPath(); c.arc(x + random() * 2, y, 3.4, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(255,205,96,.95)'; c.fillRect(0, h - 30, w, 20);
      c.fillStyle = 'rgba(90,20,20,.6)'; for (let x = 0; x < w; x += 16) { c.beginPath(); c.moveTo(x, h - 11); c.lineTo(x + 8, h - 28); c.lineTo(x + 16, h - 11); c.fill(); }
    }
    // Threads and soft folds.
    for (let n = 0; n < 256; n += 2) { c.fillStyle = `rgba(0,0,0,${n % 4 ? 0.05 : 0.015})`; c.fillRect(0, n, w, 1); c.fillRect(n, 0, 1, h); }
    const random = seeded(8);
    for (let n = 0; n < 9; n++) { const x = random() * w, g = c.createLinearGradient(x, 0, x + 26, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(30,20,20,.15)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x, 0, 26, h); }
  });
  if (kind === 'check') t.repeat.set(2, 1.4);
  return t;
};

/** Split bamboo woven over and under. */
export const straw = () => {
  const t = paint(256, 256, (c, w, h) => {
    const random = seeded(4);
    c.fillStyle = '#7a6440'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = 200 + random() * 50; c.fillStyle = `rgb(${v},${v * 0.95},${v * 0.82})`; if ((x + y) % 2) c.fillRect(x * 16, y * 16 + 2, 17, 12); else c.fillRect(x * 16 + 2, y * 16, 12, 17); }
  });
  t.repeat.set(5, 1.2);
  return t;
};

/** Planks with grain, knots and nails. */
export const planks = () => sharp(256, 128, (c, w, h) => {
  const random = seeded(21);
  c.fillStyle = '#d9d2c8'; c.fillRect(0, 0, w, h);
  for (let n = 0; n < 150; n++) {
    const y = random() * h, v = 110 + random() * 120;
    c.strokeStyle = `rgba(${v},${v * 0.9},${v * 0.78},.5)`; c.lineWidth = 0.6 + random() * 2;
    c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + random() * 7 - 3.5, w * 0.7, y + random() * 7 - 3.5, w, y); c.stroke();
  }
  for (let n = 0; n < 3; n++) { c.fillStyle = 'rgba(80,55,35,.6)'; c.beginPath(); c.ellipse(30 + random() * 196, 20 + random() * 88, 7, 4, 0, 0, 7); c.fill(); }
  c.fillStyle = '#4a4440';
  for (const x of [14, w - 14]) for (const y of [28, 100]) { c.beginPath(); c.arc(x, y, 3.4, 0, 7); c.fill(); }
});

/** Left: a leafy twig. Right: a coconut frond. Both on a clear background, with a vein in every leaf. */
export const leaves = () => paint(1024, 512, c => {
  const random = seeded(5);
  const leaf = (long: number, wide: number, light: number) => {
    const g = c.createLinearGradient(0, -wide, 0, wide), rgb = (k: number) => `rgb(${225 * light * k},${235 * light * k},${165 * light * k})`;
    g.addColorStop(0, rgb(1.05)); g.addColorStop(0.49, rgb(0.92)); g.addColorStop(0.51, rgb(0.72)); g.addColorStop(1, rgb(0.82));
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(long * 0.4, -wide * 1.5, long, 0); c.quadraticCurveTo(long * 0.4, wide * 1.5, 0, 0); c.fill();
    c.strokeStyle = `rgba(245,250,200,${0.5 * light})`; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 0); c.lineTo(long * 0.95, 0); c.stroke();
  };
  c.save(); c.beginPath(); c.rect(0, 0, 510, 512); c.clip();
  for (let b = 0; b < 15; b++) {
    const a = b * 2.4, ends = 120 + random() * 95, x = 256 + Math.cos(a) * 26, y = 256 + Math.sin(a) * 26;
    c.save(); c.translate(x, y); c.rotate(a + (random() - 0.5) * 0.5);
    c.strokeStyle = '#8b7a55'; c.lineWidth = 3; c.beginPath(); c.moveTo(-30, 0); c.lineTo(ends * 0.9, 0); c.stroke();
    for (let at = 12; at < ends; at += 15) for (const s of [-1, 1]) { c.save(); c.translate(at, 0); c.rotate(s * (0.75 + random() * 0.35)); leaf(42 + random() * 15, 9 + random() * 3, 0.6 + random() * 0.42); c.restore(); }
    c.save(); c.translate(ends * 0.9, 0); leaf(46, 11, 1); c.restore();
    c.restore();
  }
  c.restore();
  c.strokeStyle = '#a99a5e'; c.lineWidth = 9; c.beginPath(); c.moveTo(768, 512); c.lineTo(768, 6); c.stroke();
  for (let y = 505; y > 10; y -= 9) {
    const t = 1 - y / 512, long = 232 * Math.sin(Math.min(1, 0.25 + t * 1.6) * Math.PI * 0.5) * (1 - t * t * 0.72);
    for (const s of [-1, 1]) { const v = 0.62 + random() * 0.4; c.strokeStyle = `rgb(${190 * v},${205 * v},${118 * v})`; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(768, y); c.quadraticCurveTo(768 + s * long * 0.5, y - 26, 768 + s * long, y - 12 + random() * 8); c.stroke(); }
  }
}, false);

/** Rough bark with long cracks. */
export const bark = () => paint(256, 256, (c, w, h) => {
  const random = seeded(17);
  c.fillStyle = '#7d6a55'; c.fillRect(0, 0, w, h);
  for (let n = 0; n < 420; n++) {
    const x = random() * w, y = random() * h, v = 50 + random() * 110, long = 14 + random() * 46;
    c.strokeStyle = `rgba(${v},${v * 0.86},${v * 0.7},.65)`; c.lineWidth = 1 + random() * 4;
    for (const dy of [0, -h]) { c.beginPath(); c.moveTo(x, y + dy); c.quadraticCurveTo(x + random() * 9 - 4.5, y + dy + long / 2, x + random() * 6 - 3, y + dy + long); c.stroke(); }
  }
});

/** A soft round spot for dust and for the shade under the van. */
export const soft = () => paint(64, 64, c => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
}, false);

/** The same picture with twice as many points each way. */
const sharp = (w: number, h: number, draw: Paint, repeat = true) => paint(w * 2, h * 2, c => { c.scale(2, 2); draw(c, w, h); }, repeat);

function paint(w: number, h: number, draw: Paint, repeat = true): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!, w, h);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** Two window bays, one floor high. White walls take the colour of each building. */
export const facade = () => sharp(512, 256, (c, w, h) => {
  c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#d9d2c8'; c.fillRect(0, 0, w, 10);
  c.fillStyle = 'rgba(90,75,60,.10)';
  for (const [x, y, ww, hh] of [[60, 180, 12, 76], [196, 170, 8, 86], [330, 190, 16, 66], [470, 150, 10, 106]]) c.fillRect(x, y, ww, hh);
  const window = (x: number, y: number, ww: number, hh: number) => {
    c.fillStyle = '#efe9de'; c.fillRect(x - 9, y - 9, ww + 18, hh + 18);
    const g = c.createLinearGradient(0, y, 0, y + hh);
    g.addColorStop(0, '#39505a'); g.addColorStop(1, '#5d7a82');
    c.fillStyle = g; c.fillRect(x, y, ww, hh);
    c.strokeStyle = '#cfc7b8'; c.lineWidth = 4;
    for (let n = 1; n < 5; n++) { c.beginPath(); c.moveTo(x + (ww * n) / 5, y); c.lineTo(x + (ww * n) / 5, y + hh); c.stroke(); }
    c.fillStyle = '#b9afa0'; c.fillRect(x - 16, y + hh + 9, ww + 32, 9);
    c.fillStyle = 'rgba(40,35,45,.25)'; c.fillRect(x - 16, y - 18, ww + 32, 9);
  };
  window(70, 66, 116, 104);
  // The second bay has a door and a balcony rail.
  c.fillStyle = '#efe9de'; c.fillRect(312, 40, 144, 216);
  c.fillStyle = '#3e4a4a'; c.fillRect(322, 50, 124, 206);
  c.fillStyle = '#6f5a47'; c.fillRect(330, 58, 50, 198);
  c.strokeStyle = '#d8d0c0'; c.lineWidth = 6;
  c.beginPath(); c.moveTo(284, 160); c.lineTo(484, 160); c.stroke();
  c.lineWidth = 4;
  for (let x = 288; x <= 484; x += 14) { c.beginPath(); c.moveTo(x, 160); c.lineTo(x, 256); c.stroke(); }
});

/** Four shop fronts side by side: two shutters, one open shop, one tea stall. */
export const shops = () => sharp(1024, 256, (c, w, h) => {
  c.fillStyle = '#8d8274'; c.fillRect(0, 0, w, h);
  const shutter = (x: number, color: string) => {
    c.fillStyle = color; c.fillRect(x + 16, 62, 224, 194);
    c.fillStyle = 'rgba(0,0,0,.16)';
    for (let y = 66; y < 256; y += 13) c.fillRect(x + 16, y, 224, 4);
  };
  const open = (x: number, shelf: string[]) => {
    c.fillStyle = '#2d2623'; c.fillRect(x + 16, 62, 224, 194);
    const random = seeded(x + 3);
    for (let y = 92; y < 190; y += 34) {
      for (let at = x + 26; at < x + 226;) {
        const ww = 8 + random() * 14, hh = 12 + random() * 14;
        const top = y + 26 - hh, bottle = random() < 0.35;
        c.fillStyle = shelf[Math.floor(random() * shelf.length)];
        if (bottle) { c.fillRect(at + 1, top + 5, ww - 2, hh - 5); c.fillRect(at + ww * 0.32, top - 1, ww * 0.36, 7); c.fillStyle = '#3b3430'; c.fillRect(at + ww * 0.3, top - 3, ww * 0.4, 3); } else c.fillRect(at, top, ww, hh);
        c.fillStyle = 'rgba(255,248,230,.75)'; c.fillRect(at + 2, top + hh * 0.45, ww - 4, hh * 0.28);
        c.fillStyle = 'rgba(60,30,25,.7)'; c.fillRect(at + 3.5, top + hh * 0.55, ww - 7, 1.4);
        c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(at + 1.4, top + 5, 1.6, hh - 6);
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(at + ww - 1.6, top + 3, 1.6, hh - 3);
        at += ww + 3;
      }
      c.fillStyle = '#7d5f43'; c.fillRect(x + 22, y + 26, 212, 4);
    }
    // Packets on strings, the way small shops hang them.
    for (let k = 0; k < 9; k++) { const px = x + 30 + k * 24, long = 14 + random() * 16; c.strokeStyle = '#a89a86'; c.lineWidth = 1; c.beginPath(); c.moveTo(px, 62); c.lineTo(px, 62 + long); c.stroke(); c.fillStyle = shelf[k % shelf.length]; for (let q = 0; q < 2; q++) c.fillRect(px - 4.5, 66 + q * 11, 9, 9); }
    c.fillStyle = '#9a7350'; c.fillRect(x + 16, 200, 224, 56);
    c.fillStyle = '#7f5d40'; c.fillRect(x + 16, 200, 224, 7);
    const g = c.createRadialGradient(x + 128, 74, 4, x + 128, 74, 110);
    g.addColorStop(0, 'rgba(255,214,140,.55)'); g.addColorStop(1, 'rgba(255,214,140,0)');
    c.fillStyle = g; c.fillRect(x + 16, 62, 224, 140);
  };
  const lock = (x: number) => { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + 112, 236, 32, 7); c.fillStyle = '#c9b26a'; c.fillRect(x + 122, 241, 12, 10); c.fillStyle = 'rgba(110,60,35,.22)'; for (const [rx, ry, rw, rh] of [[30, 190, 34, 60], [190, 170, 22, 80], [96, 214, 60, 38]]) c.fillRect(x + rx, ry, rw, rh); };
  shutter(0, '#8b9490'); lock(0); open(256, ['#c9a24b', '#b5533f', '#d9d0ba', '#7f9478']);
  shutter(512, '#97705a'); lock(512); open(768, ['#d9d0ba', '#a77a4c', '#d9d0ba', '#8d5f43']);
});

/** Made-up shops only. No real brands. */
const NAMES = ['মায়ের দোয়া স্টোর', 'চা ঘর', 'নীল আকাশ টেইলার্স', 'বইপোকা লাইব্রেরি', 'টুংটাং রিকশা মেরামত', 'মিষ্টি মুখ', 'ছাতা হাসপাতাল', 'ঝালমুড়ি কর্নার',
  'আলো ইলেকট্রিক', 'সোনালি সেলুন', 'খিচুড়ি ঘর', 'গানের দোকান', 'পান সুপারি', 'রঙিন ঘুড়ি', 'ডাকপিয়ন কুরিয়ার', 'আম কাঁঠাল ফল ঘর'];
export const SIGN_COUNT = NAMES.length;
export const signUv = (n: number): [number, number, number, number] => {
  const col = n % 2, row = Math.floor(n / 2);
  return [col / 2, 1 - (row + 1) / 8, (col + 1) / 2, 1 - row / 8];
};
export const signs = () => sharp(1024, 1024, (c, w, h) => {
  NAMES.forEach((name, n) => {
    const x = (n % 2) * (w / 2), y = Math.floor(n / 2) * (h / 8);
    c.fillStyle = LOOK.signs[n % LOOK.signs.length]; c.fillRect(x, y, w / 2, h / 8);
    c.strokeStyle = 'rgba(255,244,220,.75)'; c.lineWidth = 5; c.strokeRect(x + 9, y + 9, w / 2 - 18, h / 8 - 18);
    c.fillStyle = '#fff4dc'; c.textAlign = 'center'; c.textBaseline = 'middle';
    let size = 62;
    do c.font = `700 ${size--}px "Nirmala UI", "Noto Sans Bengali", sans-serif`; while (c.measureText(name).width > w / 2 - 50);
    c.fillText(name, x + w / 4, y + h / 16 + 4);
  });
}, false);

/** Hand-painted rickshaw panel: flowers and a border. Original, drawn here. */
export const vanArt = () => sharp(512, 128, (c, w, h) => {
  c.fillStyle = LOOK.vanRed; c.fillRect(0, 0, w, h);
  c.fillStyle = LOOK.vanYellow;
  c.fillRect(0, 0, w, 9); c.fillRect(0, h - 9, w, 9);
  for (let x = 8; x < w; x += 18) { c.beginPath(); c.arc(x, 20, 5, 0, 7); c.arc(x, h - 20, 5, 0, 7); c.fill(); }
  for (const [x, petal] of [[88, '#fff4dc'], [256, LOOK.vanYellow], [424, '#fff4dc']] as const) {
    c.fillStyle = '#2f8a63';
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * 52, 64, 25, 11, s * 0.35, 0, 7); c.fill(); }
    c.fillStyle = petal;
    for (let n = 0; n < 8; n++) { const a = (n * Math.PI) / 4; c.beginPath(); c.ellipse(x + Math.cos(a) * 17, 64 + Math.sin(a) * 17, 13, 7.5, a, 0, 7); c.fill(); }
    c.fillStyle = LOOK.vanRed; c.beginPath(); c.arc(x, 64, 9, 0, 7); c.fill();
  }
}, false);

/** Small stones pressed into tar. Only the bumps are used; the colour comes from the shader. */
export const gravel = () => paint(512, 512, (c, w, h) => {
  const random = seeded(9);
  c.fillStyle = '#777'; c.fillRect(0, 0, w, h);
  for (let n = 0; n < 9000; n++) { const v = 70 + random() * 130; c.fillStyle = `rgba(${v},${v},${v},.6)`; c.beginPath(); c.arc(random() * w, random() * h, 1 + random() * 2.6, 0, 7); c.fill(); }
  c.strokeStyle = 'rgba(20,20,20,.8)'; c.lineWidth = 2;
  for (let n = 0; n < 5; n++) { let x = 60 + random() * 390, y = 60 + random() * 390; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 7; k++) c.lineTo((x += (random() - 0.5) * 44), (y += (random() - 0.5) * 44)); c.stroke(); }
});

/** Boards on the food carts. Made-up names; fuchka first, then jhalmuri. */
export const stallSigns = (n: number) => sharp(512, n < 2 ? 102 : 116, (c, w, h) => {
  c.fillStyle = [LOOK.vanRed, LOOK.signs[1], LOOK.vanBody, LOOK.vanRed][n]; c.fillRect(0, 0, w, h);
  c.strokeStyle = LOOK.vanYellow; c.lineWidth = 6; c.strokeRect(7, 7, w - 14, h - 14);
  c.fillStyle = LOOK.vanYellow;
  for (const x of [38, w - 38]) { for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; c.beginPath(); c.ellipse(x + Math.cos(a) * 11, h / 2 + Math.sin(a) * 11, 8, 4.5, a, 0, 7); c.fill(); } }
  c.fillStyle = '#fff4dc'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '700 58px "Nirmala UI", "Noto Sans Bengali", sans-serif';
  c.fillText(['ফুচকা ও চটপটি', 'টক ঝাল ফুচকা', 'ঝালমুড়ি', 'ঝাল ঝালমুড়ি'][n], w / 2, h / 2 + 5);
}, false);

/** The name board on the back of the van. */
export const vanPlate = () => sharp(256, 77, (c, w, h) => {
  c.fillStyle = LOOK.vanYellow; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#241f1c'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12);
  c.fillStyle = '#241f1c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 36px "Nirmala UI", "Noto Sans Bengali", sans-serif';
  c.fillText('ঢাকা রাশ ১১', w / 2, h / 2 + 3);
}, false);

/** Lettering on the buses. An invented company. */
export const busSide = () => sharp(1024, 77, (c, w, h) => {
  c.fillStyle = '#8a2a24'; c.fillRect(0, 0, w, h);
  c.fillStyle = LOOK.vanYellow; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 46px "Nirmala UI", "Noto Sans Bengali", sans-serif';
  c.fillText('রাশ পরিবহন', w * 0.5, h / 2 + 3);
  c.fillStyle = '#fff4dc'; c.font = '600 30px "Nirmala UI", "Noto Sans Bengali", sans-serif';
  c.fillText('সিটিং সার্ভিস', w * 0.18, h / 2 + 3); c.fillText('একটু চাপেন ভাই', w * 0.82, h / 2 + 3);
}, false);
