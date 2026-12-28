import { clamp } from '../sim/math';
import type { Controls } from '../sim/van';

export type Key = 'steer' | 'go' | 'back' | 'slide' | 'horn';
export interface Box { left: number; right: number; top: number; bottom: number }
interface Finger { began: Key | null; x: number; y: number }

/** Fingers are wide, so a button also feels a touch just beside it. */
const REACH = 10;
const inside = (b: Box, x: number, y: number) => x > b.left - REACH && x < b.right + REACH && y > b.top - REACH && y < b.bottom + REACH;

/** What the fingers on the glass mean for the van. */
export function readFingers(fingers: Iterable<Finger>, boxes: Record<Key, Box>): Controls & { held: Set<Key> } {
  const held = new Set<Key>();
  let steer = 0;
  for (const f of fingers) {
    if (f.began === 'steer') {
      // Once it steers it keeps steering, also when the thumb slips off the bar.
      const { left, right } = boxes.steer, turn = ((left + right) / 2 - f.x) / ((right - left) * 0.34);
      held.add('steer');
      steer = Math.abs(turn) < 0.14 ? 0 : clamp(turn, -1, 1);
      continue;
    }
    // A thumb that slides from the pedal to another button keeps its foot down. That is how you drift.
    if (f.began === 'go') held.add('go');
    for (const key of ['go', 'back', 'slide', 'horn'] as const) if (inside(boxes[key], f.x, f.y)) held.add(key);
  }
  return { drive: (held.has('go') ? 1 : 0) - (held.has('back') ? 1 : 0), steer, brake: held.has('slide'), horn: held.has('horn'), held };
}

/** Steering bar and pedals on the glass. */
export class TouchPad {
  private fingers = new Map<number, Finger>();
  private keys: Record<Key, HTMLElement>;

  constructor() {
    const pad = document.getElementById('pad')!, key = (k: Key) => pad.querySelector<HTMLElement>(`[data-key=${k}]`)!;
    this.keys = { steer: key('steer'), go: key('go'), back: key('back'), slide: key('slide'), horn: key('horn') };
    pad.addEventListener('pointerdown', e => {
      const began = (e.target as HTMLElement).closest<HTMLElement>('[data-key]')?.dataset.key as Key | undefined;
      this.fingers.set(e.pointerId, { began: began ?? null, x: e.clientX, y: e.clientY });
      e.preventDefault();
    });
    addEventListener('pointermove', e => { const f = this.fingers.get(e.pointerId); if (f) { f.x = e.clientX; f.y = e.clientY; } });
    for (const end of ['pointerup', 'pointercancel'] as const) addEventListener(end, e => this.fingers.delete(e.pointerId));
    addEventListener('blur', () => this.fingers.clear());
    // A long press must not open the phone's own menu.
    pad.addEventListener('contextmenu', e => e.preventDefault());
    // The buttons appear with the first touch and go away when somebody uses a keyboard.
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') document.body.toggleAttribute('data-touch', true); }, true);
  }

  read(): Controls {
    const box = (k: Key) => this.keys[k].getBoundingClientRect();
    const { held, ...controls } = readFingers(this.fingers.values(), this.fingers.size ? { steer: box('steer'), go: box('go'), back: box('back'), slide: box('slide'), horn: box('horn') } : NOWHERE);
    for (const k in this.keys) this.keys[k as Key].classList.toggle('on', held.has(k as Key));
    this.keys.steer.style.setProperty('--turn', String(-controls.steer));
    return controls;
  }
}

const NONE: Box = { left: 0, right: 0, top: 0, bottom: 0 };
const NOWHERE: Record<Key, Box> = { steer: NONE, go: NONE, back: NONE, slide: NONE, horn: NONE };
