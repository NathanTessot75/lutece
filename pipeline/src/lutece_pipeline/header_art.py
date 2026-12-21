"""Cut the watercolours at the top of the pages out of their paper, for the app.

The Collection, the Défis and the Profil each show a watercolour at the top
right of the page, behind the large title: a monument on a soft wash. The
podium of the leaderboards is dressed with two more, a trophy and a garland.
`review/header_art.csv` says which sheet of `data/raw/drawings/headers/`
each picture comes from, whether it is turned over, so that the monument
faces the title, and whether it lies on a ground. The paper becomes transparent and the picture is trimmed to what
is left. Unlike a drawing of a place (`drawings`), whose edge is cut, a pixel
here is as opaque as it is darker than the paper: the wash keeps its soft
gradients over the background of the app. A picture at the top of a page is
then laid on a ground of that background, more opaque than the wash and
fading out with it, so that the stone drawn behind the page does not show
through the monument; the decor of the podium, which stands on no stone,
keeps its wash clear.

Run with: uv run python -m lutece_pipeline.header_art
"""

import argparse
import csv
import logging
import re
from collections.abc import Sequence
from pathlib import Path
from typing import NamedTuple

import numpy as np
from PIL import Image, ImageFilter, ImageOps

from lutece_pipeline.drawings import APP_FOLDER, paper_colour, to_longest
from lutece_pipeline.paths import RAW_DIR, REVIEW_DIR

logger = logging.getLogger(__name__)

HEADERS_CSV = REVIEW_DIR / "header_art.csv"
SOURCE_FOLDER = RAW_DIR / "drawings" / "headers"
OUTPUT_FOLDER = APP_FOLDER / "assets" / "headers"

PAGE = re.compile(r"^[a-z]+$")
YES_NO = {"yes": True, "no": False}

# The page shows a picture some 190 points high, up to 1,000 pixels across on
# a phone at three pixels a point.
LONGEST_SIDE = 1000
WEBP_QUALITY = 82
# The grain of the paper strays this far from its colour (0 to 255 a channel):
# so far, a pixel still counts as paper.
GRAIN = 6
# Below this opacity, a pixel does not count in the extent of the picture.
VISIBLE_ALPHA = 10
# The background of the app (LIGHT.background in its theme), which the
# picture is laid on.
GROUND = np.array([0xF2, 0xED, 0xE3], dtype=float)
# How much more opaque the ground is than the picture: whole under the
# monument and the heart of the wash, fading out where the wash does.
GROUND_GAIN = 3.0
# How far the ground spreads past the paint, and how wide it fades out along
# the edges of the picture, as shares of its longest side.
GROUND_SPREAD = 0.012
GROUND_FADE = 0.03


class Header(NamedTuple):
    # The picture, as the app names it: its page, or its part of the podium.
    page: str
    # Where the sheet is, from the folder of the headers.
    file: str
    # Turned over, left for right.
    mirror: bool
    # Laid on a ground of the app's background, against the stone.
    ground: bool


def read_headers(path: Path) -> list[Header]:
    """Read which sheet goes at the top of which page."""
    found: list[Header] = []
    with path.open(newline="", encoding="utf-8") as file:
        for line_number, row in enumerate(csv.DictReader(file), start=2):
            where = f"{path.name} line {line_number}"
            page = row["page"].strip()
            if not PAGE.match(page):
                raise ValueError(f"{where}: {page!r} is not the name of a page")
            if page in {header.page for header in found}:
                raise ValueError(f"{where}: {page} has two pictures")
            if not row["file"].strip():
                raise ValueError(f"{where}: {page} names no file")
            mirror, ground = row["mirror"].strip(), row["ground"].strip()
            for name, value in (("mirror", mirror), ("ground", ground)):
                if value not in YES_NO:
                    raise ValueError(f"{where}: {name} is {value!r}, not yes or no")
            found.append(
                Header(page, row["file"].strip(), YES_NO[mirror], YES_NO[ground])
            )
    return found


def cut_out(sheet: Image.Image) -> Image.Image:
    """The picture without its paper, as opaque as it is darker, trimmed to what is left."""
    rgb = np.asarray(sheet.convert("RGB")).astype(float)
    paper = paper_colour(rgb)
    # The least opacity that lays this colour on the paper. What is lighter
    # than the paper, or as light give or take its grain, is paper.
    darker = np.clip(paper - GRAIN - rgb, 0, None) / (paper - GRAIN)
    alpha = np.clip(darker.max(axis=2), 0, 1)
    # Where the picture is half transparent, take the paper out of its colour.
    opacity = np.clip(alpha, 1e-3, 1)[..., None]
    colour = np.clip((rgb - paper * (1 - opacity)) / opacity, 0, 255)
    rgba = np.dstack([colour, alpha * 255]).round().astype(np.uint8)
    picture = Image.fromarray(rgba, "RGBA")
    extent = picture.getchannel("A").point(lambda a: 255 if a >= VISIBLE_ALPHA else 0)
    box = extent.getbbox()
    if box is None:
        raise ValueError("nothing is painted on this sheet")
    return picture.crop(box)


def on_ground(picture: Image.Image) -> Image.Image:
    """The picture laid on a ground of the app's background, which fades out where the wash does."""
    rgba = np.asarray(picture.convert("RGBA")).astype(float)
    colour, alpha = rgba[..., :3], rgba[..., 3] / 255
    longest = max(picture.size)
    spread = picture.getchannel("A").filter(
        ImageFilter.GaussianBlur(GROUND_SPREAD * longest)
    )
    ground = np.clip(np.asarray(spread).astype(float) / 255 * GROUND_GAIN, 0, 1)
    # Nothing along the edges, where the ground would otherwise end in a straight line.
    fade = max(1.0, GROUND_FADE * longest)
    height, width = alpha.shape
    across = np.clip(np.minimum(np.arange(width), np.arange(width)[::-1]) / fade, 0, 1)
    down = np.clip(np.minimum(np.arange(height), np.arange(height)[::-1]) / fade, 0, 1)
    ground *= down[:, None] * across[None, :]
    # The picture over its ground.
    total = alpha + ground * (1 - alpha)
    laid = (
        colour * alpha[..., None] + GROUND * (ground * (1 - alpha))[..., None]
    ) / np.maximum(total, 1e-6)[..., None]
    # Where nothing is left, the colour of the ground, for the edges to blend when the picture is scaled.
    laid = np.where(total[..., None] > 0, laid, GROUND)
    rgba = np.dstack([np.clip(laid, 0, 255), total * 255]).round().astype(np.uint8)
    return Image.fromarray(rgba, "RGBA")


def cut_file(
    source: Path, target: Path, mirror: bool, ground: bool = True
) -> tuple[int, int]:
    """Cut one sheet into the WebP the app carries, and give its size."""
    with Image.open(source) as sheet:
        turned = ImageOps.mirror(sheet) if mirror else sheet
        picture = to_longest(cut_out(turned), LONGEST_SIDE)
        if ground:
            picture = on_ground(picture)
    picture.save(target, "WEBP", quality=WEBP_QUALITY, method=6)
    return picture.size


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Cut the watercolours at the top of the pages out of their paper."
    )
    parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    headers = read_headers(HEADERS_CSV)
    OUTPUT_FOLDER.mkdir(parents=True, exist_ok=True)
    for header in headers:
        source = SOURCE_FOLDER / header.file
        if not source.exists():
            raise FileNotFoundError(f"{header.page}: no {source}")
        target = OUTPUT_FOLDER / f"{header.page}.webp"
        width, height = cut_file(source, target, header.mirror, header.ground)
        logger.info(
            "%s: %d×%d%s, %d KB",
            header.page,
            width,
            height,
            ", turned over" if header.mirror else "",
            target.stat().st_size // 1024,
        )

    # A page that the review no longer lists loses its picture.
    pages = {header.page for header in headers}
    for stale in OUTPUT_FOLDER.iterdir():
        if stale.stem not in pages or stale.suffix != ".webp":
            stale.unlink()
            logger.info("Removed %s", stale.name)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
