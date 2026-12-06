"""Render a regional display layer from the Terrascope ESA WorldCover 2021 WMS.

Input: a 1536×1792 PNG in EPSG:3857 over [17°E, 42°N, 49°E, 64°N].
Use this WMS server and layer (WMS 1.1.1 GetMap):
https://mapproxy.terrascope.be/mapproxy/service
esa-worldcover-map-10m-2021-v2_map
BBOX: 1892431.343,5160979.444,5454655.049,9349764.174

Requires NumPy and Pillow. The RGB WMS image is suitable for cartographic
reference. Its resampled colors are unsuitable for land-cover statistics.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public/scenarios/images/eastern-front-cover.webp"


def render(png):
    image = np.asarray(Image.open(png).convert("RGBA"))
    if image.shape != (1792, 1536, 4):
        raise ValueError("The WMS image must be 1536×1792")
    red, green, blue = np.moveaxis(image[:, :, :3].astype(np.int32), -1, 0)
    valid = image[:, :, 3] > 0
    forest = valid & ((red**2 + (green-100)**2 + blue**2) <= 68**2) & (green > red + 25)
    wetland = valid & ((red**2 + (green-150)**2 + (blue-160)**2) <= 36**2)
    if forest.sum() < 100_000 or wetland.sum() < 100:
        raise ValueError("The input is missing tree-cover or wetland colors")
    rendered = np.zeros_like(image)
    rendered[forest] = (73, 118, 71, 171)
    rendered[wetland] = (64, 147, 140, 189)
    Image.fromarray(rendered).save(OUTPUT, format="WEBP", quality=86, method=6)
    print(f"Rendered {forest.sum()} forest and {wetland.sum()} wetland image pixels to {OUTPUT}")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("png", type=Path)
    render(cli.parse_args().png)
