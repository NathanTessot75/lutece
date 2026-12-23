import json
from pathlib import Path
from typing import Any

import pytest

from lutece_pipeline import anecdote_files as files
from lutece_pipeline import settle_anecdotes as settle

SOURCES = "Un denier sur chaque panier. L'orgue date de 1989. La tour est tombée."
DOUBT = "Doute : question, trop dure"


def a_page(**fields: str) -> files.Page:
    header = {"cle": "P1", "lieu": "Église Saint-Eustache", "statut": "à relire"}
    return files.Page(
        header | fields,
        "L'église des Halles",
        [
            files.Anecdote(
                f"Titre {number}",
                f"Texte {number}.",
                files.Question(f"Question {number} ?", "Oui", ["Non", "Peut-être"])
                if number <= 3
                else None,
                [DOUBT] if number == 1 else [],
            )
            for number in range(1, 5)
        ],
    )


def asked(number: int, **changes: Any) -> dict[str, Any]:  # noqa: ANN401
    question = {
        "anecdote": number,
        "question": f"Question {number} ?",
        "answer": "Oui",
        "wrong_answers": ["Non", "Peut-être"],
    }
    return question | changes


def said(**changes: Any) -> dict[str, Any]:  # noqa: ANN401
    answer = {
        "decisions": [{"anecdote": 1, "decision": "déplacé", "why": "trop dure"}],
        "anecdotes": [],
        "quiz": [asked(4), asked(2), asked(3)],
    }
    return answer | changes


def new_text(**changes: Any) -> dict[str, Any]:  # noqa: ANN401
    text = {
        "number": 1,
        "title": "La tour",
        "text": "Elle est tombée.",
        "proof": "La tour est tombée",
    }
    return text | changes


def test_only_pages_with_doubts_to_settle_are_asked_about() -> None:
    assert settle.is_doubted(a_page())
    assert not settle.is_doubted(a_page(statut="relu"))
    page = a_page()
    page.anecdotes[1].notes = ["À refaire : autre chose"]
    assert not settle.is_doubted(page)
    page.anecdotes[0].notes = page.anecdotes[1].notes = []
    assert not settle.is_doubted(page)


def test_each_doubt_is_shown_under_its_anecdote() -> None:
    first, second, *_ = settle.describe(a_page()).split("\n\n")
    assert first.startswith("Anecdote 1 : Titre 1\nTexte 1.")
    assert first.endswith(DOUBT)
    assert second.startswith("Anecdote 2 : Titre 2") and DOUBT not in second


def test_a_question_moves_and_the_doubt_goes() -> None:
    page = a_page()
    assert settle.problems(page, said(), SOURCES) == []
    settle.apply(page, said())
    assert page.anecdotes[0].question is None
    assert page.anecdotes[3].question is not None
    assert page.every_note() == []


def test_a_new_question_that_gives_its_answer_away_is_noted() -> None:
    page = a_page()
    given = asked(1, question="Quelle église ?", answer="Une église neuve")
    settle.apply(page, said(quiz=[given, asked(2), asked(3)]))
    assert "réponse soufflée" in page.anecdotes[0].notes[0]


@pytest.mark.parametrize(
    ("changes", "expected"),
    [
        ({"quiz": [asked(1), asked(2)]}, "2 questions"),
        ({"quiz": [asked(1), asked(2), asked(2)]}, "on 2 anecdotes"),
        ({"quiz": [asked(1), asked(2), asked(9)]}, "reveals no anecdote"),
        ({"quiz": [asked(1, answer="Non"), asked(2), asked(3)]}, "answers of"),
        ({"anecdotes": [new_text(proof="Rome fut fondée")]}, "proof not in"),
        ({"anecdotes": [new_text(text="mot " * 60)]}, "too long"),
        ({"anecdotes": [new_text(number=7)]}, "no anecdote 7"),
    ],
)
def test_an_answer_that_breaks_the_page_is_refused(
    changes: dict[str, Any], expected: str
) -> None:
    assert expected in "; ".join(settle.problems(a_page(), said(**changes), SOURCES))


def test_a_place_of_remembrance_keeps_no_quiz() -> None:
    page = a_page(quiz="non")
    for told in page.anecdotes:
        told.question = None
    assert settle.problems(page, said(quiz=[]), SOURCES) == []
    assert settle.problems(page, said(), SOURCES) != []


def test_settled_then_looked_at_once(tmp_path: Path) -> None:
    folder = tmp_path / "pages"
    folder.mkdir()
    files.write_page(a_page(), folder)
    paths = {"folder": folder, "settled_path": tmp_path / "settled.jsonl"}
    sources = {"P1": ("Le lieu", SOURCES)}
    answer = said(anecdotes=[new_text()])

    def looked(number: int, **changes: Any) -> dict[str, Any]:  # noqa: ANN401
        good = {
            "number": number,
            "proof": "",
            "supported": True,
            "clear": True,
            "respectful": True,
            "interest": 1,
            "doubt": "",
            "comment": "",
            "new_title": "",
            "new_text": "",
        }
        return good | changes

    hard = {
        "anecdote": 2,
        "answer_right": True,
        "wrong_are_wrong": True,
        "guess": "hasard",
        "respectful": True,
        "comment": "Trop dure",
        "new_question": "",
        "new_answer": "",
        "new_wrong_answers": [],
    }
    found = {
        "anecdotes": [
            looked(1, proof="La tour est tombée"),
            looked(2, proof="L'orgue date de 1989", supported=False, comment="Faux."),
        ],
        "questions": [hard],
    }
    left, outcomes = settle.settle_round(
        None, sources, lambda _: {"structured_output": answer}, **paths
    )
    assert left == 0 and outcomes == {"déplacé": 1}
    kept = json.loads((tmp_path / "settled.jsonl").read_text(encoding="utf-8"))
    assert DOUBT in kept["before"]

    checks = tmp_path / "checks.jsonl"
    look = {"structured_output": found}
    _, outcomes = settle.look_round(
        None, sources, lambda _: look, checks_path=checks, **paths
    )
    assert outcomes == {"doubted": 1}
    page = files.read_pages(folder)["P1"]
    # Neither how hard nor how striking: only the fact that is wrong.
    assert page.every_note() == ["Doute : Faux."]
    # The same page is not looked at twice.
    _, outcomes = settle.look_round(
        None, sources, lambda _: look, checks_path=checks, **paths
    )
    assert outcomes == {}
