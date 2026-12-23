from pathlib import Path

import pytest

from lutece_pipeline import anecdote_files as files
from lutece_pipeline import review_anecdotes as review


@pytest.fixture
def pages(tmp_path: Path) -> review.Review:
    for key in ("P1", "P2"):
        header = {"cle": key, "lieu": f"Lieu {key}", "statut": "à relire"}
        told = [
            files.Anecdote("Un", "Texte.", files.Question("Q ?", "A", ["B", "C"])),
            files.Anecdote("Deux", "Texte </script>."),
        ]
        files.write_page(files.Page(header, "Accroche", told), tmp_path)
    page = files.read_pages(tmp_path)["P2"]
    page.anecdotes[0].notes = ["Doute : à voir"]
    files.write_page(page, tmp_path)
    return review.Review(tmp_path, {"P1": 0.9, "P2": 0.1})


def test_doubtful_places_come_first(pages: review.Review) -> None:
    html = pages.html().decode()
    assert html.index("Lieu P2") < html.index("Lieu P1")
    assert "Texte </script>" not in html


def test_a_place_kept_is_marked_and_loses_its_doubts(pages: review.Review) -> None:
    pages.change("keep", {"key": "P2"})
    kept = files.read_pages(pages.folder)["P2"]
    assert kept.status == "relu"
    assert kept.every_note() == []
    pages.change("reopen", {"key": "P2"})
    assert files.read_pages(pages.folder)["P2"].status == "à relire"


def test_what_to_redo_is_written_in_the_file(pages: review.Review) -> None:
    said = pages.change("redo", {"key": "P1", "anecdotes": {"1": "trop long", "0": ""}})
    assert said is not None
    assert said["redo"]
    told = files.read_pages(pages.folder)["P1"].anecdotes
    assert told[0].notes == ["À refaire : cette anecdote ou sa question"]
    assert told[1].notes == ["À refaire : trop long"]


def test_what_makes_no_sense_changes_nothing(pages: review.Review) -> None:
    before = files.read_pages(pages.folder)
    assert pages.change("keep", {"key": "P9"}) is None
    assert pages.change("redo", {"key": "P1", "anecdotes": {"7": "?"}}) is None
    assert pages.change("redo", {"key": "P1"}) is None
    assert pages.change("delete", {"key": "P1"}) is None
    assert files.read_pages(pages.folder) == before
