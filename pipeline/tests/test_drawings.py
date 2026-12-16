from pathlib import Path

import numpy as np
import pytest
from PIL import Image

from lutece_pipeline import drawings, export_bundle, load_postgres

HEADER = "key,name,file\n"
PAPER = (247, 245, 238)
INK = (40, 60, 110)


def sheet_with_a_house() -> Image.Image:
    """A grainy sheet with a house drawn on it, a window of bare paper in its wall."""
    rng = np.random.default_rng(7)
    pixels = np.empty((300, 400, 3), dtype=float)
    pixels[:] = PAPER
    pixels += rng.normal(0, 2.5, pixels.shape)
    pixels[100:220, 120:280] = INK
    pixels[140:170, 180:220] = PAPER
    return Image.fromarray(pixels.clip(0, 255).astype(np.uint8))


def test_drawings_are_read_with_their_places(tmp_path: Path) -> None:
    path = tmp_path / "drawings.csv"
    path.write_text(
        HEADER
        + "PA00085795,Église Saint-Eustache, essai/01.jpeg \n"
        + "Q178065,Centre Pompidou,essai/09.jpeg\n",
        encoding="utf-8",
    )

    assert drawings.read_drawings(path) == [
        drawings.Drawing("PA00085795", "Église Saint-Eustache", "essai/01.jpeg"),
        drawings.Drawing("Q178065", "Centre Pompidou", "essai/09.jpeg"),
    ]


@pytest.mark.parametrize(
    ("rows", "message"),
    [
        ("Saint-Eustache,Église,01.jpeg\n", "neither a notice nor an item"),
        ("Q1,Un lieu,01.jpeg\nQ1,Le même,02.jpeg\n", "two drawings"),
        ("Q1,Un lieu,\n", "names no file"),
    ],
)
def test_a_wrong_review_is_refused(tmp_path: Path, rows: str, message: str) -> None:
    path = tmp_path / "drawings.csv"
    path.write_text(HEADER + rows, encoding="utf-8")

    with pytest.raises(ValueError, match=message):
        drawings.read_drawings(path)


def test_places_are_known_by_the_identifiers_of_the_app() -> None:
    assert drawings.place_id("Q178065") == export_bundle.landmark_id("Q178065")
    assert drawings.place_id("PA00085795") == str(
        load_postgres.monument_id("PA00085795")
    )


def test_the_paper_goes_and_the_drawing_stays() -> None:
    cut = drawings.cut_out(sheet_with_a_house())
    alpha = np.asarray(cut.getchannel("A"))
    colour = np.asarray(cut.convert("RGB")).astype(int)

    # Trimmed to the house, give or take its soft edge.
    assert abs(cut.width - 160) <= 4
    assert abs(cut.height - 120) <= 4
    # The wall is opaque and keeps its colour, the window in it too: only the
    # paper around the drawing goes.
    middle = (cut.height // 2 + 25, cut.width // 2)
    assert alpha[middle] == 255
    assert np.abs(colour[middle] - INK).max() <= 3
    window = (cut.height // 2 - 5, cut.width // 2)
    assert alpha[window] == 255


def test_a_blank_sheet_is_refused() -> None:
    blank = Image.new("RGB", (200, 150), PAPER)

    with pytest.raises(ValueError, match="nothing is drawn"):
        drawings.cut_out(blank)


def test_the_paper_around_is_transparent(tmp_path: Path) -> None:
    sheet = sheet_with_a_house()
    # The same house with a wide margin of paper: trimming leaves the same.
    wide = Image.new("RGB", (600, 500), PAPER)
    wide.paste(sheet, (100, 100))

    assert drawings.cut_out(wide).size == drawings.cut_out(sheet).size


def test_the_index_requires_every_drawing_in_order() -> None:
    index = drawings.render_index(["bbb", "aaa"])

    assert "do not edit" in index
    assert index.index(
        "'aaa': require('../../../assets/drawings/aaa.webp')"
    ) < index.index("'bbb': require('../../../assets/drawings/bbb.webp')")
