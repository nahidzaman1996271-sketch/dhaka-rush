import type { Controls } from './sim/van';

const KEYS: Record<string, string> = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'brake', KeyH: 'horn' };

/** Keyboard and game controller, turned into the same controls the robot uses. */
export class Input {
  private down = new Set<string>();
  private padStart = false;

  constructor(private press: (code: string) => void) {
    addEventListener('keydown', e => {
      if (KEYS[e.code] && document.activeElement === document.body) { this.down.add(KEYS[e.code]); e.preventDefault(); }
      if (!e.repeat) this.press(e.code);
    });
    addEventListener('keyup', e => this.down.delete(KEYS[e.code]));
    addEventListener('blur', () => this.down.clear());
  }

  read(): Controls {
    const on = (k: string) => (this.down.has(k) ? 1 : 0);
    const c = { drive: on('up') - on('down'), steer: on('left') - on('right'), brake: !!on('brake'), horn: !!on('horn') };
    const pad = navigator.getGamepads?.().find(p => p?.mapping === 'standard');
    if (pad) {
      if (pad.buttons[9]?.pressed && !this.padStart) this.press('Escape');
      this.padStart = !!pad.buttons[9]?.pressed;
      const stick = pad.axes[0] ?? 0, gas = (pad.buttons[7]?.value ?? 0) - (pad.buttons[6]?.value ?? 0);
      if (Math.abs(stick) > 0.14) c.steer = -stick * Math.abs(stick);
      if (Math.abs(gas) > 0.05) c.drive = gas;
      c.brake ||= !!pad.buttons[0]?.pressed;
      c.horn ||= !!pad.buttons[2]?.pressed;
    }
    return c;
  }
}
