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
- Not done: nobody has played it with a real controller or judged the feel yet.
