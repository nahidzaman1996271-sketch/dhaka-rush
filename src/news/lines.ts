import type { Happening } from '../sim/director';
import type { Language } from '../talk/customers';
import type { Paper, RunFacts } from './protocol';

type Both<T> = Record<Language, T>;
/** News lines for when the AI is off or slow. */
export const FLASHES: Both<Record<Happening, string[]>> = {
  en: {
    rain: ['Clouds over the city have run out of patience.', 'Umbrella sellers report the best day of their lives.'],
    jam: ['Two buses are discussing who should reverse. Neither will.', 'Traffic has stopped so that everyone can look at the traffic.'],
    wedding: ['A groom is on his way. So are all of his cousins, with drums.', 'Wedding on the road! The band knows one song, very loudly.'],
    calm: ['Nothing is happening in Dhaka. Experts are worried.', 'The roads are quiet. Tea stalls suspect a trick.'],
  },
  bn: {
    rain: ['শহরের মেঘের ধৈর্য শেষ।', 'ছাতাওয়ালাদের আজ জীবনের সেরা দিন।'],
    jam: ['দুই বাস তর্ক করছে কে পেছাবে। কেউই পেছাবে না।', 'জ্যাম দেখতে গিয়ে আরও জ্যাম লেগেছে।'],
    wedding: ['বর আসছে! সঙ্গে সব মামাতো ভাই আর ঢোল।', 'রাস্তায় বিয়ে! ব্যান্ড একটাই গান জানে, খুব জোরে।'],
    calm: ['ঢাকায় কিছুই ঘটছে না। বিশেষজ্ঞরা চিন্তিত।', 'রাস্তা ফাঁকা। চায়ের দোকান সন্দেহ করছে।'],
  },
};
/** What it means for you. The game always writes this itself. */
export const ADVICE: Both<Record<Happening, string>> = {
  en: { rain: 'Wet road: brake early. Deliveries in the rain pay ৳15 more.', jam: 'The red road on your map is full. Go round it, or squeeze through.', wedding: 'Pass the wedding slowly and you get a present.', calm: 'Enjoy the open road.' },
  bn: { rain: 'রাস্তা পিছল: আগে ব্রেক করুন। বৃষ্টিতে ডেলিভারি দিলে ৳১৫ বেশি।', jam: 'ম্যাপে লাল রাস্তাটা আটকে আছে। ঘুরে যান, নয়তো ফাঁক গলে যান।', wedding: 'বিয়ের পাশ দিয়ে আস্তে গেলে উপহার পাবেন।', calm: 'ফাঁকা রাস্তা উপভোগ করুন।' },
};
export const PAPER: Both<{ name: string; under: string; advert: string; wait: string; written: string; ai: string }> = {
  en: { name: 'The Daily Jam', under: 'Late, like everything else on this road', advert: 'Small ads', wait: 'The press is running…', written: 'Written by our own staff', ai: 'Written by our AI reporter' },
  bn: { name: 'দৈনিক জ্যাম', under: 'এই রাস্তার সবকিছুর মতোই দেরিতে', advert: 'ছোট বিজ্ঞাপন', wait: 'ছাপা চলছে…', written: 'নিজস্ব প্রতিবেদক', ai: 'আমাদের AI প্রতিবেদক' },
};

const bn = (n: number) => n.toLocaleString('bn-BD', { useGrouping: false });

/** The paper without an AI. The strangest thing that happened makes the headline. */
export function writtenPaper(f: RunFacts, before: readonly Happening[], language: Language): Paper {
  const rain = before.includes('rain'), wedding = before.includes('wedding');
  if (language === 'bn') {
    const story = `চালক ${bn(f.delivered)}টি ডেলিভারি দিয়ে ৳${bn(f.taka)} আয় করেছেন।${f.knocked ? ` পথে ${bn(f.knocked)} জন পড়ে গেছেন, সবাই উঠে বকাও দিয়েছেন।` : ' একজন পথচারীও পড়েননি, যা নিজেই একটা খবর।'}${rain ? ' বৃষ্টি তাঁকে থামাতে পারেনি।' : ''}`;
    const headline = f.gifts ? 'বিয়েবাড়ির উপহার নিয়ে গেলেন ভ্যানচালক' : f.carts ? 'ফুচকার গাড়ি উড়ল, শহর শোকাহত' : f.knocked > 3 ? 'সাবধান! এই ভ্যান কাউকে চেনে না' : f.delivered > 5 ? 'এক ভ্যানেই চলছে গোটা শহর' : f.delivered ? 'মাল পৌঁছেছে, চালকও প্রায় অক্ষত' : 'ভ্যান বের হলো, মাল পৌঁছাল না';
    return { headline, story, advert: 'হারিয়েছে: একটি কাঠের বাক্স। পেলে জানাবেন, কোথায় পড়েছে চালকও জানেন না।' };
  }
  const n = (count: number, one: string, more: string) => `${count} ${count === 1 ? one : more}`;
  const story = `A van driver made ${n(f.delivered, 'delivery', 'deliveries')} today and earned ৳${f.taka}. ${f.knocked ? `On the way ${n(f.knocked, 'person', 'people')} fell over. All got up again and had plenty to say.` : 'Not one person was knocked over, which is news in itself.'}${rain ? ' The rain tried to stop the van and failed.' : ''}${wedding && !f.gifts ? ' A wedding is still waiting for good wishes.' : ''}`;
  const headline = f.gifts ? 'Van driver leaves wedding with a present' : f.carts ? 'Snacks take flight as van meets food cart' : f.knocked > 3 ? 'Van driver meets the whole street, one by one' : f.delivered > 5 ? 'One small van is now carrying the entire city' : f.delivered ? 'Crates arrive, driver mostly in one piece' : 'Van leaves with crates, crates never heard of again';
  return { headline, story, advert: 'Lost: one wooden crate. If found, please tell the driver, who also has no idea.' };
}
