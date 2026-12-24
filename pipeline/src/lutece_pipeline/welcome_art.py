"""Prepare the watercolours of the first launch for the app.

`review/welcome_art.csv` says which file of `data/raw/drawings/bienvenue/`
each picture comes from, and what it is. A `screen` is painted from edge to
edge and lies behind a whole page: it is only brought to the size of a phone.
A phone is longer than these pictures, so that a screen loses some of its
sides there. `water` is a screen that has something to show up to its sides:
it is made longer at its foot, where the water goes on as its own reflection.
A `sheet` is painted in the middle of its paper: the paper around it becomes
transparent, along the soft edge of the paint. Unlike the picture at the top
of a page (`header_art`), what is left as light as the paper within it (the
streets of a map, a blank page) stays opaque. A sheet is not trimmed, so that the app finds
a point of the map where the original has it. A `medal` is a place under its
sky, which the app shows in a circle: `crop` says where that circle is.

Run with: uv run python -m lutece_pipeline.welcome_art
"""

import argparse
import csv
import logging
import re
from collections.abc import Sequence
from pathlib import Path
from typing import NamedTuple

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

from lutece_pipeline.drawings import APP_FOLDER, paper_colour, to_longest
from lutece_pipeline.paths import RAW_DIR, REVIEW_DIR

logger = logging.getLogger(__name__)

WELCOME_CSV = REVIEW_DIR / "welcome_art.csv"
SOURCE_FOLDER = RAW_DIR / "drawings" / "bienvenue"
OUTPUT_FOLDER = APP_FOLDER / "assets" / "welcome"

PICTURE = re.compile(r"^[a-z]+$")
# The longest side of each kind, for a phone at three pixels a point.
LONGEST_SIDES = {"screen": 2688, "water": 2688, "sheet": 1300, "medal": 320}
# How many times as high as wide the water makes a screen. The longest phones
# (2.17) then lose 4 % of the picture on each side, instead of 9 %.
LONG = 2.0
WEBP_QUALITY = 82
# The grain of the paper strays this far from its colour (0 to 255 a channel).
GRAIN = 7
# How far the paint reaches over the paper left bare within it, as a share of
# the longest side, and how much paint there must be around a point for it to
# belong to the picture: none under the first, whole over the second.
REACH = 0.011
PAINTED = (0.16, 0.5)


class Crop(NamedTuple):
    """A square of a picture, in shares of its width and height."""

    # Where its middle is.
    x: float
    y: float
    # Its side, as a share of the width.
    side: float


class Art(NamedTuple):
    # The picture, as the app names it.
    picture: str
    # Where it is, from the folder of these pictures.
    file: str
    # A `screen`, `water`, a `sheet` or a `medal`.
    kind: str
    # What a medal shows of its picture.
    crop: Crop | None = None


def read_crop(text: str) -> Crop | None:
    """The three numbers of a crop, none if there is none."""
    if not text:
        return None
    crop = Crop(*(float(number) for number in text.split()))
    half = crop.side / 2
    if half <= 0 or not all(half <= at <= 1 - half for at in (crop.x, crop.y)):
        raise ValueError(f"{text!r} goes out of the picture")
    return crop


def read_art(path: Path) -> list[Art]:
    """Read which file each picture comes from."""
    found: list[Art] = []
    with path.open(newline="", encoding="utf-8") as file:
        for line_number, row in enumerate(csv.DictReader(file), start=2):
            where = f"{path.name} line {line_number}"
            words = (row[name].strip() for name in ("picture", "file", "kind"))
            art = Art(*words, read_crop(row["crop"].strip()))
            if not PICTURE.match(art.picture):
                raise ValueError(f"{where}: {art.picture!r} is not the name of one")
            if art.picture in {other.picture for other in found}:
                raise ValueError(f"{where}: {art.picture} is there twice")
            if not art.file:
                raise ValueError(f"{where}: {art.picture} names no file")
            if art.kind not in LONGEST_SIDES:
                raise ValueError(
                    f"{where}: {art.kind!r} is not a screen, water, a sheet or a medal"
                )
            if (art.kind == "medal") != (art.crop is not None):
                raise ValueError(f"{where}: a medal has a crop, and nothing else has")
            found.append(art)
    return found


def cropped(picture: Image.Image, crop: Crop) -> Image.Image:
    """The square of the picture that a medal shows."""
    half = crop.side * picture.width / 2
    x, y = crop.x * picture.width, crop.y * picture.height
    left, top, side = round(x - half), round(y - half), round(2 * half)
    return picture.crop((left, top, left + side, top + side))


def with_more_water(screen: Image.Image) -> Image.Image:
    """The screen made longer: its foot turned over, under it."""
    more = round(screen.width * LONG) - screen.height
    if more <= 0:
        return screen
    foot = screen.crop((0, screen.height - more, screen.width, screen.height))
    longer = Image.new("RGB", (screen.width, screen.height + more))
    longer.paste(screen, (0, 0))
    longer.paste(ImageOps.flip(foot), (0, screen.height))
    return longer


def outside(bare: np.ndarray) -> np.ndarray:
    """The bare points that lead to the edge of the sheet through other ones."""
    # One more point all around, for the fill to go along the whole edge.
    # A copy: an image made from an array is read-only, and the fill then does nothing.
    points = Image.fromarray(
        np.pad(bare, 1, constant_values=True).astype(np.uint8)
    ).copy()
    ImageDraw.floodfill(points, (0, 0), 2)
    return np.asarray(points)[1:-1, 1:-1] == 2


def off_paper(sheet: Image.Image) -> Image.Image:
    """The sheet without the paper around its paint, at the same size."""
    rgb = np.asarray(sheet.convert("RGB")).astype(float)
    painted = (paper_colour(rgb) - rgb).max(axis=2) > GRAIN
    share = Image.fromarray((painted * 255).astype(np.uint8)).filter(
        ImageFilter.GaussianBlur(REACH * max(sheet.size))
    )
    none, whole = PAINTED
    ramp = np.clip((np.asarray(share) / 255 - none) / (whole - none), 0, 1)
    alpha = ramp * ramp * (3 - 2 * ramp) * 255
    alpha[~outside(ramp < 1)] = 255
    rgba = np.dstack([rgb, alpha]).round().astype(np.uint8)
    return Image.fromarray(rgba, "RGBA")


def prepare(
    source: Path, target: Path, kind: str, crop: Crop | None = None
) -> tuple[int, int]:
    """Write one picture as the WebP the app carries, and give its size."""
    with Image.open(source) as original:
        picture = original.convert("RGB")
    if crop is not None:
        picture = cropped(picture, crop)
    picture = to_longest(picture, LONGEST_SIDES[kind])
    if kind == "sheet":
        picture = off_paper(picture)
    if kind == "water":
        picture = with_more_water(picture)
    picture.save(target, "WEBP", quality=WEBP_QUALITY, method=6)
    return picture.size


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Prepare the watercolours of the first launch for the app."
    )
    parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    OUTPUT_FOLDER.mkdir(parents=True, exist_ok=True)
    for art in read_art(WELCOME_CSV):
        source = SOURCE_FOLDER / art.file
        if not source.exists():
            raise FileNotFoundError(f"{art.picture}: no {source}")
        target = OUTPUT_FOLDER / f"{art.picture}.webp"
        width, height = prepare(source, target, art.kind, art.crop)
        size = target.stat().st_size // 1024
        logger.info("%s: %d×%d, %d KB", art.picture, width, height, size)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
