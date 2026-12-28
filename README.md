# Quad Road Rage 3D

**[Play in your browser](https://c0dertang.github.io/quad-road-rage/)**

Ride through Stanford’s Main Quad, drift past Memorial Church and chase a high score on a bike. The 3D game works offline in a browser with WebGL 2. Download the repo, extract it and open `index.html`. No server or build step is required.

![Riding through the Quad, chaining five hits and boosting down Palm Drive](art/ride.gif)

## Choose a ride

- **Start ride** gives you 75 seconds. Pedal through the first line of riders, then turn before you reach the church.
- **Tutorial** lets you practice pedaling, steering, boosting, drifting and landing a combo. Each of the five lessons advances when you perform the move. You can skip straight to a round.
- **Free ride** opens the full campus map. Pick one of 25 landmarks, search for a building or road, or drop your own pin. Ride as long as you like.

## Controls

| Input | Action |
| --- | --- |
| Enter | Start, resume or ride again |
| W / ↑ | Pedal forward |
| A / D or ← / → | Steer left or right relative to the bike |
| S / ↓ | Brake and back up |
| Space | Hold through a turn to skid. Release to regain grip. |
| Shift | Boost while the blue bar has charge |
| Tab | Open or close the campus map during a ride |
| C | Switch between the chase camera and a higher view |
| P or Escape | Pause or resume. Escape also closes the map. |
| M | Toggle sound |
| F | Toggle fullscreen where supported |
| R | Restart the current mode |

On a touchscreen, push the left stick up to pedal, angle it to steer and use **Drift** and **Boost** with your other thumb. Tap the minimap to travel or pause to switch cameras.

## Explore Stanford

The playable area spans 3.2 × 3.04 km. Ride from the Quad to the Oval and Palm Drive, explore the medical and engineering districts, or head east to Stanford Stadium and Escondido Village. The minimap rotates with the bike. The full map keeps Palm Drive pointing up.

Drag the map to pan, zoom with the wheel or + and −, then pick a label or tap a location. **Ride here** moves you to nearby open ground and resets your current combo. Opening the map pauses the clock.

This is a stylized outdoor game. The street network and building footprints come from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Building heights, façades, landscaping, passageways and landmark details are approximations. The game omits building interiors and simplifies terrain and access restrictions. Use [Stanford’s campus map](https://campus-map.stanford.edu/) for real directions.

## Chase a high score

- A pedestrian is worth 100 points, a cyclist 200 and an angry cyclist 300.
- Hit someone else within three seconds to raise the multiplier. The orange bar under the score shows how long you have left. A fourth consecutive hit on a cyclist scores 800 points.
- A fast near miss earns 25 points and replenishes 15% of your boost. The gauge also refills between boosts.
- Chaos stars attract angry riders marked with a red **!**. Ride into them at speed for points. If they catch you from behind, they knock you sideways and break your chain.
- When time runs out, check your hit count, best combo and near misses. Only completed timed rounds count toward your local best.

## Development

The game uses a local [Three.js](https://threejs.org/) bundle for WebGL rendering, Canvas for map and HUD graphics, and Web Audio for synthesized effects. The [Three.js MIT license](vendor/three-LICENSE.txt) and [map data credits and conversion instructions](data/README.md) are included.

The optional browser test needs Node.js, Playwright and Google Chrome. Run `node tests/smoke.cjs` or pass the live game URL as its first argument. It plays the tutorial, tests scoring and round transitions, and verifies free ride, camera switching, map search and travel.
