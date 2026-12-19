from pathlib import Path

from lutece_pipeline import drawing_session
from lutece_pipeline.drawing_session import Session, Turn


def photos(folder: Path, *places: tuple[int, str]) -> list[Turn]:
    """A folder to draw from, as `drawing_photos --export` leaves it."""
    folder.mkdir(parents=True, exist_ok=True)
    lines = ["fichier,numero,lieu,cle,photo,page,auteur,licence"]
    for number, name in places:
        file = f"{number:03d}-{name.lower()}.jpg"
        (folder / file).write_bytes(b"photo")
        lines.append(f"{file},{number},{name},Q{number},File:{name}.jpg,,,")
    (folder / "liste.csv").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return drawing_session.read_turns(folder)


def download(folder: Path, name: str) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / name
    path.write_bytes(b"drawing")
    return path


class Screen:
    """What the session shows, place after place."""

    def __init__(self) -> None:
        self.shown: list[tuple[int, int, int]] = []

    def __call__(self, turn: Turn, done: int, total: int) -> None:
        self.shown.append((turn.number, done, total))


def test_the_places_come_in_the_order_of_the_collection(tmp_path: Path) -> None:
    turns = photos(tmp_path / "a-dessiner", (12, "Douze"), (3, "Trois"))

    assert turns == [
        Turn(3, "Trois", tmp_path / "a-dessiner" / "003-trois.jpg"),
        Turn(12, "Douze", tmp_path / "a-dessiner" / "012-douze.jpg"),
    ]


def test_only_the_drawings_of_gemini_are_taken_from_the_downloads(
    tmp_path: Path,
) -> None:
    downloads = tmp_path / "Downloads"
    for name in [
        "Gemini_Generated_Image_abc.jpeg",
        "Gemini_Generated_Image_def.PNG",
        "Gemini_Generated_Image_ghi.jpeg.crdownload",
        "Gemini_Generated_Image_jkl.jpg.download",
        "facture.pdf",
        "photo.jpg",
    ]:
        download(downloads, name)

    assert drawing_session.gemini_files(downloads) == {
        "Gemini_Generated_Image_abc.jpeg",
        "Gemini_Generated_Image_def.PNG",
    }


def test_a_session_files_each_drawing_under_its_number_and_goes_on(
    tmp_path: Path,
) -> None:
    turns = photos(tmp_path / "a-dessiner", (1, "Un"), (2, "Deux"), (5, "Cinq"))
    drawn = tmp_path / "dessins"
    download(drawn, "002.jpeg")
    screen = Screen()
    session = Session(turns, drawn, screen)

    session.start()
    filed = session.receive(
        download(tmp_path / "Downloads", "Gemini_Generated_Image_a.jpeg")
    )
    session.present()

    assert filed == (turns[0], drawn / "001.jpeg")
    assert sorted(path.name for path in drawn.iterdir()) == ["001.jpeg", "002.jpeg"]
    # The place already drawn is skipped; the counts follow the folder.
    assert screen.shown == [(1, 1, 3), (5, 2, 3)]
    assert session.drawn == 1


def test_a_drawing_can_be_redone_and_a_place_passed(tmp_path: Path) -> None:
    turns = photos(tmp_path / "a-dessiner", (1, "Un"), (2, "Deux"), (3, "Trois"))
    drawn = tmp_path / "dessins"
    downloads = tmp_path / "Downloads"
    session = Session(turns, drawn, Screen())
    session.start()
    assert session.redo() is None

    session.receive(download(downloads, "Gemini_Generated_Image_a.jpeg"))
    assert session.redo() == turns[0]
    session.receive(download(downloads, "Gemini_Generated_Image_b.png"))

    # The new drawing replaces the first one, and the place shown stays.
    assert sorted(path.name for path in drawn.iterdir()) == ["001.png"]
    assert session.current == turns[1]

    assert session.skip() == turns[1]
    session.receive(download(downloads, "Gemini_Generated_Image_c.jpg"))
    assert sorted(path.name for path in drawn.iterdir()) == ["001.png", "003.jpg"]
    assert session.current is None
    assert session.drawn == 2
    assert session.done() == 2


def test_the_photo_of_the_place_is_alone_in_the_folder_shown(tmp_path: Path) -> None:
    turns = photos(tmp_path / "a-dessiner", (1, "Un"), (2, "Deux"))
    current = tmp_path / "en-cours"

    drawing_session.stage(turns[0], current)
    drawing_session.stage(turns[1], current)

    assert [path.name for path in current.iterdir()] == ["002-deux.jpg"]
