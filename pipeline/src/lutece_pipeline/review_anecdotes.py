"""A local page to play the quizzes, and to keep or send back each place.

The places the check has doubts about come first. « Garder » marks the review
file "relu": nothing touches it any more. « À refaire » writes what is wrong into
the file, and the next run of `check_anecdotes` rewrites it. Every click goes
straight to the review files, so the page can be closed at any time.

Run with: uv run python -m lutece_pipeline.review_anecdotes
"""

import argparse
import json
import logging
import sqlite3
import threading
import webbrowser
from collections.abc import Mapping, Sequence
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

from lutece_pipeline import anecdote_files, story_files, write_stories
from lutece_pipeline.anecdote_files import REDO, Page

logger = logging.getLogger(__name__)

PAGE_HTML = Path(__file__).with_suffix(".html")
# Not the port of `drawing_photos`: both pages can be open.
PORT = 8766


def read_rarity(database: Path) -> dict[str, float]:
    """How well known each place is, to show the great ones first."""
    connection = sqlite3.connect(database)
    connection.row_factory = sqlite3.Row
    try:
        rows = connection.execute(
            "select merimee_id, wikidata_qid, rarity_score from monuments"
        ).fetchall()
    finally:
        connection.close()
    return {write_stories.place_key(row): row["rarity_score"] or 0 for row in rows}


def page_data(page: Page) -> dict[str, Any]:
    """What the page in the browser needs of a place."""
    return {
        "key": page.key,
        "title": page.title,
        "status": page.status,
        "redo": any(note.startswith(REDO) for note in page.every_note()),
        "tagline": page.tagline,
        "notes": page.notes,
        "quiz": page.has_quiz,
        "anecdotes": [
            {
                "title": told.title,
                "text": told.text,
                "notes": told.notes,
                "question": told.question
                and {
                    "question": told.question.question,
                    "answer": told.question.answer,
                    "wrong": told.question.wrong_answers,
                },
            }
            for told in page.anecdotes
        ],
    }


def render_page(data: Sequence[Mapping[str, Any]]) -> bytes:
    # The JSON sits in a script element: "</" must not close it.
    payload = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    page = PAGE_HTML.read_text(encoding="utf-8").replace("/*DATA*/[]", payload)
    return page.encode("utf-8")


class Review:
    """The review files, changed one click at a time."""

    def __init__(self, folder: Path, rarity: Mapping[str, float]) -> None:
        self.folder = folder
        self.rarity = rarity
        self.lock = threading.Lock()

    def html(self) -> bytes:
        pages = anecdote_files.read_pages(self.folder).values()
        ordered = sorted(
            pages,
            key=lambda page: (
                -len(page.every_note()),
                -self.rarity.get(page.key, 0),
                page.title,
            ),
        )
        return render_page([page_data(page) for page in ordered])

    def change(self, action: str, body: Mapping[str, Any]) -> dict[str, Any] | None:
        """Do what a button says; the place as it now is, or None if it makes no sense.

        The file is read again each time: a check may have changed it meanwhile.
        """
        with self.lock:
            pages = anecdote_files.read_pages(self.folder)
            page = pages.get(str(body.get("key")))
            if page is None or page.status == story_files.TO_ENRICH:
                return None
            if action == "keep":
                page.fields["statut"] = story_files.REVIEWED
                forget(page, anecdote_files.DOUBT, REDO)
            elif action == "reopen":
                page.fields["statut"] = story_files.TO_REVIEW
                forget(page, REDO)
            elif action == "redo":
                page.fields["statut"] = story_files.TO_REVIEW
                forget(page, REDO)
                if not ask_again(page, body.get("anecdotes") or {}):
                    return None
            else:
                return None
            anecdote_files.write_page(page, self.folder)
            return page_data(page)


def forget(page: Page, *kinds: str) -> None:
    page.notes = anecdote_files.without_notes(page.notes, *kinds)
    for told in page.anecdotes:
        told.notes = anecdote_files.without_notes(told.notes, *kinds)


def ask_again(page: Page, wanted: Mapping[str, str]) -> bool:
    """Note the anecdotes to redo, by their place in the page, and what is wrong."""
    for number, comment in wanted.items():
        if not number.isdecimal() or int(number) >= len(page.anecdotes):
            return False
        page.anecdotes[int(number)].notes.append(
            f"{REDO}{comment.strip() or 'cette anecdote ou sa question'}"
        )
    return bool(wanted)


def make_handler(review: Review) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            if self.path != "/":
                self.send_error(HTTPStatus.NOT_FOUND)
                return
            self.answer(review.html(), "text/html; charset=utf-8")

        def do_POST(self) -> None:
            # Another site open in the browser cannot send this type unasked.
            if self.headers.get_content_type() != "application/json":
                self.send_error(HTTPStatus.UNSUPPORTED_MEDIA_TYPE)
                return
            length = int(self.headers.get("content-length", 0))
            body = json.loads(self.rfile.read(length) or b"{}")
            changed = review.change(self.path.removeprefix("/"), body)
            if changed is None:
                self.send_error(HTTPStatus.BAD_REQUEST)
                return
            self.answer(json.dumps(changed).encode("utf-8"), "application/json")

        def answer(self, content: bytes, kind: str) -> None:
            self.send_response(HTTPStatus.OK)
            self.send_header("content-type", kind)
            self.send_header("content-length", str(len(content)))
            self.end_headers()
            self.wfile.write(content)

        def log_message(self, format: str, *args: object) -> None:
            logger.debug(format, *args)

    return Handler


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Play the quizzes, and keep or send back each place."
    )
    parser.add_argument("--port", type=int, default=PORT)
    parser.add_argument(
        "--no-open", action="store_true", help="do not open the browser"
    )
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    review = Review(anecdote_files.ANECDOTES_DIR, read_rarity(write_stories.BUNDLE_DB))
    server = ThreadingHTTPServer(("127.0.0.1", args.port), make_handler(review))
    address = f"http://localhost:{args.port}/"
    logger.info("The page is at %s (Ctrl-C to stop)", address)
    if not args.no_open:
        webbrowser.open(address)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        logger.info("Stopped; every choice is in the review files")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
