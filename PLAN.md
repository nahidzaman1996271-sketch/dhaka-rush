# Dhaka Rush: the plan

This is the first plan, kept as it was written before any game code. What really happened is in [BUILD_LOG.md](BUILD_LOG.md).

## The game in one paragraph

You drive a battery rickshaw-van through a busy, rainy, made-up city inspired by Dhaka. One shift lasts five minutes. Pick up jobs, squeeze through traffic, keep the cargo from falling off, and argue about the price with customers who really answer you. Earn enough taka to upgrade the van, then try one more shift.

## What changed from the first idea

| First idea | Now | Why |
|---|---|---|
| Flat 2D view from above | 3D, with the camera behind the van | It feels closer to an open city. Judges score gameplay first. Nahid didn't like the pixel look of the last game |
| A slide about business value | One line only | This event does not score business value |
| Many features | One very good five-minute shift | "One more run" is the official test for gameplay |
| Long description, uploaded video | PDF slides, YouTube link, cover image | That is what the event page asks for |

## What makes it fun

1. **Driving.** The van is slow, wobbly and full of character. Near misses fill a combo, the horn clears a path, and hard turns can tip the cargo.
2. **Cargo with a personality.** Eggs crack, tea spills, a fridge makes the van heavy, a goat gets bored.
3. **Haggling.** Customers have a mood and a secret top price. You type or speak in Bangla or English. The AI plays the customer, but the game's own code decides which prices are allowed.
4. **A city that reacts.** An AI director looks at how you are driving and picks from a fixed list: jam, rainstorm, wedding procession, broken signal, tea break. It also writes a funny newspaper headline about your shift.

No weapons, no crime, no real brands, no real map. Nothing taken from GTA.

## How each score is earned

| Judges look at | Our answer |
|---|---|
| Gameplay | Fun in the first 30 seconds, five-minute shifts, upgrades, daily challenge |
| Use of AI | Inside: haggling, city director, headlines. Outside: code, voices, test drivers. All listed in the README |
| Technical execution | 60 frames a second on the GTX 1650, at least 30 on Intel graphics. If the AI fails, written lines take over |
| Architecture and code | The game rules run without graphics, so robot drivers can play hundreds of shifts as tests |

## How it is built

- **Three.js, TypeScript and Vite.** It runs in a browser, so judges only need a link.
- **Models made in code by us.** This keeps everything original and the download small.
- **Three separate parts:** rules (driving, traffic, jobs, money), graphics and sound, and AI. Each can be tested alone.
- **A small server part on Netlify** keeps the AI key secret and limits use per player. We already have an account there. Gemini's free limit was 15 requests a minute on our KrishiDak key, so written lines must be good enough to play with.
- **Voices:** ElevenLabs lines made in advance and shipped as files, if we get a free code. Otherwise the browser's own voice. No cost per player.

## Steps

| By | What | Try it by |
|---|---|---|
| Dec 31 | A van you can drive around a few streets | **Decision: is driving alone fun? If not, we fix that first** |
| Jan 4 | City, traffic, jobs, timer, money | Playing one full shift |
| Jan 8 | Haggling and the city director | Arguing with a customer in Bangla |
| Jan 9–10 | Pause for United Hacks | |
| Jan 15 | Rain, sound, voices, upgrades, title screen | Playing ten shifts |
| Jan 20 | Online version, tested by three friends | Fixing the five worst problems |
| Jan 24 | Stop adding things. KrishiDak is submitted this week too | |
| Jan 28 | Video, slides, cover image, submit | Three days before the deadline |

If time runs short we drop, in this order: daily challenge, upgrades beyond three, the goat. Never driving, haggling or stability.

## Who does what

- **Nahid:** decides how driving should feel, plays every version, records the voice for the video, collects feedback from friends.
- **Kaif:** customers. Writes their characters, jokes, Bangla lines and secret prices in one data file, then tests haggling.
- **Claude Code:** code, tests, 3D models and documents. Listed honestly.

Each step gets its own branch, so nobody overwrites anybody else.

## Needed from Nahid and Kaif

1. OK for this plan.
2. Kaif joins the team on the Starfield page. The rules say 18 or older.
3. Apply for the free ElevenLabs code: one month, and only 100 codes exist. A finished profile and a team raise the chance.
4. Before going online or making the code public, Claude Code asks first.
