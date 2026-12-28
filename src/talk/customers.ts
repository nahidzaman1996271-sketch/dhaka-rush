/**
 * Everyone you can bargain with. This is the one file to edit for new jokes, lines and prices.
 *
 * Lines: `{price}` becomes the price. `more` and `last` need it, or the player can't see what is offered.
 * Money: 1 is a fair price for the trip. `first` is what they start with, `top` is the most they will ever pay.
 * `person` is which of the eight bodies they have (see public/people/people.json).
 */
export type Tone = 'plain' | 'polite' | 'joke' | 'sad' | 'rude';
export type Language = 'en' | 'bn';
export interface Lines { hello: string[]; more: string[]; last: string[]; deal: string[]; bye: string[] }
export interface Customer {
  id: string; person: number;
  name: Record<Language, string>; load: Record<Language, string>;
  /** For the AI: who this is and how they talk. */
  about: string;
  first: number; top: number;
  /** How many times you can ask before their last price. */
  patience: number;
  /** How far they come towards you each time, 0 to 1. */
  gives: number;
  likes: Tone; hates: Tone;
  /** Pitch of the voice, in hertz. */
  voice: number;
  lines: Record<Language, Lines>;
}

export const CUSTOMERS: readonly Customer[] = [
  {
    id: 'nasrin', person: 7, name: { en: 'Nasrin Apa', bn: 'নাসরিন আপা' }, load: { en: 'lunch boxes', bn: 'লাঞ্চ বক্স' },
    about: 'Runs an office lunch business. Always late, always on the phone, short sentences. Respects people who say a clear number. Has no time for sad stories.',
    first: 0.9, top: 1.35, patience: 2, gives: 0.6, likes: 'plain', hates: 'sad', voice: 250,
    lines: {
      en: {
        hello: ['Sixty hungry people are waiting. {price} for these lunch boxes, and go!', 'My phone has not stopped ringing. {price}. Can you leave now?'],
        more: ['I have no time for this. {price}.', 'Fine, {price}. The rice is getting cold!'],
        last: ['{price}. That is the last number. My phone is ringing again.'],
        deal: ['{price}, done. Why are you still standing here?', 'Good. {price}. Drive!'],
        bye: ['Forget it. I will carry them myself.'],
      },
      bn: {
        hello: ['ষাট জন মানুষ না খেয়ে বসে আছে। লাঞ্চ বক্সগুলো {price} টাকায় নিয়ে যান, তাড়াতাড়ি!', 'ফোন বেজেই যাচ্ছে। {price} টাকা দেব। এখনই যেতে পারবেন?'],
        more: ['এত কথার সময় নেই। {price} টাকা।', 'আচ্ছা, {price} টাকা। ভাত ঠান্ডা হয়ে যাচ্ছে!'],
        last: ['{price} টাকা। এটাই শেষ কথা। আবার ফোন বাজছে।'],
        deal: ['{price} টাকা, ঠিক আছে। এখনও দাঁড়িয়ে আছেন কেন?', 'বেশ, {price} টাকা। চালান!'],
        bye: ['থাক, আমি নিজেই নিয়ে যাব।'],
      },
    },
  },
  {
    id: 'rokeya', person: 6, name: { en: 'Rokeya Khala', bn: 'রোকেয়া খালা' }, load: { en: 'pickle jars', bn: 'আচারের বয়াম' },
    about: 'Sells home-made mango pickle. The sharpest bargainer on the street, warm but proud. Loves good manners. Compares every price with ten years ago.',
    first: 0.6, top: 1.25, patience: 4, gives: 0.35, likes: 'polite', hates: 'rude', voice: 215,
    lines: {
      en: {
        hello: ['Come here, my son. {price} for my pickle jars. Ten years ago it was half that.', 'Mango pickle, made by my own hands. {price}, and don\'t shake them.'],
        more: ['{price}? My heart hurts, but {price}.', 'For that money I could buy the van. {price}.', 'You drive a hard bargain. {price}.'],
        last: ['{price}, and I am already crying. Take it or leave it.'],
        deal: ['{price}. You have good manners, so all right.', '{price} then. Break one jar and I will find you.'],
        bye: ['Go, go. My nephew has a bicycle.'],
      },
      bn: {
        hello: ['এদিকে আসো বাবা। আচারের বয়ামগুলো {price} টাকা। দশ বছর আগে এর অর্ধেক ছিল।', 'নিজের হাতে বানানো আমের আচার। {price} টাকা দেব, ঝাঁকাবে না কিন্তু।'],
        more: ['বুকটা ফেটে যাচ্ছে, তবু {price} টাকা।', 'ওই টাকায় তো ভ্যানটাই কেনা যায়। {price} টাকা।', 'তুমি তো কম না! {price} টাকা।'],
        last: ['{price} টাকা, আমার কান্না পাচ্ছে। নিলে নাও, না নিলে যাও।'],
        deal: ['{price} টাকা। তোমার ব্যবহার ভালো, তাই রাজি।', 'আচ্ছা {price} টাকা। একটা বয়াম ভাঙলে খবর আছে।'],
        bye: ['যাও যাও, আমার ভাগ্নের সাইকেল আছে।'],
      },
    },
  },
  {
    id: 'tuli', person: 5, name: { en: 'Tuli', bn: 'তুলি' }, load: { en: 'exam books', bn: 'পরীক্ষার বই' },
    about: 'University student with an exam tomorrow and very little money. Honest and funny, nervous about the exam. Laughs at good jokes.',
    first: 0.7, top: 1.05, patience: 3, gives: 0.6, likes: 'joke', hates: 'rude', voice: 300,
    lines: {
      en: {
        hello: ['My exam is tomorrow and I just opened the books. {price}? Student price?', 'Can you take my books for {price}? I counted my coins twice.'],
        more: ['That is my lunch money... {price}?', 'Okay, okay, I will walk home. {price}.'],
        last: ['{price} is everything I have. Really. Look, an empty bag!'],
        deal: ['{price}! If I pass, you get sweets.', 'Yes! {price}. Please don\'t lose chapter seven.'],
        bye: ['Then I will fail in peace. Bye!'],
      },
      bn: {
        hello: ['কাল পরীক্ষা, বই আজকেই খুললাম। {price} টাকায় হবে? স্টুডেন্ট ভাড়া?', 'বইগুলো {price} টাকায় নেবেন? খুচরা দুইবার গুনেছি।'],
        more: ['এটা তো আমার দুপুরের খাবারের টাকা... {price} টাকা?', 'আচ্ছা আচ্ছা, আমি হেঁটে বাসায় যাব। {price} টাকা।'],
        last: ['{price} টাকাই আছে। সত্যি! এই দেখেন, ব্যাগ খালি।'],
        deal: ['{price} টাকা! পাস করলে মিষ্টি খাওয়াব।', 'ইয়েস! {price} টাকা। সাত নম্বর অধ্যায়টা হারাবেন না।'],
        bye: ['তাহলে শান্তিতে ফেল করি। বাই!'],
      },
    },
  },
  {
    id: 'karim', person: 4, name: { en: 'Karim Sir', bn: 'করিম স্যার' }, load: { en: 'office files', bn: 'অফিসের ফাইল' },
    about: 'Office manager who loves rules, forms and stamps. Speaks very formally. Has a good budget but wants a reason for every taka. Dislikes jokes at work.',
    first: 0.8, top: 1.6, patience: 3, gives: 0.4, likes: 'polite', hates: 'joke', voice: 125,
    lines: {
      en: {
        hello: ['Good day. The approved rate for these files is {price}. Three copies, please.', 'These files are urgent since last year. The budget says {price}.'],
        more: ['I would need a form for that. Without a form, {price}.', 'I can sign for {price}. My stamp is right here.'],
        last: ['{price}. Above that, a committee must meet, in March.'],
        deal: ['{price}, approved. Sign here, here and here.', 'Very well, {price}. Please keep the receipt.'],
        bye: ['Your application is rejected. Good day.'],
      },
      bn: {
        hello: ['শুভ দিন। এই ফাইলের অনুমোদিত ভাড়া {price} টাকা। তিন কপি লাগবে।', 'ফাইলগুলো গত বছর থেকে জরুরি। বাজেটে আছে {price} টাকা।'],
        more: ['তার জন্য ফরম লাগবে। ফরম ছাড়া {price} টাকা।', '{price} টাকা পর্যন্ত আমি সই করতে পারি। সিল সাথেই আছে।'],
        last: ['{price} টাকা। এর বেশি হলে কমিটি বসবে, মার্চ মাসে।'],
        deal: ['{price} টাকা, অনুমোদিত। এখানে, এখানে আর এখানে সই করুন।', 'ঠিক আছে, {price} টাকা। রসিদটা রাখবেন।'],
        bye: ['আপনার আবেদন বাতিল। ধন্যবাদ।'],
      },
    },
  },
  {
    id: 'rahim', person: 3, name: { en: 'Rahim Chacha', bn: 'রহিম চাচা' }, load: { en: 'eggs', bn: 'ডিম' },
    about: 'Old egg seller with a soft heart. Names his hens. Drove a rickshaw when he was young, so a tired driver\'s story moves him.',
    first: 0.65, top: 1.3, patience: 4, gives: 0.45, likes: 'sad', hates: 'rude', voice: 105,
    lines: {
      en: {
        hello: ['Three crates of eggs, nephew. {price}. Go gently, my hens worked hard.', 'These are from Moyna, my best hen. {price} to take them?'],
        more: ['I drove a rickshaw too, once. {price}.', 'Moyna would want me to say {price}.'],
        last: ['{price}, nephew. After that I must sell a hen.'],
        deal: ['{price}. Drink some tea on the way.', '{price}, then. Moyna trusts you.'],
        bye: ['No matter. Eggs are patient, and so am I.'],
      },
      bn: {
        hello: ['তিন খাঁচা ডিম, ভাতিজা। {price} টাকা। আস্তে চালাইও, মুরগিগুলা অনেক কষ্ট করছে।', 'এগুলা ময়নার ডিম, আমার সেরা মুরগি। {price} টাকায় নিবা?'],
        more: ['আমিও একসময় রিকশা চালাইতাম। {price} টাকা।', 'ময়না থাকলে কইত {price} টাকা।'],
        last: ['{price} টাকা, ভাতিজা। এর বেশি হইলে মুরগি বেচতে হইব।'],
        deal: ['{price} টাকা। পথে এক কাপ চা খাইও।', 'আইচ্ছা, {price} টাকা। ময়না তোমারে বিশ্বাস করে।'],
        bye: ['সমস্যা নাই। ডিমেরও ধৈর্য আছে, আমারও আছে।'],
      },
    },
  },
  {
    id: 'jamal', person: 2, name: { en: 'Jamal Bhai', bn: 'জামাল ভাই' }, load: { en: 'water pumps', bn: 'পানির মোটর' },
    about: 'Loud hardware shop owner who treats bargaining as a sport and enjoys a good fight over the price. Starts far too low on purpose. Loves a joke.',
    first: 0.5, top: 1.45, patience: 4, gives: 0.45, likes: 'joke', hates: 'sad', voice: 140,
    lines: {
      en: {
        hello: ['Brother! Best offer in Dhaka: {price}! Water pumps, nearly weightless!', '{price}! Don\'t laugh. All right, laugh, but {price}!'],
        more: ['Ha! Now we are bargaining! {price}!', 'You are killing me, brother! {price}!', 'My wife will hear about this. {price}!'],
        last: ['{price}! Final! I say that every time, but today I mean it!'],
        deal: ['{price}! What a match! Shake my hand!', 'You win, {price}. Come and work in my shop!'],
        bye: ['No deal! Good game, brother!'],
      },
      bn: {
        hello: ['ভাই! ঢাকার সেরা দাম: {price} টাকা! পানির মোটর, একদম হালকা!', '{price} টাকা! হাসবেন না। আচ্ছা হাসেন, কিন্তু {price} টাকা!'],
        more: ['হা হা! এইবার জমছে! {price} টাকা!', 'মাইরা ফেললেন ভাই! {price} টাকা!', 'বউ জানলে খবর আছে। {price} টাকা!'],
        last: ['{price} টাকা! ফাইনাল! রোজই বলি, কিন্তু আজকে সত্যি!'],
        deal: ['{price} টাকা! কী খেলা দেখালেন! হাত মেলান!', 'আপনি জিতছেন, {price} টাকা। আমার দোকানে চাকরি নেন!'],
        bye: ['হইল না! ভালো খেলছেন ভাই!'],
      },
    },
  },
  {
    id: 'rafi', person: 1, name: { en: 'Rafi', bn: 'রাফি' }, load: { en: 'loudspeakers', bn: 'সাউন্ড বক্স' },
    about: 'Young wedding DJ, very cool, calls everyone boss. The party starts soon, so he pays well if you are fun. Bored by boring people.',
    first: 0.8, top: 1.5, patience: 2, gives: 0.55, likes: 'joke', hates: 'plain', voice: 165,
    lines: {
      en: {
        hello: ['Boss! The wedding starts soon and the speakers are here. {price}?', 'No speakers, no dancing. {price}, boss, save the party!'],
        more: ['The bride\'s uncle is already dancing without music. {price}!', 'Boss, come on. {price}, and I play your song.'],
        last: ['{price}, boss. The uncle is still dancing. Hurry!'],
        deal: ['{price}! Boss, you are invited!', 'Done, {price}. Drop them like the bass. No wait, don\'t!'],
        bye: ['Okay boss. I will just sing.'],
      },
      bn: {
        hello: ['বস! একটু পরেই বিয়ে, আর সাউন্ড বক্স এখনও এখানে। {price} টাকা?', 'বক্স নাই তো নাচও নাই। {price} টাকা, বস, পার্টিটা বাঁচান!'],
        more: ['কনের চাচা গান ছাড়াই নাচতেছে। {price} টাকা!', 'বস, প্লিজ! {price} টাকা, আপনার পছন্দের গান বাজাব।'],
        last: ['{price} টাকা, বস। চাচা এখনও নাচতেছে। জলদি!'],
        deal: ['{price} টাকা! বস, আপনার দাওয়াত!', 'ডান, {price} টাকা। বক্স কিন্তু ফেলবেন না!'],
        bye: ['ওকে বস। আমি খালি গলায় গাই।'],
      },
    },
  },
  {
    id: 'hafiz', person: 0, name: { en: 'Hafiz Uncle', bn: 'হাফিজ আংকেল' }, load: { en: 'sweets', bn: 'মিষ্টি' },
    about: 'Gentle owner of a sweet shop. Generous, slow and kind, and offers food to everyone. Politeness melts him. Shouting makes him sad.',
    first: 0.85, top: 1.4, patience: 3, gives: 0.5, likes: 'polite', hates: 'rude', voice: 118,
    lines: {
      en: {
        hello: ['Have you eaten? No? First, a sweet. Then {price} for these boxes.', 'Fresh sweets for a birthday. {price}, and please don\'t eat them all.'],
        more: ['You look thin. {price}, and buy some rice.', 'Hmm. A sweet driver should get {price}.'],
        last: ['{price}, my dear. I also have to pay for sugar.'],
        deal: ['{price}. And one sweet for the road.', '{price}, happily. Drive safely, my dear.'],
        bye: ['No problem, my dear. Take a sweet anyway.'],
      },
      bn: {
        hello: ['খেয়েছেন? না? আগে একটা মিষ্টি খান। তারপর এই বাক্সগুলো {price} টাকায়।', 'জন্মদিনের টাটকা মিষ্টি। {price} টাকা দেব, সব খেয়ে ফেলবেন না।'],
        more: ['শুকিয়ে গেছেন। {price} টাকা নেন, ভাত খাবেন।', 'হুম। মিষ্টি মানুষের জন্য {price} টাকা।'],
        last: ['{price} টাকা, বাবা। চিনির দামও তো দিতে হয়।'],
        deal: ['{price} টাকা। আর রাস্তার জন্য একটা মিষ্টি।', '{price} টাকা, খুশি মনে দিলাম। সাবধানে যাবেন।'],
        bye: ['অসুবিধা নেই বাবা। তবু একটা মিষ্টি নিয়ে যান।'],
      },
    },
  },
];

/** What the buttons say for the player. */
export const ANSWERS: Record<Language, Record<'take' | 'polite' | 'joke' | 'sad' | 'no', string[]>> = {
  en: {
    take: ['Deal, {price}'], no: ['No thanks'],
    polite: ['Could you please make it {price}?', 'With respect, {price} would be fair.'],
    joke: ['{price}, and my van will sing for you!', '{price}! The tyres eat more than I do.'],
    sad: ['I have been driving since dawn. {price}?', 'My battery is old and so is my back. {price}?'],
  },
  bn: {
    take: ['রাজি, {price} টাকা'], no: ['না, থাক'],
    polite: ['দয়া করে {price} টাকা দেবেন?', 'কিছু মনে করবেন না, {price} টাকা হলে ভালো হয়।'],
    joke: ['{price} টাকা দেন, ভ্যান গান শোনাবে!', '{price} টাকা! টায়ার আমার চেয়ে বেশি খায়।'],
    sad: ['ভোর থেকে চালাচ্ছি। {price} টাকা?', 'ব্যাটারিও পুরান, কোমরও পুরান। {price} টাকা?'],
  },
};

export const withPrice = (line: string, price: number, language: Language) => line.replaceAll('{price}', language === 'bn' ? price.toLocaleString('bn-BD') : `৳${price}`);
