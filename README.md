# Dhaka Rush

A 3D driving game for the browser. You drive a battery rickshaw-van through a made-up part of Dhaka and deliver crates before the clock runs out. Swing the van too hard and the crates fall off.

Made for the Starfield Labs Ultimate AI Game Hackathon. This is the first step: driving, cargo, one city and a timer. Customers who bargain with you, traffic and a city that reacts come next (see [PLAN.md](PLAN.md)).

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
| H | horn |
| R | start again |
| M | sound on or off |

A game controller works in theory: right trigger to go, left trigger to brake, left stick to steer. It has not been tested with a real one yet.

## How the code is split

- `src/sim`: the rules. Driving, cargo, city, timer, and a robot driver. No graphics, so the tests can play whole runs in a moment.
- `src/view`: the picture, drawn with Three.js.
- `src/audio`: every sound, made in code.
- `src/ui`: the words, numbers and small map.

`npm test` runs the checks. `npm run build` makes the files for a website.

## Which AI tool did what

Claude Code (Claude Opus) wrote the code, the shapes, the textures and the sounds, following directions from the team. The team chooses the idea, the design and the feel, and tests the game by playing.

There is no AI inside the game yet. That is planned for the next steps.

See [CREDITS.md](CREDITS.md) for the libraries and [BUILD_LOG.md](BUILD_LOG.md) for the history.
