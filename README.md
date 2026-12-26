# Lanternway

A starship-bridge game for the browser. You are captain of the *Marigold*, a stubborn yellow light-vessel,
giving orders to four odd officers and a cat while you relight a chain of dead beacons.

Original world, characters, art and music. Three.js, plain ES modules, no build step, no sampled audio.

## Play

Any modern browser on desktop or phone. Mouse, touch, keyboard or gamepad.

| Order | Key | What it does |
| --- | --- | --- |
| Steer | Drag, or W A S D / arrows | Tamsin brings her round. Leave the helm alone and she heads for the goal |
| Fire | Space | Call it as the closing ring meets the bracket for a "Dead on" |
| Brace | Shift | Call it as the ring turns green to stop a heavy shot |
| Scan | E | Finds weak points, secrets, lifeboats and better things to say |
| Power | 1 2 3 | Favour engines, lances or shields; press again for even keel |
| Hail / lamp | Q | Whatever the moment calls for |
| Full beam | R | When the Spirit bar is full. Sweep it across them |
| Next target | Tab | |
| Look outside | C | |
| Skip a line | Enter | |
| Pause | Esc | Difficulty, volume, shake and helm assist live here |

Eight short voyages, two or three minutes each, with choices that decide who turns up at the end. Then there is the Long Watch.
Tap things on the bridge. The cat likes it.

## Run it locally

    python3 -m http.server 4173

Then open http://localhost:4173/. It must be served over HTTP, because browsers will not load modules from `file://`.

## How it fits together

- `src/main.js`: boot, render pipeline, flow between screens
- `src/game/`: ship, orders, combat, mid-battle crises, and `missions/index.js` with every voyage as a readable async script
- `src/bridge/`: the room, the crew, the cat
- `src/space/`: skies, ships, creatures, effects
- `src/audio/`: every sound and the score, synthesised live
- `src/ui/`: the captain's glass and the menus
- `tools/`: a bot that plays the campaign end to end, used for balance and to catch dead ends

## Credits

Three.js (MIT, `vendor/three/LICENSE`). Typefaces Federo and Alegreya Sans (SIL Open Font License, `fonts/`).
