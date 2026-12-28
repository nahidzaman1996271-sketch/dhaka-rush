# Dhaka Rush

A 3D driving game for the browser. You drive a battery rickshaw-van through a made-up part of Dhaka and deliver crates before the clock runs out. Swing the van too hard and the crates fall off. Perfect deliveries in a row pay a growing bonus. People walk on the footpaths: use the horn, because not everyone is looking. If you knock someone over they get up and shout, and you lose 20 taka and your bonus.

The roads have cycle rickshaws with passengers, CNGs, buses and traffic police at the busy crossings. Everyone keeps left. Fuchka and jhalmuri sellers work on the footpaths, and their carts fly if you hit them. Day turns into night while you play. **Free drive** has no timer: go wherever you like and deliver only if you want to.

Made for the Starfield Labs Ultimate AI Game Hackathon. This is the first part: driving, cargo, people, traffic, one city and a timer. Customers who bargain with you and a city that reacts come next (see [PLAN.md](PLAN.md)).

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

A game controller works in theory: right trigger to go, left trigger to brake, left stick to steer. It has not been tested with a real one yet.

## How the code is split

- `src/sim`: the rules. Driving, cargo, city, traffic, food carts, timer, and a robot driver. No graphics, so the tests can play whole runs in a moment.
- `src/view`: the picture, drawn with Three.js. `src/view/people` loads the people and bends their bodies on the graphics card.
- `tools`: prepares the people from the Microsoft Rocketbox files. You only need it to change who is in the game.
- `src/audio`: every sound and the music, made in code.
- `src/ui`: the words, numbers and small map.

`npm test` runs the checks. `npm run build` makes the files for a website.

## Which AI tool did what

Claude Code (Claude Opus) wrote the code, the city, the van, their textures and the sounds, and chose and prepared the people from an open library, following directions from the team. The team chooses the idea, the design and the feel, and tests the game by playing.

There is no AI inside the game yet. That is planned for the next steps.

See [CREDITS.md](CREDITS.md) for the libraries and [BUILD_LOG.md](BUILD_LOG.md) for the history.
