"""Cut the drawings of the places out of their paper, for the app.

Each place gets a drawing made from one of its photos (phase 6), and
`review/drawings.csv` says which file of `data/raw/drawings/` draws which
place. The drawings come on a sheet of paper, while the app lays them on its
own background, light or dark, and veils those of the places not yet
captured: this step takes the paper away. The paper is what has its colour
and touches the edge of the sheet; it becomes transparent, the edge of the
drawing fading as the watercolour does, and the drawing is trimmed to what is
left. The paper seen through an arch touches no edge, and only an eye tells it
from a pale wall: the `openings` column gives, for the drawings that have
such openings, the width from which one is opened, in pixels of the sheet once
1,600 wide. One WebP per place goes into the app, with the list it requires them by.
`review/drawing_credits.csv` says which photo each drawing was made from: the
app names its author and its licence.

Cutting takes some ten seconds a drawing: the drawings are cut side by side,
and a run cuts again only those whose sheet or settings changed since the last.

Run with: uv run python -m lutece_pipeline.drawings
"""

import argparse
import csv
import hashlib
import json
import logging
import os
import re
import uuid
from collections.abc import Sequence
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from typing import NamedTuple

import numpy as np
from PIL import Image, ImageFilter

from lutece_pipeline import load_postgres
from lutece_pipeline.paths import INTERIM_DIR, PIPELINE_ROOT, RAW_DIR, REVIEW_DIR

logger = logging.getLogger(__name__)

DRAWINGS_CSV = REVIEW_DIR / "drawings.csv"
CREDITS_CSV = REVIEW_DIR / "drawing_credits.csv"
SOURCE_FOLDER = RAW_DIR / "drawings"
APP_FOLDER = PIPELINE_ROOT.parent / "apps" / "mobile"
OUTPUT_FOLDER = APP_FOLDER / "assets" / "drawings"
INDEX_TS = APP_FOLDER / "src" / "features" / "monuments" / "drawingFiles.ts"
CREDITS_TS = APP_FOLDER / "src" / "features" / "about" / "drawingCredits.ts"
# What made each drawing of the app: the next run cuts again only what changed.
MANIFEST_JSON = INTERIM_DIR / "drawings.json"
# How the index finds the drawings, from where it stands.
INDEX_TO_OUTPUT = "../../../assets/drawings"

MERIMEE_KEY = re.compile(r"^PA\d{8}$")
WIKIDATA_KEY = re.compile(r"^Q\d+$")

# The drawing is cut at this width, then kept at most this long: the page of
# a place shows it some 1,090 pixels across at most on a 6.3-inch phone, and a
# watercolour loses nothing to the difference, while the app carries 340 of them.
WORK_WIDTH = 1600
LONGEST_SIDE = 1000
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
    # The least width of the openings to clear, or 0 to leave them.
    openings: int = 0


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
            openings = (row.get("openings") or "").strip()
            if openings and not (openings.isdigit() and int(openings) % 2 == 1):
                raise ValueError(f"{where}: {openings!r} is not an odd width")
            found.append(
                Drawing(
                    key, row["name"].strip(), row["file"].strip(), int(openings or 0)
                )
            )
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


def edges_of(mask: np.ndarray) -> np.ndarray:
    """What the mask holds along the edges of the sheet."""
    edges = np.zeros_like(mask)
    edges[0], edges[-1] = mask[0], mask[-1]
    edges[:, 0] |= mask[:, 0]
    edges[:, -1] |= mask[:, -1]
    return edges


def reach(start: np.ndarray, passable: np.ndarray) -> np.ndarray:
    """What can be reached from the start through passable pixels."""
    reached = start & passable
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


def cut_out(sheet: Image.Image, openings: int = 0) -> Image.Image:
    """The drawing without its paper, trimmed to what is drawn.

    The paper that the drawing encloses goes too where it is at least
    `openings` wide, unless that is 0.
    """
    rgb = np.asarray(sheet.convert("RGB")).astype(float)
    paper = paper_colour(rgb)
    smooth = np.asarray(
        sheet.convert("RGB").filter(ImageFilter.GaussianBlur(GRAIN_BLUR))
    ).astype(float)
    blank = np.linalg.norm(smooth - paper, axis=2) < PAPER_DISTANCE
    outside = reach(edges_of(blank), blank)
    if openings:
        wide = filtered(blank & ~outside, ImageFilter.MinFilter(openings))
        outside |= reach(wide, blank)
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


def fingerprint(source: Path, openings: int = 0) -> str:
    """What a drawing of the app is made of: its sheet and the settings of the cut."""
    settings = (
        WORK_WIDTH,
        LONGEST_SIDE,
        WEBP_QUALITY,
        EDGE_BAND,
        GRAIN_BLUR,
        PAPER_DISTANCE,
        FADE_FROM,
        FADE_OVER,
        SPECK_SIZE,
        CORE_SIZE,
        VISIBLE_ALPHA,
    )
    digest = hashlib.sha256(source.read_bytes())
    digest.update(json.dumps(settings).encode())
    if openings:
        digest.update(f"openings {openings}".encode())
    return digest.hexdigest()[:16]


def cut_file(source: Path, target: Path, openings: int = 0) -> tuple[int, int]:
    """Cut one sheet into the WebP the app carries, and give its size."""
    with Image.open(source) as sheet:
        cut = to_longest(cut_out(to_width(sheet, WORK_WIDTH), openings), LONGEST_SIDE)
    cut.save(target, "WEBP", quality=WEBP_QUALITY, method=6)
    return cut.size


def read_manifest(path: Path) -> dict[str, str]:
    """The fingerprint of each drawing of the app, by place, from the last run."""
    if not path.exists():
        return {}
    return dict(json.loads(path.read_text(encoding="utf-8")))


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


def read_credits(path: Path, keys: Sequence[str]) -> dict[str, dict[str, str]]:
    """The photo that each of these places was drawn from, by place."""
    with path.open(newline="", encoding="utf-8") as file:
        return {
            place_id(row["key"]): {
                "pageUrl": row["page"],
                "author": row["author"],
                "licence": row["licence"],
            }
            for row in csv.DictReader(file)
            if row["key"] in keys
        }


def render_credits(credits: dict[str, dict[str, str]]) -> str:
    """The same for the app."""
    lines = [
        "// Written by the pipeline (`uv run python -m lutece_pipeline.drawings`):",
        "// do not edit by hand.",
        "",
        "type Source = { pageUrl: string; author: string; licence: string };",
        "",
        "/** The photo of Wikimedia Commons that each drawing was made from, by place. */",
        "export const DRAWING_CREDITS: Readonly<Record<string, Source>> = {",
        *(
            f"  '{one}': {json.dumps(credits[one], ensure_ascii=False)},"
            for one in sorted(credits)
        ),
        "};",
        "",
    ]
    return "\n".join(lines)


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Cut the drawings of the places out of their paper, for the app."
    )
    parser.add_argument(
        "--all",
        action="store_true",
        help="cut every drawing again, even those that did not change",
    )
    parser.add_argument(
        "--jobs",
        type=int,
        default=os.cpu_count() or 1,
        help="how many drawings to cut at once (default: one per core)",
    )
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    drawings = read_drawings(DRAWINGS_CSV)
    OUTPUT_FOLDER.mkdir(parents=True, exist_ok=True)
    before = {} if args.all else read_manifest(MANIFEST_JSON)
    made: dict[str, str] = {}
    to_cut: list[tuple[Drawing, Path, Path]] = []
    for drawing in drawings:
        source = SOURCE_FOLDER / drawing.file
        if not source.exists():
            raise FileNotFoundError(f"{drawing.key} ({drawing.name}): no {source}")
        one = place_id(drawing.key)
        target = OUTPUT_FOLDER / f"{one}.webp"
        made[one] = fingerprint(source, drawing.openings)
        if before.get(one) != made[one] or not target.exists():
            to_cut.append((drawing, source, target))
    logger.info(
        "%d drawings, %d to cut, %d unchanged",
        len(drawings),
        len(to_cut),
        len(drawings) - len(to_cut),
    )

    sources = [source for _, source, _ in to_cut]
    targets = [target for _, _, target in to_cut]
    openings = [drawing.openings for drawing, _, _ in to_cut]
    if args.jobs > 1 and len(to_cut) > 1:
        with ProcessPoolExecutor(max_workers=args.jobs) as pool:
            sizes = pool.map(cut_file, sources, targets, openings)
            for (drawing, _, target), (width, height) in zip(
                to_cut, sizes, strict=True
            ):
                log_cut(drawing, target, width, height)
    else:
        for drawing, source, target in to_cut:
            log_cut(drawing, target, *cut_file(source, target, drawing.openings))

    # A drawing that the review no longer lists leaves the app.
    for stale in OUTPUT_FOLDER.iterdir():
        if stale.stem not in made or stale.suffix != ".webp":
            stale.unlink()
            logger.info("Removed %s", stale.name)
    INDEX_TS.write_text(render_index(list(made)), encoding="utf-8")
    credits = read_credits(CREDITS_CSV, [drawing.key for drawing in drawings])
    CREDITS_TS.write_text(render_credits(credits), encoding="utf-8")
    uncredited = [d.name for d in drawings if place_id(d.key) not in credits]
    if uncredited:
        logger.warning("No photo credited for %s", ", ".join(uncredited))
    MANIFEST_JSON.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_JSON.write_text(json.dumps(made, indent=1, sort_keys=True) + "\n")

    total = sum((OUTPUT_FOLDER / f"{one}.webp").stat().st_size for one in made)
    logger.info(
        "Wrote %d drawings (%.1f MB) and %s",
        len(made),
        total / 1e6,
        INDEX_TS.name,
    )
    return 0


def log_cut(drawing: Drawing, target: Path, width: int, height: int) -> None:
    logger.info(
        "%s: %d×%d, %d KB", drawing.name, width, height, target.stat().st_size // 1024
    )


if __name__ == "__main__":
    raise SystemExit(main())
