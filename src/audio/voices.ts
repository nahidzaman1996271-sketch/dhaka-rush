/** What people shout, and when. The numbers are those of voices/script.txt and of the files in public/voices. */
export type Moment = 'start' | 'horn' | 'kerb' | 'crateLost' | 'knock' | 'perfect' | 'hurry' | 'rain' | 'over' | 'manScared' | 'manPavement' | 'manDown' | 'manAngry' | 'busHonk' | 'busHit' | 'busStands' | 'busDrives' | 'busJam';

export const LINES: Record<number, { bn: string; en: string }> = {
  1: { bn: 'চলো রে গাড়ি, আজকে কামাই হবে!', en: 'Come on, van! Today we make money!' },
  2: { bn: 'সাইড দেন ভাই, ব্রেক আমার মুডের উপর চলে!', en: 'Move over, brother! My brakes depend on my mood!' },
  3: { bn: 'উফ, কোমরটা গেল!', en: 'Oof, there goes my back!' },
  4: { bn: 'আরে আরে, বাক্স তো হাঁটা দিল!', en: 'Hey, hey! The crate is walking away!' },
  5: { bn: 'সরি মামা, চাকা আমার কথা শোনে না!', en: 'Sorry, mama! The wheels never listen to me!' },
  6: { bn: 'একটা বাক্সও পড়ে নাই, আমি নিজেই অবাক!', en: 'Not one crate fell. Even I am surprised!' },
  7: { bn: 'টাইম নাই, টাইম নাই, দোয়া করেন!', en: 'No time, no time! Pray for me!' },
  8: { bn: 'বৃষ্টি নামছে, ফ্রি গোসল!', en: 'Here comes the rain. Free shower!' },
  9: { bn: 'আজকে এই পর্যন্ত, পেটে খিদা!', en: 'That is all for today. I am hungry!' },
  10: { bn: 'ওরে বাবা, ভ্যান তো উড়ে আসতেছে!', en: 'Oh my, that van is flying at us!' },
  11: { bn: 'আস্তে চালান ভাই, আমার চা পড়ে যাবে!', en: 'Slow down, brother! You will spill my tea!' },
  12: { bn: 'ফুটপাতটাও ছাড়বেন না?', en: 'Not even the footpath is safe from you?' },
  13: { bn: 'এক পায়ের স্যান্ডেল কই গেল?', en: 'Where did my other sandal go?' },
  14: { bn: 'পড়ি নাই, একটু বিশ্রাম নিতেছি!', en: 'I did not fall. I am having a little rest!' },
  15: { bn: 'চশমা ঠিক আছে, আমি ঠিক নাই!', en: 'My glasses are fine. I am not!' },
  16: { bn: 'এইটা রাস্তা, না সার্কাস?', en: 'Is this a road or a circus?' },
  17: { bn: 'এই এই এই!  /  আআআ!  /  ধুর মিয়া!', en: 'Hey, hey, hey! Aaah! Oh, come on, mister!' },
  42: { bn: 'ওই প্লাস্টিক, বামে চাপ!', en: 'Hey, plastic! Squeeze left!' },
  43: { bn: 'ওই ভ্যান, বামে চাপ! ডানে বাস, পিছেও বাস!', en: 'Hey, van! Squeeze left! Bus on the right, bus behind too!' },
  44: { bn: 'ওস্তাদ, আস্তে! সামনে ভ্যান, ভিতরে হিরো!', en: 'Slowly, boss! A van ahead, with a hero in it!' },
  45: { bn: 'যান ওস্তাদ, ডাইনে ক্লিয়ার, বামে আল্লাহ ভরসা!', en: 'Go, boss! Right is clear, and for the left we trust in God!' },
  46: { bn: 'উঠেন উঠেন, সিট খালি! দাঁড়ানোর সিট!', en: 'Get in, get in, free seats! Standing seats!' },
  47: { bn: 'পিছনে যান ভাই, পিছনে পুরা মাঠ খালি!', en: 'Move to the back, brother! There is a whole field free!' },
  48: { bn: 'ওই মিয়া, বাসের রং উঠলে নতুন বাস কিনে দিবা!', en: 'Hey, mister! Scratch the paint and you buy us a new bus!' },
  49: { bn: 'নামলে নামেন, হাঁটলে আগে পৌঁছাবেন!', en: 'Get off if you like. Walking is faster!' },
};

export const MOMENTS: Record<Moment, { files: number[]; /** A more important line cuts off a less important one. */ weight: number; /** Seconds before this moment may speak again. */ rest: number; /** Seconds after the moment itself. */ wait: number }> = {
  start: { files: [1], weight: 2, rest: 0, wait: 0.4 },
  horn: { files: [2], weight: 1, rest: 22, wait: 0.25 },
  kerb: { files: [3], weight: 1, rest: 25, wait: 0.1 },
  crateLost: { files: [4], weight: 3, rest: 12, wait: 0.15 },
  knock: { files: [5], weight: 2, rest: 15, wait: 0.35 },
  perfect: { files: [6], weight: 3, rest: 30, wait: 0.35 },
  hurry: { files: [7], weight: 4, rest: 25, wait: 0 },
  rain: { files: [8], weight: 2, rest: 40, wait: 1.1 },
  over: { files: [9], weight: 5, rest: 0, wait: 0.75 },
  // A man on the footpath.
  manScared: { files: [10, 17, 11], weight: 2, rest: 9, wait: 0.05 },
  manPavement: { files: [12], weight: 2, rest: 25, wait: 0.05 },
  manDown: { files: [13, 14], weight: 3, rest: 9, wait: 0.7 },
  manAngry: { files: [15, 16], weight: 2, rest: 9, wait: 0.1 },
  // The helper who hangs in the door of the bus.
  busHonk: { files: [42, 43, 44], weight: 2, rest: 7, wait: 0.3 },
  busHit: { files: [48], weight: 3, rest: 15, wait: 0.35 },
  busStands: { files: [46, 47], weight: 1, rest: 20, wait: 0 },
  busDrives: { files: [45], weight: 1, rest: 45, wait: 0 },
  busJam: { files: [49], weight: 1, rest: 30, wait: 0 },
};

/** Small talk (weight 1) also waits until the street has been quiet for this many seconds. */
const QUIET = 5;

/** Decides if a line may be spoken now, so the street is funny and not a radio. */
export class Mouth {
  private last = new Map<Moment, number>();
  private next = new Map<Moment, number>();
  private until = -QUIET;
  private weight = 0;

  /** The line to speak now, or null. `length` tells how long a line takes in seconds, or 0 if it isn't there. */
  pick(moment: Moment, now: number, length: (file: number) => number): number | null {
    const { files, weight, rest, wait } = MOMENTS[moment], before = this.last.get(moment);
    if (before !== undefined && now - before < rest) return null;
    if (now < this.until && weight <= this.weight) return null;
    if (weight === 1 && now < this.until + QUIET) return null;
    // The jokes take turns, also from one run to the next.
    const turn = this.next.get(moment) ?? 0, file = files[turn % files.length], long = length(file);
    if (!long) return null;
    this.next.set(moment, turn + 1);
    this.last.set(moment, now);
    this.weight = weight;
    this.until = now + wait + long + 0.8;
    return file;
  }

  /** A new run starts fresh. */
  reset() { this.last.clear(); this.until = -QUIET; }
}
