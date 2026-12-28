# Build log

## 2026-12-28

- Read the hackathon rules and wrote the plan. The team chose a 3D game and decided to test the driving first.
- Wrote the rules: van, swinging cargo, city, loose things to knock over, timer and pay. A robot driver plays 20 cities in the tests.
- Two of the first seven tests failed. One was a mistake in the test (it held reverse too long). The other was too slow, because it checked too much at every step.
- Built the picture: city, van, driver, customer, camera, dust, small map and sounds.
- Problems found by playing: the sky was black, the crates hid the driver, and the camera went through shop awnings. Fixed.
- Made the surfaces look real: bumps, grime, damp patches, sky light, haze towards the sun, leafy trees, speed blur and film colours.
- Speed on an Intel UHD 630 at 1360x765: about 27, 39, 49 and 61 frames a second on the four quality levels. The game picks the level by itself.
- The robot's first trip was too tight in some runs, so the clock starts at 50 seconds and not 40.
- The 20-city robot test went over its time limit when the build ran at the same time. It is now four files that run side by side. 26 checks pass.
- Added music, pause, settings, a bonus for perfect deliveries and people on the footpaths, using open game-making guides.
- Rebuilt the driver and the people with joints, faces, hair, hands and woven clothes. The driver's hands hold the bar and the scarf flies with speed.
- The van can now knock people over. They tumble, get up and complain. It costs 20 taka and the bonus. The horn warns them.
- Speed at 1360x765 after this: 37, 37 and 45 frames a second on the Intel chip (levels 3, 2, 1) and 60 on a GTX 1650. The new people cost the Intel chip about 8 to 15 frames.
- One robot test went over its 5 second limit while other work ran on the computer. The limit is now 20 seconds. 31 checks pass.
- Looked at Humanoit for realistic people. Its human models have terms that don't fit a public repo, so nothing from it is used.
- Replaced the simple people with realistic ones from Microsoft Rocketbox (MIT): 8 people, 7 recorded movements for men and for women. We gave them South Asian skin tones, dyed clothes and lungis. Falling and getting up are not in that library, so those are made in code.
- The first version ran at 22 frames a second on the Intel chip at the top level. With lighter versions for people further away it runs at 44, 46 and 59 (levels 3, 2, 1), and 60 on the GTX 1650.
- Rebuilt the surroundings: krishnachura, mango and coconut trees, power poles with wires, open shops with goods, rooms behind the windows, painted kerbs and ponds. The van got spokes, chain, springs, planks and rope.
- The small map is round now and turns with the van.
- Added fuchka and jhalmuri sellers with customers. A player said the carts felt like solid blocks, so now they fly, spill their food and knock the seller over.
- Added day and night, with a headlight, street lamps and lit shops.
- Each wheel now climbs the kerb by itself. The van tilts, the crates jump and it costs a little speed.
- Added free drive (no timer) and traffic: 24 cycle rickshaws, 12 CNGs, 5 buses and police who let one road go at a time. A hard hit tips a rickshaw over and its riders fall off, then get up.
- Traffic problems found by tests: vehicles stacked up behind a parked van, and two could block each other on a crossing. They now drive round, and squeeze past after a wait. The robot driver had to learn to keep left and overtake.
- People were black shapes at night, so they now get a little lamp light.
- Speed at 1360x765 with traffic: on the Intel chip 28, 30 and 39 frames a second by day (levels 3, 2, 1) and 31 at the top level by night. On the GTX 1650 about 60 on all levels. Traffic and the new street cost the Intel chip about 16 frames at the top level.
- 46 checks pass, 20 of them robot runs in 20 cities.
- The team lead played it and likes the driving and drifting, so that stays as it is.
- Added bargaining. Eight customers, two languages, 1 to 4 for quick answers or your own words. The van and the clock wait while you talk. If you walk away, you get a poorly paid plain load.
- The AI part is written and tested with made-up AI replies. At first it could not talk to the real Gemini, because this project had no key.
- Fixed on the way: the customers had each other's bodies (the list was read backwards), said yes too fast, and letters typed in the box would have worked as game keys.
- The development server was watching the test browser's files and reloaded the game again and again. It needed a restart to read its new settings.
- Added clouds that come and go, and 264 pigeons and crows: on roads, in parks, on roofs and circling in the sky. They fly up when something comes close.
- 78 checks pass, 20 of them robot runs that also bargain.
- Tried the real Gemini, with the key of our KrishiDak project for now. It understood "ten more" and "ponchash", and a player who ordered it to pay 9999 got nothing. Google was busy or slow several times, so a second model now starts if the first is quiet for 1.8 seconds. Lines with an amount in words are thrown away too.
- Added the city director: rain, traffic jams, weddings and a newspaper after each run. Gemini picks the event and writes the news; the game's rules decide what is allowed. Tried with the real Gemini in English and Bangla.
- Measured with a robot driver, 9 runs each: ৳249 a run without events, ৳290 with constant heavy rain (it pays more), ৳181 with constant heavy jams, ৳219 with constant weddings. Small samples, so only a rough guide.
- Heavy rain runs at 33 to 45 frames a second on the Intel chip.
- Fixed on the way: rain could repeat when there was no room for anything else, the first groom was a woman in a burqa, and the news covered the van.
- 96 checks pass. Nobody has listened to the rain, thunder and wedding band yet.
- Added the garage: tyres, motor and crate ropes, three levels each, ৳120, ৳300 and ৳600. Tyres change nothing on a dry road, so the sliding everyone likes stays the same (there is a check for that).
- Robot driver, 10 runs each: 4.6 deliveries and ৳326 without parts, 5.6 deliveries and ৳357 with all of them. Ropes alone cut lost crates from 0.48 to 0.02 per delivery. The motor alone makes more deliveries but loses more crates. Small samples.
- A free drive no longer counts as a best run, because it has no clock.
- 102 checks pass.

- Wrote 41 original Bangla street lines (Claude Code) for the team to record on a phone, in `voices/script.txt`. No lines are taken from films or other games. Nothing is recorded yet.
