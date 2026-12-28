import type { Language } from './talk/customers';

const KEY = 'dhaka-rush-settings';

/** 'changing' goes from day to night and back, a few minutes each way. */
export type Sky = 'day' | 'night' | 'changing';
export interface Settings { sound: boolean; music: boolean; voices: boolean; calm: boolean; sky: Sky; language: Language }

/** `language` is what customers speak. `calm` turns off camera shake, freeze frames and speed blur. It starts on if the computer asks for less motion. */
export function loadSettings(): Settings {
  const first: Settings = { sound: true, music: true, voices: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, sky: 'changing', language: 'en' };
  try { return { ...first, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return first; }
}

export function saveSettings(settings: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private window: settings last until it closes */ }
}
