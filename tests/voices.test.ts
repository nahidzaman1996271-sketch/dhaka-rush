// @ts-expect-error The project has no type definitions for Node, and only this check needs it.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LINES, MOMENTS, Mouth, type Moment } from '../src/audio/voices';

const two = () => 2;
describe('voices', () => {
  it('have a recording and the words of the script for every moment', () => {
    const script = readFileSync('voices/script.txt', 'utf8');
    for (const [file, { bn, en }] of Object.entries(LINES)) {
      expect(existsSync(`public/voices/${file}.mp3`)).toBe(true);
      expect(script).toMatch(new RegExp(`^${file}\\. .*${bn.replace(/[!?.]/g, '\\$&')}$`, 'm'));
      expect(en.length).toBeGreaterThan(5);
    }
    expect(Object.values(MOMENTS).flatMap(m => m.files).sort((a, b) => a - b)).toEqual(Object.keys(LINES).map(Number));
  });
  it('do not talk over each other, unless something more important happens', () => {
    const mouth = new Mouth(), say = (m: Moment, now: number) => mouth.pick(m, now, two);
    expect(say('knock', 0)).toBe(5);
    expect(say('horn', 1)).toBeNull();
    expect(say('busStands', 1)).toBeNull();
    expect(say('crateLost', 1)).toBe(4);
    // Small talk needs a quiet moment. A crash does not.
    expect(say('busStands', 6)).toBeNull();
    expect(say('busHit', 6)).toBe(48);
    expect(say('busStands', 15)).toBe(46);
  });
  it('wait before a moment speaks again, and forget that in a new run', () => {
    const mouth = new Mouth(), say = (now: number) => mouth.pick('horn', now, two);
    expect([say(0), say(10), say(30)]).toEqual([2, null, 2]);
    mouth.reset();
    expect(say(31)).toBe(2);
  });
  it('let the jokes take turns, and stay quiet if a recording is missing', () => {
    const mouth = new Mouth();
    expect([0, 20, 40, 60].map(t => mouth.pick('busHonk', t, two))).toEqual([42, 43, 44, 42]);
    expect(mouth.pick('busHit', 100, () => 0)).toBeNull();
    expect(mouth.pick('busHonk', 100, two)).toBe(43);
  });
});
