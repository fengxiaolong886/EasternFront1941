"""Build the optional, regional-scale West Point map 19 overlay.

Usage: python scripts/georeference_westpoint.py WWIIEurope19.jpg
Dependencies for this one-time rebuild: numpy and Pillow.
"""
import argparse
from math import asinh, radians, tan
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public/scenarios/images/eastern-front-west-point-19.webp"
# WGS84 city references and their approximate dots on a 1450px-wide scan.
CONTROL = [
    (24.94, 60.17, 594, 87),   # Helsinki
    (30.31, 59.94, 695, 97),   # Leningrad
    (24.74, 59.44, 580, 86),   # Tallinn (label inset; excluded below)
    (24.11, 56.95, 574, 254),  # Riga
    (18.65, 54.35, 409, 331),  # Danzig
    (21.01, 52.23, 433, 429),  # Warsaw
    (23.83, 53.68, 550, 375),  # Grodno
    (27.56, 53.90, 623, 369),  # Minsk
    (32.05, 54.78, 757, 339),  # Smolensk
    (37.62, 55.75, 884, 280),  # Moscow
    (30.52, 50.45, 705, 525),  # Kyiv
    (30.72, 46.48, 736, 711),  # Odesa
    (39.70, 47.23, 1014, 667), # Rostov
    (33.53, 44.61, 813, 795),  # Sevastopol
    (26.10, 44.43, 583, 792),  # Bucharest
    (44.51, 48.71, 1106, 567), # Stalingrad
]
WEST, SOUTH, EAST, NORTH = 19.0, 44.0, 42.0, 59.7
WIDTH, HEIGHT = 1200, 1376


def mercator(latitude):
    return asinh(tan(radians(latitude)))


def terms(x, y):
    return [1, x, y, x * y, x * x, y * y]


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("scan", type=Path)
    args = cli.parse_args()
    scan = Image.open(args.scan).convert("RGB")
    ratio = scan.width / 1450
    points = [(lon, lat, px, py) for lon, lat, px, py in CONTROL if lat != 59.44]
    south, north = mercator(SOUTH), mercator(NORTH)

    def normalize(lon, lat):
        return (lon - WEST) / (EAST - WEST), (north - mercator(lat)) / (north - south)

    design = np.array([terms(*normalize(lon, lat)) for lon, lat, _, _ in points])
    pixels = np.array([[px, py] for _, _, px, py in points])
    coefficients, *_ = np.linalg.lstsq(design, pixels, rcond=None)
    errors = np.sqrt(np.sum((design @ coefficients - pixels) ** 2, axis=1))
    print(f"Control point residuals on thumbnail: median {np.median(errors):.1f}px, max {np.max(errors):.1f}px.")

    def sample(x, y):
        cell = np.array(terms(x / WIDTH, y / HEIGHT))
        return tuple(float(v) * ratio for v in cell @ coefficients)

    grid = []
    for top in range(0, HEIGHT, 32):
        for left in range(0, WIDTH, 32):
            right, bottom = min(left + 32, WIDTH), min(top + 32, HEIGHT)
            shape = (*sample(left, top), *sample(left, bottom), *sample(right, bottom), *sample(right, top))
            grid.append(((left, top, right, bottom), shape))
    result = scan.transform((WIDTH, HEIGHT), Image.Transform.MESH, grid, Image.Resampling.BICUBIC)
    result.save(OUTPUT, format="WEBP", quality=86)
    print(OUTPUT)


if __name__ == "__main__":
    main()
