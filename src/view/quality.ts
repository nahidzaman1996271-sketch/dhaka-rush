import { PHONE } from '../device';

export interface Level { pixels: number; samples: number; shadows: boolean; film: boolean; /** The whole view: far haze, wide sharp shadows, detailed people. */ rich: boolean }

const COMPUTER: Level[] = [
  { pixels: 0.75, samples: 0, shadows: false, film: false, rich: true },
  { pixels: 0.8, samples: 2, shadows: true, film: true, rich: true },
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

const FRAMES = 150;

/** Finds the best picture a device can keep smooth. `next` takes the time of one frame and may answer with a new level. */
export class Pace {
  private frames = 0; private spent = 0; private previous = 0;
  private settled = false;
  /** The highest level worth trying. It drops when a level turns out too slow. */
  private top: number;

  constructor(public level: number, private highest: number, private climbs: boolean) { this.top = highest; }

  next(dt: number): number | null {
    if (this.settled || dt > 0.25) return null;
    this.spent += dt;
    if (++this.frames < FRAMES) return null;
    const average = this.spent / this.frames;
    this.frames = this.spent = 0;
    return this.climbs ? this.climb(average) : this.descend(average);
  }

  /** Computers start at the top and step down. If that doesn't help, the screen itself is slow, so the quality comes back. */
  private descend(average: number) {
    if (this.previous && average > this.previous * 0.9) { this.settled = true; return this.go(this.level + 1); }
    if (average < 1 / 40 || this.level === 0) { this.settled = true; return null; }
    this.previous = average;
    return this.go(this.level - 1);
  }

  /** Phones start in the middle and climb while it stays smooth. They get warm and slow later, so this never stops watching. */
  private climb(average: number) {
    if (average > 1 / 40 && this.level > 0) { this.top = this.level - 1; return this.go(this.level - 1); }
    if (average < 1 / 54 && this.level < this.top) return this.go(this.level + 1);
    return null;
  }

  private go(level: number) { return (this.level = Math.min(this.highest, level)); }
}
