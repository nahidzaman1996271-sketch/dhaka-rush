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
- Not done: nobody has played it with a real controller or judged the feel yet.
