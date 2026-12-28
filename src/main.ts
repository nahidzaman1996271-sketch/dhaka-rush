import './style.css';
import { Sound } from './audio/sound';
import { Input } from './input';
import { makeCity } from './sim/city';
import { lerp, wrapAngle } from './sim/math';
import { Robot } from './sim/robot';
import { Run, STEP, type GameEvent } from './sim/run';
import { FEEL, IDLE } from './sim/van';
import { Hud } from './ui/hud';
import { ChaseCamera } from './view/chase';
import { makeCityView } from './view/cityView';
import { Dust, PropsView, StopView } from './view/effects';
import { Stage } from './view/stage';
import { VanView } from './view/vanView';

const CITY = 11;
const BEST = 'dhaka-rush-best';

class Game {
  private stage = new Stage(document.querySelector('canvas#view')!);
  private hud = new Hud();
  private sound = new Sound();
  private input = new Input(code => this.press(code));
  private city = makeCity(CITY);
  private vanView = new VanView();
  private stopView = new StopView();
  private dust = new Dust();
  private propsView!: PropsView;
  private chase!: ChaseCamera;
  private run!: Run;
  private robot: Robot | null = null;
  private state: 'title' | 'play' | 'over' = 'title';
  private before = { x: 0, z: 0, heading: 0 };
  private spare = 0;
  private time = 0;
  private last = performance.now();
  private overAt = 0;

  constructor() {
    this.stage.scene.add(makeCityView(this.city), this.vanView.root, this.stopView.root, this.dust.mesh);
    this.hud.drawCity(this.city);
    this.begin();
    this.robot = new Robot(0.6);
    this.hud.screen('title');
    document.getElementById('start')!.onclick = document.getElementById('again')!.onclick = () => this.play();
    requestAnimationFrame(now => this.frame(now));
  }

  private begin() {
    this.run = new Run(1 + Math.floor(Math.random() * 1e6), this.city);
    this.robot = null;
    if (this.propsView) this.stage.scene.remove(this.propsView.root);
    this.propsView = new PropsView(this.run.props);
    this.stage.scene.add(this.propsView.root);
    this.stopView.move(this.run.stop);
    this.chase = new ChaseCamera(this.stage.camera, this.run.van.heading);
    this.before = { ...this.run.van };
  }

  private play() {
    this.sound.start();
    this.begin();
    this.state = 'play';
    this.hud.screen('play');
    this.hud.note('Take the crates to the yellow light');
  }

  private press(code: string) {
    if (code === 'KeyM') this.hud.note(this.sound.toggle() ? 'Sound off' : 'Sound on');
    if (code === 'KeyR' && this.state === 'play') this.play();
    if ((code === 'Enter' || code === 'Space') && this.state !== 'play' && this.time - this.overAt > 0.8) this.play();
  }

  /** The rules run in equal steps. The picture fills in between them, whatever the screen's speed. */
  private frame(now: number) {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.stage.watch((now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    this.spare += dt;
    let controls = this.state === 'play' ? this.input.read() : IDLE;
    while (this.spare >= STEP) {
      if (this.robot) controls = this.robot.drive(this.run);
      this.before = { x: this.run.van.x, z: this.run.van.z, heading: this.run.van.heading };
      for (const e of this.run.step(controls)) this.react(e);
      this.spare -= STEP;
    }
    const { van } = this.run, t = this.spare / STEP;
    const x = lerp(this.before.x, van.x, t), z = lerp(this.before.z, van.z, t);
    const heading = this.before.heading + wrapAngle(van.heading - this.before.heading) * t;
    this.vanView.update(van, x, z, heading, this.time, dt);
    this.stopView.update(this.time);
    this.propsView.update();
    if (Math.abs(van.sliding) > 1.6) for (const side of [-0.7, 0.7]) this.dust.puff(x - Math.sin(heading) + Math.cos(heading) * side, z - Math.cos(heading) - Math.sin(heading) * side, 0.24);
    if (Math.abs(van.forward) > 7 && Math.random() < dt * 22) this.dust.puff(x - Math.sin(heading) * 1.6 + (Math.random() - 0.5) * 1.4, z - Math.cos(heading) * 1.6, 0.2);
    this.dust.update(dt, this.stage.camera.quaternion);
    this.chase.update(van, x, z, heading, this.city.solids, this.time, dt);
    this.sound.update(van, controls.drive, controls.horn, this.state === 'play');
    this.hud.update(this.run, dt);
    this.stage.render(x, z, Math.min(1, Math.abs(van.forward) / FEEL.topSpeed), this.time);
    requestAnimationFrame(next => this.frame(next));
  }

  private react(e: GameEvent) {
    const live = this.state === 'play', { van } = this.run;
    if (e.type === 'delivered') this.stopView.move(this.run.stop);
    if (e.type === 'over' && !live) { this.begin(); this.robot = new Robot(0.6); return; }
    if (e.type === 'hit') { this.chase.bump(e.force); for (let n = 0; n < 5; n++) this.dust.puff(van.x + Math.sin(van.heading) * 1.4, van.z + Math.cos(van.heading) * 1.4, 0.35); }
    if (!live) return;
    if (e.type === 'hit') this.sound.hit(e.force);
    if (e.type === 'smash') this.sound.smash();
    if (e.type === 'crateLost') { this.sound.crateLost(); this.hud.note(e.left ? 'A crate fell off!' : 'No crates left. Get to the next stop to load more'); }
    if (e.type === 'delivered') { this.sound.delivered(e.crates); this.hud.note(e.crates ? `+৳${e.taka}   +${e.seconds} s` : `Nothing left to deliver   +${e.seconds} s`); }
    if (e.type === 'over') this.finish();
  }

  private finish() {
    this.state = 'over';
    this.overAt = this.time;
    this.sound.over();
    let best = 0;
    try { best = Number(localStorage.getItem(BEST)) || 0; } catch { /* private window: no saved best */ }
    const isBest = this.run.taka > best;
    if (isBest) try { localStorage.setItem(BEST, String(this.run.taka)); } catch { /* same */ }
    this.hud.result(this.run, Math.max(best, this.run.taka), isBest);
    this.hud.screen('over');
  }
}

const game = new Game();
if (import.meta.env.DEV) Object.assign(window, { game, Robot });
