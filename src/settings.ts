const KEY = 'dhaka-rush-settings';

export interface Settings { sound: boolean; music: boolean; calm: boolean }

/** `calm` turns off camera shake, freeze frames and speed blur. It starts on if the computer asks for less motion. */
export function loadSettings(): Settings {
  const first: Settings = { sound: true, music: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches };
  try { return { ...first, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return first; }
}

export function saveSettings(settings: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private window: settings last until it closes */ }
}
