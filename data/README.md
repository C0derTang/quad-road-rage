# Campus data

The [bundled dataset](map.js) is derived from **© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)** and distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The machine-readable JavaScript file contains the converted database. The game reads it locally without calling any map services.

The December 28, 2026 snapshot uses [Overpass](https://overpass-api.de/) queries [query](query) and [rel](rel). To regenerate the data with a newer snapshot, run these commands from the root of the repo. Use the same Overpass server for both queries.

```sh
curl -fsSG --compressed --data-urlencode data@data/query https://overpass-api.de/api/interpreter -o /tmp/quad-ways.json
curl -fsSG --compressed --data-urlencode data@data/rel https://overpass-api.de/api/interpreter -o /tmp/quad-relations.json
python3 data/convert.py /tmp/quad-ways.json /tmp/quad-relations.json > data/map.js
```

The conversion projects coordinates onto a local metre grid aligned with Palm Drive, rounds to decimetres, selects geometry near the play area, drops unused tags and assigns arcade path widths. The Main Quad, stadium and Hoover Tower are modeled separately in the game. The map has a buffer around the riding boundary to keep scenery visible at the edges. The game uses simplified outdoor geometry and does not provide navigation guidance.
