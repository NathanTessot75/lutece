from pathlib import Path

import numpy as np
import pytest
from PIL import Image

from lutece_pipeline import drawings, export_bundle, load_postgres

HEADER = "key,name,file,openings\n"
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
        ("Q1,Un lieu,01.jpeg,40\n", "not an odd width"),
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


def test_the_paper_seen_through_an_arch_goes_when_asked() -> None:
    # A frame of paint around some paper, and a narrow slit in the paint.
    sheet = Image.new("RGB", (400, 400), PAPER)
    sheet.paste(INK, (100, 100, 300, 300))
    sheet.paste(PAPER, (150, 150, 250, 250))
    sheet.paste(PAPER, (118, 150, 128, 250))

    whole = drawings.cut_out(sheet).getchannel("A")
    assert whole.getpixel((100, 100)) == 255

    opened = drawings.cut_out(sheet, openings=41).getchannel("A")
    assert opened.getpixel((100, 100)) == 0
    assert opened.getpixel((23, 100)) == 255
    assert opened.getpixel((100, 25)) == 255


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


def test_a_run_cuts_again_only_what_changed(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    sheets = tmp_path / "drawings"
    sheets.mkdir()
    sheet_with_a_house().save(sheets / "a.png")
    sheet_with_a_house().rotate(180).save(sheets / "b.png")
    review = tmp_path / "drawings.csv"
    review.write_text(HEADER + "PA00085784,Bourse,a.png\nQ323767,Tour,b.png\n")
    credited = tmp_path / "drawing_credits.csv"
    credited.write_text(
        "key,name,page,author,licence\n"
        "Q323767,Tour,https://commons.wikimedia.org/wiki/File:T.jpg,L'auteur,CC0\n"
        "Q1,Un lieu parti,https://commons.wikimedia.org/wiki/File:P.jpg,X,CC0\n"
    )
    app = tmp_path / "app"
    paths = {
        "DRAWINGS_CSV": review,
        "SOURCE_FOLDER": sheets,
        "OUTPUT_FOLDER": app,
        "INDEX_TS": tmp_path / "drawingFiles.ts",
        "CREDITS_CSV": credited,
        "CREDITS_TS": tmp_path / "drawingCredits.ts",
        "MANIFEST_JSON": tmp_path / "drawings.json",
    }
    for name, path in paths.items():
        monkeypatch.setattr(drawings, name, path)
    # The sheets are small: no need to blow them up to cut them.
    monkeypatch.setattr(drawings, "WORK_WIDTH", 400)
    cut: list[str] = []
    cut_file = drawings.cut_file

    def counted(source: Path, target: Path, openings: int) -> tuple[int, int]:
        cut.append(source.name)
        return cut_file(source, target, openings)

    monkeypatch.setattr(drawings, "cut_file", counted)
    bourse = drawings.place_id("PA00085784")
    tour = drawings.place_id("Q323767")

    assert drawings.main(["--jobs", "1"]) == 0
    assert sorted(cut) == ["a.png", "b.png"]
    assert sorted(path.stem for path in app.iterdir()) == sorted([bourse, tour])
    # The photo of each drawing is credited, not that of a place without one.
    credits = (tmp_path / "drawingCredits.ts").read_text(encoding="utf-8")
    assert f"  '{tour}': {{" in credits
    assert "L'auteur" in credits
    assert "File:P.jpg" not in credits

    cut.clear()
    assert drawings.main(["--jobs", "1"]) == 0
    assert cut == []

    # A sheet drawn again, then a setting of the cut, then a request.
    sheet_with_a_house().rotate(90, expand=True).save(sheets / "a.png")
    assert drawings.main(["--jobs", "1"]) == 0
    assert cut == ["a.png"]
    cut.clear()
    monkeypatch.setattr(drawings, "LONGEST_SIDE", 200)
    assert drawings.main(["--jobs", "1"]) == 0
    assert sorted(cut) == ["a.png", "b.png"]
    cut.clear()
    assert drawings.main(["--jobs", "1", "--all"]) == 0
    assert sorted(cut) == ["a.png", "b.png"]

    # Openings to clear in one drawing concern no other.
    cut.clear()
    review.write_text(HEADER + "PA00085784,Bourse,a.png,\nQ323767,Tour,b.png,7\n")
    assert drawings.main(["--jobs", "1"]) == 0
    assert cut == ["b.png"]

    # A drawing that the review drops leaves the app and its index.
    review.write_text(HEADER + "Q323767,Tour,b.png,7\n")
    cut.clear()
    assert drawings.main(["--jobs", "1"]) == 0
    assert cut == []
    assert [path.stem for path in app.iterdir()] == [tour]
    assert bourse not in (tmp_path / "drawingFiles.ts").read_text()
