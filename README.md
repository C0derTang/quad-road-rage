# Quad Road Rage 3D

**[Play in your browser](https://c0dertang.github.io/quad-road-rage/)**

Ride through Stanford’s Main Quad, drift past Memorial Church and chase a high score on a bike. The 3D game works offline in a browser with WebGL 2. Download the repo, extract it and open `index.html`. No server or build step is required.

![Flying over Main Quad, the Oval, Hoover Tower and Engineering Quad](art/ride.gif)

Press **Enter** to start Free Ride in Main Quad. On your first ride, five short tips appear while you play. The game counts moves in any order, including combos you land before the combo tip appears. You keep your speed, score and position between steps.

For a first stunt, hold **W** on the opening straight. Grab the boba, hit the ramp and let the bike finish the flip. Press **B** to see what the incident report says about it.

Press **X** or tap **Skip** to dismiss the tips. This browser remembers completed steps and skips. Choose **Tutorial** from the main menu to replay the tips on a fresh Free Ride.

Press **C** for a flyover. Drag across the scene to orbit the bike and scroll to zoom. Press **C** again to return to the road.

## Choose a ride

- **Free Ride** starts in Main Quad with unlimited time. Score hits, chain combos and explore all four areas.
- **Campus Map** lets you start Free Ride at a landmark or a custom pin.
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
| J | Tap for a bunny hop. Keep holding after landing for a wheelie. |
| G | Open the Garage. If you opened it while riding, closing it resumes the ride. |
| B | Pause and open your incident report and replay |
| X | Dismiss the tutorial and keep riding |
| Tab | Open or close the campus map during a ride |
| C | Switch between the chase camera and an aerial view, or exit orbit |
| Drag the scene | Orbit the rider and tilt the camera |
| Mouse wheel | Zoom the camera or the open map |
| P or Escape | Pause or resume. Escape also closes the map. |
| M | Toggle sound |
| F | Toggle fullscreen where supported |
| R | Restart the current mode |

On a touchscreen, push the left stick up to pedal and angle it to steer. **Tap Boost once** to keep accelerating hands-free. The button turns cyan and reads **ON**. Tap it again to turn it off. Hold **Drift** or pull the stick back to temporarily override Boost. Release to boost again immediately. Rotating your phone keeps Boost on. Pausing, opening the map or starting a new ride turns it off.

Tap **Hop** to jump or hold it to wheelie. Tap the minimap to travel or pause to change bikes in **Garage**, switch cameras or open **Report & replay**.

## Read the road

- Gold posts mark the next gate. Look for the white posts beyond it and check the distance at the top of the screen. In Late to Class, tap the handbrake and turn right at the fifth gate to line up with the Quad’s east entrance.
- Most cyclists near the Oval ride both ways along Jane Stanford Way and the paved route to Main Quad. Expect fewer tour groups on this approach.
- Watch for pedestrians slowing down and raising a hand before a dodge. Headphones help you hear which side a bike bell or squeaking shoes are coming from.
- The camera widens as you accelerate. The bike leans into a turn and lifts its front wheel automatically over low curbs. Skim the edge of a planter to keep your speed. Trees and walls are solid. Ride into a fountain at speed for a soaking and a flip.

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
- Free Ride saves your highest score on this browser as you play. Late to Class tracks your fastest time separately and shows your hits, best combo and near misses at the finish.

## Make a scene

![A backflip in Main Quad, with Hoover Tower and Memorial Church behind the rider](art/flip.jpg)

- Ride through a bike rack at speed or skim a bench for a grind. Keep a wheelie going for 18 metres or drift through a turn for 7 metres to earn style points. Tricks buy a little time on an active combo.
- **Boba** pulls nearby people in. **Red Bull** turns curb hops into flips. **Dining hall bananas** leave a trail of slippery peels. **Dead Week** makes the crowd alternate between sleepwalking and panic. Pickups last ten seconds.
- The top HUD names each active event. Every 20–40 seconds, look out for a class dismissal, Admit Weekend, Finals Week, bike theft, fountain hopping or Big Game. The Late to Class race stays clear of events, ramps and pickups.
- Open **Garage** beside Late to Class on the title screen or from the pause menu to change bikes. Start with the rusty frosh bike. Score 3,000 in a ride for the road bike, reach 10× for the tandem or land three flips in one ride for the unicycle. All four have the same handling.

## Challenge friends

- **Garage → Daily** rotates the goal at midnight in California. Everyone gets the same starting crowd and objective. Move to start the clock and finish as fast as you can. Try again to beat your time.
- **Pause → Report & replay** opens a printable, fictional incident report. Add a nickname and dorm if you like. Save the PNG, use the device share sheet where available or copy a challenge link. Free Ride challenges use your score. Finish a Daily or Late to Class ride to share your time.
- A challenge carries a ghost of your route, so friends can race you without signing up. Long rides use fewer points per minute. The ghost is a visual guide and cannot hit anyone.
- **Garage → Dorms** ranks the highest Free Ride score for Wilbur, Stern, FloMo and Roble. Standings are local to your browser. Sharing a link sends your current standings, and opening one merges its best scores into yours. There is no global leaderboard or score verification. Only include a nickname you want others to see.
- **Replay** automatically picks a five-second highlight from your current ride. Save a vertical MP4 or WebM in browsers with compatible recording support. Export takes one playback loop. Keep the tab open while it plays. The clip uses synthesized effects where supported and never accesses the camera or microphone.

## Development

The game uses a local [Three.js](https://threejs.org/) bundle for WebGL rendering, Canvas for map and HUD graphics, and Web Audio for synthesized effects. The [Three.js MIT license](vendor/three-LICENSE.txt) and [map data credits and conversion instructions](data/README.md) are included.

The optional browser tests need Node.js, Playwright and Google Chrome. Run `node tests/smoke.cjs` or pass the live game URL as its first argument. It checks automatic first-ride tips, continuous play, saved progress, skipping, replay, scoring and race results, and verifies sustained boost, immediate boost after drifting, the church texture, the Late to Class record, the Free Ride default, survey coverage, terrain elevation, orbit controls, map travel and the playable boundary. It also steers through all 13 gates, checks bike lean and curb hops, and verifies left and right audio cues and mute behavior.

Run `node tests/mayhem.cjs` for the stunt, event, combo, unlock and deterministic daily checks. Run `node tests/social.cjs` for report and clip downloads, sharing fallbacks, standings and ghost challenges across browser profiles. Both take the same optional URL. The share sheet is simulated so no messages are sent.

Run `node tests/mobile.cjs [URL]` for Chrome touch emulation, two-finger steering and Boost, drift and reverse overrides, rotation, race starts and portrait and landscape HUD checks with simulated screen cutouts.

## Campus photo references

Memorial Church’s mosaic, windows and portals use [Carol M. Highsmith’s 2013 photograph of the north façade](https://www.loc.gov/item/2013634782/), from the Library of Congress, Prints and Photographs Division, Carol M. Highsmith Archive. The Library lists no known restrictions on publication. `art/memorial.js` contains the JPEG as a data URL for offline WebGL use. `landmarks.js` maps the facade onto the church model and adds the projecting stonework, steps and cross.

The other landmark models use these photographs as visual references. The game draws their shapes and surface details locally.

- [Main Quad arcades](https://commons.wikimedia.org/wiki/File:Stanford_University_Main_Quad_May_2011_001.jpg), [tile roofs seen from Hoover Tower](https://commons.wikimedia.org/wiki/File:Stanford_University_from_Hoover_Tower_May_2011_004.jpg) and [courtyard palms](https://commons.wikimedia.org/wiki/File:At_Stanford_University.jpg)
- [Hoover Tower from the Main Quad](https://commons.wikimedia.org/wiki/File:Hoover_Tower_from_Main_Quad.JPG)
- [Green Library’s Bing Wing](https://commons.wikimedia.org/wiki/File:Stanford_University_Green_Library_Bing_Wing.jpg)
