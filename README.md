# Quad Road Rage

You have **75 seconds** to turn Stanford’s Main Quad into a cartoon pileup. Ride past Memorial Church, skid between the fountains and cut across the Oval before the angry cyclists catch you.

**[Play in your browser](https://c0dertang.github.io/quad-road-rage/)** or download the repo, extract it and open `index.html`. The game works offline with no install, server or build step.

![Gameplay showing a nine-hit streak, a drift past a fountain and a boost down a palm-lined path](art/ride.gif)

## Controls

| Input | Action |
| --- | --- |
| Enter | Start, resume or ride again |
| WASD or arrow keys | Ride toward that side of the screen. Combine keys for diagonals. |
| Space | Hold through a turn to skid. Release to regain grip. |
| Shift | Boost while the blue bar has charge |
| P or Escape | Pause or resume |
| M | Toggle sound |
| F | Toggle fullscreen where supported |
| R | Immediately start a fresh round |

On a touchscreen, tap **Start ride**, drag the left stick to steer and use **Drift** and **Boost** with your other thumb.

## Chase a high score

- Start by riding left or right along the church arcade. A pedestrian is worth 100 points, a cyclist 200 and an angry cyclist 300.
- Hit someone else within three seconds to raise the multiplier. The orange bar under the score shows how long you have left. A fourth consecutive hit on a cyclist scores 800 points.
- A fast near miss earns 25 points and replenishes 15% of your boost. The gauge also refills between boosts.
- Chaos stars attract angry riders marked with a red **!**. Ride into them at speed for points. If they catch you from behind, they knock you sideways and break your chain.
- When time runs out, check your hit count, best combo and near misses. The best completed score and mute setting stay in local browser storage when available.

## How it works

Plain JavaScript and Canvas 2D handle the simulation and drawing. The game prepaints the campus in `campus.js`, caches rider poses in `sprites.js` and synthesizes bells, skids and bonks with Web Audio in `game.js`. The title art and pixel font are bundled locally. The GIF is only used by this README.

For the optional browser smoke test, use Node.js with Playwright and Google Chrome installed and run `node tests/smoke.cjs`. Pass a URL as the first argument to check a hosted copy. The test exercises keyboard controls, scoring, pause, drift, boost, round results, restart and score persistence.

An unofficial arcade game with a fictionalized campus layout.
