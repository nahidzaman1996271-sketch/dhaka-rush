import { buy, EFFECT, PARTS, priceOf, readGarage, TOP_LEVEL, type Garage, type Part } from '../sim/upgrades';

const KEY = 'dhaka-rush-garage';
export function loadGarage(): Garage { try { return readGarage(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return readGarage(null); } }
export function saveGarage(garage: Garage) { try { localStorage.setItem(KEY, JSON.stringify(garage)); } catch { /* private window: it lasts until the page closes */ } }

const percent = (list: readonly number[], n: number) => Math.round((list[n] - list[0]) * 100);
/** One number, or the step from this level to the next. */
const step = (n: number, best: boolean, say: (n: number) => string) => (best ? say(n) : `${say(n)} → ${say(n + 1)}`);
/** What a level does, in numbers that come straight from the rules. */
const PARTS_TEXT: Record<Part, { name: string; about: string; effect: (n: number, best: boolean) => string }> = {
  tyres: { name: 'Tyres', about: 'Hold the road in the rain. Kerbs shake the load less.', effect: (n, best) => `${step(n, best, n => `${Math.round(EFFECT.wetGrip[n] * 100)}%`)} grip on a wet road` },
  motor: { name: 'Motor', about: 'Pulls harder and drives faster.', effect: (n, best) => `${step(n, best, n => `+${percent(EFFECT.pull, n)}%`)} pull, ${step(n, best, n => `+${percent(EFFECT.speed, n)}%`)} speed` },
  ropes: { name: 'Crate ropes', about: 'Tie the load down for wild corners.', effect: (n, best) => `${step(n, best, n => `+${percent(EFFECT.hold, n)}%`)} swing before a crate falls` },
};

/** The shop. It shows the three parts and tells the game when one is bought. */
export class GaragePanel {
  private rows = new Map<Part, { level: HTMLElement; now: HTMLElement; button: HTMLButtonElement }>();

  constructor(private get: () => Garage, private bought: (garage: Garage, part: Part) => void) {
    const list = document.getElementById('parts')!;
    for (const part of PARTS) {
      const row = document.createElement('li'), { name, about } = PARTS_TEXT[part];
      row.innerHTML = '<div><b></b><span class="level" role="img"></span><p></p><p class="now"></p></div><button></button>';
      row.querySelector('b')!.textContent = name;
      row.querySelector('p')!.textContent = about;
      const level = row.querySelector<HTMLElement>('.level')!, button = row.querySelector('button')!;
      for (let n = 0; n < TOP_LEVEL; n++) level.append(document.createElement('i'));
      button.onclick = () => { const next = buy(this.get(), part); if (next) this.bought(next, part); this.draw(); };
      this.rows.set(part, { level, now: row.querySelector<HTMLElement>('.now')!, button });
      list.append(row);
    }
  }

  draw() {
    const garage = this.get();
    document.getElementById('wallet')!.textContent = `৳${garage.taka}`;
    for (const [part, { level, now, button }] of this.rows) {
      const n = garage.parts[part], price = priceOf(garage, part), { name, effect } = PARTS_TEXT[part], short = price === null ? 0 : price - garage.taka;
      [...level.children].forEach((dot, i) => dot.classList.toggle('on', i < n));
      level.setAttribute('aria-label', `Level ${n} of ${TOP_LEVEL}`);
      now.textContent = effect(n, price === null);
      button.textContent = price === null ? 'Best there is' : short > 0 ? `৳${price}, need ৳${short} more` : `Buy, ৳${price}`;
      button.setAttribute('aria-label', `${name}: ${button.textContent}`);
      // Not `disabled`, or the keyboard would lose its place after a purchase.
      button.setAttribute('aria-disabled', String(price === null || short > 0));
    }
  }
}
