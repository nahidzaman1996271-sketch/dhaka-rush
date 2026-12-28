/** A phone or tablet: the main way to point at things is a finger. */
export const PHONE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/** Fills the whole screen and turns it sideways, where the phone allows it. An iPhone does neither, and the game works anyway. */
export async function fillScreen() {
  if (!PHONE || document.fullscreenElement) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as ScreenOrientation & { lock(to: string): Promise<void> }).lock('landscape');
  } catch { /* not allowed here */ }
}
