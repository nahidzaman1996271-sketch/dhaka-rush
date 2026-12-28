import { PHONE } from '../device';
import { HALF, type City } from '../sim/city';
import { distance, wrapAngle } from '../sim/math';
import type { Run } from '../sim/run';
import type { Paper } from '../news/protocol';
import { roadEnds } from '../sim/director';
import { CRATES, speedKmh } from '../sim/van';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** Size on screen, metres of city across it, how far below the middle the van sits, and how much city is drawn. */
const MAP = 188, VIEW = 130, AHEAD = 26, REACH = HALF + 16;

/** Words, numbers and the small map on top of the picture. */
export class Hud {
  private city = document.createElement('canvas');
  private map = $<HTMLCanvasElement>('map').getContext('2d')!;
  private noteTimer = 0;
  private newsTimer = 0;
  private shown = new Map<string, string>();

  constructor() {
    const px = Math.min(2, devicePixelRatio);
    this.map.canvas.width = this.map.canvas.height = MAP * px;
    this.map.scale(px, px);
  }

  /** Draws the whole city once, from above. Each frame then shows only the part round the van. */
  drawCity(city: City) {
    const c = this.city.getContext('2d')!, size = (this.city.width = this.city.height = 1300), k = size / (REACH * 2);
    type Area = { minX: number; maxX: number; minZ: number; maxZ: number };
    // Left on the map is +x, because the van starts by looking along +z.
    const rect = (b: Area) => c.fillRect((REACH - b.maxX) * k, (REACH - b.maxZ) * k, (b.maxX - b.minX) * k, (b.maxZ - b.minZ) * k);
    const fill = (color: string, areas: readonly Area[]) => { c.fillStyle = color; areas.forEach(rect); };
    c.fillStyle = '#6d655b'; c.fillRect(0, 0, size, size);
    fill('#f1e6cd', [{ minX: -HALF, maxX: HALF, minZ: -HALF, maxZ: HALF }]);
    fill('#cdbfa3', city.blocks);
    fill('#93a265', city.blocks.filter(b => b.kind === 'park'));
    fill('#6f9aa0', city.blocks.filter(b => b.kind === 'park').map(b => { const x = (b.minX + b.maxX) / 2, z = (b.minZ + b.maxZ) / 2; return { minX: x - 7.6, maxX: x + 7.6, minZ: z - 7.6, maxZ: z + 7.6 }; }));
    fill('#f1e6cd', city.lanes);
    fill('#8b7d6c', city.buildings);
    c.fillStyle = '#6b7f45';
    for (const t of city.trees) { c.beginPath(); c.arc((REACH - t.x) * k, (REACH - t.z) * k, 1.7 * k, 0, 7); c.fill(); }
    c.fillStyle = '#c08a24';
    for (const s of city.stalls) { c.beginPath(); c.arc((REACH - s.x) * k, (REACH - s.z) * k, 1.6 * k, 0, 7); c.fill(); }
  }

  private text(id: string, value: string) {
    if (this.shown.get(id) === value) return;
    this.shown.set(id, value);
    $(id).textContent = value;
  }

  update(run: Run, dt: number) {
    const { van, stop } = run;
    this.text('time', run.free ? (run.travelled / 1000).toFixed(1) : Math.ceil(run.timeLeft).toString());
    this.text('time-word', run.free ? 'km driven' : 'seconds');
    this.text('taka', `৳${run.taka}`);
    this.text('streak', run.streak > 1 ? `${run.streak} perfect in a row` : '');
    this.text('speed', `${Math.round(speedKmh(van))} km/h`);
    $('time').classList.toggle('low', !run.free && run.timeLeft < 10);
    [...$('crates').children].forEach((el, n) => el.classList.toggle('gone', n >= van.crates));
    this.text('cargo', `${van.crates} of ${CRATES} crates`);
    this.text('load', `${run.job.from ? run.job.from.load.en : 'mixed goods'}, ৳${run.job.price}`);
    const away = distance(van, stop);
    const turn = wrapAngle(Math.atan2(stop.x - van.x, stop.z - van.z) - van.heading);
    $('arrow').style.transform = `rotate(${-turn}rad)`;
    this.text('away', away < 8 ? 'Stop in the ring' : `${Math.round(away)} m`);
    if (this.noteTimer > 0 && (this.noteTimer -= dt) <= 0) $('note').classList.remove('on');
    if (this.newsTimer > 0 && !run.talk && (this.newsTimer -= dt) <= 0) $('news').classList.remove('on');
    // Drawing the map is slow on a phone, and there it is small.
    if (!PHONE || this.turns++ % 3 === 0) this.drawMap(run);
  }
  private turns = 0;

  /** The van stays in the middle and always points up. The city turns round it. */
  private drawMap({ van, stop, traffic, director }: Run) {
    const c = this.map, half = MAP / 2, k = MAP / VIEW, { heading } = van;
    c.fillStyle = '#6d655b'; c.fillRect(0, 0, MAP, MAP);
    c.save();
    c.translate(half, half + AHEAD); c.rotate(heading); c.scale(k, k); c.translate(van.x - REACH, van.z - REACH);
    c.drawImage(this.city, 0, 0, REACH * 2, REACH * 2);
    c.restore();
    /** Where something is on the turned map, seen from the van. */
    const at = (dx: number, dz: number): [number, number] => [(-dx * Math.cos(heading) + dz * Math.sin(heading)) * k, (-dx * Math.sin(heading) - dz * Math.cos(heading)) * k];
    // Other vehicles, small and quiet.
    c.fillStyle = '#55504a';
    for (const v of traffic.vehicles) {
      const dx = v.x - van.x, dz = v.z - van.z;
      if (Math.abs(dx) + Math.abs(dz) > VIEW) continue;
      const [vx, vy] = at(dx, dz), big = v.kind === 'bus' ? 3.4 : 2;
      c.beginPath(); c.arc(half + vx, half + AHEAD + vy, big, 0, 7); c.fill();
    }
    // A road that is full, and a wedding with its flowers.
    if (director.jam) {
      const [p, q] = roadEnds(director.jam).map(e => at(e.x - van.x, e.z - van.z));
      c.lineCap = 'round';
      for (const [color, wide] of [['#fff7e6', 10], ['#c5352a', 6]] as const) { c.strokeStyle = color; c.lineWidth = wide; c.beginPath(); c.moveTo(half + p[0], half + AHEAD + p[1]); c.lineTo(half + q[0], half + AHEAD + q[1]); c.stroke(); }
    }
    if (director.wedding) {
      const { groom } = director.wedding, [gx, gy] = at(groom.x - van.x, groom.z - van.z);
      c.fillStyle = '#e8a21c'; c.strokeStyle = '#241f1c'; c.lineWidth = 1.5;
      for (let n = 0; n < 5; n++) { const a = (n / 5) * 6.283; c.beginPath(); c.arc(half + gx + Math.sin(a) * 4.4, half + AHEAD + gy + Math.cos(a) * 4.4, 3.2, 0, 7); c.fill(); c.stroke(); }
      c.fillStyle = '#c5352a'; c.beginPath(); c.arc(half + gx, half + AHEAD + gy, 3, 0, 7); c.fill();
    }
    const rim = half - 13;
    let [sx, sy] = at(stop.x - van.x, stop.z - van.z);
    sy += AHEAD;
    const far = Math.hypot(sx, sy), away = far > rim;
    if (away) { sx *= rim / far; sy *= rim / far; }
    c.lineWidth = 2; c.lineJoin = 'round'; c.strokeStyle = '#fff7e6'; c.fillStyle = '#c5352a';
    c.save(); c.translate(half + sx, half + sy);
    c.beginPath();
    // Too far for the map: an arrow at the rim shows which way to go.
    if (away) { c.rotate(Math.atan2(sx, -sy)); c.moveTo(0, -10); c.lineTo(8, 6); c.lineTo(-8, 6); c.closePath(); } else c.arc(0, 0, 6.5, 0, 7);
    c.fill(); c.stroke(); c.restore();
    c.save(); c.translate(half, half + AHEAD);
    c.fillStyle = '#0e6a5b'; c.beginPath(); c.moveTo(0, -11); c.lineTo(7.5, 8); c.lineTo(0, 4); c.lineTo(-7.5, 8); c.closePath(); c.fill(); c.stroke(); c.restore();
    const [nx, ny] = at(0, 1), long = Math.hypot(nx, ny);
    c.font = '700 14px "Segoe UI", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = '#241f1c'; c.fillStyle = '#fff7e6';
    const px = half + (nx / long) * (half - 12), py = half + (ny / long) * (half - 12);
    c.strokeText('N', px, py); c.fillText('N', px, py);
  }

  /** What somebody says, for players who can't hear it or don't know Bangla. */
  caption(text: string, seconds: number) {
    $('caption').textContent = text;
    $('caption').classList.toggle('on', seconds > 0);
    clearTimeout(this.captionTimer);
    this.captionTimer = window.setTimeout(() => $('caption').classList.remove('on'), seconds * 1000);
  }
  private captionTimer = 0;

  note(text: string, seconds = 1.8) {
    $('note').textContent = text;
    $('note').classList.add('on');
    this.noteTimer = seconds;
  }

  /** A news flash, and under it what it means for the driver. */
  news(name: string, line: string, advice: string) {
    $('news-name').textContent = name; $('news-line').textContent = line; $('news-advice').textContent = advice;
    $('news').classList.add('on');
    this.newsTimer = 7;
  }
  hideNews() { this.newsTimer = 0; $('news').classList.remove('on'); }

  /** The newspaper after a run. Without `paper` the press is still running. */
  paper(words: { name: string; under: string; advert: string; wait: string }, paper: Paper | null, by = '', photo?: HTMLCanvasElement | null) {
    $('paper-name').textContent = words.name; $('paper-under').textContent = words.under; $('paper-ads').textContent = `${words.advert}:`;
    $('paper-headline').textContent = paper?.headline ?? words.wait;
    $('paper-story').textContent = paper?.story ?? ''; $('paper-advert').textContent = paper?.advert ?? ''; $('paper-by').textContent = by;
    document.querySelector('.paper')!.classList.toggle('wait', !paper);
    if (photo !== undefined) {
      const canvas = $<HTMLCanvasElement>('paper-photo');
      canvas.hidden = !photo;
      if (photo) canvas.getContext('2d')!.drawImage(photo, 0, 0, canvas.width, canvas.height);
    }
  }

  /** A quick jump in size for a number that just changed. */
  pop(id: 'taka' | 'time' | 'crates') { $(id).animate([{ transform: 'scale(1.4)' }, { transform: 'scale(1)' }], { duration: 280, easing: 'cubic-bezier(.34,1.56,.64,1)' }); }

  /** Shows a screen and puts the keyboard on its main button. */
  screen(name: 'title' | 'play' | 'pause' | 'over' | 'garage') {
    document.body.dataset.screen = name;
    if (name === 'play') (document.activeElement as HTMLElement | null)?.blur();
    else document.querySelector<HTMLElement>(`.${name} button`)?.focus({ preventScroll: true });
  }

  result(run: Run, best: number, isBest: boolean) {
    $('earned').textContent = `৳${run.taka}`;
    $('summary').textContent = `${run.delivered} ${run.delivered === 1 ? 'delivery' : 'deliveries'} in ${Math.round(run.elapsed)} seconds. ${run.free ? 'It is in your garage now.' : isBest ? 'That is your best run so far.' : `Your best is ৳${best}.`}`;
  }
}
