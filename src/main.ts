import './style.css';
import { InstancedMesh, type Object3D } from 'three';
import { Sound } from './audio/sound';
import { Input } from './input';
import { loadSettings, saveSettings, type Settings } from './settings';
import { makeCity } from './sim/city';
import { lerp, wrapAngle } from './sim/math';
import { Robot } from './sim/robot';
import { Run, STEP, type GameEvent } from './sim/run';
import { FEEL, IDLE } from './sim/van';
import type { Language } from './talk/customers';
import { Hud } from './ui/hud';
import { TalkPanel } from './ui/talkPanel';
import { Birds } from './view/birds';
import { ChaseCamera } from './view/chase';
import { makeCityView } from './view/cityView';
import { Dust, PropsView, StopView } from './view/effects';
import { Crowd } from './view/people/crowd';
import { makeHeadlight, setLamps } from './view/night';
import { loadPeople } from './view/people/model';
import { madeMoves } from './view/people/poses';
import { Stage } from './view/stage';
import { StallsView } from './view/stalls';
import { VanView } from './view/vanView';
import { VehiclesView } from './view/vehicles';

const CITY = 11;
const BEST = 'dhaka-rush-best';
/** Seconds for one day and one night. */
const DAY = 200;

class Game {
  private stage = new Stage(document.querySelector('canvas#view')!);
  private hud = new Hud();
  private sound = new Sound();
  private input = new Input(code => this.press(code));
  private city = makeCity(CITY);
  private stalls = new StallsView(this.city);
  private birds = new Birds(this.city);
  private vanView = new VanView();
  private headlight = makeHeadlight();
  private stopView = new StopView();
  private dust = new Dust();
  private propsView!: PropsView;
  private chase!: ChaseCamera;
  private run!: Run;
  private robot: Robot | null = null;
  private peopleView!: Crowd;
  private vehicles!: VehiclesView;
  private settings = loadSettings();
  private panel = new TalkPanel({
    spoke: (who, line, outcome) => {
      this.sound.talk(who.voice, line.length);
      const { talker } = this.stopView;
      if (talker) talker.clip = outcome === 'last' || outcome === 'bye' ? 'angry' : outcome === 'deal' ? 'cheer' : outcome === 'hello' ? 'wave' : 'idle';
      if (talker?.clip === 'wave') setTimeout(() => { if (talker.clip === 'wave') talker.clip = 'idle'; }, 2200);
    },
    done: (outcome, line) => {
      const { price } = this.run.job;
      if (outcome === 'deal') this.sound.delivered(1, 0); else this.sound.crateLost();
      this.hud.note(outcome === 'deal' ? `“${line}”\nThis load pays ৳${price}` : `“${line}”\nYou find mixed goods for ৳${price}`, 3.2);
    },
    language: language => this.setLanguage(language),
  }, this.settings.language);
  private state: 'title' | 'play' | 'pause' | 'over' = 'title';
  /** A heavy crash stops the action for a moment. The camera and the menus keep going. */
  private frozenUntil = 0;
  private lastShout = 0;
  private before = { x: 0, z: 0, heading: 0 };
  private spare = 0;
  private time = 0;
  private last = performance.now();
  private overAt = 0;

  constructor() {
    this.stage.scene.add(makeCityView(this.city), this.vanView.root, this.stopView.root, this.stalls.root, this.dust.mesh, this.birds.root);
    this.vanView.root.add(this.headlight, this.headlight.target);
    this.hud.drawCity(this.city);
    this.begin();
    this.robot = new Robot(0.6);
    this.hud.screen('title');
    const press = (id: string, act: () => void) => { document.getElementById(id)!.onclick = act; };
    press('start', () => this.play());
    press('free', () => this.play(true));
    for (const id of ['again', 'restart']) press(id, () => this.play(this.run.free));
    press('menu', () => this.menu());
    const sky = document.getElementById('set-sky') as HTMLSelectElement;
    sky.onchange = () => { this.settings.sky = sky.value as Settings['sky']; saveSettings(this.settings); };
    const language = document.getElementById('set-language') as HTMLSelectElement;
    language.onchange = () => this.setLanguage(language.value as Language);
    document.getElementById('resume')!.onclick = () => this.pause(false);
    for (const name of ['sound', 'music', 'calm'] as const) {
      const box = document.getElementById(`set-${name}`) as HTMLInputElement;
      box.onchange = () => { this.settings[name] = box.checked; saveSettings(this.settings); this.applySettings(); };
    }
    addEventListener('visibilitychange', () => { if (document.hidden) this.pause(true); });
    this.applySettings();
    requestAnimationFrame(now => this.frame(now));
  }

  private setLanguage(language: Language) {
    this.settings.language = language;
    saveSettings(this.settings);
    this.applySettings();
    this.panel.speak(language);
  }

  private begin(free = false) {
    this.panel.close();
    this.run = new Run(1 + Math.floor(Math.random() * 1e6), this.city, free);
    this.robot = null;
    if (this.propsView) for (const old of [this.propsView.root, this.peopleView.root, this.vehicles.root]) this.stage.scene.remove(old);
    if (this.propsView) { release(this.propsView.root); release(this.vehicles.root); this.peopleView.dispose(); }
    this.propsView = new PropsView(this.run.props);
    this.peopleView = new Crowd(this.run.walkers);
    this.vehicles = new VehiclesView(this.run);
    this.stage.scene.add(this.propsView.root, this.peopleView.root, this.vehicles.root);
    this.stopView.move(this.run.stop, this.run.waiting.person);
    this.chase = new ChaseCamera(this.stage.camera, this.run.van.heading);
    this.chase.calm = this.settings.calm;
    this.frozenUntil = 0;
    this.before = { ...this.run.van };
  }

  private applySettings() {
    const { sound, music, calm, sky } = this.settings;
    for (const name of ['sound', 'music', 'calm'] as const) (document.getElementById(`set-${name}`) as HTMLInputElement).checked = this.settings[name];
    (document.getElementById('set-sky') as HTMLSelectElement).value = sky;
    (document.getElementById('set-language') as HTMLSelectElement).value = this.settings.language;
    this.sound.set(sound, music);
    this.stage.calm = this.chase.calm = calm;
  }

  /** Slides towards the wanted sky, so the lamps come on one evening and not in one frame. */
  private turnSky(dt: number) {
    const { sky } = this.settings, part = (this.time % DAY) / DAY;
    // Day, sunset, night, sunrise.
    const wanted = sky === 'day' ? 0 : sky === 'night' ? 1 : part < 0.4 ? 0 : part < 0.5 ? (part - 0.4) * 10 : part < 0.9 ? 1 : (1 - part) * 10;
    const now = this.stage.night, step = dt / 2.5;
    if (now === wanted) return;
    const night = Math.abs(wanted - now) < step ? wanted : now + Math.sign(wanted - now) * step;
    this.stage.setNight(night);
    this.dust.setNight(night);
    setLamps(night, this.headlight);
  }

  private pause(on: boolean) {
    if (this.state !== (on ? 'play' : 'pause')) return;
    this.state = on ? 'pause' : 'play';
    if (on) this.sound.pause(); else this.sound.resume();
    this.hud.screen(this.state);
  }

  /** Back to the first screen, where the robot drives. */
  private menu() {
    this.sound.resume();
    this.begin();
    this.robot = new Robot(0.6);
    this.state = 'title';
    this.hud.screen('title');
  }

  private play(free = false) {
    this.sound.start();
    this.begin(free);
    this.state = 'play';
    this.hud.screen('play');
    this.hud.note(free ? 'Drive wherever you like' : 'Take the crates to the yellow light');
  }

  private press(code: string) {
    if (this.state === 'play' && this.panel.press(code)) return;
    if (code === 'KeyM') { this.settings.sound = !this.settings.sound; saveSettings(this.settings); this.applySettings(); this.hud.note(this.settings.sound ? 'Sound on' : 'Sound off'); }
    if (code === 'KeyN' && this.state !== 'pause') { this.settings.sky = this.stage.night > 0.5 ? 'day' : 'night'; saveSettings(this.settings); this.applySettings(); this.hud.note(this.settings.sky === 'day' ? 'Day' : 'Night'); }
    if (code === 'KeyR' && this.state === 'play') this.play(this.run.free);
    if (code === 'Escape' || code === 'KeyP') this.pause(this.state === 'play');
    if (code === 'Enter' && document.activeElement === document.body && (this.state === 'title' || (this.state === 'over' && this.time - this.overAt > 0.8))) this.play();
  }

  /** The rules run in equal steps. The picture fills in between them, whatever the screen's speed. */
  private frame(now: number) {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.stage.watch((now - this.last) / 1000);
    this.last = now;
    if (this.state === 'pause') { requestAnimationFrame(next => this.frame(next)); return; }
    this.time += dt;
    this.turnSky(dt);
    if (now >= this.frozenUntil) this.spare += dt;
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
    this.propsView.update(this.stage.camera);
    this.stalls.update(this.run, this.stage.camera);
    this.peopleView.update(this.run.walkers, this.stopView.customers, this.stage.camera, dt);
    const birds = this.birds.update(this.run, this.stage.camera, controls.horn && !this.run.talk, this.stage.night, dt);
    if (this.state === 'play' && birds.up) this.sound.flap(birds.up);
    if (this.state === 'play' && birds.caw) this.sound.caw(Math.hypot(birds.caw.x - this.run.van.x, birds.caw.z - this.run.van.z));
    this.vehicles.update(this.run, this.stage.camera, n => {
      const w = this.run.police[n];
      return w.fall === 'no' || w.fall === 'angry' ? { x: w.x + Math.sin(w.heading) * 0.015, y: this.peopleView.headTop(w), z: w.z + Math.cos(w.heading) * 0.015, turn: w.heading } : null;
    });
    if (Math.abs(van.sliding) > 1.6) for (const side of [-0.7, 0.7]) this.dust.puff(x - Math.sin(heading) + Math.cos(heading) * side, z - Math.cos(heading) - Math.sin(heading) * side, 0.24);
    if (Math.abs(van.forward) > 7 && Math.random() < dt * 22) this.dust.puff(x - Math.sin(heading) * 1.6 + (Math.random() - 0.5) * 1.4, z - Math.cos(heading) * 1.6, 0.2);
    this.dust.update(dt, this.stage.camera.quaternion);
    this.chase.update(van, x, z, heading, this.city.solids, this.time, dt, this.state === 'play' && !!this.run.talk);
    this.sound.update(van, this.run.talk ? 0 : controls.drive, controls.horn, this.state === 'play', !this.run.talk && this.run.timeLeft < 10, dt);
    this.hud.update(this.run, dt);
    this.stage.render(x, z, Math.min(1, Math.abs(van.forward) / FEEL.topSpeed), this.time);
    requestAnimationFrame(next => this.frame(next));
  }

  private react(e: GameEvent) {
    const live = this.state === 'play', { van } = this.run;
    if (e.type === 'delivered') this.stopView.move(this.run.stop, this.run.waiting.person, true);
    if (e.type === 'cart') {
      this.crash(Math.max(2, e.force * 0.6));
      // A cloud of flour or puffed rice.
      for (let n = 0; n < 16; n++) this.dust.puff(e.x + (Math.random() - 0.5) * 1.6, e.z + (Math.random() - 0.5) * 1.6, 0.35 + Math.random() * 0.3);
    }
    if (e.type === 'over' && !live) { this.begin(); this.robot = new Robot(0.6); return; }
    if (e.type === 'hit') { this.crash(e.force); for (let n = 0; n < 5; n++) this.dust.puff(van.x + Math.sin(van.heading) * 1.4, van.z + Math.cos(van.heading) * 1.4, 0.35); }
    if (!live) return;
    if (e.type === 'talk') {
      const { talker } = this.stopView;
      if (talker) {
        // Turns half towards the driver and half towards the camera.
        const seat = this.chase.meet(talker, van, this.city.solids), to = Math.atan2(van.x - talker.x, van.z - talker.z);
        talker.heading = to + wrapAngle(Math.atan2(seat.x - talker.x, seat.z - talker.z) - to) * 0.6;
      }
      this.panel.open(this.run);
    }
    if (e.type === 'hit') this.sound.hit(e.force);
    if (e.type === 'smash') this.sound.smash();
    if (e.type === 'kerb') { this.sound.kerb(e.force); this.chase.bump(Math.min(0.3, e.force * 0.022)); }
    if (e.type === 'honk') this.sound.honk(e.kind, e.far);
    if (e.type === 'tipped') { this.sound.smash(); this.sound.hit(e.force); }
    if (e.type === 'crateLost') { this.sound.crateLost(); this.hud.note(e.left ? 'A crate fell off!' : 'No crates left. Get to the next stop to load more'); }
    if (e.type === 'crateLost') this.hud.pop('crates');
    if (e.type === 'knock') {
      this.sound.knock();
      this.chase.bump(0.5);
      if (!this.settings.calm) this.frozenUntil = Math.max(this.frozenUntil, performance.now() + 55);
      if (e.fine) this.hud.pop('taka');
      if (!e.withCart) this.hud.note(`Watch out for people!${e.fine ? `\n-৳${e.fine}` : ''}`);
    }
    if (e.type === 'cart') {
      this.sound.smash(); this.sound.hit(e.force);
      if (e.fine) this.hud.pop('taka');
      this.hud.note(`${e.kind === 'fuchka' ? 'Fuchka' : 'Jhalmuri'} everywhere!${e.fine ? `\n-৳${e.fine}` : ''}`);
    }
    if (e.type === 'angry') this.sound.shout();
    if (e.type === 'scare' && this.time - this.lastShout > 0.35) { this.lastShout = this.time; this.sound.shout(); }
    if (e.type === 'delivered') {
      this.sound.delivered(e.crates, e.streak);
      this.vanView.pop();
      this.hud.pop('taka'); this.hud.pop('time');
      const words = e.streak > 1 ? `${e.streak} perfect in a row!` : e.streak ? 'Perfect!' : e.crates ? 'Delivered' : 'Nothing left to deliver';
      this.hud.note(`${words}\n${e.taka ? `+৳${e.taka}   ` : ''}${e.seconds ? `+${e.seconds} s` : ''}`);
    }
    if (e.type === 'over') this.finish();
  }

  /** Light knocks shake a little, heavy crashes also freeze the picture for a tenth of a second. */
  private crash(force: number) {
    this.chase.bump(force < 3 ? 0.15 : force < 7 ? 0.4 : 0.8);
    const now = performance.now();
    if (this.state === 'play' && !this.settings.calm && force >= 3 && now > this.frozenUntil + 200) this.frozenUntil = now + (force < 7 ? 45 : 100);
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

/** Gives the graphics chip its memory back when a run is replaced. */
function release(old: Object3D) {
  old.traverse(o => { if (o instanceof InstancedMesh) { o.geometry.dispose(); o.material.dispose(); o.dispose(); } });
}

loadPeople(madeMoves).then(() => {
  const game = new Game();
  document.getElementById('loading')!.remove();
  if (import.meta.env.DEV) Object.assign(window, { game, Robot });
}).catch(error => {
  console.error(error);
  document.getElementById('loading')!.textContent = 'The game could not load. Check your connection and reload the page.';
});
