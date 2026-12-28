import { describe, expect, it } from 'vitest';
import { readFingers, type Box, type Key } from '../src/ui/touchPad';

const at = (left: number, top: number, wide: number, high = wide): Box => ({ left, top, right: left + wide, bottom: top + high });
const boxes: Record<Key, Box> = { steer: at(20, 280, 220, 90), go: at(740, 280, 90), back: at(640, 190, 70), slide: at(640, 290, 76), horn: at(750, 190, 70) };
const on = (began: Key | null, x: number, y: number) => ({ began, x, y });

describe('touch controls', () => {
  it('steers left and right like the keyboard: left is plus', () => {
    expect(readFingers([on('steer', 30, 320)], boxes).steer).toBe(1);
    expect(readFingers([on('steer', 230, 320)], boxes).steer).toBe(-1);
    expect(readFingers([on('steer', 133, 320)], boxes).steer).toBe(0);
    const half = readFingers([on('steer', 95, 320)], boxes).steer;
    expect(half).toBeGreaterThan(0.3); expect(half).toBeLessThan(0.7);
  });
  it('drives and steers at the same time with two thumbs', () => {
    const c = readFingers([on('steer', 30, 320), on('go', 780, 320)], boxes);
    expect([c.steer, c.drive, c.brake, c.horn]).toEqual([1, 1, false, false]);
  });
  it('keeps driving while the thumb slides over to Slide or Horn', () => {
    const drift = readFingers([on('go', 670, 330)], boxes), horn = readFingers([on('go', 780, 220)], boxes);
    expect([drift.drive, drift.brake]).toEqual([1, true]);
    expect([horn.drive, horn.horn]).toEqual([1, true]);
  });
  it('does nothing without fingers, and reverses with Back', () => {
    expect(readFingers([], boxes)).toMatchObject({ drive: 0, steer: 0, brake: false, horn: false });
    expect(readFingers([on('back', 670, 220)], boxes).drive).toBe(-1);
  });
});
