# Quad Road Rage 3D

**[Play in your browser](https://c0dertang.github.io/quad-road-rage/)**

Ride through Stanford’s Main Quad, drift past Memorial Church and chase a high score on a bike. The 3D game works offline in a browser with WebGL 2. Download the repo, extract it and open `index.html`. No server or build step is required.

![Orbiting Memorial Church, Hoover Tower and White Plaza in the game](art/ride.gif)

For a flyover, pick **Free ride**, choose a landmark, then press **C**. Drag across the scene to orbit the bike and scroll to zoom. Press **C** again to return to the road.

## Choose a ride

- **Start ride** gives you 75 seconds. Pedal through the first line of riders, then turn before you reach the church.
- **Tutorial** lets you practice pedaling, steering, boosting, drifting and landing a combo. Each of the five lessons advances when you perform the move. You can skip straight to a round.
- **Campus Rush** is a nine-gate time trial from Palm Drive around the Oval and into the Quad. The clock starts when you move. Ride between the gold posts and use the line on your minimap to plan the turn. Gold takes 26 seconds or less, silver takes 34 or less, and every other finish earns bronze. The game saves your fastest run locally. Fast travel is disabled during races.
- **Late to Class** takes you past the club tables in White Plaza, up Lasuen Mall and through the narrow southeast entrance to the Quad. Clear 13 gates in 22 seconds for gold or 30 for silver. Your best time is saved separately from Campus Rush.
- **Free ride** opens the full campus map. Pick one of 25 landmarks, search for a building or road, or drop your own pin. Ride as long as you like.

## Controls

| Input | Action |
| --- | --- |
| Enter | Start, resume or ride again |
| W / ↑ | Pedal forward |
| A / D or ← / → | Steer left or right relative to the bike |
| S / ↓ | Brake and back up |
| Space | Hold through a turn to skid. Release to regain grip. |
| Shift | Hold for unlimited boost, up to 108 km/h. Release the handbrake to boost again immediately. |
| Tab | Open or close the campus map during a ride |
| C | Switch between the chase camera and an aerial view, or exit orbit |
| Drag the scene | Orbit the rider and tilt the camera |
| Mouse wheel | Zoom the camera or the open map |
| P or Escape | Pause or resume. Escape also closes the map. |
| M | Toggle sound |
| F | Toggle fullscreen where supported |
| R | Restart the current mode |

On a touchscreen, push the left stick up to pedal, angle it to steer and use **Drift** and **Boost** with your other thumb. Tap the minimap to travel or pause to switch cameras.

## Read the road

- Gold posts mark the next gate. Look for the white posts beyond it and check the distance at the top of the screen. In Late to Class, start your left turn as you pass the fifth gate, then tap the handbrake to swing right toward the Quad.
- A short cyan line shows where a nearby walker or cyclist is headed. Orange warns of an upcoming dodge. Headphones help you hear which side the bike bell or squeaking shoes are coming from. The lines also work on mute.
- The camera widens as you accelerate. The bike leans into a turn and lifts its front wheel automatically over low curbs. Skim the edge of a planter to keep your speed. Trees, fountains and walls are solid.

## Explore Stanford

The playable area spans 3.2 × 3.04 km. Ride from the Quad to the Oval and Palm Drive, explore the medical and engineering districts, or head east to Stanford Stadium and Escondido Village. The minimap rotates with the bike. The full map keeps Palm Drive pointing up. In Free ride the top label shows your current area. Look for the red dome of Hoover Tower above the roofs, use the arcades around Memorial Church to find the Quad, or find the Claw in front of the Bookstore at White Plaza.

![White Plaza with the Claw fountain, student tables and Stanford Bookstore](art/white-plaza.jpg)

Drag the map to pan, zoom with the wheel or + and −, then pick a label or tap a location. **Ride here** moves you to nearby open ground and resets your current combo. Opening the map pauses the clock.

![Aerial view of the Quad and Memorial Church showing the reconstructed rooftops](art/campus.jpg)

The ground, 4,304 roof meshes and tree canopy locations come from the [USGS 3DEP Santa Clara County lidar survey](https://portal.opentopography.org/usgsDataset?dsid=CA_SantaClaraCounty_2020). The game combines them with roads and building outlines from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and [USDA NAIP aerial photography provided by California Fish and Wildlife](https://publish.data.ca.gov/dataset/naip-2022-60cm-california). The bike pitches and coasts with the grade. The terrain, buildings and imagery are bundled for offline play.

The survey dates to April 2020 and the aerial image to 2022. Newer buildings and trees can differ. Roofs are simplified, windows and most façades are drawn procedurally, and landmarks have custom details. The game leaves out interiors and adjusts some paths and passages for riding. Use [Stanford’s campus map](https://campus-map.stanford.edu/) for real directions.

## Chase a high score

- A pedestrian is worth 100 points, a cyclist 200 and an angry cyclist 300.
- Hit someone else within three seconds to raise the multiplier. The orange bar under the score shows how long you have left. A fourth consecutive hit on a cyclist scores 800 points.
- Hold the handbrake and steer through a hit above 21.6 km/h for a 50% drift bonus. The speedometer turns cyan while you boost.
- A fast near miss earns 25 points and adds half a second to an active combo, up to the three-second limit.
- Chaos stars attract angry riders marked with a red **!**. Ride into them at speed for points. If they catch you from behind, they knock you sideways and break your chain.
- When time runs out, check your hit count, best combo and near misses. Only completed timed rounds count toward your local best.

## Development

The game uses a local [Three.js](https://threejs.org/) bundle for WebGL rendering, Canvas for map and HUD graphics, and Web Audio for synthesized effects. The [Three.js MIT license](vendor/three-LICENSE.txt) and [map data credits and conversion instructions](data/README.md) are included.

The optional browser test needs Node.js, Playwright and Google Chrome. Run `node tests/smoke.cjs` or pass the live game URL as its first argument. It plays the tutorial, tests scoring and round transitions, and verifies sustained boost, immediate boost after drifting, the church texture, both race records, free ride, survey coverage, terrain elevation, orbit controls, map search and travel. It also steers the Late to Class route, checks bike lean and curb hops, and verifies left and right audio cues and silent warnings.

## Campus photo references

The White Plaza scene draws on [Robert Siegel’s Stanford fountain photographs](https://web.stanford.edu/~siegelr/stanford/stanfordfountains.html#claw), the [Bookstore’s location across from Old Union](https://maps.stanford.edu/ada/building-ada.cfm?FACIL_ID=02-010) and [student events in White Plaza](https://tresidder.stanford.edu/white-plaza). The club tables and signs are fictional.

Memorial Church’s mosaic, windows and portals use [Carol M. Highsmith’s 2013 photograph of the north façade](https://www.loc.gov/item/2013634782/), from the Library of Congress, Prints and Photographs Division, Carol M. Highsmith Archive. The Library lists no known restrictions on publication. `art/memorial.js` contains the JPEG as a data URL for offline WebGL use. `landmarks.js` maps the facade onto the church model and adds the projecting stonework, steps and cross.

The other landmark models use these photographs as visual references. The game draws their shapes and surface details locally.

- [Main Quad arcades](https://commons.wikimedia.org/wiki/File:Stanford_University_Main_Quad_May_2011_001.jpg), [tile roofs seen from Hoover Tower](https://commons.wikimedia.org/wiki/File:Stanford_University_from_Hoover_Tower_May_2011_004.jpg) and [courtyard palms](https://commons.wikimedia.org/wiki/File:At_Stanford_University.jpg)
- [Hoover Tower from the Main Quad](https://commons.wikimedia.org/wiki/File:Hoover_Tower_from_Main_Quad.JPG)
- [Green Library’s Bing Wing](https://commons.wikimedia.org/wiki/File:Stanford_University_Green_Library_Bing_Wing.jpg)
- [Bing Concert Hall](https://commons.wikimedia.org/wiki/File:Bing_concert_hall_at_Stanford_University.JPG)
- [Cantor Arts Center](https://commons.wikimedia.org/wiki/File:Cantor_Arts_Center_exterior_wing_1.JPG)
