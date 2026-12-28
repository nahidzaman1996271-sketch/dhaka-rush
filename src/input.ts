import type { Controls } from './sim/van';
import { TouchPad } from './ui/touchPad';

const KEYS: Record<string, string> = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'brake', KeyH: 'horn' };

/** Buttons of a game controller that act once: menu, and the four quick answers. */
const PAD = [[9, 'Escape'], [0, 'Digit1'], [2, 'Digit2'], [3, 'Digit3'], [1, 'Digit4']] as const;

/** Keyboard, game controller and touch screen, turned into the same controls the robot uses. */
export class Input {
  private down = new Set<string>();
  private pad = new Set<number>();
  private touch = new TouchPad();

  constructor(private press: (code: string) => void) {
    addEventListener('keydown', e => {
      if (KEYS[e.code] && document.activeElement === document.body) { this.down.add(KEYS[e.code]); e.preventDefault(); document.body.toggleAttribute('data-touch', false); }
      // Letters typed into a text box are words, not commands.
      if (!e.repeat && !(e.target instanceof HTMLInputElement && e.target.type === 'text')) this.press(e.code);
    });
    addEventListener('keyup', e => this.down.delete(KEYS[e.code]));
    addEventListener('blur', () => this.down.clear());
  }

  read(): Controls {
    const on = (k: string) => (this.down.has(k) ? 1 : 0);
    const c = { drive: on('up') - on('down'), steer: on('left') - on('right'), brake: !!on('brake'), horn: !!on('horn') };
    const { drive, steer, brake, horn } = this.touch.read();
    c.drive ||= drive; c.steer ||= steer; c.brake ||= brake; c.horn ||= horn;
    const pad = navigator.getGamepads?.().find(p => p?.mapping === 'standard');
    if (pad) {
      for (const [button, code] of PAD) {
        const down = !!pad.buttons[button]?.pressed;
        if (down && !this.pad.has(button)) this.press(code);
        if (down) this.pad.add(button); else this.pad.delete(button);
      }
      const stick = pad.axes[0] ?? 0, gas = (pad.buttons[7]?.value ?? 0) - (pad.buttons[6]?.value ?? 0);
      if (Math.abs(stick) > 0.14) c.steer = -stick * Math.abs(stick);
      if (Math.abs(gas) > 0.05) c.drive = gas;
      c.brake ||= !!pad.buttons[0]?.pressed;
      c.horn ||= !!pad.buttons[2]?.pressed;
    }
    return c;
  }
}
