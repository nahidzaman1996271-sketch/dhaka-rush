// @ts-expect-error The project has no type definitions for Node, and only this check needs it.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Mouth, SHOUTS } from '../src/audio/voices';

describe('the driver\'s voice', () => {
  it('has a recording and the words of the script for every moment', () => {
    const script = readFileSync('voices/script.txt', 'utf8');
    for (const { file, bn, en } of Object.values(SHOUTS)) {
      expect(existsSync(`public/voices/${file}.mp3`)).toBe(true);
      expect(script).toMatch(new RegExp(`^${file}\\. .*${bn.replace(/[!?.]/g, '\\$&')}$`, 'm'));
      expect(en.length).toBeGreaterThan(5);
    }
  });
  it('does not talk over itself, unless something more important happens', () => {
    const mouth = new Mouth();
    expect(mouth.may('knock', 0, 2)).toBe(true);
    expect(mouth.may('horn', 1, 2)).toBe(false);
    expect(mouth.may('rain', 1, 2)).toBe(false);
    expect(mouth.may('crateLost', 1, 2)).toBe(true);
  });
  it('waits before it repeats a joke, and forgets that in a new run', () => {
    const mouth = new Mouth();
    expect(mouth.may('horn', 0, 2)).toBe(true);
    expect(mouth.may('horn', 10, 2)).toBe(false);
    expect(mouth.may('horn', 30, 2)).toBe(true);
    mouth.reset();
    expect(mouth.may('horn', 31, 2)).toBe(true);
  });
});
