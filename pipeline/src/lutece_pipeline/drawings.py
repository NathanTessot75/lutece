"""Cut the drawings of the places out of their paper, for the app.

Each place gets a drawing made from one of its photos (phase 6), and
`review/drawings.csv` says which file of `data/raw/drawings/` draws which
place. The drawings come on a sheet of paper, while the app lays them on its
own background, light or dark, and veils those of the places not yet
captured: this step takes the paper away. The paper is what has its colour
and touches the edge of the sheet; it becomes transparent, the edge of the
drawing fading as the watercolour does, and the drawing is trimmed to what is
left. One WebP per place goes into the app, with the list it requires them by.

Run with: uv run python -m lutece_pipeline.drawings
"""

import argparse
import csv
import logging
import re
import uuid
from collections.abc import Sequence
from pathlib import Path
from typing import NamedTuple

import numpy as np
from PIL import Image, ImageFilter

from lutece_pipeline import load_postgres
from lutece_pipeline.paths import PIPELINE_ROOT, RAW_DIR, REVIEW_DIR

logger = logging.getLogger(__name__)

DRAWINGS_CSV = REVIEW_DIR / "drawings.csv"
SOURCE_FOLDER = RAW_DIR / "drawings"
APP_FOLDER = PIPELINE_ROOT.parent / "apps" / "mobile"
OUTPUT_FOLDER = APP_FOLDER / "assets" / "drawings"
INDEX_TS = APP_FOLDER / "src" / "features" / "monuments" / "drawingFiles.ts"
# How the index finds the drawings, from where it stands.
INDEX_TO_OUTPUT = "../../../assets/drawings"

MERIMEE_KEY = re.compile(r"^PA\d{8}$")
WIKIDATA_KEY = re.compile(r"^Q\d+$")

# The drawing is cut at this width: the widest ones, once trimmed, still
# cover the page of a place on a phone (some 1,200 pixels across).
WORK_WIDTH = 1600
LONGEST_SIDE = 1200
WEBP_QUALITY = 80
# The paper's colour is read on this band along the edges of the sheet.
EDGE_BAND = 40
# The grain of the paper is smoothed away before telling paper from paint.
GRAIN_BLUR = 2
# How far from the paper's colour a pixel still counts as paper, once
# smoothed; then, on the sharp sheet, how the edge of the drawing goes from
# transparent to opaque, beyond what the grain alone reaches (0 to 255 a channel).
PAPER_DISTANCE = 14
FADE_FROM = 10
FADE_OVER = 14
# Specks of grain left in the open paper, smaller than this, are dropped.
SPECK_SIZE = 5
# Smoothing spreads the paint a few pixels onto the paper: the drawing is
# opaque for sure only this far inside its smoothed edge, and beyond, as
# opaque as the sharp sheet says.
CORE_SIZE = 11
# Below this opacity, a pixel does not count in the extent of the drawing.
VISIBLE_ALPHA = 8


class Drawing(NamedTuple):
    # The Mérimée reference of a monument, or the Wikidata item of a place
    # without a notice.
    key: str
    name: str
    # Where the drawing is, from the folder of the drawings.
    file: str


def read_drawings(path: Path) -> list[Drawing]:
    """Read which drawing goes with which place."""
    found: list[Drawing] = []
    with path.open(newline="", encoding="utf-8") as file:
        for line_number, row in enumerate(csv.DictReader(file), start=2):
            where = f"{path.name} line {line_number}"
            key = row["key"].strip()
            if not (MERIMEE_KEY.match(key) or WIKIDATA_KEY.match(key)):
                raise ValueError(f"{where}: {key!r} is neither a notice nor an item")
            if key in {drawing.key for drawing in found}:
                raise ValueError(f"{where}: {key} has two drawings")
            if not row["file"].strip():
                raise ValueError(f"{where}: {key} names no file")
            found.append(Drawing(key, row["name"].strip(), row["file"].strip()))
    return found


def place_id(key: str) -> str:
    """The identifier that the app knows a place by (as `export_bundle` gives it)."""
    if WIKIDATA_KEY.match(key):
        return str(uuid.uuid5(load_postgres.NAMESPACE, f"wikidata:{key}"))
    return str(load_postgres.monument_id(key))


def paper_colour(pixels: np.ndarray) -> np.ndarray:
    """The colour of the sheet, read along its edges."""
    band = min(EDGE_BAND, pixels.shape[0] // 4, pixels.shape[1] // 4)
    edges = np.concatenate(
        [
            pixels[:band].reshape(-1, 3),
            pixels[-band:].reshape(-1, 3),
            pixels[:, :band].reshape(-1, 3),
            pixels[:, -band:].reshape(-1, 3),
        ]
    )
    return np.median(edges, axis=0)


def reach_from_edges(passable: np.ndarray) -> np.ndarray:
    """What can be reached from the edges of the sheet through passable pixels."""
    reached = np.zeros_like(passable)
    reached[0], reached[-1] = passable[0], passable[-1]
    reached[:, 0] |= passable[:, 0]
    reached[:, -1] |= passable[:, -1]
    while True:
        grown = reached.copy()
        grown[1:] |= reached[:-1]
        grown[:-1] |= reached[1:]
        grown[:, 1:] |= reached[:, :-1]
        grown[:, :-1] |= reached[:, 1:]
        grown &= passable
        if np.array_equal(grown, reached):
            return reached
        reached = grown


def filtered(mask: np.ndarray, *filters: ImageFilter.Filter) -> np.ndarray:
    image = Image.fromarray(mask.astype(np.uint8) * 255)
    for one in filters:
        image = image.filter(one)
    return np.asarray(image) > 127


def cut_out(sheet: Image.Image) -> Image.Image:
    """The drawing without its paper, trimmed to what is drawn."""
    rgb = np.asarray(sheet.convert("RGB")).astype(float)
    paper = paper_colour(rgb)
    smooth = np.asarray(
        sheet.convert("RGB").filter(ImageFilter.GaussianBlur(GRAIN_BLUR))
    ).astype(float)
    outside = reach_from_edges(np.linalg.norm(smooth - paper, axis=2) < PAPER_DISTANCE)
    drawn = filtered(
        ~outside, ImageFilter.MinFilter(SPECK_SIZE), ImageFilter.MaxFilter(SPECK_SIZE)
    )
    core = filtered(drawn, ImageFilter.MinFilter(CORE_SIZE))
    distance = np.linalg.norm(rgb - paper, axis=2)
    fade = np.clip((distance - FADE_FROM) / FADE_OVER, 0, 1)
    alpha = np.where(drawn, np.maximum(fade, core), 0.0)
    alpha = (
        np.asarray(
            Image.fromarray((alpha * 255).astype(np.uint8)).filter(
                ImageFilter.GaussianBlur(0.7)
            )
        ).astype(float)
        / 255
    )
    # Where the drawing is half transparent, its colour is what it lays on
    # the paper: take the paper out of it, or the edge would stay pale.
    opacity = np.clip(alpha, 1e-3, 1)[..., None]
    colour = np.clip((rgb - paper * (1 - opacity)) / opacity, 0, 255)
    rgba = np.dstack([colour, alpha * 255]).round().astype(np.uint8)
    drawing = Image.fromarray(rgba, "RGBA")
    extent = drawing.getchannel("A").point(lambda a: 255 if a >= VISIBLE_ALPHA else 0)
    box = extent.getbbox()
    if box is None:
        raise ValueError("nothing is drawn on this sheet")
    return drawing.crop(box)


def to_width(image: Image.Image, width: int) -> Image.Image:
    height = round(image.height * width / image.width)
    return image.resize((width, height), Image.Resampling.LANCZOS)


def to_longest(image: Image.Image, longest: int) -> Image.Image:
    scale = longest / max(image.size)
    if scale >= 1:
        return image
    size = (round(image.width * scale), round(image.height * scale))
    return image.resize(size, Image.Resampling.LANCZOS)


def render_index(ids: Sequence[str]) -> str:
    """The list the app requires the drawings by: Metro bundles a literal require only."""
    lines = [
        "// Written by the pipeline (`uv run python -m lutece_pipeline.drawings`):",
        "// do not edit by hand.",
        "import type { ImageSourcePropType } from 'react-native';",
        "",
        "/** The drawing of each place that has one, by place. */",
        "export const DRAWING_FILES: Readonly<Record<string, ImageSourcePropType>> = {",
        *(
            f"  '{one}': require('{INDEX_TO_OUTPUT}/{one}.webp'),"
            for one in sorted(ids)
        ),
        "};",
        "",
    ]
    return "\n".join(lines)


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Cut the drawings of the places out of their paper, for the app."
    )
    parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    drawings = read_drawings(DRAWINGS_CSV)
    OUTPUT_FOLDER.mkdir(parents=True, exist_ok=True)
    written: list[str] = []
    for drawing in drawings:
        source = SOURCE_FOLDER / drawing.file
        if not source.exists():
            raise FileNotFoundError(f"{drawing.key} ({drawing.name}): no {source}")
        with Image.open(source) as sheet:
            cut = to_longest(cut_out(to_width(sheet, WORK_WIDTH)), LONGEST_SIDE)
        one = place_id(drawing.key)
        target = OUTPUT_FOLDER / f"{one}.webp"
        cut.save(target, "WEBP", quality=WEBP_QUALITY, method=6)
        written.append(one)
        logger.info(
            "%s: %d×%d, %d KB",
            drawing.name,
            cut.width,
            cut.height,
            target.stat().st_size // 1024,
        )
    # A drawing that the review no longer lists leaves the app.
    for stale in OUTPUT_FOLDER.iterdir():
        if stale.stem not in written or stale.suffix != ".webp":
            stale.unlink()
            logger.info("Removed %s", stale.name)
    INDEX_TS.write_text(render_index(written), encoding="utf-8")

    total = sum((OUTPUT_FOLDER / f"{one}.webp").stat().st_size for one in written)
    logger.info(
        "Wrote %d drawings (%.1f MB) and %s",
        len(written),
        total / 1e6,
        INDEX_TS.name,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
