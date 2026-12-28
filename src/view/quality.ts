import { PHONE } from '../device';

export interface Level { pixels: number; samples: number; shadows: boolean; film: boolean; /** The whole view: far haze, wide sharp shadows, detailed people. */ rich: boolean }

const COMPUTER: Level[] = [
  { pixels: 0.75, samples: 0, shadows: false, film: false, rich: false },
  { pixels: 0.8, samples: 0, shadows: true, film: true, rich: false },
  { pixels: 1, samples: 0, shadows: true, film: true, rich: false },
  { pixels: 1, samples: 2, shadows: true, film: true, rich: true },
  { pixels: 1.5, samples: 4, shadows: true, film: true, rich: true },
];
const HAND: Level[] = [
  { pixels: 1, samples: 0, shadows: false, film: false, rich: false },
  { pixels: 1, samples: 0, shadows: true, film: false, rich: false },
  { pixels: 1.25, samples: 2, shadows: true, film: true, rich: false },
  { pixels: 1.6, samples: 2, shadows: true, film: true, rich: false },
  { pixels: 1.75, samples: 4, shadows: true, film: true, rich: true },
  { pixels: 2.25, samples: 4, shadows: true, film: true, rich: true },
];
/** From lowest to highest. */
export const LEVELS = PHONE ? HAND : COMPUTER;

/** What the level now in use means for things outside the renderer. */
export const detail = { rich: !PHONE };

/** Phones, and laptops without a graphics card, start in the middle. Only a real graphics card starts at the top. */
export function firstLevel(chip: string, phone = PHONE): number {
  return !phone && /nvidia|geforce|radeon (rx|pro)|\barc\b|apple m\d/i.test(chip) ? COMPUTER.length - 1 : 2;
}

/** How long to look before deciding, and how long to wait after a change, in seconds. */
const LOOK = 2, REST = 0.6;
/** Slower than this is too slow, and faster than this leaves room for more. In seconds per frame. */
const SLOW = 1 / 45, QUICK = 1 / 54;

/** Finds the best picture a device can keep smooth, and never stops watching. `next` takes the time of one frame and may answer with a new level. */
export class Pace {
  private times: number[] = []; private spent = 0; private rest = REST;
  /** The highest level worth trying. It drops when a level turns out too slow. */
  private top: number;
  /** Where the way down began, and whether the screen itself turned out to be slow. */
  private from: number | null = null; private capped = false;

  constructor(public level: number, highest: number) { this.top = highest; }

  next(dt: number): number | null {
    // A very long frame is a page that was loading or hidden.
    if (this.capped || dt > 0.25) return null;
    if (this.rest > 0) { this.rest -= dt; return null; }
    this.times.push(dt); this.spent += dt;
    if (this.spent < LOOK) return null;
    // One hiccup says nothing about the picture, so the slowest tenth doesn't count.
    const kept = this.times.sort((a, b) => a - b).slice(0, Math.ceil(this.times.length * 0.9)), usual = kept.reduce((a, b) => a + b) / kept.length;
    this.times = []; this.spent = 0;
    if (usual > SLOW) return this.down(usual);
    this.from = null;
    return usual < QUICK && this.level < this.top ? this.go(this.level + 1) : null;
  }

  private down(usual: number) {
    if (this.level > 0) {
      this.from ??= this.level;
      this.top = this.level - 1;
      return this.go(this.level - 1);
    }
    // Steady 30 with the lightest picture: the screen or a battery saver allows no more, so the good picture comes back.
    if (this.from === null || Math.abs(usual - 1 / 30) > 0.0015) return null;
    this.capped = true;
    return this.go(this.from);
  }

  private go(level: number) { this.rest = REST; return (this.level = level); }
}
