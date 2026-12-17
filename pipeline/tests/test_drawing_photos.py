import io
import json
import sqlite3
from collections.abc import Callable
from pathlib import Path
from typing import Any

import httpx
import pytest
from PIL import Image

from lutece_pipeline import drawing_photos
from lutece_pipeline.drawing_photos import Candidate, Place, Wanted

HEADER = "key,name,photo\n"
THUMB = "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/{name}/960px-{name}"


def no_pause(_: float) -> None:
    pass


def file(title: str, **values: object) -> dict[str, Any]:
    return {
        "merimee_id": "PA00000001",
        "title": title,
        "thumb_url": THUMB.format(name=title[5:]),
        "author": None,
        "uploader": "Someone",
        "year": None,
        "rank": None,
        "selected": False,
        "reject_reason": None,
        **values,
    }


def place(key: str, number: int, name: str, *titles: str) -> Place:
    return Place(
        key=key,
        id=f"id-{key}",
        number=number,
        name=name,
        arrondissement=1,
        candidates=tuple(
            Candidate(title, THUMB.format(name=title[5:]), None) for title in titles
        ),
    )


def bundle(
    path: Path, monuments: list[tuple[str, str | None, str | None, str, int | None]]
) -> Path:
    with sqlite3.connect(path) as connection:
        connection.execute(
            "create table monuments (id, merimee_id, wikidata_qid, title, arrondissement)"
        )
        connection.execute(
            "create table photos (monument_id, rank, page_url, thumb_url, author)"
        )
        connection.executemany(
            "insert into monuments values (?, ?, ?, ?, ?)", monuments
        )
    return path


def test_places_are_numbered_as_in_the_collection(tmp_path: Path) -> None:
    database = bundle(
        tmp_path / "lutece.db",
        [
            ("a", "PA00000001", None, "Statue équestre de Jeanne d'Arc", 1),
            ("b", "PA00000002", None, "Statue équestre d'Henri IV", 1),
            ("c", None, "Q1", "Église Saint-Nicolas-des-Champs", 3),
            ("d", "PA00000004", None, "Église Sainte-Élisabeth-de-Hongrie", 3),
            ("e", "PA00000005", None, "Eglise sans arrondissement", None),
            ("f", "PA00000006", None, "Arc de triomphe", 8),
        ],
    )

    places = drawing_photos.read_places(database, [])

    assert [(place.number, place.name) for place in places] == [
        (1, "Statue équestre d'Henri IV"),
        (2, "Statue équestre de Jeanne d'Arc"),
        (3, "Église Saint-Nicolas-des-Champs"),
        (4, "Église Sainte-Élisabeth-de-Hongrie"),
        (5, "Arc de triomphe"),
        (6, "Eglise sans arrondissement"),
    ]
    assert places[2].key == "Q1"


def test_the_photos_of_the_app_come_first_then_the_selected_then_the_newest(
    tmp_path: Path,
) -> None:
    database = bundle(tmp_path / "lutece.db", [("a", "PA00000001", None, "Un lieu", 1)])
    with sqlite3.connect(database) as connection:
        connection.executemany(
            "insert into photos values (?, ?, ?, ?, ?)",
            [
                (
                    "a",
                    2,
                    "https://commons.wikimedia.org/wiki/File:Second.jpg",
                    "t2",
                    "B",
                ),
                (
                    "a",
                    1,
                    "https://commons.wikimedia.org/wiki/File:Premi%C3%A8re_vue.jpg",
                    "t1",
                    "A",
                ),
            ],
        )
    files = [
        file("File:Old.jpg", year=2001.0),
        file("File:Rejected.jpg", reject_reason="inside"),
        file("File:Ranked.jpg", selected=True, rank=3.0),
        file("File:New.jpg", year=2024.0),
        file("File:Second.jpg", selected=True, rank=2.0),
        file(
            "File:Credited.jpg",
            year=2010.0,
            author="Thank you. Credit: Jane Doe - CC BY-SA",
        ),
    ]

    (found,) = drawing_photos.read_places(database, files)

    assert [candidate.title for candidate in found.candidates] == [
        "File:Première vue.jpg",
        "File:Second.jpg",
        "File:Ranked.jpg",
        "File:New.jpg",
        "File:Credited.jpg",
        "File:Old.jpg",
    ]
    assert found.default == "File:Première vue.jpg"
    assert found.candidates[4].author == "Jane Doe"
    assert found.candidates[5].author == "Someone"


def test_names_become_file_names() -> None:
    assert drawing_photos.slug("Église Saint-Eustache") == "eglise-saint-eustache"
    assert drawing_photos.slug("Basilique du Sacré-Cœur") == "basilique-du-sacre-coeur"
    assert (
        drawing_photos.slug("Statue équestre d'Henri IV")
        == "statue-equestre-d-henri-iv"
    )
    assert (
        drawing_photos.file_name(place("Q1", 7, "Café de Flore"))
        == "007-cafe-de-flore.jpg"
    )


@pytest.mark.parametrize(
    ("link", "title"),
    [
        (
            "https://commons.wikimedia.org/wiki/File:Pont_Neuf_(Paris).jpg",
            "File:Pont Neuf (Paris).jpg",
        ),
        (
            "https://commons.wikimedia.org/wiki/Fichier:Caf%C3%A9_de_Flore.jpg",
            "File:Café de Flore.jpg",
        ),
        (
            "https://commons.wikimedia.org/wiki/Category:Pont_Neuf#/media/File:Pont_neuf.jpg",
            "File:Pont neuf.jpg",
        ),
        (
            "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Tour.jpg/960px-Tour.jpg",
            "File:Tour.jpg",
        ),
        (
            "https://upload.wikimedia.org/wikipedia/commons/a/ab/Tour.jpg",
            "File:Tour.jpg",
        ),
        (" file:tour Eiffel.jpg ", "File:Tour Eiffel.jpg"),
        ("https://fr.wikipedia.org/wiki/Pont_Neuf", None),
        ("", None),
    ],
)
def test_a_pasted_link_names_a_file(link: str, title: str | None) -> None:
    assert drawing_photos.read_link(link) == title


def test_only_the_places_whose_first_photo_was_not_the_one_are_reviewed(
    tmp_path: Path,
) -> None:
    path = tmp_path / "drawing_photos.csv"
    one = place("PA00000001", 1, "Un lieu", "File:A.jpg", "File:B.jpg")
    two = place("Q2", 2, "Un autre", "File:C.jpg")
    choices: dict[str, str] = {}

    drawing_photos.choose(choices, two, drawing_photos.SET_ASIDE)
    drawing_photos.choose(choices, one, "File:B.jpg")
    drawing_photos.write_choices(path, choices, [one, two])
    assert path.read_text(encoding="utf-8") == (
        HEADER + "PA00000001,Un lieu,File:B.jpg\nQ2,Un autre,aucune\n"
    )
    assert drawing_photos.read_choices(path) == choices

    drawing_photos.choose(choices, one, "File:A.jpg")
    drawing_photos.choose(choices, two, None)
    assert choices == {}
    assert drawing_photos.chosen_photo(one, choices) == "File:A.jpg"


@pytest.mark.parametrize(
    ("rows", "message"),
    [
        ("Pont,Un lieu,File:A.jpg\n", "neither a notice nor an item"),
        ("Q1,Un lieu,File:A.jpg\nQ1,Le même,File:B.jpg\n", "chosen twice"),
        ("Q1,Un lieu,A.jpg\n", "not a file of Commons"),
    ],
)
def test_a_wrong_review_is_refused(tmp_path: Path, rows: str, message: str) -> None:
    path = tmp_path / "drawing_photos.csv"
    path.write_text(HEADER + rows, encoding="utf-8")

    with pytest.raises(ValueError, match=message):
        drawing_photos.read_choices(path)


def test_the_export_leaves_out_the_places_drawn_set_aside_or_without_photo() -> None:
    drawn = place("PA00000001", 1, "Déjà dessiné", "File:A.jpg")
    chosen = place("PA00000002", 2, "Changé", "File:B.jpg", "File:C.jpg")
    first = place("PA00000003", 3, "Première", "File:D.jpg")
    aside = place("PA00000004", 4, "De côté", "File:E.jpg")
    bare = place("PA00000005", 5, "Sans photo")
    choices = {"PA00000002": "File:C.jpg", "PA00000004": "aucune"}

    wanted, set_aside, without = drawing_photos.plan_export(
        [drawn, chosen, first, aside, bare], choices, frozenset({"PA00000001"})
    )

    assert wanted == [
        Wanted(chosen, "File:C.jpg", "002-change.jpg"),
        Wanted(first, "File:D.jpg", "003-premiere.jpg"),
    ]
    assert set_aside == [aside]
    assert without == [bare]


def image_bytes(kind: str) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (40, 30), (200, 180, 150)).save(buffer, kind)
    return buffer.getvalue()


def commons(requests: list[str]) -> Callable[[httpx.Request], httpx.Response]:
    """Commons as the export sees it: one JPEG, one PNG, one file gone."""

    def info(title: str, url: str, mime: str) -> dict[str, Any]:
        return {
            "title": title,
            "imageinfo": [
                {
                    "url": url,
                    "thumburl": url,
                    "descriptionurl": f"https://commons.wikimedia.org/wiki/{title}",
                    "width": 2000,
                    "height": 1500,
                    "mime": mime,
                    "user": "Uploader",
                    "extmetadata": {
                        "Artist": {"value": "<a href='x'>Jane Doe</a>"},
                        "LicenseShortName": {"value": "CC BY-SA 4.0"},
                    },
                }
            ],
        }

    def answer(request: httpx.Request) -> httpx.Response:
        requests.append(str(request.url))
        if request.url.host == "commons.wikimedia.org":
            return httpx.Response(
                200,
                json={
                    "query": {
                        "normalized": [
                            {"from": "File:photo b.png", "to": "File:Photo b.png"}
                        ],
                        "pages": [
                            info(
                                "File:A.jpg", "https://upload.test/a.jpg", "image/jpeg"
                            ),
                            info(
                                "File:Photo b.png",
                                "https://upload.test/b.png",
                                "image/png",
                            ),
                            {"title": "File:Gone.jpg", "missing": True},
                        ],
                    }
                },
            )
        if request.url.path == "/a.jpg":
            return httpx.Response(
                200, content=image_bytes("JPEG"), headers={"content-type": "image/jpeg"}
            )
        return httpx.Response(
            200, content=image_bytes("PNG"), headers={"content-type": "image/png"}
        )

    return answer


def test_the_export_downloads_the_photos_once_with_their_credits(
    tmp_path: Path,
) -> None:
    folder = tmp_path / "a-dessiner"
    one = place("PA00000001", 1, "Un lieu", "File:A.jpg")
    two = place("PA00000002", 2, "Un autre", "File:photo b.png")
    three = place("PA00000003", 3, "Disparu", "File:Gone.jpg")
    wanted = [
        Wanted(one, "File:A.jpg", "001-un-lieu.jpg"),
        Wanted(two, "File:photo b.png", "002-un-autre.jpg"),
        Wanted(three, "File:Gone.jpg", "003-disparu.jpg"),
    ]
    requests: list[str] = []
    transport = httpx.MockTransport(commons(requests))

    with drawing_photos.make_client(transport) as client:
        counts = drawing_photos.export_photos(
            client, wanted, folder, "Draw it.", pause=no_pause
        )

    assert counts == {"already_there": 0, "downloaded": 2, "gone": 1, "removed": 0}
    assert sorted(path.name for path in folder.iterdir()) == [
        "001-un-lieu.jpg",
        "002-un-autre.jpg",
        "liste.csv",
        "prompt.txt",
    ]
    with Image.open(folder / "002-un-autre.jpg") as converted:
        assert converted.format == "JPEG"
    listed = (folder / "liste.csv").read_text(encoding="utf-8").splitlines()
    assert listed[0] == "fichier,numero,lieu,cle,photo,page,auteur,licence"
    assert listed[2] == (
        "002-un-autre.jpg,2,Un autre,PA00000002,File:photo b.png,"
        "https://commons.wikimedia.org/wiki/File:Photo b.png,Jane Doe,CC BY-SA 4.0"
    )
    assert (folder / "prompt.txt").read_text(encoding="utf-8") == "Draw it."

    # Again, once the first place is drawn: nothing to download, its photo goes.
    requests.clear()
    with drawing_photos.make_client(transport) as client:
        counts = drawing_photos.export_photos(
            client, wanted[1:2], folder, "Draw it.", pause=no_pause
        )

    assert counts == {"already_there": 1, "downloaded": 0, "gone": 0, "removed": 1}
    assert not (folder / "001-un-lieu.jpg").exists()
    assert all("commons.wikimedia.org" in url for url in requests)


def test_the_page_shows_the_places_not_drawn_yet_with_their_choice(
    tmp_path: Path,
) -> None:
    one = place("PA00000001", 1, "Déjà dessiné", "File:A.jpg")
    two = place("PA00000002", 2, "Un lieu </script>", "File:B.jpg", "File:C.jpg")
    path = tmp_path / "drawing_photos.csv"
    path.write_text(HEADER + "PA00000002,Un lieu,File:C.jpg\n", encoding="utf-8")
    review = drawing_photos.Review([one, two], path, frozenset({"PA00000001"}))

    page = review.page().decode("utf-8")
    data = json.loads(
        page.split("const PLACES = ", 1)[1].split(";\n", 1)[0].replace("<\\/", "</")
    )

    assert [entry["key"] for entry in data] == ["PA00000002"]
    assert data[0]["choice"] == "File:C.jpg"
    assert data[0]["photos"][1]["url"].endswith("/960px-C.jpg")
    assert "Un lieu </script>" not in page

    assert review.choose("PA00000002", "File:B.jpg") == "File:B.jpg"
    assert path.read_text(encoding="utf-8") == HEADER
