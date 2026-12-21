"""Cut the drawings of the badges out of their paper, for the app.

Each badge shows a small watercolour of a single object, drawn in Gemini.
`review/badge_art.csv` says which sheet of `data/raw/drawings/badges/` each
badge takes, by the slug the app gives the badge, and how much of its square
the drawing fills: a compact object would look heavier than a long one at
full size. The paper becomes
transparent as for the watercolours at the top of the pages (`header_art`);
the faint veils of a paper that is not quite even go too, so that the
drawing is trimmed to its object. Each drawing is written twice: in colour,
for a badge won, and in grey, for a badge still to win, which the app cannot
grey itself on an iPhone. The app gets the list of the badges that have one
(`src/features/badges/badgeArtFiles.ts`); a badge without a drawing keeps
its emoji until it has one.

Run with: uv run python -m lutece_pipeline.badge_art
"""

import argparse
import csv
import logging
import re
from collections.abc import Sequence
from pathlib import Path
from typing import NamedTuple

import numpy as np
from PIL import Image, ImageFilter

from lutece_pipeline.drawings import APP_FOLDER, to_longest
from lutece_pipeline.header_art import cut_out
from lutece_pipeline.paths import RAW_DIR, REVIEW_DIR

logger = logging.getLogger(__name__)

BADGES_CSV = REVIEW_DIR / "badge_art.csv"
SOURCE_FOLDER = RAW_DIR / "drawings" / "badges"
OUTPUT_FOLDER = APP_FOLDER / "assets" / "badges"
# The grey drawings, under the same names.
LOCKED = "locked"
INDEX = APP_FOLDER / "src" / "features" / "badges" / "badgeArtFiles.ts"
# From the list to the drawings, as the app requires them.
INDEX_TO_OUTPUT = "../../../assets/badges"

SLUG = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")

# Below this opacity (0 to 255), what is left is a veil of the paper, not
# paint: it goes. Up to the next, it fades in, so that no edge appears.
VEIL = 14
PAINT = 40
# Specks of the paper's grain, up to this many pixels across, do not count
# in the extent of the object; around it, this much is kept for its edges.
SPECK = 9
MARGIN = 8
# A badge is shown at most some 90 points wide, 270 pixels on a phone at
# three pixels a point: a little more keeps the drawing sharp.
LONGEST_SIDE = 360
WEBP_QUALITY = 82


class BadgeArt(NamedTuple):
    # The badge, by the slug the app gives it.
    slug: str
    # Where the sheet is, from the folder of the badges.
    file: str
    # The share of its square the drawing fills, above 0 and up to 1.
    scale: float


def read_badges(path: Path) -> list[BadgeArt]:
    """Read which sheet each badge takes."""
    found: list[BadgeArt] = []
    with path.open(newline="", encoding="utf-8") as file:
        for line_number, row in enumerate(csv.DictReader(file), start=2):
            where = f"{path.name} line {line_number}"
            slug = row["slug"].strip()
            if not SLUG.match(slug):
                raise ValueError(f"{where}: {slug!r} is not the slug of a badge")
            if slug in {badge.slug for badge in found}:
                raise ValueError(f"{where}: {slug} has two drawings")
            if not row["file"].strip():
                raise ValueError(f"{where}: {slug} names no file")
            try:
                scale = float(row["scale"])
            except ValueError:
                scale = 0.0
            if not 0 < scale <= 1:
                raise ValueError(
                    f"{where}: scale is {row['scale']!r}, not a share above 0 and up to 1"
                )
            found.append(BadgeArt(slug, row["file"].strip(), scale))
    return found


def without_veils(picture: Image.Image) -> Image.Image:
    """The picture without the faint veils of its paper, trimmed to its object."""
    rgba = np.asarray(picture.convert("RGBA")).astype(float)
    alpha = rgba[..., 3]
    kept = np.clip((alpha - VEIL) / (PAINT - VEIL), 0, 1)
    rgba[..., 3] = alpha * kept
    cleared = Image.fromarray(rgba.round().astype(np.uint8), "RGBA")
    painted = Image.fromarray(((alpha >= PAINT) * 255).astype(np.uint8))
    extent = painted.filter(ImageFilter.MinFilter(SPECK)).filter(
        ImageFilter.MaxFilter(SPECK)
    )
    box = extent.getbbox()
    if box is None:
        raise ValueError("nothing but paper on this sheet")
    left, top, right, bottom = box
    return cleared.crop(
        (
            max(0, left - MARGIN),
            max(0, top - MARGIN),
            min(cleared.width, right + MARGIN),
            min(cleared.height, bottom + MARGIN),
        )
    )


def greyed(picture: Image.Image) -> Image.Image:
    """The picture in shades of grey, as light as its colours, as opaque as it was."""
    rgba = np.asarray(picture.convert("RGBA")).astype(float)
    light = rgba[..., :3] @ np.array([0.299, 0.587, 0.114])
    grey = np.dstack([light, light, light, rgba[..., 3]])
    return Image.fromarray(grey.round().astype(np.uint8), "RGBA")


def cut_file(source: Path, target: Path, locked: Path) -> tuple[int, int]:
    """Cut one sheet into the WebPs the app carries, in colour and in grey, and give their size."""
    with Image.open(source) as sheet:
        picture = to_longest(without_veils(cut_out(sheet)), LONGEST_SIDE)
    picture.save(target, "WEBP", quality=WEBP_QUALITY, method=6)
    greyed(picture).save(locked, "WEBP", quality=WEBP_QUALITY, method=6)
    return picture.size


def render_index(badges: Sequence[BadgeArt]) -> str:
    """The list the app requires the drawings by: Metro bundles a literal require only."""
    lines = [
        "// Written by the pipeline (`uv run python -m lutece_pipeline.badge_art`):",
        "// do not edit by hand.",
        "import type { ImageSourcePropType } from 'react-native';",
        "",
        "/**",
        " * The drawing of a badge: in colour once won, in grey until then, and the",
        " * share of its square it fills.",
        " */",
        "export type BadgeArt = {",
        "  won: ImageSourcePropType;",
        "  locked: ImageSourcePropType;",
        "  scale: number;",
        "};",
        "",
        "/** The drawing of each badge that has one, by badge. */",
        "export const BADGE_ART_FILES: Readonly<Record<string, BadgeArt>> = {",
        *(
            line
            for badge in sorted(badges)
            for line in (
                f"  '{badge.slug}': {{",
                f"    won: require('{INDEX_TO_OUTPUT}/{badge.slug}.webp'),",
                f"    locked: require('{INDEX_TO_OUTPUT}/{LOCKED}/{badge.slug}.webp'),",
                f"    scale: {badge.scale:g},",
                "  },",
            )
        ),
        "};",
        "",
    ]
    return "\n".join(lines)


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Cut the drawings of the badges out of their paper."
    )
    parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    badges = read_badges(BADGES_CSV)
    locked_folder = OUTPUT_FOLDER / LOCKED
    locked_folder.mkdir(parents=True, exist_ok=True)
    for badge in badges:
        source = SOURCE_FOLDER / badge.file
        if not source.exists():
            raise FileNotFoundError(f"{badge.slug}: no {source}")
        target = OUTPUT_FOLDER / f"{badge.slug}.webp"
        width, height = cut_file(source, target, locked_folder / f"{badge.slug}.webp")
        logger.info(
            "%s: %d×%d, %d KB",
            badge.slug,
            width,
            height,
            target.stat().st_size // 1024,
        )

    # A badge that the review no longer lists loses its drawing.
    slugs = {badge.slug for badge in badges}
    for folder in (OUTPUT_FOLDER, locked_folder):
        for stale in folder.iterdir():
            if stale == locked_folder:
                continue
            if stale.stem not in slugs or stale.suffix != ".webp":
                stale.unlink()
                logger.info("Removed %s", stale.relative_to(OUTPUT_FOLDER))

    INDEX.write_text(render_index(badges), encoding="utf-8")
    logger.info("%d badges have a drawing", len(slugs))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
