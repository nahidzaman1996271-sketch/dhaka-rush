/** What the driver shouts, and when. The numbers are those of voices/script.txt and of the files in public/voices. */
export type Moment = 'start' | 'horn' | 'kerb' | 'crateLost' | 'knock' | 'perfect' | 'hurry' | 'rain' | 'over';
interface Shout { file: number; bn: string; en: string; /** A more important line cuts off a less important one. */ weight: number; /** Seconds before it may be heard again. */ rest: number; /** Seconds after the moment itself. */ wait: number }

export const SHOUTS: Record<Moment, Shout> = {
  start: { file: 1, bn: 'চলো রে গাড়ি, আজকে কামাই হবে!', en: 'Come on, van! Today we make money!', weight: 2, rest: 0, wait: 0.4 },
  horn: { file: 2, bn: 'সাইড দেন ভাই, ব্রেক আমার মুডের উপর চলে!', en: 'Move over, brother! My brakes depend on my mood!', weight: 1, rest: 22, wait: 0.25 },
  kerb: { file: 3, bn: 'উফ, কোমরটা গেল!', en: 'Oof, there goes my back!', weight: 1, rest: 25, wait: 0.1 },
  crateLost: { file: 4, bn: 'আরে আরে, বাক্স তো হাঁটা দিল!', en: 'Hey, hey! The crate is walking away!', weight: 3, rest: 12, wait: 0.15 },
  knock: { file: 5, bn: 'সরি মামা, চাকা আমার কথা শোনে না!', en: 'Sorry, mama! The wheels never listen to me!', weight: 2, rest: 15, wait: 0.35 },
  perfect: { file: 6, bn: 'একটা বাক্সও পড়ে নাই, আমি নিজেই অবাক!', en: 'Not one crate fell. Even I am surprised!', weight: 3, rest: 30, wait: 0.35 },
  hurry: { file: 7, bn: 'টাইম নাই, টাইম নাই, দোয়া করেন!', en: 'No time, no time! Pray for me!', weight: 4, rest: 25, wait: 0 },
  rain: { file: 8, bn: 'বৃষ্টি নামছে, ফ্রি গোসল!', en: 'Here comes the rain. Free shower!', weight: 2, rest: 40, wait: 1.1 },
  over: { file: 9, bn: 'আজকে এই পর্যন্ত, পেটে খিদা!', en: 'That is all for today. I am hungry!', weight: 5, rest: 0, wait: 0.75 },
};

/** Decides if a line may be spoken now, so the driver is funny and not a radio. */
export class Mouth {
  private last = new Map<Moment, number>();
  private until = -1;
  private weight = 0;

  /** `length` is how long the line takes, in seconds. */
  may(moment: Moment, now: number, length: number): boolean {
    const { weight, rest, wait } = SHOUTS[moment], before = this.last.get(moment);
    if (before !== undefined && now - before < rest) return false;
    if (now < this.until && weight <= this.weight) return false;
    this.last.set(moment, now);
    this.weight = weight;
    this.until = now + wait + length + 0.8;
    return true;
  }

  /** A new run starts fresh. */
  reset() { this.last.clear(); this.until = -1; }
}
