# Dhaka Rush

A 3D driving game for the browser. You drive a battery rickshaw-van through a made-up part of Dhaka and deliver crates before the clock runs out. Swing the van too hard and the crates fall off. Perfect deliveries in a row pay a growing bonus. People walk on the footpaths: use the horn, because not everyone is looking. If you knock someone over they get up and shout, and you lose 20 taka and your bonus.

After each delivery the customer offers you the next load, and you bargain over the price. Eight customers have their own character, secret top price, and way of talking, in English and Bangla. Press 1 to 4 for quick answers or type your own.

The roads have cycle rickshaws with passengers, CNGs, buses and traffic police at the busy crossings. Everyone keeps left. Fuchka and jhalmuri sellers work on the footpaths, and their carts fly if you hit them. Day turns into night while you play. **Free drive** has no timer: go wherever you like and deliver only if you want to.

Made for the Starfield Labs Ultimate AI Game Hackathon by Nahid Ibn Zaman and friends. The street voices are our own.

## Play in the browser

**https://dhaka-rush.netlify.app** (free, no account, on a computer or a phone)

The AI customers are switched on there. If many people play at once, some get the written lines for a moment.

## Play on Android

Download [Dhaka-Rush.apk](https://github.com/nahidzaman1996271-sketch/dhaka-rush/releases/latest/download/Dhaka-Rush.apk) (5 MB, Android 9 or newer) and open it on your phone. Android asks if you trust apps from outside the Play Store. The game needs no internet. In this version customers use their written lines, not the AI.

GitHub builds the app from this code: see `android/` and `.github/workflows/android.yml`.

## Play it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run dev
```

Then open http://localhost:5190. On Windows you can double-click `Play.cmd` instead.

| Key | What it does |
| --- | --- |
| W A S D or arrows | drive |
| Space | hand brake, to slide |
| H | horn, so people jump aside |
| N | day or night |
| R | start again |
| M | sound on or off |
| Esc or P | pause and settings (sound, music, calmer camera, day or night) |

**On a phone or tablet** the controls appear on the glass: a steering bar under the left thumb; Go, Back, Slide and Horn under the right. Slide your thumb from Go to Slide to drift. Hold the phone sideways for the widest view (Android turns by itself when you press Start); upright works too. Phones start with a lighter picture and raise it by themselves as far as it stays smooth.

A game controller works in theory: right trigger to go, left trigger to brake, left stick to steer. It has not been tested with a real one yet.

The city has a director. Every half minute or so it brings rain (slippery roads, better pay), a traffic jam on one road, or a wedding procession that gives you a present if you pass slowly. After a run you read about yourself in a newspaper, "The Daily Jam", with a picture from your own drive. In a free drive, press Esc and choose "Finish and read the paper".

What you earn goes to your garage, also from a free drive or a run you stop early. There you buy better tyres (for wet roads and kerbs), a stronger motor and ropes for the crates, three levels each. You can see every part on the van. Money and parts are saved in your browser.

### Turning on the AI customers

The game works without a key: customers then use written lines, and simple rules read what you type. For AI customers, copy `.env.example` to `.env`, put a Gemini key in it and start the game again. The key stays on the server part and never reaches the browser. What you type while bargaining is sent to Google's Gemini. For the city and the newspaper, only counts from your run are sent (money, deliveries, crates and so on).

## How the code is split

- `src/sim`: the rules. Driving, cargo, city, traffic, food carts, timer, and a robot driver. No graphics, so the tests can play whole runs in a moment.
- `src/talk`: bargaining. `customers.ts` has every character, line and price, and is the file to edit. `haggle.ts` is the only place where a price changes.
- `src/sim/upgrades.ts`: the parts you can buy, with every price and effect.
- `src/sim/director.ts`: rain, jams and weddings, with every number that decides how hard they are. `src/news` has the news lines and the newspaper.
- `server`: the small part that asks the AI, hides the key and limits use.
- `src/view`: the picture, drawn with Three.js. `src/view/people` loads the people and bends their bodies on the graphics card.
- `tools`: prepares the people from the Microsoft Rocketbox files. You only need it to change who is in the game.
- `src/audio`: every sound and the music, made in code.
- `src/ui`: the words, numbers and small map.

`npm test` runs the checks. `npm run build` makes the files for a website.

## Which AI tool did what

Claude Code (Claude Opus) wrote the code, the city, the van, their textures and the sounds, and chose and prepared the people from an open library, following directions from the team. The team chooses the idea, the design and the feel, and tests the game by playing.

Inside the game, Google Gemini can play the customers when you type to them. It works out what you meant (a price, a joke, an insult) and writes the reply. It can't set a price: the game's own rules decide that, and the customer's secret top price is never sent to the AI. Replies with a price of their own, a link or odd text are thrown away. The AI is also the city's director and its reporter. It sees how the run is going, picks the next event from a list of what is allowed at that moment, and writes the news line. The game decides where, how long and how strong, and never hides a jam on the road of your next stop. In the newspaper, every number in the headline and story must be one that really happened, or the text is thrown away. If the AI is off, slow or over its limit, simple rules choose the events and the written lines take over and the screen says so.

See [CREDITS.md](CREDITS.md) for the libraries and [BUILD_LOG.md](BUILD_LOG.md) for the history.
