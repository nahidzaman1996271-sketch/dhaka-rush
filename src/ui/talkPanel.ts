import type { Run } from '../sim/run';
import { aiState, askAi } from '../talk/ask';
import { ANSWERS, withPrice, type Customer, type Language, type Tone } from '../talk/customers';
import { quickAsks, type Move, type Outcome } from '../talk/haggle';
import { understand } from '../talk/understand';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** Keys do nothing at first, so a button held while parking doesn't answer by accident. */
const DEAF = 450;

export interface TalkHooks {
  spoke(customer: Customer, line: string, outcome: Outcome | 'hello'): void;
  done(outcome: 'deal' | 'bye', line: string): void;
  language(language: Language): void;
}

/** The small words round the talk, in the language of the talk. */
const WORDS = {
  en: { patience: 'Patience', offer: 'Offer', own: 'Or type your own answer', send: 'Say it', tap: 'Tap an answer.', keys: (n: number) => `Press 1 to ${n}, or Enter to type.`, ai: { unknown: '', on: 'An AI plays this customer.', off: 'AI is off: written lines.', busy: 'AI is busy: written lines.' } },
  bn: { patience: 'ধৈর্য', offer: 'দর', own: 'অথবা নিজের কথা লিখুন', send: 'বলুন', tap: 'একটা উত্তর বেছে নিন।', keys: (n: number) => `১ থেকে ${n.toLocaleString('bn-BD')} চাপুন, লিখতে Enter।`, ai: { unknown: '', on: 'এই চরিত্রে কথা বলছে AI।', off: 'AI বন্ধ: লেখা সংলাপ।', busy: 'AI ব্যস্ত: লেখা সংলাপ।' } },
};

/** The words of a bargain. It asks the rules for every price and never works one out itself. */
export class TalkPanel {
  private box = document.querySelector<HTMLElement>('.talk')!;
  private run: Run | null = null;
  private who!: Customer;
  private line: { text: string; price: number } = { text: '', price: 0 };
  private you = '';
  private before: string[] = [];
  private answers: { move: Move; text: string }[] = [];
  private opened = 0;
  private waiting = false;
  private turn = 0;
  /** Rises with every new bargain, so a late reply from the AI can't land in the next one. */
  private visit = 0;

  constructor(private hooks: TalkHooks, private language: Language) {
    $<HTMLFormElement>('talk-form').onsubmit = e => { e.preventDefault(); void this.typed(); };
    $('talk-language').onclick = () => this.hooks.language(this.language === 'en' ? 'bn' : 'en');
    $('talk-say').addEventListener('keydown', e => { if (e.code === 'Escape') { $('talk-say').blur(); e.stopPropagation(); } });
  }

  open(run: Run) {
    if (!run.talk) return;
    this.visit++;
    this.run = run; this.who = run.talk.customer; this.before = []; this.you = ''; this.waiting = false;
    this.opened = performance.now();
    this.box.hidden = false;
    document.body.dataset.talk = '';
    $<HTMLInputElement>('talk-say').value = '';
    this.customerSays(this.pick(this.who.lines[this.language].hello), 'hello');
  }

  close() {
    this.visit++;
    this.run = null;
    this.box.hidden = true;
    delete document.body.dataset.talk;
    if (this.box.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  }

  /** What was said stays as it was. From now on both sides use the new language. */
  speak(language: Language) {
    if (language === this.language) return;
    this.language = language;
    if (this.run?.talk) { this.line.text = this.pick(this.who.lines[language][this.run.talk.state === 'last' ? 'last' : this.before.length > 1 ? 'more' : 'hello']); this.draw(); }
  }

  /** Returns true if the key was meant for the bargain. */
  press(code: string): boolean {
    if (!this.run) return false;
    if (code === 'Enter' && document.activeElement === document.body) { $('talk-say').focus(); return true; }
    const n = /^(?:Digit|Numpad)([1-4])$/.exec(code);
    if (n && performance.now() - this.opened > DEAF) this.quick(Number(n[1]) - 1);
    return !!n;
  }

  private pick(lines: string[]) { return lines[this.turn++ % lines.length]; }

  private quick(n: number) {
    const a = this.answers[n];
    if (a && !this.waiting) this.play(a.move, a.text);
  }

  /** Typed words go to the AI. If it doesn't answer, simple rules read them instead. */
  private async typed() {
    const box = $<HTMLInputElement>('talk-say'), said = box.value.trim(), talk = this.run?.talk;
    if (!said || !talk || this.waiting) return;
    box.value = '';
    const { visit } = this;
    this.waiting = true; this.you = said;
    this.draw();
    const ai = await askAi({ customer: this.who.id, language: this.language, offer: talk.offer, last: talk.state === 'last', said, before: this.before.slice(-6) });
    if (visit !== this.visit) return;
    this.waiting = false;
    const simple = understand(said, talk.offer);
    // Digits in the text are certain, so they win over what the AI heard.
    const move: Move = ai ? { does: simple.ask !== null ? 'ask' : ai.does, ask: simple.ask ?? ai.ask, tone: ai.tone } : simple;
    this.play(move, said, ai?.lines);
  }

  private play(move: Move, said: string, lines?: Partial<Record<Outcome, string>>) {
    const { run } = this, talk = run?.talk;
    if (!run || !talk) return;
    const outcome = run.say(move)!;
    this.you = said;
    this.before.push(`Driver: ${said}`.slice(0, 220));
    this.customerSays(lines?.[outcome] ?? this.pick(this.who.lines[this.language][outcome]), outcome, talk.offer);
    if (outcome === 'deal' || outcome === 'bye') this.finish(outcome);
  }

  private finish(outcome: 'deal' | 'bye') {
    const line = withPrice(this.line.text, this.line.price, this.language);
    this.close();
    this.hooks.done(outcome, line);
  }

  private customerSays(text: string, outcome: Outcome | 'hello', price = this.run!.talk!.offer) {
    const jump = this.line.price !== price && outcome === 'more';
    this.line = { text, price };
    const line = withPrice(text, price, this.language);
    this.before.push(`You: ${line}`.slice(0, 220));
    this.hooks.spoke(this.who, line, outcome);
    if (this.run?.talk) this.draw();
    if (jump) $('talk-offer').animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 280, easing: 'ease-out' });
  }

  private draw() {
    const talk = this.run!.talk!, lang = this.language, says = ANSWERS[lang];
    $('talk-name').textContent = this.who.name[lang];
    $('talk-load').textContent = lang === 'bn' ? `${this.who.load.bn} পাঠাতে চান` : `has ${this.who.load.en} to send`;
    $('talk-offer').textContent = withPrice('{price}', talk.offer, 'en');
    document.querySelectorAll('.talk .patience i').forEach((dot, n) => { dot.classList.toggle('none', n >= this.who.patience); dot.classList.toggle('gone', n >= talk.patience); });
    $('talk-you').textContent = this.you ? `${lang === 'bn' ? 'আপনি' : 'You'}: ${this.you}` : '';
    $('talk-line').textContent = this.waiting ? '…' : withPrice(this.line.text, talk.offer, lang);
    $('talk-line').classList.toggle('wait', this.waiting);
    const asks = quickAsks(talk), text = (kind: keyof typeof says, price = talk.offer) => withPrice(says[kind][this.turn % says[kind].length], price, lang);
    const ask = (tone: 'polite' | 'sad' | 'joke'): { move: Move; text: string } => ({ move: { does: 'ask', ask: asks[tone], tone: tone as Tone }, text: text(tone, asks[tone]) });
    const take = { move: { does: 'take', ask: null, tone: 'plain' } as Move, text: text('take') };
    this.answers = talk.state === 'last' ? [take, { move: { does: 'refuse', ask: null, tone: 'plain' }, text: text('no') }] : [take, ask('polite'), ask('sad'), ask('joke')];
    $('talk-answers').replaceChildren(...this.answers.map((a, n) => {
      const b = document.createElement('button'), key = document.createElement('kbd');
      b.type = 'button'; b.disabled = this.waiting; key.textContent = String(n + 1);
      b.append(key, a.text);
      b.onclick = () => this.quick(n);
      return b;
    }));
    // Says honestly who is answering.
    const words = WORDS[lang];
    $('talk-hint').textContent = `${document.body.hasAttribute('data-touch') ? words.tap : words.keys(this.answers.length)} ${words.ai[aiState]}`;
    $('talk-patience').textContent = words.patience; $('talk-offers').textContent = words.offer; $('talk-send').textContent = words.send;
    $<HTMLInputElement>('talk-say').placeholder = words.own;
    $('talk-language').textContent = lang === 'en' ? 'বাংলায় কথা বলুন' : 'Talk in English';
  }
}
