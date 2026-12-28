import { HALF, type City } from '../sim/city';
import { distance, wrapAngle } from '../sim/math';
import type { Run } from '../sim/run';
import { CRATES, speedKmh } from '../sim/van';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const MAP = 168;

/** Words, numbers and the small map on top of the picture. */
export class Hud {
  private city = document.createElement('canvas');
  private map = $<HTMLCanvasElement>('map').getContext('2d')!;
  private noteTimer = 0;
  private shown = new Map<string, string>();

  constructor() {
    const px = Math.min(2, devicePixelRatio);
    for (const c of [this.city, this.map.canvas]) c.width = c.height = MAP * px;
    this.map.scale(px, px);
  }

  drawCity(city: City) {
    const c = this.city.getContext('2d')!, k = this.city.width / (HALF * 2);
    c.fillStyle = '#d9ceb6'; c.fillRect(0, 0, this.city.width, this.city.height);
    // The map is turned so that forward at the start of a run is up.
    const rect = (b: { minX: number; maxX: number; minZ: number; maxZ: number }) => c.fillRect((HALF - b.maxX) * k, (HALF - b.maxZ) * k, (b.maxX - b.minX) * k, (b.maxZ - b.minZ) * k);
    for (const b of city.blocks) { c.fillStyle = b.kind === 'park' ? '#8f9a68' : '#8d8071'; rect(b); }
    c.fillStyle = '#d9ceb6';
    city.lanes.forEach(rect);
  }

  private text(id: string, value: string) {
    if (this.shown.get(id) === value) return;
    this.shown.set(id, value);
    $(id).textContent = value;
  }

  update(run: Run, dt: number) {
    const { van, stop } = run;
    this.text('time', Math.ceil(run.timeLeft).toString());
    this.text('taka', `৳${run.taka}`);
    this.text('streak', run.streak > 1 ? `${run.streak} perfect in a row` : '');
    this.text('speed', `${Math.round(speedKmh(van))} km/h`);
    $('time').classList.toggle('low', run.timeLeft < 10);
    [...$('crates').children].forEach((el, n) => el.classList.toggle('gone', n >= van.crates));
    this.text('cargo', `${van.crates} of ${CRATES} crates`);
    const away = distance(van, stop);
    const turn = wrapAngle(Math.atan2(stop.x - van.x, stop.z - van.z) - van.heading);
    $('arrow').style.transform = `rotate(${-turn}rad)`;
    this.text('away', away < 8 ? 'Stop in the ring' : `${Math.round(away)} m`);
    if (this.noteTimer > 0 && (this.noteTimer -= dt) <= 0) $('note').classList.remove('on');
    this.drawMap(run);
  }

  private drawMap({ van, stop }: Run) {
    const c = this.map, k = MAP / (HALF * 2);
    c.drawImage(this.city, 0, 0, MAP, MAP);
    const at = (p: { x: number; z: number }) => [(HALF - p.x) * k, (HALF - p.z) * k] as const;
    const [sx, sy] = at(stop);
    c.fillStyle = '#c5352a'; c.strokeStyle = '#fff7e6'; c.lineWidth = 2;
    c.beginPath(); c.arc(sx, sy, 5.5, 0, 7); c.fill(); c.stroke();
    const [x, y] = at(van);
    c.save(); c.translate(x, y); c.rotate(-van.heading);
    c.fillStyle = '#0e6a5b';
    c.beginPath(); c.moveTo(0, -8); c.lineTo(5.5, 6); c.lineTo(0, 3); c.lineTo(-5.5, 6); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }

  note(text: string) {
    $('note').textContent = text;
    $('note').classList.add('on');
    this.noteTimer = 1.8;
  }

  /** A quick jump in size for a number that just changed. */
  pop(id: 'taka' | 'time' | 'crates') { $(id).animate([{ transform: 'scale(1.4)' }, { transform: 'scale(1)' }], { duration: 280, easing: 'cubic-bezier(.34,1.56,.64,1)' }); }

  /** Shows a screen and puts the keyboard on its main button. */
  screen(name: 'title' | 'play' | 'pause' | 'over') {
    document.body.dataset.screen = name;
    if (name === 'play') (document.activeElement as HTMLElement | null)?.blur();
    else document.querySelector<HTMLElement>(`.${name} button`)?.focus({ preventScroll: true });
  }

  result(run: Run, best: number, isBest: boolean) {
    $('earned').textContent = `৳${run.taka}`;
    $('summary').textContent = `${run.delivered} ${run.delivered === 1 ? 'delivery' : 'deliveries'} in ${Math.round(run.elapsed)} seconds. ${isBest ? 'That is your best run so far.' : `Your best is ৳${best}.`}`;
  }
}
