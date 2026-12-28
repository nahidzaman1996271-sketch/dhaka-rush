/** What people shout, and when. The numbers are those of voices/script.txt and of the files in public/voices. */
export type Moment = 'start' | 'horn' | 'kerb' | 'crateLost' | 'knock' | 'perfect' | 'hurry' | 'rain' | 'over' | 'manScared' | 'manPavement' | 'manDown' | 'manAngry' | 'womanScared' | 'womanPavement' | 'womanDown' | 'womanAngry' | 'womanSafe' | 'onlooker' | 'rickshawHonk' | 'cngHonk' | 'fuchkaFlies' | 'hornAtBus' | 'police' | 'fuchkaCart' | 'jhalmuriCart' | 'cartFine' | 'fuchkaCall' | 'shopHit' | 'rickshawClose' | 'rickshawDown' | 'riderDown' | 'busPasses' | 'cngHorn' | 'jamWait' | 'wedding' | 'busHonk' | 'busHit' | 'busStands' | 'busDrives' | 'busJam';

/** Whose words they are, for the caption. The driver needs no name. `pitch` lets one voice play several people. */
export const SPEAKERS = {
  driver: { en: '', bn: '', pitch: 1 },
  man: { en: 'Man on the street: ', bn: 'পথচারী: ', pitch: 1 },
  apa: { en: 'Apa on the street: ', bn: 'আপা: ', pitch: 1 },
  helper: { en: 'Bus helper: ', bn: 'হেলপার: ', pitch: 1 },
  puller: { en: 'Rickshaw puller: ', bn: 'রিকশাওয়ালা: ', pitch: 0.93 },
  cng: { en: 'CNG driver: ', bn: 'সিএনজি চালক: ', pitch: 1.06 },
  passenger: { en: 'CNG passenger: ', bn: 'সিএনজির যাত্রী: ', pitch: 1.1 },
  fuchkawala: { en: 'Fuchka seller: ', bn: 'ফুচকাওয়ালা: ', pitch: 1 },
  jhalmuriwala: { en: 'Jhalmuri seller: ', bn: 'ঝালমুড়িওয়ালা: ', pitch: 0.94 },
  shopkeeper: { en: 'Shopkeeper: ', bn: 'দোকানদার: ', pitch: 1.05 },
  oldPuller: { en: 'Rickshaw puller: ', bn: 'রিকশাওয়ালা: ', pitch: 0.96 },
  rider: { en: 'Rickshaw passenger: ', bn: 'রিকশার যাত্রী: ', pitch: 1.08 },
  cngToo: { en: 'CNG driver: ', bn: 'সিএনজি চালক: ', pitch: 1.03 },
  stuck: { en: 'Man in the jam: ', bn: 'জ্যামে আটকা লোক: ', pitch: 0.92 },
  guest: { en: 'Wedding guest: ', bn: 'বরযাত্রী: ', pitch: 1.06 },
  police: { en: 'Traffic police: ', bn: 'ট্রাফিক পুলিশ: ', pitch: 0.92 },
  onlooker: { en: 'Man having tea: ', bn: 'চায়ের দোকান থেকে: ', pitch: 0.9 },
} as const;
export type Speaker = keyof typeof SPEAKERS;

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
  18: { bn: 'এই যে ভাই, চোখ কি বাসায় রেখে আসছেন?', en: 'Hello, brother! Did you leave your eyes at home?' },
  19: { bn: 'আস্তে! শাড়িটা নতুন!', en: 'Slowly! This sari is new!' },
  20: { bn: 'আগে আমি যাব, তারপর আপনার ভ্যান!', en: 'First I go, then your van!' },
  21: { bn: 'দাঁড়ান, আপনার আম্মাকে ফোন দিচ্ছি!', en: 'Wait there, I am calling your mother!' },
  22: { bn: 'বাজারের ডিম একটাও আস্ত নাই!', en: 'Not one of my eggs is still whole!' },
  23: { bn: 'এত তাড়া কিসের, নিজের বিয়ে নাকি?', en: 'Why the hurry? Is it your own wedding?' },
  24: { bn: 'উফ, একটুর জন্য বাঁচলাম!', en: 'Phew, that was close!' },
  25: { bn: 'এই এই!  /  উউউহ!  /  আরে আরে আরে!', en: 'Hey, hey! Oooh! No, no, no!' },
  26: { bn: 'ফুচকা উড়তেছে রে, প্লেট ধরেন!', en: 'Flying fuchka! Hold out your plates!' },
  27: { bn: 'টক পানি দিয়ে গোসল হয়ে গেল!', en: 'I just had a bath in tamarind water!' },
  28: { bn: 'আজকের ফুচকা রাস্তায় পরিবেশন করা হলো!', en: "Today's fuchka is served on the road!" },
  29: { bn: 'মুড়ি দিয়ে তো রাস্তা ঢেকে গেল!', en: 'Now the whole road is covered in puffed rice!' },
  30: { bn: 'ঝাল কম হইছিল, এখন ধুলা বেশি!', en: 'It needed more chilli. Now it has more dust!' },
  31: { bn: 'দোকানে আসবেন ভাই, দোকানের ভিতরে না!', en: 'Come to the shop, brother, not through it!' },
  32: { bn: 'টাকা দেন, আর এক প্লেট খেয়ে যান!', en: 'Pay up, and have another plate before you go!' },
  33: { bn: 'গরম ফুচকা! ঝাল বেশি, কান্না ফ্রি!', en: 'Hot fuchka! Extra chilli, tears are free!' },
  34: { bn: 'মামা, রিকশা কিন্তু প্লেন না, সাইড দেন!', en: 'Mama, a rickshaw is not a plane. Give me some room!' },
  35: { bn: 'রিকশা শুয়ে পড়ছে, এখন আমিও শুই!', en: 'The rickshaw is lying down. Now I will too!' },
  36: { bn: 'ভাড়া কিন্তু অর্ধেক দিব!', en: 'I am only paying half the fare!' },
  37: { bn: 'বাস থামবে না, আপনি থামেন!', en: 'The bus will not stop. You stop!' },
  38: { bn: 'মিটার নষ্ট, কিন্তু হর্ন ঠিক আছে!', en: 'The meter is broken, but the horn is fine!' },
  40: { bn: 'এই জ্যামে বসে আমার দাড়ি গজায়ে গেল!', en: 'I grew a beard sitting in this jam!' },
  41: { bn: 'জামাই আসছে, রাস্তা ছাড়েন, পোলাও ঠান্ডা হয়!', en: 'The groom is coming! Clear the road, the polao is getting cold!' },
  42: { bn: 'ওই প্লাস্টিক, বামে চাপ!', en: 'Hey, plastic! Squeeze left!' },
  43: { bn: 'ওই ভ্যান, বামে চাপ! ডানে বাস, পিছেও বাস!', en: 'Hey, van! Squeeze left! Bus on the right, bus behind too!' },
  44: { bn: 'ওস্তাদ, আস্তে! সামনে ভ্যান, ভিতরে হিরো!', en: 'Slowly, boss! A van ahead, with a hero in it!' },
  45: { bn: 'যান ওস্তাদ, ডাইনে ক্লিয়ার, বামে আল্লাহ ভরসা!', en: 'Go, boss! Right is clear, and for the left we trust in God!' },
  46: { bn: 'উঠেন উঠেন, সিট খালি! দাঁড়ানোর সিট!', en: 'Get in, get in, free seats! Standing seats!' },
  47: { bn: 'পিছনে যান ভাই, পিছনে পুরা মাঠ খালি!', en: 'Move to the back, brother! There is a whole field free!' },
  48: { bn: 'ওই মিয়া, বাসের রং উঠলে নতুন বাস কিনে দিবা!', en: 'Hey, mister! Scratch the paint and you buy us a new bus!' },
  49: { bn: 'নামলে নামেন, হাঁটলে আগে পৌঁছাবেন!', en: 'Get off if you like. Walking is faster!' },
  50: { bn: 'ওই বাস, আয়নাটা কি শুধু চুল আঁচড়ানোর জন্য?', en: 'Hey, bus! Is that mirror only for combing your hair?' },
  51: { bn: 'বড় গাড়ি বলে কি রাস্তা কিনে নিছেন?', en: 'You are big, so you bought the road?' },
  52: { bn: 'বেল দিছি তিনবার, এখন কি চিঠি দিব?', en: 'I rang three times. Should I write you a letter?' },
  53: { bn: 'আস্তে মামা, আমার ব্রেক হইল আমার পা!', en: 'Slowly, mama! My brakes are my feet!' },
  54: { bn: 'ওই ভ্যান, লাইনে থাকো! লাইন কোনটা, সেইটা আমিও জানি না!', en: 'Hey, van, stay in your lane! Which lane? I have no idea either!' },
  55: { bn: 'মামা, জানালা দিয়ে ফুচকা ঢুকে গেছে!', en: 'Mama, fuchka just flew in through the window!' },
  57: { bn: 'গেল গেল গেল! না, যায় নাই। চা দেন।', en: 'Gone, gone, gone! No, still alive. More tea, please.' },
  58: { bn: 'ওই ভ্যান, বামে চাপ!', en: 'Hey, van! Squeeze left!' },
};

export const MOMENTS: Record<Moment, { by: Speaker; files: number[]; /** A more important line cuts off a less important one. */ weight: number; /** Seconds before this moment may speak again. */ rest: number; /** Seconds after the moment itself. */ wait: number }> = {
  start: { by: 'driver', files: [1], weight: 2, rest: 0, wait: 0.4 },
  horn: { by: 'driver', files: [2], weight: 1, rest: 22, wait: 0.25 },
  kerb: { by: 'driver', files: [3], weight: 1, rest: 25, wait: 0.1 },
  crateLost: { by: 'driver', files: [4], weight: 3, rest: 12, wait: 0.15 },
  knock: { by: 'driver', files: [5], weight: 2, rest: 15, wait: 0.35 },
  perfect: { by: 'driver', files: [6], weight: 3, rest: 30, wait: 0.35 },
  hurry: { by: 'driver', files: [7], weight: 4, rest: 25, wait: 0 },
  rain: { by: 'driver', files: [8], weight: 2, rest: 40, wait: 1.1 },
  over: { by: 'driver', files: [9], weight: 5, rest: 0, wait: 0.75 },
  // A man on the footpath.
  manScared: { by: 'man', files: [10, 17, 11], weight: 2, rest: 9, wait: 0.05 },
  manPavement: { by: 'man', files: [12], weight: 2, rest: 25, wait: 0.05 },
  manDown: { by: 'man', files: [13, 14], weight: 3, rest: 9, wait: 0.7 },
  manAngry: { by: 'man', files: [15, 16], weight: 2, rest: 9, wait: 0.1 },
  womanScared: { by: 'apa', files: [18, 25, 19], weight: 2, rest: 9, wait: 0.05 },
  womanPavement: { by: 'apa', files: [20], weight: 2, rest: 25, wait: 0.05 },
  womanDown: { by: 'apa', files: [21, 22], weight: 3, rest: 9, wait: 0.7 },
  womanAngry: { by: 'apa', files: [23], weight: 2, rest: 15, wait: 0.1 },
  // Just missed. She says it herself; for a man, somebody watches from his tea.
  womanSafe: { by: 'apa', files: [24], weight: 2, rest: 20, wait: 0 },
  onlooker: { by: 'onlooker', files: [57], weight: 2, rest: 30, wait: 0 },
  // Arguments on the road.
  rickshawHonk: { by: 'puller', files: [52, 53], weight: 2, rest: 10, wait: 0.3 },
  cngHonk: { by: 'cng', files: [54], weight: 2, rest: 15, wait: 0.3 },
  fuchkaFlies: { by: 'passenger', files: [55], weight: 3, rest: 20, wait: 1.1 },
  hornAtBus: { by: 'driver', files: [50, 51], weight: 2, rest: 12, wait: 0.25 },
  // You drive on while the officer holds your road back.
  police: { by: 'police', files: [58], weight: 2, rest: 14, wait: 0.05 },
  // The sellers and their carts.
  fuchkaCart: { by: 'fuchkawala', files: [26, 27, 28], weight: 3, rest: 5, wait: 0.55 },
  jhalmuriCart: { by: 'jhalmuriwala', files: [29, 30], weight: 3, rest: 5, wait: 0.55 },
  cartFine: { by: 'fuchkawala', files: [32], weight: 3, rest: 30, wait: 0.7 },
  fuchkaCall: { by: 'fuchkawala', files: [33], weight: 1, rest: 40, wait: 0 },
  shopHit: { by: 'shopkeeper', files: [31], weight: 3, rest: 25, wait: 0.4 },
  // More of the road.
  rickshawClose: { by: 'oldPuller', files: [34], weight: 2, rest: 25, wait: 0 },
  rickshawDown: { by: 'oldPuller', files: [35], weight: 3, rest: 12, wait: 0.8 },
  riderDown: { by: 'rider', files: [36], weight: 3, rest: 12, wait: 0.8 },
  busPasses: { by: 'helper', files: [37], weight: 2, rest: 30, wait: 0 },
  cngHorn: { by: 'cngToo', files: [38], weight: 2, rest: 25, wait: 0.35 },
  jamWait: { by: 'stuck', files: [40], weight: 1, rest: 40, wait: 0 },
  wedding: { by: 'guest', files: [41], weight: 2, rest: 40, wait: 0 },
  // The helper who hangs in the door of the bus.
  busHonk: { by: 'helper', files: [42, 43, 44], weight: 2, rest: 7, wait: 0.3 },
  busHit: { by: 'helper', files: [48], weight: 3, rest: 15, wait: 0.35 },
  busStands: { by: 'helper', files: [46, 47], weight: 1, rest: 20, wait: 0 },
  busDrives: { by: 'helper', files: [45], weight: 1, rest: 45, wait: 0 },
  busJam: { by: 'helper', files: [49], weight: 1, rest: 30, wait: 0 },
};

/** Seconds of quiet that small talk (weight 1) and ordinary lines (weight 2) wait for. Accidents don't wait. */
const QUIET = [0, 5, 1.5, 0, 0, 0];

/** Decides if a line may be spoken now, so the street is funny and not a radio. */
export class Mouth {
  private last = new Map<Moment, number>();
  private next = new Map<Moment, number>();
  private until = -9;
  private weight = 0;

  /** The line to speak now, or null. `length` tells how long a line takes in seconds, or 0 if it isn't there. */
  pick(moment: Moment, now: number, length: (file: number) => number): number | null {
    const { files, weight, rest, wait } = MOMENTS[moment], before = this.last.get(moment);
    if (before !== undefined && now - before < rest) return null;
    if (now < this.until && weight <= this.weight) return null;
    if (now < this.until + QUIET[weight] && weight <= this.weight) return null;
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
  reset() { this.last.clear(); this.until = -9; }
}
