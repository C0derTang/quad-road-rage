# Quad Road Rage 3D

**[Play in your browser](https://c0dertang.github.io/quad-road-rage/)**

Ride through Stanford’s Main Quad, drift past Memorial Church and chase a high score on a bike. The 3D game works offline in a browser with WebGL 2. Download the repo, extract it and open `index.html`. No server or build step is required.

![Flying over Main Quad, the Oval, Hoover Tower and Engineering Quad](art/ride.gif)

Press **Enter** to start Free Ride in Main Quad. On your first ride, five short tips appear while you play. The game counts moves in any order, including combos you land before the combo tip appears. You keep your speed, score and position between steps.

Press **X** or tap **Skip** to dismiss the tips. This browser remembers completed steps and skips. Choose **Tutorial** from the main menu to replay the tips on a fresh Free Ride.

Press **C** for a flyover. Drag across the scene to orbit the bike and scroll to zoom. Press **C** again to return to the road.

## Choose a ride

- **Free Ride** starts in Main Quad with unlimited time. Score hits, chain combos and explore all four areas.
- **Campus Map** lets you start Free Ride at a landmark or a custom pin.
- **75s Round** gives you 75 seconds to set a high score. Pedal through the first line of riders, then turn before you reach the church.
- **Late to Class** starts near Hoover Tower. Swing into Main Quad, ride through both archways, then sprint west to Engineering Quad. Clear 13 gates in 33 seconds for gold or 42 for silver. The clock starts when you move. Your fastest finish is saved locally. Fast travel is disabled during the race.
- **Tutorial** starts you facing across Main Quad with room to practice pedaling, steering, boosting, drifting and landing a combo. The prompts disappear when you finish and the ride continues.

## Controls

| Input | Action |
| --- | --- |
| Enter | Start Free Ride from the title screen, resume or ride again |
| W / ↑ | Pedal forward |
| A / D or ← / → | Steer left or right relative to the bike |
| S / ↓ | Brake and back up |
| Space | Hold through a turn to skid. Release to regain grip. |
| Shift | Hold for unlimited boost, up to 108 km/h. Release the handbrake to boost again immediately. |
| X | Dismiss the tutorial and keep riding |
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

- Gold posts mark the next gate. Look for the white posts beyond it and check the distance at the top of the screen. In Late to Class, tap the handbrake and turn right at the fifth gate to line up with the Quad’s east entrance.
- Watch for pedestrians slowing down and raising a hand before a dodge. Headphones help you hear which side a bike bell or squeaking shoes are coming from.
- The camera widens as you accelerate. The bike leans into a turn and lifts its front wheel automatically over low curbs. Skim the edge of a planter to keep your speed. Trees, fountains and walls are solid.

## Explore Stanford

The Oval, Hoover Tower, Main Quad and Engineering Quad form one continuous ride. Follow the central path south from the Oval through the arch into Main Quad. Head west through the colonnade to find the glass entrance of Huang Engineering Center, or turn east and then north toward Hoover Tower. Low cardinal-red rails mark the playable boundary. Buildings beyond the rails provide skyline scenery.

![Campus map showing the four connected areas and their starting views](art/map.png)

Drag the map to pan, zoom with the wheel or + and −, then pick a label or tap a location. **Ride here** moves you to nearby open ground and resets your current combo. Opening the map pauses the clock.

![Aerial view of the Quad and Memorial Church showing the reconstructed rooftops](art/campus.jpg)

The ground, 253 roof meshes and tree canopy locations come from the [USGS 3DEP Santa Clara County lidar survey](https://portal.opentopography.org/usgsDataset?dsid=CA_SantaClaraCounty_2020). The game combines them with roads and building outlines from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and [USDA NAIP aerial photography provided by California Fish and Wildlife](https://publish.data.ca.gov/dataset/naip-2022-60cm-california). The bike pitches and coasts with the grade. The terrain, buildings and imagery are bundled for offline play.

The survey dates to April 2020 and the aerial image to 2022. Newer buildings and trees can differ. Roofs are simplified, windows and most façades are drawn procedurally, and landmarks have custom details. The game leaves out interiors and adjusts some paths and passages for riding. Use [Stanford’s campus map](https://campus-map.stanford.edu/) for real directions.

## Chase a high score

- A pedestrian is worth 100 points, a cyclist 200 and an angry cyclist 300.
- Hit someone else within three seconds to raise the multiplier. The orange bar under the score shows how long you have left. A fourth consecutive hit on a cyclist scores 800 points.
- Hold the handbrake and steer through a hit above 21.6 km/h for a 50% drift bonus. The speedometer turns cyan while you boost.
- A fast near miss earns 25 points and adds half a second to an active combo, up to the three-second limit.
- Chaos stars attract angry riders wearing red helmets and dark purple shirts. Ride into them at speed for points. If they catch you from behind, they knock you sideways and break your chain.
- When time runs out, check your hit count, best combo and near misses. Only completed timed rounds count toward your local best.

## Development

The game uses a local [Three.js](https://threejs.org/) bundle for WebGL rendering, Canvas for map and HUD graphics, and Web Audio for synthesized effects. The [Three.js MIT license](vendor/three-LICENSE.txt) and [map data credits and conversion instructions](data/README.md) are included.

The optional browser test needs Node.js, Playwright and Google Chrome. Run `node tests/smoke.cjs` or pass the live game URL as its first argument. It checks automatic first-ride tips, continuous play, saved progress, skipping, replay, scoring and round transitions, and verifies sustained boost, immediate boost after drifting, the church texture, the Late to Class record, the Free Ride default, survey coverage, terrain elevation, orbit controls, map travel and the playable boundary. It also steers through all 13 gates, checks bike lean and curb hops, and verifies left and right audio cues and mute behavior.

## Campus photo references

Memorial Church’s mosaic, windows and portals use [Carol M. Highsmith’s 2013 photograph of the north façade](https://www.loc.gov/item/2013634782/), from the Library of Congress, Prints and Photographs Division, Carol M. Highsmith Archive. The Library lists no known restrictions on publication. `art/memorial.js` contains the JPEG as a data URL for offline WebGL use. `landmarks.js` maps the facade onto the church model and adds the projecting stonework, steps and cross.

The other landmark models use these photographs as visual references. The game draws their shapes and surface details locally.

- [Main Quad arcades](https://commons.wikimedia.org/wiki/File:Stanford_University_Main_Quad_May_2011_001.jpg), [tile roofs seen from Hoover Tower](https://commons.wikimedia.org/wiki/File:Stanford_University_from_Hoover_Tower_May_2011_004.jpg) and [courtyard palms](https://commons.wikimedia.org/wiki/File:At_Stanford_University.jpg)
- [Hoover Tower from the Main Quad](https://commons.wikimedia.org/wiki/File:Hoover_Tower_from_Main_Quad.JPG)
- [Green Library’s Bing Wing](https://commons.wikimedia.org/wiki/File:Stanford_University_Green_Library_Bing_Wing.jpg)
