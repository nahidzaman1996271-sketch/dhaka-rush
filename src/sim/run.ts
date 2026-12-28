import { newCart, stepCarts, type Cart } from './carts';
import { crossing, HALF, makeCity, roadAt, type City, type Stop } from './city';
import { clamp, distance, pick, seeded, type Random } from './math';
import { newProp, stepProps, type Prop } from './props';
import { goes, makeTraffic, stepTraffic, type Traffic, type VehicleKind } from './traffic';
import { knock, makeCrew, makePolice, makeRiders, makeWalkers, stepWalkers, unseat, type Walker } from './walkers';
import { CRATES, newVan, speedKmh, stepVan, type Controls, type Van } from './van';

export const STEP = 1 / 60;
export const STOP_RADIUS = 3.6;
const STOP_SPEED = 9;
const START_TIME = 50;
const TAKA_PER_CRATE = 20;
const PERFECT_BONUS = 10;
const MAX_STREAK = 6;
/** Taka you lose for every person you knock over. */
const FINE = 20;
/** Taka you pay for a wrecked food cart. */
const CART_FINE = 30;

/** Things the picture and the sound should react to. The rules never wait for them. */
export type GameEvent =
  | { type: 'hit'; force: number }
  | { type: 'smash'; count: number }
  | { type: 'crateLost'; left: number }
  | { type: 'delivered'; crates: number; taka: number; seconds: number; streak: number }
  | { type: 'scare'; count: number }
  | { type: 'knock'; count: number; fine: number; withCart: boolean }
  | { type: 'cart'; kind: 'fuchka' | 'jhalmuri'; x: number; z: number; fine: number; force: number }
  | { type: 'kerb'; force: number }
  | { type: 'honk'; kind: VehicleKind; far: number }
  | { type: 'tipped'; force: number }
  | { type: 'angry' }
  | { type: 'over' };

/** One timed delivery run. It knows nothing about graphics, so a robot can play it thousands of times faster. */
export class Run {
  readonly city: City;
  readonly van: Van;
  readonly props: Prop[];
  readonly walkers: Walker[];
  readonly carts: Cart[];
  /** The people at the carts. They are in `walkers` too. */
  readonly crew: Walker[];
  readonly traffic: Traffic;
  /** People whose place is the road: riders and police. */
  private readonly roadPeople: Walker[];
  readonly police: Walker[];
  stop: Stop;
  /** Metres driven. */
  travelled = 0;
  timeLeft = START_TIME;
  elapsed = 0;
  taka = 0;
  delivered = 0;
  /** Deliveries in a row with every crate still on board. */
  streak = 0;
  over = false;
  private random: Random;

  /** In a free drive the clock never runs out. */
  constructor(readonly seed: number, city = makeCity(seed), readonly free = false) {
    this.city = city;
    this.random = seeded(seed + 1);
    this.props = city.props.map(newProp);
    this.carts = city.stalls.map(newCart);
    this.crew = makeCrew(this.carts);
    this.van = newVan({ x: roadAt(2) + 3, z: crossing(14).z + 12 }, 0);
    this.traffic = makeTraffic(seeded(seed + 77), this.van);
    this.police = makePolice(this.traffic);
    this.roadPeople = [...makeRiders(this.traffic), ...this.police];
    this.walkers = [...makeWalkers(city, seed), ...this.crew, ...this.roadPeople];
    this.stop = this.nextStop();
  }

  step(controls: Controls): GameEvent[] {
    if (this.over) return [];
    const events: GameEvent[] = [];
    if (stepVan(this.van, controls, this.city.solids, STEP)) {
      this.dropCrate();
      events.push({ type: 'crateLost', left: this.van.crates });
    }
    const count = stepProps(this.props, this.van, STEP);
    if (count) events.push({ type: 'smash', count });
    if (this.van.kerb > 1) events.push({ type: 'kerb', force: this.van.kerb });
    const force = speedKmh(this.van) / 3.6, thrown = this.hitCarts(force, events) + this.moveTraffic(events);
    const people = stepWalkers(this.walkers, this.van, controls.horn, this.city, STEP);
    people.knocked += thrown;
    if (people.scared) events.push({ type: 'scare', count: people.scared });
    if (people.angry) events.push({ type: 'angry' });
    if (people.knocked) {
      const fine = Math.min(this.taka, people.knocked * FINE);
      this.taka -= fine;
      this.streak = 0;
      events.push({ type: 'knock', count: people.knocked, fine, withCart: thrown > 0 });
    }
    if (this.van.hit > 1.5) events.push({ type: 'hit', force: this.van.hit });
    this.elapsed += STEP;
    this.travelled += Math.abs(this.van.forward) * STEP;
    if (!this.free) this.timeLeft = Math.max(0, this.timeLeft - STEP);
    if (distance(this.van, this.stop) < STOP_RADIUS && speedKmh(this.van) < STOP_SPEED) events.push(this.deliver());
    else if (this.timeLeft === 0) {
      this.over = true;
      events.push({ type: 'over' });
    }
    return events;
  }

  /** Everyone else on the road. Returns how many people fell off a rickshaw. */
  private moveTraffic(events: GameEvent[]) {
    const { traffic, van } = this;
    for (const [n, w] of this.police.entries()) {
      // The officer faces the drivers who may go.
      const heading = goes(traffic, traffic.police[n]) ? Math.PI / 2 : 0;
      if (w.fall === 'no') w.job!.heading = heading;
    }
    const inTheWay = this.roadPeople.filter(w => w.ride && !w.ride.on), news = stepTraffic(traffic, van, inTheWay, this.city, this.random, STEP);
    for (const v of news.honks) events.push({ type: 'honk', kind: v.kind, far: distance(v, van) });
    let thrown = 0;
    for (const v of news.crashed) {
      events.push({ type: 'tipped', force: Math.hypot(v.vx, v.vz) });
      for (const w of this.roadPeople) if (w.ride?.vehicle === v && w.ride.on) { unseat(w, van); thrown++; }
    }
    return thrown;
  }

  /** Carts fly, and take whoever stood behind them along. Returns how many people that was. */
  private hitCarts(force: number, events: GameEvent[]) {
    let thrown = 0;
    for (const cart of stepCarts(this.carts, this.van, this.props, this.city, STEP)) {
      const fine = Math.min(this.taka, CART_FINE);
      this.taka -= fine;
      this.streak = 0;
      events.push({ type: 'cart', kind: cart.stall.kind, x: cart.x, z: cart.z, fine, force });
      if (force < 2.5) continue;
      for (const w of this.crew) {
        if (w.job!.cart !== cart || w.fall !== 'no' || distance(w, cart) > 2) continue;
        // The seller is right behind the cart. Buyers only fall if it comes their way.
        if (w.job!.does === 'eat' && (w.x - cart.x) * cart.vx + (w.z - cart.z) * cart.vz < 0) continue;
        knock(w, { ...this.van, vx: cart.vx, vz: cart.vz }, (w.x - this.van.x) * Math.cos(this.van.heading) - (w.z - this.van.z) * Math.sin(this.van.heading), Math.hypot(cart.vx, cart.vz));
        thrown++;
      }
    }
    return thrown;
  }

  private deliver(): GameEvent {
    const { crates } = this.van;
    this.streak = crates === CRATES ? this.streak + 1 : 0;
    const taka = crates * TAKA_PER_CRATE + Math.max(0, Math.min(this.streak, MAX_STREAK) - 1) * PERFECT_BONUS;
    this.taka += taka;
    this.delivered++;
    this.van.crates = CRATES;
    this.stop = this.nextStop();
    const seconds = this.free ? 0 : this.timeFor(this.stop);
    this.timeLeft = Math.min(60, this.timeLeft + seconds);
    return { type: 'delivered', crates, taka, seconds, streak: this.streak };
  }

  /** Time for a trip shrinks a little with every delivery, so every run ends. */
  private timeFor(stop: Stop) {
    const blocks = Math.abs(stop.x - this.van.x) + Math.abs(stop.z - this.van.z);
    return Math.round((4 + blocks / 8.5) * Math.max(0.55, 0.97 ** this.delivered));
  }

  private nextStop(): Stop {
    const far = this.city.stops.filter(s => { const d = distance(s, this.van); return d > 70 && d < 190; });
    return pick(this.random, far.length ? far : this.city.stops);
  }

  private dropCrate() {
    const { van } = this, side = van.sway < 0 ? -1 : 1;
    const x = van.x - Math.sin(van.heading) * 1.2 + Math.cos(van.heading) * side * 1.3;
    const z = van.z - Math.cos(van.heading) * 1.2 - Math.sin(van.heading) * side * 1.3;
    this.props.push({ ...newProp({ kind: 'crate', x: clamp(x, -HALF, HALF), z: clamp(z, -HALF, HALF) }), y: 1.2, vx: van.vx * 0.7, vz: van.vz * 0.7, vy: 2, spin: side * 5, awake: true });
  }
}
