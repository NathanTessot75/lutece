from pathlib import Path

import numpy as np
import pytest
from PIL import Image

from lutece_pipeline import badge_art

HEADER = "slug,file,scale\n"
PAPER = (248, 247, 241)
INK = (60, 90, 50)


def test_badges_are_read_with_their_sheets(tmp_path: Path) -> None:
    path = tmp_path / "badge_art.csv"
    path.write_text(
        HEADER + " flaneur , canne.jpg ,0.8\nserie-places-et-jardins,chaise.jpg,1\n",
        encoding="utf-8",
    )

    assert badge_art.read_badges(path) == [
        badge_art.BadgeArt("flaneur", "canne.jpg", 0.8),
        badge_art.BadgeArt("serie-places-et-jardins", "chaise.jpg", 1.0),
    ]


@pytest.mark.parametrize(
    ("rows", "message"),
    [
        ("Flâneur,canne.jpg,1\n", "not the slug of a badge"),
        ("flaneur,a.jpg,1\nflaneur,b.jpg,1\n", "two drawings"),
        ("flaneur,,1\n", "names no file"),
        ("flaneur,canne.jpg,\n", "scale is ''"),
        ("flaneur,canne.jpg,0\n", "scale is '0'"),
        ("flaneur,canne.jpg,1.2\n", "scale is '1.2'"),
    ],
)
def test_a_wrong_review_is_refused(tmp_path: Path, rows: str, message: str) -> None:
    path = tmp_path / "badge_art.csv"
    path.write_text(HEADER + rows, encoding="utf-8")

    with pytest.raises(ValueError, match=message):
        badge_art.read_badges(path)


def test_a_sheet_becomes_its_object_alone(tmp_path: Path) -> None:
    pixels = np.empty((900, 600, 3), dtype=np.uint8)
    pixels[:] = PAPER
    pixels[300:700, 200:300] = INK
    source = tmp_path / "chaise.jpg"
    Image.fromarray(pixels).save(source, quality=95)
    target = tmp_path / "serie-places-et-jardins.webp"
    locked = tmp_path / "locked.webp"

    size = badge_art.cut_file(source, target, locked)

    with Image.open(target) as cut:
        # Trimmed to the object, its longest side brought down for the app.
        assert size == cut.size
        assert max(cut.size) == badge_art.LONGEST_SIDE
        assert abs(cut.width / cut.height - 100 / 400) < 0.05
        alpha = np.asarray(cut.getchannel("A"))
        assert alpha[cut.height // 2, cut.width // 2] > 200
    # The same drawing in grey, as opaque.
    with Image.open(locked) as grey:
        assert grey.size == size
        middle = grey.convert("RGBA").getpixel((grey.width // 2, grey.height // 2))
        assert isinstance(middle, tuple)
        red, green, blue, opacity = middle
        assert max(red, green, blue) - min(red, green, blue) <= 2
        assert opacity > 200


def test_the_veils_of_an_uneven_paper_go() -> None:
    picture = np.zeros((100, 200, 4), dtype=np.uint8)
    picture[..., :3] = INK
    # A veil of the paper over the whole sheet, a speck of its grain in a
    # corner, an object in its middle.
    picture[..., 3] = 12
    picture[2:4, 2:4, 3] = 200
    picture[40:70, 80:120, 3] = 230

    cut = badge_art.without_veils(Image.fromarray(picture, "RGBA"))

    margin = badge_art.MARGIN
    assert cut.size == (40 + 2 * margin, 30 + 2 * margin)
    alpha = np.asarray(cut.getchannel("A"))
    assert alpha[margin:-margin, margin:-margin].min() == 230
    # The veil around it is gone.
    assert alpha[:margin].max() == 0


def test_the_app_requires_each_drawing_by_its_badge() -> None:
    index = badge_art.render_index(
        [
            badge_art.BadgeArt("noctambule", "reverbere.jpg", 1.0),
            badge_art.BadgeArt("flaneur", "canne.jpg", 0.8),
        ]
    )

    assert "do not edit by hand" in index
    assert index.index("'flaneur'") < index.index("'noctambule'")
    lines = index.splitlines()
    start = lines.index("  'flaneur': {")
    assert lines[start + 1 : start + 5] == [
        "    won: require('../../../assets/badges/flaneur.webp'),",
        "    locked: require('../../../assets/badges/locked/flaneur.webp'),",
        "    scale: 0.8,",
        "  },",
    ]
    assert "    scale: 1," in lines
