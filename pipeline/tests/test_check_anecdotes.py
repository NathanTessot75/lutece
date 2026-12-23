import json
from pathlib import Path
from typing import Any

import pytest

from lutece_pipeline import anecdote_files as files
from lutece_pipeline import check_anecdotes as check

SOURCES = "Un denier sur chaque panier. L'orgue date de 1989."


def a_page(**fields: str) -> files.Page:
    header = {"cle": "P1", "lieu": "Église Saint-Eustache", "statut": "à relire"}
    return files.Page(
        header | fields,
        "L'église des Halles",
        [
            files.Anecdote(
                "Né de la marée",
                "Un denier par panier.",
                files.Question("Qui payait ?", "Les poissonniers", ["Le roi", "Rome"]),
            ),
            files.Anecdote("Un grand orgue", "Il date de 1989."),
        ],
    )


def said_of(number: int, **changes: Any) -> dict[str, Any]:  # noqa: ANN401
    good = {
        "number": number,
        "proof": "un denier sur chaque panier" if number == 1 else "date de 1989",
        "supported": True,
        "clear": True,
        "respectful": True,
        "interest": 2,
        "doubt": "",
        "comment": "",
        "new_title": "",
        "new_text": "",
    }
    return good | changes


def asked_of(**changes: Any) -> dict[str, Any]:  # noqa: ANN401
    good = {
        "anecdote": 1,
        "answer_right": True,
        "wrong_are_wrong": True,
        "guess": "devinable",
        "respectful": True,
        "comment": "",
        "new_question": "",
        "new_answer": "",
        "new_wrong_answers": [],
    }
    return good | changes


def found(*anecdotes: dict[str, Any], **changes: Any) -> dict[str, Any]:  # noqa: ANN401
    told = list(anecdotes) or [said_of(1), said_of(2)]
    return {"anecdotes": told, "questions": [asked_of()]} | changes


def test_a_page_is_read_back_as_written() -> None:
    page = a_page()
    page.notes = ["Doute : à voir"]
    page.anecdotes[0].notes = ["À refaire : plus court"]
    assert files.parse_page(files.render_page(page), "P1.md") == page


def test_a_place_of_remembrance_has_no_question() -> None:
    text = files.render_page(a_page(quiz="non"))
    with pytest.raises(ValueError, match="no quiz"):
        files.parse_page(text, "P1.md")


def test_a_question_without_its_answers_is_refused() -> None:
    text = files.render_page(a_page()).replace("- [ ] Rome\n", "")
    with pytest.raises(ValueError, match="two wrong"):
        files.parse_page(text, "P1.md")


def test_a_sound_page_is_left_alone() -> None:
    page = a_page()
    check.apply(page, found(), SOURCES, fix=True)
    assert page == a_page()


def test_what_fails_is_corrected_once_then_noted() -> None:
    bad = found(
        said_of(
            1, supported=False, comment="Le chiffre manque.", new_text="Un denier."
        ),
        said_of(2),
        questions=[
            asked_of(
                guess="hasard",
                comment="Trop dur.",
                new_question="Que vendait-on ici ?",
                new_answer="Du poisson",
                new_wrong_answers=["Du bois", "Du drap"],
            )
        ],
    )
    page = a_page()
    check.apply(page, bad, SOURCES, fix=True)
    assert page.anecdotes[0].text == "Un denier."
    assert page.anecdotes[0].question == files.Question(
        "Que vendait-on ici ?", "Du poisson", ["Du bois", "Du drap"]
    )
    assert page.every_note() == []

    page = a_page()
    check.apply(page, bad, SOURCES, fix=False)
    assert page.anecdotes[0].text == "Un denier par panier."
    assert page.every_note() == [
        "Doute : Le chiffre manque.",
        "Doute : question, Trop dur.",
    ]


def test_a_proof_that_is_not_in_the_sources_is_a_doubt() -> None:
    page = a_page()
    check.apply(
        page, found(said_of(1, proof="mille écus"), said_of(2)), SOURCES, fix=True
    )
    assert page.every_note() == ["Doute : preuve introuvable, « mille écus »"]


def test_a_passage_copied_with_cuts_is_found() -> None:
    assert check.is_in("« Un denier [...] L\u2019orgue date »", SOURCES)
    assert not check.is_in("Un denier [...] mille écus", SOURCES)
    assert not check.is_in("", SOURCES)


def test_what_the_person_wants_redone_is_redone_even_later() -> None:
    page = a_page()
    page.anecdotes[0].notes = ["Doute : à voir"]
    page.anecdotes[1].notes = ["Doute : faux", "À refaire : plus vivant"]
    described = check.describe_page(page)
    assert "Doute : faux\nÀ refaire : plus vivant" in described
    assert "à voir" not in described
    again = found(said_of(1), said_of(2, new_text="Cet orgue est jeune."))
    check.apply(page, again, SOURCES, fix=False)
    assert page.anecdotes[1].text == "Cet orgue est jeune."
    assert page.every_note() == []


def test_an_answer_already_said_is_pointed_out() -> None:
    asked = files.Question(
        "Quel club ?", "Le club des Feuillants", ["Les Arts", "Rien"]
    )
    note = check.giveaway("Couvent des Feuillants", asked)
    assert note == "Doute : réponse soufflée ? club, feuillant"
    # A word the wrong answers share gives nothing away.
    asked = files.Question("Quel club ?", "Le club du roi", ["Le club noir", "Un club"])
    assert check.giveaway("Couvent des Feuillants", asked) is None


def test_only_pages_that_changed_are_checked_again(tmp_path: Path) -> None:
    folder, checks = tmp_path / "pages", tmp_path / "checks.jsonl"
    folder.mkdir()
    files.write_page(a_page(), folder)
    files.write_page(a_page(cle="P2", statut="relu"), folder)
    sources = {"P1": ("Lieu : P1", SOURCES), "P2": ("Lieu : P2", SOURCES)}
    replies = iter(
        [
            found(said_of(1, clear=False, new_text="Un denier."), said_of(2)),
            found(said_of(1, clear=False, comment="Bof.", new_text="Non."), said_of(2)),
        ]
    )

    def run() -> tuple[int, int]:
        asked, left, _ = check.check_round(
            None,
            sources,
            folder=folder,
            checks_path=checks,
            ask=lambda _: {"structured_output": next(replies), "usage": {}},
        )
        return asked, left

    # Corrected, checked again without a correction, then left alone.
    assert [run(), run(), run()] == [(1, 0), (1, 0), (0, 0)]
    page = files.read_pages(folder)["P1"]
    assert page.anecdotes[0].text == "Un denier."
    assert page.every_note() == ["Doute : Bof."]
    assert len([json.loads(line) for line in checks.read_text().splitlines()]) == 2


def test_a_page_kept_during_the_check_is_left_alone(tmp_path: Path) -> None:
    folder = tmp_path / "pages"
    folder.mkdir()
    files.write_page(a_page(), folder)

    def ask(_: str) -> dict[str, Any]:
        files.write_page(a_page(statut="relu"), folder)
        bad = found(said_of(1, clear=False, new_text="Un denier."), said_of(2))
        return {"structured_output": bad, "usage": {}}

    sources = {"P1": ("Lieu : P1", SOURCES)}
    check.check_round(
        None, sources, folder=folder, checks_path=tmp_path / "checks.jsonl", ask=ask
    )
    assert files.read_pages(folder)["P1"] == a_page(statut="relu")
