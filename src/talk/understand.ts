import type { Tone } from './customers';
import type { Move } from './haggle';

/** Bangla digits become ordinary ones. */
const digits = (text: string) => text.replace(/[০-৯]/g, d => String(d.charCodeAt(0) - 0x9e6));

/** The price in a sentence. "I have 2 kids, give me 80 taka" means 80: a number next to money words wins, then the biggest one. */
export function findPrice(text: string): number | null {
  const plain = digits(text).replace(/(\d),(?=\d{3}\b)/g, '$1');
  const money = plain.match(/(?:৳|tk\.?|taka|bdt)\s*(\d{1,6})/i) ?? plain.match(/(\d{1,6})\s*(?:৳|tk\b|taka|bdt|টাকা|টা\b)/i);
  if (money) return Number(money[1]);
  const all = [...plain.matchAll(/\d{1,6}/g)].map(m => Number(m[0]));
  return all.length ? Math.max(...all) : null;
}

const MONEY = '(?:৳|tk\\.?|taka|bdt|টাকা|টা)', MORE = '(?:more|extra|beshi|besi|aro|aaro|বেশি|বেশী|আরও|আরো)';
const NUMBER_FIRST = new RegExp(`(\\d{1,6})\\s*${MONEY}?\\s*${MORE}(?![\\w\\u0980-\\u09ff])(?!\\s*(?:na|না|than))`, 'i');
const MORE_FIRST = new RegExp(`(?:^|[^\\w\\u0980-\\u09ff])(?:${MORE}|\\+|plus|add)\\s*${MONEY}?\\s*(\\d{1,6})`, 'i');

/** "20 taka more" is not a price of 20. It is 20 on top of the offer. */
export function findExtra(text: string): number | null {
  const plain = digits(text), found = plain.match(NUMBER_FIRST) ?? plain.match(MORE_FIRST);
  return found && !/\b(no|not) more\b/i.test(plain) ? Number(found[1]) : null;
}

const RUDE = /\b(stupid|idiot|shut up|fool|cheap(skate)?|liar|thief|bokachoda|pagol naki|faltu|chor|kipta|kripon)\b|বোকা|চোর|ফালতু|কৃপণ|কিপটা|মিথ্যু/i;
const SAD = /\b(tired|hungry|children|kids|family|sick|poor|rent|dawn|old battery|koshto|gorib|khuda|osustho)\b|কষ্ট|গরিব|ক্ষুধা|বাচ্চা|পরিবার|অসুস্থ|ক্লান্ত|ভোর/i;
const JOKE = /\b(ha(ha)+|lol|joke|sing|dance|moj+a)\b|হা ?হা|মজা|গান|নাচ|😂|😄|🤣/i;
const POLITE = /\b(please|kindly|thank|sir|madam|respect|doya|plz|apni|bhai|apa|chacha|khala|uncle|salam|assalamu)\b|দয়া|দয়া|প্লিজ|ধন্যবাদ|ভাই|আপা|চাচা|খালা|আংকেল|স্যার|সালাম/i;
const TAKE = /\b(deal|ok(ay)?|agreed?|accept|done|yes|sure|fine|raji|thik ?ache|cholbe|accha|hobe)\b|রাজি|ঠিক আছে|ঠিক আছে|চলবে|আচ্ছা|হ্যাঁ/i;
const REFUSE = /\b(no deal|no thanks|not interested|forget it|bye|goodbye|jabo na|parbo na|lagbe na)\b|যাব না|যাবো না|পারব না|পারবো না|লাগবে না|থাক/i;
const NOT = /\b(no|not|don'?t|can'?t|na)\b|\?|না(?=\s|$|।)/i;

/** Works out what a typed answer means, without any AI. `offer` is what the customer pays now. */
export function understand(text: string, offer = 0): Move {
  const extra = findExtra(text), ask = extra !== null ? offer + extra : findPrice(text);
  const tone: Tone = RUDE.test(text) ? 'rude' : SAD.test(text) ? 'sad' : JOKE.test(text) ? 'joke' : POLITE.test(text) ? 'polite' : 'plain';
  if (ask === null && REFUSE.test(text)) return { does: 'refuse', ask, tone };
  if (ask === null && TAKE.test(text) && !NOT.test(text) && tone !== 'rude') return { does: 'take', ask, tone };
  return { does: 'ask', ask, tone };
}
