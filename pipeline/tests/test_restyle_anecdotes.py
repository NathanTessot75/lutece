from pathlib import Path
from typing import Any

import pytest

from lutece_pipeline import anecdote_files as files
from lutece_pipeline import restyle_anecdotes as restyle


def a_page(status: str = "à relire") -> files.Page:
    return files.Page(
        {"cle": "P1", "lieu": "Lycée Charlemagne", "statut": status},
        "Un lycée du Marais",
        [
            files.Anecdote(
                "Premier de Paris",
                "Il est premier en 2024. Il est deuxième en France.",
                files.Question("Qui le classe ?", "Le Parisien", ["Lui", "Elle"]),
                [],
            ),
            files.Anecdote("Un obus", "Un obus tombe. Il casse la cour.", None, []),
        ],
    )


def told(*texts: str) -> dict[str, Any]:
    return {
        "anecdotes": [
            {"number": number, "text": text}
            for number, text in enumerate(texts, start=1)
        ]
    }


def compared(number: int, **changes: Any) -> dict[str, Any]:  # noqa: ANN401
    found = {
        "number": number,
        "same_facts": True,
        "reads_well": True,
        "comment": "",
        "new_text": "",
    }
    return found | changes


@pytest.mark.parametrize(
    ("texts", "expected"),
    [
        (("Premier en 2024, il est deuxième en France.", "Un obus casse la cour."), ""),
        (("Le Parisien le dit premier en 2024.", "Un obus casse la cour."), ""),
        (("Il est premier en 2023.", "Un obus."), "adds ['2023']"),
        (("Il est premier.", "Un obus lancé par Napoléon."), "adds ['napoléon']"),
        (("Il est premier.",), "anecdotes [1] for 2"),
        (("mot " * 60, "Un obus."), "too long"),
    ],
)
def test_a_new_text_adds_no_name_and_no_number(
    texts: tuple[str, ...], expected: str
) -> None:
    found = "; ".join(restyle.problems(a_page(), told(*texts)))
    assert expected in found and bool(found) == bool(expected)


@pytest.mark.parametrize(
    ("changes", "last", "expected"),
    [
        ({}, False, ("Nouveau.", "fine")),
        ({"reads_well": False, "new_text": "Mieux."}, False, ("Mieux.", "mended")),
        ({"reads_well": False, "new_text": "Mieux."}, True, ("Nouveau.", "left")),
        ({"same_facts": False, "new_text": "Juste."}, False, ("Juste.", "mended")),
        (
            {"same_facts": False, "new_text": "Juste."},
            True,
            ("Ancien.", "former text back"),
        ),
        (
            {"same_facts": False, "new_text": "Vu par Hugo."},
            False,
            ("Ancien.", "former text back"),
        ),
    ],
)
def test_a_text_that_says_something_else_does_not_stay(
    changes: dict[str, Any], last: bool, expected: tuple[str, str]
) -> None:
    anecdote = files.Anecdote("Titre", "Nouveau.", None, [])
    found = compared(1, **changes)
    assert restyle.decide(a_page(), anecdote, "Ancien.", found, last=last) == expected


def test_told_again_compared_and_left_alone(tmp_path: Path) -> None:
    folder = tmp_path / "pages"
    folder.mkdir()
    files.write_page(a_page("relu"), folder)
    paths = {"folder": folder, "restyled_path": tmp_path / "restyled.jsonl"}
    new = told("Premier en 2024, il est deuxième en France.", "Un obus casse la cour.")
    assert restyle.restyle(None, lambda _: {"structured_output": new}, **paths) == 0
    page = files.read_pages(folder)["P1"]
    assert page.status == "relu"
    assert page.anecdotes[1].text == "Un obus casse la cour."
    assert page.anecdotes[0].question == a_page().anecdotes[0].question

    asked = []

    def look(message: str) -> dict[str, Any]:
        asked.append(message)
        wrong = {"same_facts": False, "comment": "Il casse.", "new_text": "Un obus."}
        found = [compared(1), compared(2, **(wrong if len(asked) == 1 else {}))]
        return {"structured_output": {"anecdotes": found}}

    paths["compared_path"] = tmp_path / "compared.jsonl"
    _, outcomes = restyle.compare(None, look, last=False, **paths)
    assert outcomes == {"fine": 1, "mended": 1}
    assert "Ancien texte : Un obus tombe. Il casse la cour." in asked[0]
    _, outcomes = restyle.compare(None, look, last=True, **paths)
    assert outcomes == {"fine": 2} and "Nouveau texte : Un obus." in asked[1]
    # Neither told again nor compared again once all is fine.
    restyle.restyle(None, look, **paths_without(paths, "compared_path"))
    restyle.compare(None, look, last=True, **paths)
    assert len(asked) == 2


def paths_without(paths: dict[str, Path], name: str) -> dict[str, Path]:
    return {key: path for key, path in paths.items() if key != name}


def test_only_showing_writes_nothing(tmp_path: Path) -> None:
    files.write_page(a_page(), tmp_path)
    before = files.path_of("P1", tmp_path).read_text(encoding="utf-8")
    new = {"structured_output": told("Premier en 2024.", "Un obus.")}
    restyle.restyle(
        None,
        lambda _: new,
        folder=tmp_path,
        restyled_path=tmp_path / "restyled.jsonl",
        only_show=True,
    )
    assert files.path_of("P1", tmp_path).read_text(encoding="utf-8") == before
    assert not (tmp_path / "restyled.jsonl").exists()
