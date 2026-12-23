import json
from pathlib import Path
from types import SimpleNamespace
from typing import Any

from lutece_pipeline import write_anecdotes as anecdotes

PLACE = {"key": "PA00085795", "title": "Église Saint-Eustache"}
ARTICLE = {"page_title": "Église Saint-Eustache de Paris", "revision": 7}


def a_draft(**changes: object) -> dict[str, Any]:
    found: dict[str, Any] = {
        "enough": True,
        "tagline": "L'église née du poisson des Halles.",
        "anecdotes": [
            {"title": "Né de la marée", "text": "Un denier par panier."},
            {"title": "Cent ans de chantier", "text": "De 1532 à 1633."},
            {"title": "Baptisé ici", "text": "Molière, entre autres."},
        ],
        "quiz": [
            {
                "anecdote": 1,
                "question": "Quel droit aux Halles ?",
                "answer": "Un denier par panier",
                "wrong_answers": ["Un sou par tonneau", "Une pièce par sac"],
            },
            {
                "anecdote": 2,
                "question": "Combien de temps ?",
                "answer": "Un siècle",
                "wrong_answers": ["Dix ans", "Cinquante ans"],
            },
            {
                "anecdote": 3,
                "question": "Qui fut baptisé ici ?",
                "answer": "Molière",
                "wrong_answers": ["Victor Hugo", "Napoléon"],
            },
        ],
        "sources_used": ["wikipedia"],
    }
    return found | changes


def an_answer(found: dict[str, Any]) -> dict[str, Any]:
    return {"model": anecdotes.MODEL, "drafted_at": "2026-12-21", "draft": found}


def test_a_draft_is_asked_again_only_when_what_is_sent_changes() -> None:
    first = anecdotes.fingerprint("message")
    assert anecdotes.fingerprint("message") == first
    assert anecdotes.fingerprint("autre message") != first


def test_the_model_is_asked_for_the_schema() -> None:
    params = anecdotes.request_params("message")
    assert params["system"] == anecdotes.SYSTEM
    assert params["output_config"]["format"]["schema"] == anecdotes.ANSWER_SCHEMA


def test_a_sound_draft_has_no_problem() -> None:
    assert anecdotes.problems(a_draft()) == []
    # A place without enough sources has nothing to check.
    assert anecdotes.problems(a_draft(enough=False, anecdotes=[], quiz=[])) == []


def test_what_the_schema_cannot_check_is_found() -> None:
    found = a_draft()
    found["quiz"][1]["anecdote"] = 1
    found["quiz"][2]["anecdote"] = 9
    found["quiz"][0]["wrong_answers"] = ["Un sou par tonneau"]
    assert anecdotes.problems(found) == [
        "a question reveals no anecdote: [1, 1, 9]",
        "two questions reveal the same anecdote: [1, 1, 9]",
        "1 wrong answers to 'Quel droit aux Halles ?', not 2",
    ]
    short = a_draft(anecdotes=a_draft()["anecdotes"][:2], quiz=[], tagline=" ")
    assert anecdotes.problems(short) == [
        "2 anecdotes, not 3 to 6",
        "0 questions, not 3",
        "no tagline",
    ]


def test_each_anecdote_is_followed_by_its_question() -> None:
    text = anecdotes.render_anecdotes(PLACE, an_answer(a_draft()), ARTICLE)
    assert text.startswith(
        "---\ncle: PA00085795\nlieu: Église Saint-Eustache\nstatut: à relire\n"
        "sources: wikipedia\nwikipedia: Église Saint-Eustache de Paris\n"
        "revision: 7\nredaction: claude-opus-5-5, 2026-12-21\n---\n"
    )
    assert "## Accroche\n\nL'église née du poisson des Halles.\n" in text
    assert (
        "## Né de la marée\n\nUn denier par panier.\n\n"
        "Question : Quel droit aux Halles ?\n\n"
        "- [x] Un denier par panier\n- [ ] Un sou par tonneau\n"
        "- [ ] Une pièce par sac\n"
    ) in text
    assert "Doute" not in text


def test_a_draft_with_problems_says_so_at_the_top() -> None:
    found = a_draft(tagline="")
    text = anecdotes.render_anecdotes(PLACE, an_answer(found), None)
    assert "# Église Saint-Eustache\n\n> Doute : no tagline\n" in text
    assert "wikipedia:" not in text


def test_a_place_without_enough_sources_stays_to_enrich() -> None:
    found = a_draft(enough=False, anecdotes=[], quiz=[], tagline="", sources_used=[])
    text = anecdotes.render_anecdotes(PLACE, an_answer(found), ARTICLE)
    assert "statut: à enrichir" in text
    assert "Les sources ne suffisent pas" in text
    assert "## " not in text


def test_a_batch_is_sent_waited_for_and_kept(tmp_path: Path) -> None:
    found = a_draft()
    message = SimpleNamespace(
        stop_reason="end_turn",
        usage=SimpleNamespace(input_tokens=100, output_tokens=50),
        content=[
            SimpleNamespace(type="thinking"),
            SimpleNamespace(type="text", text=json.dumps(found)),
        ],
    )
    results = [
        SimpleNamespace(
            custom_id="PA00085795",
            result=SimpleNamespace(type="succeeded", message=message),
        ),
        SimpleNamespace(
            custom_id="Q1",
            result=SimpleNamespace(type="errored", error="overloaded"),
        ),
    ]
    statuses = iter(["in_progress", "ended"])
    counts = SimpleNamespace(processing=0, succeeded=1, errored=1)

    def batch() -> SimpleNamespace:
        return SimpleNamespace(
            id="b1", processing_status=next(statuses), request_counts=counts
        )

    sent: list[Any] = []
    batches = SimpleNamespace(
        create=lambda requests: sent.extend(requests) or batch(),
        retrieve=lambda _: batch(),
        results=lambda _: results,
    )
    client = SimpleNamespace(messages=SimpleNamespace(batches=batches))
    answers = tmp_path / "answers.jsonl"

    lines = anecdotes.draft(
        client,  # type: ignore[arg-type]
        {"PA00085795": "message", "Q1": "autre"},
        answers,
        pause=lambda _: None,
    )

    assert [request["custom_id"] for request in sent] == ["PA00085795", "Q1"]
    assert lines[0]["draft"] == found
    assert lines[1]["error"] == "overloaded"
    assert "draft" not in lines[1]
    kept = [json.loads(line) for line in answers.read_text().splitlines()]
    assert kept == lines


def test_drafts_on_the_plan_are_kept_until_the_limit(tmp_path: Path) -> None:
    limit = {"is_error": True, "api_error_status": 429, "result": "limit reached"}
    replies = {"un": {"structured_output": a_draft(), "usage": {}}, "deux": limit}
    asked: list[str] = []

    def ask(message: str) -> dict[str, Any]:
        asked.append(message)
        return replies[message]

    path = tmp_path / "answers.jsonl"
    messages = {"P1": "un", "P2": "deux", "P3": "deux", "P4": "deux"}
    lines = anecdotes.draft_on_plan(messages, path, ask=ask, workers=1)

    assert [line["key"] for line in lines] == ["P1"]
    assert lines[0]["fingerprint"] == anecdotes.fingerprint("un")
    assert [json.loads(line) for line in path.read_text().splitlines()] == lines
