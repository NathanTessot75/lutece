from pathlib import Path

import numpy as np
import pytest
from PIL import Image

from lutece_pipeline import header_art

HEADER = "page,file,mirror,ground\n"
PAPER = (248, 247, 241)
WASH = (232, 212, 182)
INK = (40, 60, 110)


def sheet_with_a_wash() -> Image.Image:
    """A grainy sheet, a soft wash painted on it, and a monument in ink on the left of the wash."""
    rng = np.random.default_rng(7)
    pixels = np.empty((300, 400, 3), dtype=float)
    pixels[:] = PAPER
    pixels += rng.normal(0, 1.5, pixels.shape)
    pixels[60:240, 80:320] = WASH
    pixels[100:200, 100:160] = INK
    return Image.fromarray(pixels.clip(0, 255).astype(np.uint8))


def test_pages_are_read_with_their_sheets(tmp_path: Path) -> None:
    path = tmp_path / "header_art.csv"
    path.write_text(
        HEADER
        + "collection, collection.jpg ,no,yes\ndefis,defis.jpg,yes,yes\n"
        + "trophee,trophee.jpg,no,no\n",
        encoding="utf-8",
    )

    assert header_art.read_headers(path) == [
        header_art.Header("collection", "collection.jpg", False, True),
        header_art.Header("defis", "defis.jpg", True, True),
        header_art.Header("trophee", "trophee.jpg", False, False),
    ]


@pytest.mark.parametrize(
    ("rows", "message"),
    [
        ("Défis,defis.jpg,no,yes\n", "not the name of a page"),
        ("defis,a.jpg,no,yes\ndefis,b.jpg,no,yes\n", "two pictures"),
        ("defis,,no,yes\n", "names no file"),
        ("defis,defis.jpg,oui,yes\n", "mirror is 'oui'"),
        ("defis,defis.jpg,no,non\n", "ground is 'non'"),
    ],
)
def test_a_wrong_review_is_refused(tmp_path: Path, rows: str, message: str) -> None:
    path = tmp_path / "header_art.csv"
    path.write_text(HEADER + rows, encoding="utf-8")

    with pytest.raises(ValueError, match=message):
        header_art.read_headers(path)


def test_the_paper_goes_and_the_wash_stays_soft() -> None:
    cut = header_art.cut_out(sheet_with_a_wash())
    alpha = np.asarray(cut.getchannel("A")).astype(float) / 255
    colour = np.asarray(cut.convert("RGB")).astype(float)

    # Trimmed to the wash.
    assert cut.size == (240, 180)
    # The wash is half transparent, the ink nearly opaque.
    wash, ink = (10, 200), (90, 50)
    assert 0.1 < alpha[wash] < 0.4
    assert alpha[ink] > 0.75
    # Laid back on the paper, each looks as it was painted.
    for where, painted in ((wash, WASH), (ink, INK)):
        laid = alpha[where] * colour[where] + (1 - alpha[where]) * np.array(PAPER)
        assert np.abs(laid - painted).max() <= 6


def test_a_blank_sheet_is_refused() -> None:
    blank = Image.new("RGB", (200, 150), PAPER)

    with pytest.raises(ValueError, match="nothing is painted"):
        header_art.cut_out(blank)


def test_a_sheet_is_turned_over(tmp_path: Path) -> None:
    source = tmp_path / "defis.jpg"
    sheet_with_a_wash().save(source, quality=95)
    straight, turned = tmp_path / "straight.webp", tmp_path / "turned.webp"

    header_art.cut_file(source, straight, mirror=False)
    header_art.cut_file(source, turned, mirror=True)

    # The ink stands on the left of the wash, and on its right once turned over.
    def ink_side(path: Path) -> float:
        rgba = np.asarray(Image.open(path).convert("RGBA")).astype(float)
        dark = (rgba[..., :3].mean(axis=2) < 100) & (rgba[..., 3] > 128)
        columns = np.nonzero(dark.any(axis=0))[0]
        return columns.mean() / rgba.shape[1]

    assert ink_side(straight) < 0.4
    assert ink_side(turned) > 0.6


def test_the_picture_lies_on_a_ground_of_the_page() -> None:
    cut = header_art.cut_out(sheet_with_a_wash())
    laid = header_art.on_ground(cut)
    before = np.asarray(cut.getchannel("A")).astype(float) / 255
    alpha = np.asarray(laid.getchannel("A")).astype(float) / 255
    colour = np.asarray(laid.convert("RGB")).astype(float)
    ground = header_art.GROUND

    # The same size: the picture keeps its place on the page.
    assert laid.size == cut.size
    # Under the wash, the ground hides most of what is behind the page.
    wash, ink = (90, 200), (90, 50)
    assert before[wash] < 0.4
    assert alpha[wash] > 0.7
    assert alpha[ink] > 0.95
    # It fades out along the edges, rather than ending in a straight line.
    assert alpha[0, 120] == pytest.approx(before[0, 120], abs=0.01)
    assert alpha[90, 0] == pytest.approx(before[90, 0], abs=0.01)
    # On the background of the app, the picture looks as it did without its ground.
    for y, x in (wash, ink):
        then = (
            before[y, x] * np.asarray(cut.convert("RGB")).astype(float)[y, x]
            + (1 - before[y, x]) * ground
        )
        now = alpha[y, x] * colour[y, x] + (1 - alpha[y, x]) * ground
        assert np.abs(now - then).max() <= 2


def test_the_decor_of_the_podium_keeps_its_wash_clear(tmp_path: Path) -> None:
    source = tmp_path / "trophee.jpg"
    sheet_with_a_wash().save(source, quality=95)
    clear, laid = tmp_path / "clear.webp", tmp_path / "laid.webp"

    header_art.cut_file(source, clear, mirror=False, ground=False)
    header_art.cut_file(source, laid, mirror=False, ground=True)

    # Without a ground, the wash stays as transparent as it was painted.
    def wash_alpha(path: Path) -> float:
        return float(np.asarray(Image.open(path).getchannel("A"))[90, 200]) / 255

    assert wash_alpha(clear) < 0.4
    assert wash_alpha(laid) > 0.7
