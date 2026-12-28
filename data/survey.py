"""Build the offline terrain and roof samples from the USGS 3DEP EPT archive."""

import json
import sys
import subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

import base64
import shapely
from scipy import ndimage
from scipy.spatial import cKDTree, Delaunay, QhullError
import numpy as np
import laspy

BASE = "https://s3-us-west-2.amazonaws.com/usgs-lidar-public/CA_SantaClaraCounty_2020/"
CACHE = Path(sys.argv[1])
CACHE.mkdir(exist_ok=True, parents=True)


def fetch(name):
    local = CACHE / name.split("/")[-1]
    if not local.exists():
        subprocess.run(
            [
                "curl",
                "-fsSL",
                "--retry",
                "3",
                "--max-time",
                "55",
                BASE + name,
                "-o",
                str(local) + ".part",
            ],
            check=True,
        )
        Path(str(local) + ".part").rename(local)
    return local


def project(x, y):
    # Same grid as convert.py, but starting in Web Mercator.
    lon = np.degrees(x / 6378137)
    lat = np.degrees(np.arctan(np.sinh(y / 6378137)))
    e, s = (lon + 122.17095) * 88520 - 61, (37.4269 - lat) * 111000 + 65
    return e * 0.966 + s * 0.2588, s * 0.966 - e * 0.2588


def select():
    info = json.loads(fetch("ept.json").read_text())
    x0, y0, _, x1, _, _ = info["bounds"]
    queue = ["0-0-0-0"]
    tiles = {}
    while queue:
        key = queue.pop()
        hierarchy = json.loads(fetch("ept-hierarchy/" + key + ".json").read_text())
        for tile, count in hierarchy.items():
            level, i, j, _ = map(int, tile.split("-"))
            if level > 9:
                continue
            w = (x1 - x0) / 2**level
            x, z = project(x0 + w * (i + 0.5), y0 + w * (j + 0.5))
            if abs(x - 80) > 1860 + 0.5 * w or abs(z + 180) > 1780 + 0.5 * w:
                continue
            if count < 0:
                queue.append(tile)
            elif count:
                tiles[tile] = count
    return tiles


def load(tile):
    raw = laspy.read(
        fetch("ept-data/" + tile + ".laz"), laz_backend=laspy.LazBackend.Lazrs
    )
    x, y = project(np.asarray(raw.x), np.asarray(raw.y))
    return np.array([x, y, np.asarray(raw.z), raw.classification], dtype=np.float32).T


def download():
    tiles = select()
    print(len(tiles), sum(tiles.values()), flush=True)
    (CACHE / "tiles.json").write_text(json.dumps(tiles))
    if all((CACHE / f"points{i}.npy").exists() for i in range(len(tiles))):
        return
    with ThreadPoolExecutor(8) as pool:
        for i, points in enumerate(pool.map(load, sorted(tiles))):
            if i % 50 == 0:
                print(
                    i,
                    len(points),
                    np.unique(points[:, 3], return_counts=True),
                    flush=True,
                )
            np.save(CACHE / f"points{i}.npy", points)


# 8 m grid, including a border beyond the playable limits. Elevations relative
# to the Quad make it easy to compare the survey to the hand-built monuments.

X0, Y0, STEP, N = -1792, -2048, 8, 469
DATUM = 27.36


def terrain(points):
    x, y, h = points[points[:, 3] == 2, :3].T
    ids = np.rint((y - Y0) / STEP).astype(int) * N + np.rint((x - X0) / STEP).astype(
        int
    )
    valid = (
        (x >= X0) & (y >= Y0) & (x <= X0 + (N - 1) * STEP) & (y <= Y0 + (N - 1) * STEP)
    )
    count = np.bincount(ids[valid], minlength=N * N)
    total = np.bincount(ids[valid], h[valid], minlength=N * N)
    grid = (total / np.maximum(count, 1)).reshape(N, N)
    # Fill unsurveyed ground under roofs and water from the closest bare earth.
    nearest = ndimage.distance_transform_edt(
        count.reshape(N, N) == 0, return_distances=False, return_indices=True
    )
    return ndimage.gaussian_filter(grid[tuple(nearest)], 0.91)


def ground(grid, x, y):
    return ndimage.map_coordinates(
        grid, [(y - Y0) / STEP, (x - X0) / STEP], order=1, mode="nearest"
    )


def canopy(points, grid):
    x, y, h = points[points[:, 3] == 5, :3].T
    crowns = np.zeros((1248, 1248), dtype=np.float32)
    ix, iy = np.rint((x - X0) / 3).astype(int), np.rint((y - Y0) / 3).astype(int)
    valid = (ix >= 0) & (iy >= 0) & (ix < 1248) & (iy < 1248)
    np.maximum.at(crowns, (iy[valid], ix[valid]), (h - ground(grid, x, y))[valid])
    surface = ndimage.gaussian_filter(crowns, 0.68)
    row, col = np.where(
        (ndimage.maximum_filter(surface, 4) == surface) & (surface > 4) & (crowns < 52)
    )
    x, z = col * 3 + X0, row * 3 + Y0
    mask = (x > -840) & (x < 640) & (z > -754) & (z < 404)
    return np.array([x, z, np.rint(crowns[row, col] * 10)]).T[mask]


def footprints():
    # Include the same hand-adjusted Quad footprints the game collides with.
    script = """const fs=require('fs'),vm=require('vm')
    vm.runInThisContext(['data/map.js','campus.js'].map(f=>fs.readFileSync(f,'utf8')).join('\\n'))
    process.stdout.write(JSON.stringify(Campus.buildings))"""
    return json.loads(subprocess.check_output(["node", "-e", script]))


def reconstruct(points, grid):
    buildings = points[points[:, 3] == 6, :3]
    tree = cKDTree(buildings[:, :2])
    for index, block in enumerate(footprints()):
        name, _, outline, holes, ext, kind = (block + [None])[:6]
        if kind in ("tower", "stadium") or name == "Bing Concert Hall":
            continue
        shape = shapely.Polygon(
            np.reshape(outline, (-1, 2)), [np.reshape(h, (-1, 2)) for h in holes]
        )
        if not shape.is_valid:
            shape = shape.buffer(0)
        if shape.geom_type != "Polygon" or shape.area < 20:
            continue
        x, z, u, v = ext
        center = ((x + u) / 2, (z + v) / 2)
        near = buildings[
            tree.query_ball_point(center, np.hypot(u - x, v - z) * 0.5 + 1)
        ]
        near = near[shapely.contains_xy(shape, near[:, 0], near[:, 1])]
        if len(near) < 12 or len(near) < shape.area * 0.25:
            continue
        # Taper sampling density outside the academic core. Boundary vertices
        # anchor the walls, interior samples capture ridges, tiers and domes.
        step = 2.4 if np.hypot(*center) < 460 else 4.8
        boundary = shape.segmentize(step * 1.5)
        rings = [
            np.asarray(r.coords)[:-1] for r in [boundary.exterior, *boundary.interiors]
        ]
        border = np.vstack(rings)
        inner = shape.buffer(-step * 0.37)
        a, b = np.meshgrid(
            np.arange(x + step / 2, u, step), np.arange(z + step / 2, v, step)
        )
        inside = shapely.contains_xy(inner, a, b)
        xy = np.vstack((border, np.c_[a[inside], b[inside]]))
        xy = np.round(xy * 10) / 10
        local = cKDTree(near[:, :2])
        d, ids = local.query(xy, k=min(len(near), 15))
        samples = near[ids, 2]
        # Roof-edge returns can hit awnings or windows. Fill isolated low
        # returns from the higher neighbourhood, preserving coherent ridges.
        heights = np.percentile(samples, 65, axis=1)
        neighbors = cKDTree(xy).query(xy, k=min(len(xy), 7))[1]
        med = np.median(heights[neighbors], axis=1)
        heights = np.where(abs(heights - med) > 3.2, med, heights)
        for j in range(2):
            prev = 0
            for ring in rings:
                edge = heights[prev : prev + len(ring)]
                edge[:] = ndimage.median_filter(edge, 3, mode="wrap")
                prev += len(ring)
        if np.mean(d[:, 0] < 3) < 0.55:
            continue
        heights[d[:, 0] > 5] = np.median(near[:, 2])
        base = ground(grid, xy[:, 0], xy[:, 1])
        heights = np.maximum(heights, base + 2.7)
        if kind == "arcade":
            heights = np.maximum(heights, base + 7.95)
        if kind == "church":
            # Join the surveyed crossing and apse to the photo-matched gable.
            heights = np.maximum(heights, base + 16)
            front = xy[:, 1] < 43
            heights[front] = 28.2 - 11.2 * np.abs(xy[front, 0]) / 17
        try:
            faces = Delaunay(xy).simplices
        except QhullError:
            continue
        mid = xy[faces].mean(axis=1)
        faces = faces[shapely.contains_xy(shape, mid[:, 0], mid[:, 1])]
        if not len(faces):
            continue
        lengths = [len(r) for r in rings]
        eaves = np.percentile((heights - base)[: len(border)], 18)
        header = [index, len(xy), len(faces), round(eaves * 10), len(lengths), *lengths]
        yield np.concatenate(
            [header, np.rint(np.c_[xy, heights].ravel() * 10), faces.ravel()]
        )


def encode(values):
    return base64.b64encode(np.asarray(values, dtype="<i2").tobytes()).decode("ascii")


def build():
    count = len(json.loads((CACHE / "tiles.json").read_text()))
    data = np.vstack([np.load(CACHE / f"points{i}.npy") for i in range(count)])
    data[:, 2] -= DATUM
    grid = terrain(data)
    crowns = canopy(data, grid)
    blocks = list(reconstruct(data, grid))
    print(
        "Ground range",
        grid.min(),
        grid.max(),
        "trees",
        len(crowns),
        "roofs",
        len(blocks),
    )
    # Crop after interpolation to keep the same sampling origin and
    # neighbourhood at the edge of the four-area scenery buffer.
    grid = grid[112:357, 90:335]
    result = dict(
        x=X0 + 90 * STEP,
        z=Y0 + 112 * STEP,
        n=len(grid),
        step=STEP,
        datum=DATUM,
        points=len(data),
        terrain=encode(np.rint(grid * 100)),
        trees=encode(crowns),
        roofs=encode(np.concatenate(blocks)),
    )
    Path("data/survey.js").write_text(
        "// USGS 3DEP and © OpenStreetMap contributors. See data/README.md\nconst SurveyData = "
        + json.dumps(result)
        + "\n"
    )


if __name__ == "__main__":
    download()
    build()
