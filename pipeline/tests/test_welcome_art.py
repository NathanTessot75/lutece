from pathlib import Path

import numpy as np
import pytest
from PIL import Image

from lutece_pipeline import welcome_art

HEADER = "picture,file,kind,crop\n"
PAPER = (250, 247, 240)
BLOCK = (232, 212, 182)


def map_on_paper() -> Image.Image:
    """Painted blocks in the middle of a sheet, a street as light as the paper between them."""
    pixels = np.empty((600, 600, 3), dtype=np.uint8)
    pixels[:] = PAPER
    pixels[150:450, 150:450] = BLOCK
    pixels[298:302, 150:450] = PAPER
    return Image.fromarray(pixels)


def test_the_pictures_are_read(tmp_path: Path) -> None:
    path = tmp_path / "welcome_art.csv"
    path.write_text(
        HEADER + "cover, accueil.jpg ,screen,\nopera,opera.jpg,medal,0.5 0.4 0.8\n",
        encoding="utf-8",
    )

    assert welcome_art.read_art(path) == [
        welcome_art.Art("cover", "accueil.jpg", "screen"),
        welcome_art.Art("opera", "opera.jpg", "medal", welcome_art.Crop(0.5, 0.4, 0.8)),
    ]


@pytest.mark.parametrize(
    ("rows", "message"),
    [
        ("Accueil,a.jpg,screen,\n", "not the name"),
        ("map,a.jpg,sheet,\nmap,b.jpg,sheet,\n", "twice"),
        ("map,,sheet,\n", "names no file"),
        ("map,a.jpg,page,\n", "'page' is not"),
        ("opera,a.jpg,medal,\n", "a medal has a crop"),
        ("map,a.jpg,sheet,0.5 0.5 1\n", "a medal has a crop"),
        ("opera,a.jpg,medal,0.3 0.5 0.8\n", "out of the picture"),
    ],
)
def test_a_wrong_review_is_refused(tmp_path: Path, rows: str, message: str) -> None:
    path = tmp_path / "welcome_art.csv"
    path.write_text(HEADER + rows, encoding="utf-8")

    with pytest.raises(ValueError, match=message):
        welcome_art.read_art(path)


def test_the_paper_goes_around_the_map_but_not_in_its_streets() -> None:
    picture = welcome_art.off_paper(map_on_paper())
    alpha = np.asarray(picture)[..., 3]

    assert picture.size == (600, 600)
    assert alpha[20, 20] == 0
    assert alpha[300, 300] == 255
    assert alpha[220, 220] == 255


def test_a_blank_page_in_the_middle_of_the_paint_stays() -> None:
    sheet = map_on_paper()
    sheet.paste(PAPER, (200, 200, 400, 400))
    alpha = np.asarray(welcome_art.off_paper(sheet))[..., 3]

    assert alpha[300, 300] == 255
    assert alpha[20, 20] == 0


def test_a_medal_shows_its_square_of_the_picture() -> None:
    medal = welcome_art.cropped(map_on_paper(), welcome_art.Crop(0.5, 0.375, 0.25))

    assert medal.size == (150, 150)
    assert medal.getpixel((0, 0)) == BLOCK
    assert medal.getpixel((75, 149)) == PAPER


def test_water_goes_on_at_the_foot_of_a_screen() -> None:
    pixels = np.empty((320, 180, 3), dtype=np.uint8)
    pixels[:] = np.linspace(0, 255, 320, dtype=np.uint8)[:, None, None]
    longer = np.asarray(welcome_art.with_more_water(Image.fromarray(pixels)))

    assert longer.shape == (360, 180, 3)
    assert (longer[:320] == pixels).all()
    assert (longer[320:] == pixels[280:][::-1]).all()


def test_a_screen_keeps_its_shape_and_stays_opaque(tmp_path: Path) -> None:
    source, target = tmp_path / "a.png", tmp_path / "a.webp"
    Image.new("RGB", (1512, 2688), PAPER).save(source)

    assert welcome_art.prepare(source, target, "screen") == (1512, 2688)
    with Image.open(target) as picture:
        assert picture.mode == "RGB"
