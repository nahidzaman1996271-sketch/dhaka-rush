import './style.css';
import { InstancedMesh, Mesh, type Object3D } from 'three';
import { Sound } from './audio/sound';
import { fillScreen, PHONE } from './device';
import { Input } from './input';
import { loadSettings, saveSettings, type Settings } from './settings';
import { makeCity } from './sim/city';
import { lerp, wrapAngle, type Vec } from './sim/math';
import { Robot } from './sim/robot';
import { Run, STEP, type GameEvent } from './sim/run';
import { FEEL, IDLE } from './sim/van';
import type { Happening } from './sim/director';
import { askPaper, askPlan, factsOf } from './news/ask';
import { ADVICE, FLASHES, PAPER, writtenPaper } from './news/lines';
import type { Language } from './talk/customers';
import { Hud } from './ui/hud';
import { GaragePanel, loadGarage, saveGarage } from './ui/garagePanel';
import { LINES, MOMENTS, SPEAKERS, type Moment } from './audio/voices';
import { goes, type Vehicle, type VehicleKind } from './sim/traffic';
import { isMan, type Walker } from './sim/walkers';
import { groundAt } from './sim/city';
import { TalkPanel } from './ui/talkPanel';
import { Birds } from './view/birds';
import { ChaseCamera } from './view/chase';
import { makeCityView } from './view/cityView';
import { Dust, PropsView, StopView } from './view/effects';
import { Crowd } from './view/people/crowd';
import { makeHeadlight, setLamps } from './view/night';
import { loadPeople } from './view/people/model';
import { madeMoves } from './view/people/poses';
import { RainView } from './view/rain';
import { Stage } from './view/stage';
import { StallsView } from './view/stalls';
import { VanView } from './view/vanView';
import { VehiclesView } from './view/vehicles';
import { WeddingView } from './view/wedding';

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
  private rainView = new RainView();
  private weddingView = new WeddingView();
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
  /** Money and parts that stay after a run. */
  private garage = loadGarage();
  private shop = new GaragePanel(() => this.garage, garage => { this.garage = garage; saveGarage(garage); this.sound.fit(); this.park(); });
  /** Somebody who had to jump, and when it is clear that nothing happened to them. */
  private missed: { who: Walker; at: number } | null = null;
  /** The run whose money is already in the garage. */
  private banked: Run | null = null;
  private state: 'title' | 'play' | 'pause' | 'over' | 'garage' = 'title';
  /** A heavy crash stops the action for a moment. The camera and the menus keep going. */
  private frozenUntil = 0;
  private lastShout = 0;
  private before = { x: 0, z: 0, heading: 0 };
  private spare = 0;
  private time = 0;
  private last = performance.now();
  private overAt = 0;
  /** What the AI wrote about the event that is about to start. */
  private flash: { event: Happening; line: string } | null = null;
  private nextThunder = 0;
  /** The picture for the newspaper: the most exciting moment so far, taken a little after it happened. */
  private photo = Object.assign(document.createElement('canvas'), { width: 560, height: 315 });
  private photoRank = 0;
  private photoDue: { at: number; rank: number } | null = null;

  constructor() {
    this.stage.scene.add(makeCityView(this.city), this.vanView.root, this.stopView.root, this.stalls.root, this.dust.mesh, this.birds.root, this.rainView.root, this.weddingView.root);
    this.vanView.root.add(this.headlight, this.headlight.target);
    if (PHONE) smallPartsWithoutShadow(this.vanView.root);
    this.hud.drawCity(this.city);
    this.begin();
    this.robot = new Robot(0.6);
    this.hud.screen('title');
    const press = (id: string, act: () => void) => { document.getElementById(id)!.onclick = act; };
    document.body.toggleAttribute('data-touch', PHONE);
    press('stop', () => this.pause(true));
    // The phone's own Back leaves the full screen. Then the van should not drive on.
    addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) this.pause(true); });
    press('start', () => this.play());
    press('free', () => this.play(true));
    for (const id of ['again', 'restart']) press(id, () => this.play(this.run.free));
    press('menu', () => this.menu());
    for (const door of document.querySelectorAll<HTMLElement>('.garage-door')) door.onclick = () => this.openGarage();
    press('garage-start', () => this.play());
    press('garage-back', () => this.menu());
    // Closing the page in the middle of a run doesn't lose the money.
    addEventListener('pagehide', () => this.bank());
    press('finish', () => { this.sound.resume(); this.finish(); });
    const sky = document.getElementById('set-sky') as HTMLSelectElement;
    sky.onchange = () => { this.settings.sky = sky.value as Settings['sky']; saveSettings(this.settings); };
    const language = document.getElementById('set-language') as HTMLSelectElement;
    language.onchange = () => this.setLanguage(language.value as Language);
    document.getElementById('resume')!.onclick = () => { this.pause(false); void fillScreen(); };
    for (const name of ['sound', 'music', 'voices', 'calm'] as const) {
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
    this.bank();
    this.run = new Run(1 + Math.floor(Math.random() * 1e6), this.city, free, this.garage.parts);
    this.vanView.fit(this.garage.parts);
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
    this.photoRank = 0; this.photoDue = null; this.flash = null;
    this.hud.hideNews();
    document.body.toggleAttribute('data-free', free);
    this.before = { ...this.run.van };
  }

  /** Puts the money of a run you drove yourself in the garage, once. */
  private bank() {
    const { run } = this;
    if (!run || run === this.banked || (this.state !== 'play' && this.state !== 'pause')) return;
    this.banked = run;
    if (run.taka) { this.garage = { ...this.garage, taka: this.garage.taka + run.taka }; saveGarage(this.garage); }
  }

  /** The van stands still at the side of the road, with everything on it that you own. */
  private park() { this.begin(true); this.shop.draw(); }

  private openGarage() {
    this.sound.start();
    this.state = 'garage';
    this.park();
    this.hud.screen('garage');
  }

  private applySettings() {
    const { sound, music, voices, calm, sky } = this.settings;
    for (const name of ['sound', 'music', 'voices', 'calm'] as const) (document.getElementById(`set-${name}`) as HTMLInputElement).checked = this.settings[name];
    (document.getElementById('set-sky') as HTMLSelectElement).value = sky;
    (document.getElementById('set-language') as HTMLSelectElement).value = this.settings.language;
    this.sound.set(sound, music, voices);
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
    void fillScreen();
    this.sound.start();
    this.begin(free);
    this.state = 'play';
    this.hud.screen('play');
    this.hud.note(free ? 'Drive wherever you like' : 'Take the crates to the yellow light');
    this.sound.freshVoice();
    this.missed = null;
    this.say('start');
  }

  private press(code: string) {
    if (this.state === 'play' && this.panel.press(code)) return;
    if (code === 'KeyM') { this.settings.sound = !this.settings.sound; saveSettings(this.settings); this.applySettings(); this.hud.note(this.settings.sound ? 'Sound on' : 'Sound off'); }
    if (code === 'KeyN' && this.state !== 'pause') { this.settings.sky = this.stage.night > 0.5 ? 'day' : 'night'; saveSettings(this.settings); this.applySettings(); this.hud.note(this.settings.sky === 'day' ? 'Day' : 'Night'); }
    if (code === 'KeyR' && this.state === 'play') this.play(this.run.free);
    if (code === 'Escape' && this.state === 'garage') { this.menu(); return; }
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
    const playing = this.state === 'play';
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
    this.weather(dt, playing);
    this.stopView.update(this.time);
    this.propsView.update(this.stage.camera);
    this.stalls.update(this.run, this.stage.camera);
    this.peopleView.update(this.run.walkers, this.stopView.customers, this.stage.camera, dt);
    const birds = this.birds.update(this.run, this.stage.camera, controls.horn && !this.run.talk, Math.max(this.stage.night, this.run.director.rain), dt);
    if (this.state === 'play' && birds.up) this.sound.flap(birds.up);
    if (this.state === 'play' && birds.caw) this.sound.caw(Math.hypot(birds.caw.x - this.run.van.x, birds.caw.z - this.run.van.z));
    this.vehicles.update(this.run, this.stage.camera, n => {
      const w = this.run.police[n];
      return w.fall === 'no' || w.fall === 'angry' ? { x: w.x + Math.sin(w.heading) * 0.015, y: this.peopleView.headTop(w), z: w.z + Math.cos(w.heading) * 0.015, turn: w.heading } : null;
    });
    if (Math.abs(van.sliding) > 1.6) for (const side of [-0.7, 0.7]) this.dust.puff(x - Math.sin(heading) + Math.cos(heading) * side, z - Math.cos(heading) - Math.sin(heading) * side, 0.24);
    if (Math.abs(van.forward) > 7 && Math.random() < dt * (22 + this.run.director.wet * 50)) this.dust.puff(x - Math.sin(heading) * 1.6 + (Math.random() - 0.5) * 1.4, z - Math.cos(heading) * 1.6, 0.2);
    this.dust.update(dt, this.stage.camera.quaternion);
    if (this.state === 'garage') this.chase.show(van, this.time);
    else this.chase.update(van, x, z, heading, this.city.solids, this.time, dt, this.run.traffic.vehicles, this.state === 'play' && !!this.run.talk);
    this.sound.update(van, this.run.talk ? 0 : controls.drive, controls.horn, this.state === 'play', !this.run.talk && this.run.timeLeft < 10, dt);
    this.hud.update(this.run, dt);
    if (playing && this.state === 'play' && !this.run.talk) {
      if (controls.horn) { const bus = this.nearest('bus'); if (!bus || bus.far > 13 || !this.say('hornAtBus')) this.say('horn'); }
      if (this.missed && this.time > this.missed.at) {
        const { who } = this.missed;
        this.missed = null;
        if (who.fall === 'no') this.say(isMan(who) ? 'onlooker' : 'womanSafe', who);
      }
      if (this.run.timeLeft < 10 && !this.run.free) this.say('hurry');
      const officer = this.policeman();
      if (officer) this.say('police', officer);
      this.streetLife();
    }
    this.stage.render(x, z, Math.min(1, Math.abs(van.forward) / FEEL.topSpeed), this.time);
    if (this.photoDue && this.time > this.photoDue.at) { this.photoRank = this.photoDue.rank; this.photoDue = null; this.stage.photo(this.photo); }
    requestAnimationFrame(next => this.frame(next));
  }

  /** Everything that rain and weddings change in the picture and the sound. */
  private weather(dt: number, playing: boolean) {
    const { rain, wet, wedding, now } = this.run.director, { van } = this.run, { stage } = this;
    stage.rain = rain; stage.wet = wet;
    stage.flash *= Math.exp(-dt * 5);
    if (rain > 0.8 && now?.heavy && this.time > this.nextThunder) {
      this.nextThunder = this.time + 9 + Math.random() * 8;
      if (!this.settings.calm) stage.flash = 1;
      if (playing) this.sound.thunder();
    }
    this.dust.setNight(stage.night, wet);
    this.rainView.update(rain, stage.night, this.run.walkers, stage.camera, van.vx, van.vz);
    this.weddingView.update(this.run, stage.camera, this.time, stage.night);
    this.sound.rain(rain, playing);
    const far = wedding && wedding.groom.state === 'stand' ? Math.hypot(wedding.groom.x - van.x, wedding.groom.z - van.z) : 99;
    this.sound.band(playing ? Math.max(0, 1 - far / 62) ** 1.5 : 0, !!wedding && !wedding.moving);
  }

  /** Asks the AI what the city should do. If nothing good comes back in time, the rules choose by themselves. */
  private async plan() {
    const { run } = this, answer = await askPlan(run, this.stage.night > 0.5, this.settings.language);
    if (!answer || run !== this.run || !run.director.propose(answer)) return;
    this.flash = answer.line ? { event: answer.event, line: answer.line } : null;
  }

  /** Somebody shouts something, if the moment is right. Without `who` it is the driver. Tells if they did. */
  private say(moment: Moment, who?: Vec) {
    const { van } = this.run, { language } = this.settings, dx = who ? who.x - van.x : 0, dz = who ? who.z - van.z : 0, far = Math.hypot(dx, dz);
    // Seen from the van, +x is on the left when it looks along +z.
    const said = this.sound.say(moment, { far, side: far > 1 ? -(dx * Math.cos(van.heading) - dz * Math.sin(van.heading)) / far : 0 });
    if (!said) return false;
    this.hud.caption(SPEAKERS[MOMENTS[moment].by][language] + LINES[said.file][language].replaceAll('  /  ', ' '), said.seconds);
    return true;
  }

  /** The nearest person on foot to whom something has just happened, and if it is a man or a woman. */
  private nearestPerson(is: (w: Walker) => boolean) {
    const { van, walkers } = this.run;
    let who: Walker | null = null, far = 14;
    for (const w of walkers) { const d = Math.hypot(w.x - van.x, w.z - van.z); if (d < far && !w.away && w.job?.does !== 'signal' && is(w)) { who = w; far = d; } }
    return who && { who, kind: isMan(who) ? 'man' as const : 'woman' as const };
  }

  private nearest(kind: VehicleKind) {
    const { van, traffic } = this.run;
    let who: Vehicle | null = null, far = Infinity;
    for (const v of traffic.vehicles) { const d = Math.hypot(v.x - van.x, v.z - van.z); if (v.kind === kind && d < far) { who = v; far = d; } }
    return who && { who, far };
  }

  /** The officer whose signal you are ignoring right now. */
  private policeman() {
    const { van, traffic, police } = this.run, axis = Math.abs(Math.cos(van.heading)) > 0.7 ? 0 : 1;
    if (Math.abs(van.forward) < 4) return null;
    return police.find((w, n) => w.fall === 'no' && Math.hypot(w.x - van.x, w.z - van.z) < 11 && goes(traffic, traffic.police[n]) !== axis) ?? null;
  }

  /** The helper calls for passengers whether you listen or not. */
  private streetLife() {
    const { van, carts, director } = this.run, far = (p: Vec) => Math.hypot(p.x - van.x, p.z - van.z);
    const bus = this.nearest('bus'), rickshaw = this.nearest('rickshaw');
    if (bus && bus.far < 17) this.say(bus.who.held ? 'busJam' : bus.who.speed < 0.6 ? 'busStands' : bus.who.speed > 3 && bus.far < 8 ? 'busPasses' : 'busDrives', bus.who);
    // A rickshaw with the van right beside it, or one that waits in the jam.
    if (rickshaw?.who.state === 'stand' && rickshaw.far < 3.4 && Math.abs(van.forward) > 6) this.say('rickshawClose', rickshaw.who);
    if (rickshaw?.who.held && rickshaw.far < 14) this.say('jamWait', rickshaw.who);
    const groom = director.wedding?.groom;
    if (groom && groom.state === 'stand' && far(groom) < 26) this.say('wedding', groom);
    const cart = carts.find(c => c.stall.kind === 'fuchka' && c.state === 'stand' && far(c) < 15);
    if (cart) this.say('fuchkaCall', cart);
  }

  private keepPhoto(rank: number, after = 0.35) { if (rank > this.photoRank && rank > (this.photoDue?.rank ?? 0)) this.photoDue = { at: this.time + after, rank }; }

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
    if (e.type === 'plan') void this.plan();
    if (e.type === 'city') {
      const { language } = this.settings, lines = FLASHES[language][e.event], line = this.flash?.event === e.event ? this.flash.line : lines[Math.floor(Math.random() * lines.length)];
      this.flash = null;
      this.sound.news();
      if (e.event === 'rain') this.say('rain');
      this.hud.news(PAPER[language].name, line, ADVICE[language][e.event]);
    }
    if (e.type === 'gift') {
      this.sound.gift(); this.hud.pop('taka'); if (e.seconds) this.hud.pop('time');
      this.hud.note(`A present from the wedding!\n+৳${e.taka}${e.seconds ? `   +${e.seconds} s` : ''}`, 2.6);
      this.keepPhoto(6, 0.1);
    }
    if (e.type === 'cart') this.keepPhoto(5); else if (e.type === 'tipped') this.keepPhoto(4); else if (e.type === 'knock') this.keepPhoto(3); else if (e.type === 'crateLost') this.keepPhoto(2, 0.2); else if (e.type === 'delivered') this.keepPhoto(1, 0);
    if (e.type === 'talk') {
      const { talker } = this.stopView;
      if (talker) {
        // Turns half towards the driver and half towards the camera.
        const seat = this.chase.meet(talker, van, this.city.solids), to = Math.atan2(van.x - talker.x, van.z - talker.z);
        talker.heading = to + wrapAngle(Math.atan2(seat.x - talker.x, seat.z - talker.z) - to) * 0.6;
      }
      this.panel.open(this.run);
    }
    if (e.type === 'hit') {
      this.sound.hit(e.force);
      const near = this.nearest('bus');
      if (near && near.far < 6.5) this.say('busHit', near.who);
      // The shops stand at the back of the footpath.
      else if (groundAt(van.x, van.z) > 0 && this.city.buildings.some(b => Math.max(b.minX - van.x, van.x - b.maxX, b.minZ - van.z, van.z - b.maxZ) < 2.4)) this.say('shopHit');
    }
    if (e.type === 'smash') this.sound.smash();
    if (e.type === 'kerb') { this.sound.kerb(e.force); this.chase.bump(Math.min(0.3, e.force * 0.022)); if (e.force > 5) this.say('kerb'); }
    if (e.type === 'honk') {
      this.sound.honk(e.kind, e.far);
      const near = this.nearest(e.kind);
      if (near && near.far < 24) this.say(e.kind === 'cng' && Math.random() < 0.5 ? 'cngHorn' : `${e.kind}Honk`, near.who);
    }
    if (e.type === 'tipped') {
      this.sound.smash(); this.sound.hit(e.force);
      const down = this.nearest('rickshaw');
      if (down) this.say(Math.random() < 0.5 ? 'rickshawDown' : 'riderDown', down.who);
    }
    if (e.type === 'crateLost') { this.sound.crateLost(); this.hud.note(e.left ? 'A crate fell off!' : 'No crates left. Get to the next stop to load more'); }
    if (e.type === 'crateLost') { this.hud.pop('crates'); this.say('crateLost'); }
    if (e.type === 'knock') {
      this.sound.knock();
      this.missed = null;
      // Either the person on the ground or the driver has something to say about it.
      const hurt = Math.random() < 0.7 && this.nearestPerson(w => w.fall === 'fly');
      if (!hurt || !this.say(`${hurt.kind}Down`, hurt.who)) this.say('knock');
      this.chase.bump(0.5);
      if (!this.settings.calm) this.frozenUntil = Math.max(this.frozenUntil, performance.now() + 55);
      if (e.fine) this.hud.pop('taka');
      if (!e.withCart) this.hud.note(`Watch out for people!${e.fine ? `\n-৳${e.fine}` : ''}`);
    }
    if (e.type === 'cart') {
      this.sound.smash(); this.sound.hit(e.force);
      if (e.fine) this.hud.pop('taka');
      const cng = e.kind === 'fuchka' && this.nearest('cng');
      if (!cng || cng.far > 32 || Math.random() < 0.6 || !this.say('fuchkaFlies', cng.who)) this.say(e.kind === 'jhalmuri' ? 'jhalmuriCart' : e.fine && Math.random() < 0.3 ? 'cartFine' : 'fuchkaCart', e);
      this.hud.note(`${e.kind === 'fuchka' ? 'Fuchka' : 'Jhalmuri'} everywhere!${e.fine ? `\n-৳${e.fine}` : ''}`);
    }
    if (e.type === 'angry') {
      const up = this.nearestPerson(w => w.fall === 'angry');
      if (!up || !this.say(`${up.kind}Angry`, up.who)) this.sound.shout();
    }
    if (e.type === 'scare' && this.time - this.lastShout > 0.35) {
      this.lastShout = this.time;
      const near = this.nearestPerson(w => w.scared && w.fall === 'no');
      if (!near || !((groundAt(van.x, van.z) > 0 && this.say(`${near.kind}Pavement`, near.who)) || this.say(`${near.kind}Scared`, near.who))) this.sound.shout();
      // If they get away from a fast van, that deserves a word too.
      if (near && Math.abs(van.forward) > 8) this.missed = { who: near.who, at: this.time + 1.2 };
    }
    if (e.type === 'delivered') {
      this.sound.delivered(e.crates, e.streak);
      this.vanView.pop();
      if (e.streak) this.say('perfect');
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

  /** The newspaper about this run. The AI has a few seconds; after that our own staff writes it. */
  private async print() {
    const { run } = this, { language } = this.settings, facts = factsOf(run, this.stage.night > 0.5), words = PAPER[language];
    this.hud.paper(words, null, '', this.photoRank ? this.photo : null);
    const paper = await askPaper(facts, run, language);
    if (run !== this.run || this.state !== 'over') return;
    this.hud.paper(words, paper ?? writtenPaper(facts, run.director.history, language), paper ? words.ai : words.written);
  }

  private finish() {
    this.bank();
    this.state = 'over';
    this.overAt = this.time;
    this.sound.over();
    this.say('over');
    let best = 0;
    try { best = Number(localStorage.getItem(BEST)) || 0; } catch { /* private window: no saved best */ }
    // Without a clock you can earn as much as you like, so a free drive sets no record.
    const isBest = !this.run.free && this.run.taka > best;
    if (isBest) try { localStorage.setItem(BEST, String(this.run.taka)); } catch { /* same */ }
    this.hud.result(this.run, isBest ? this.run.taka : best, isBest);
    document.getElementById('over-why')!.textContent = this.run.free ? 'End of the drive. You earned' : 'Time\'s up. You earned';
    this.hud.hideNews();
    this.hud.screen('over');
    void this.print();
  }
}

/** Gives the graphics chip its memory back when a run is replaced. */
/** Bells, mirrors and buttons cost as much to draw as a wheel, and nobody misses their shadow on a phone. */
function smallPartsWithoutShadow(root: Object3D) {
  root.traverse(o => {
    if (!(o instanceof Mesh)) return;
    o.geometry.computeBoundingSphere();
    if (o.geometry.boundingSphere!.radius < 0.3) o.castShadow = false;
  });
}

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
