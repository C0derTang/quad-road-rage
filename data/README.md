# Campus data

The [bundled dataset](map.js) is derived from **© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)** and distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The machine-readable JavaScript file contains the converted database. The game reads it locally without calling any map services.

The December 28, 2026 snapshot uses [Overpass](https://overpass-api.de/) queries [query](query) and [rel](rel). To regenerate the data with a newer snapshot, run these commands from the root of the repo. Use the same Overpass server for both queries.

```sh
curl -fsSG --compressed --data-urlencode data@data/query https://overpass-api.de/api/interpreter -o /tmp/quad-ways.json
curl -fsSG --compressed --data-urlencode data@data/rel https://overpass-api.de/api/interpreter -o /tmp/quad-relations.json
python3 data/convert.py /tmp/quad-ways.json /tmp/quad-relations.json > data/map.js
```

The conversion projects coordinates onto a local metre grid aligned with Palm Drive, rounds to decimetres, selects geometry near the play area, drops unused tags and assigns arcade path widths. The Main Quad and Hoover Tower are modeled separately in the game. The four ride areas share a polygon in `campus.js` that also defines the map outline and physical rails. A buffer of surrounding buildings keeps the skyline visible from the edges. The game uses simplified outdoor geometry and does not provide navigation guidance.

## 3D survey and imagery

[USGS 3DEP, Santa Clara County, April 2020](https://portal.opentopography.org/usgsDataset?dsid=CA_SantaClaraCounty_2020) supplies the lidar. The public [EPT archive](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/CA_SantaClaraCounty_2020/ept.json) is sampled through depth 9. The bundled version processes 29,040,629 points from 613 tiles. The combined [survey database](survey.js) incorporates the building outlines of © OpenStreetMap contributors and is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

- Ground returns (class 2) form a smoothed 469 × 469 grid at eight-metre spacing, cropped to 245 × 245 for play. Gaps are filled from the closest sampled ground. Heights are centimetres relative to the Quad reference elevation of 27.36 m.
- Building returns (class 6) are sampled within each footprint. Delaunay triangles form the roof, with edge samples defining the tops of walls and courtyard openings. Vertices use decimetres. The renderer supplements 253 measured roofs with modeled geometry where coverage is insufficient or a landmark has a dedicated model.
- High vegetation (class 5) yields 1,875 potential treetops within the scenery buffer. The renderer filters short peaks and reserves space around selected landmarks. Their positions and heights guide stylized clusters of leaves. Only trees in the collision map block the bike.

The [aerial texture](aerial.js) uses **USDA National Agriculture Imagery Program, 2022**, provided by the [California Department of Fish and Wildlife](https://publish.data.ca.gov/dataset/naip-2022-60cm-california) under [Creative Commons Attribution](https://opendefinition.org/licenses/cc-by/). The image service resamples a campus crop from the 60 cm imagery to a 2048 × 2048 natural-color JPEG. The game blends this image with procedural tiles, grass and paving. The image and lidar predate some of the mapped buildings.

## Rebuild the offline layers

Only the conversion requires an internet connection, Node.js, curl and a Python environment. Run from the repository root. The survey cache holds raw LAZ files and projected points. Use a separate, empty directory when changing the source survey or projection. Rebuild the survey after changing the map or the order of buildings in `campus.js`, since the roof records use those indices.

```sh
python3 -m venv /tmp/quad-survey/.venv
/tmp/quad-survey/.venv/bin/python -m pip install numpy scipy 'shapely>=2' laspy lazrs
/tmp/quad-survey/.venv/bin/python data/survey.py /tmp/quad-survey
/tmp/quad-survey/.venv/bin/python data/photo.py
```

The game decodes the local assets directly. No geodata service or access key is needed to play.
