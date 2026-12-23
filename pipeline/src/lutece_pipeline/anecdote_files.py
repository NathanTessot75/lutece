"""The review files of the anecdotes: one per place, read and corrected by hand.

`write_anecdotes` drafts them, `check_anecdotes` has them checked against their
sources, `review_anecdotes` shows them to a person, who keeps them or asks for
another version. Whatever is said of a page stays in it, as a line that starts
with `>`: a doubt of the check, or what the person wants redone.
"""

import re
from collections.abc import Sequence
from dataclasses import dataclass, field
from pathlib import Path

from lutece_pipeline import story_files
from lutece_pipeline.paths import REVIEW_DIR

ANECDOTES_DIR = REVIEW_DIR / "anecdotes"
TAGLINE = "Accroche"
QUESTION = "Question : "
RIGHT, WRONG = "- [x] ", "- [ ] "
NOTE = "> "
# What a note starts with, by who wrote it.
DOUBT = "Doute : "
REDO = "À refaire : "
# In the header of a place of remembrance: anecdotes, but no quiz nor points.
NO_QUIZ = ("quiz", "non")

SECTION = re.compile(r"^## (.+)$", re.MULTILINE)


@dataclass
class Question:
    question: str
    answer: str
    wrong_answers: list[str]


@dataclass
class Anecdote:
    title: str
    text: str
    question: Question | None = None
    notes: list[str] = field(default_factory=list)


@dataclass
class Page:
    fields: dict[str, str]
    tagline: str
    anecdotes: list[Anecdote]
    notes: list[str] = field(default_factory=list)

    @property
    def key(self) -> str:
        return self.fields["cle"]

    @property
    def title(self) -> str:
        return self.fields["lieu"]

    @property
    def status(self) -> str:
        return self.fields["statut"]

    @property
    def has_quiz(self) -> bool:
        name, no = NO_QUIZ
        return self.fields.get(name) != no

    def every_note(self) -> list[str]:
        return self.notes + [note for told in self.anecdotes for note in told.notes]


def split_notes(content: str) -> tuple[list[str], list[str]]:
    """The notes of a section, and its other lines that say something."""
    lines = [line.strip() for line in content.splitlines() if line.strip()]
    notes = [line.removeprefix(NOTE) for line in lines if line.startswith(NOTE)]
    return notes, [line for line in lines if not line.startswith(NOTE)]


def parse_anecdote(title: str, content: str, where: str) -> Anecdote:
    notes, lines = split_notes(content)
    text = [line for line in lines if not line.startswith((QUESTION, RIGHT, WRONG))]
    asked = [line.removeprefix(QUESTION) for line in lines if line.startswith(QUESTION)]
    right = [line.removeprefix(RIGHT) for line in lines if line.startswith(RIGHT)]
    wrong = [line.removeprefix(WRONG) for line in lines if line.startswith(WRONG)]
    if not text:
        raise ValueError(f"{where}: « {title} » has no text")
    if not asked and not right and not wrong:
        return Anecdote(title, "\n\n".join(text), None, notes)
    if len(asked) != 1 or len(right) != 1 or len(wrong) != 2:
        raise ValueError(
            f"{where}: « {title} » needs one question, one right answer and two wrong"
        )
    question = Question(asked[0], right[0], wrong)
    return Anecdote(title, "\n\n".join(text), question, notes)


def parse_page(text: str, where: str) -> Page:
    """Read a review file back."""
    if not text.startswith("---\n"):
        raise ValueError(f"{where}: no header")
    header, _, body = text[4:].partition("\n---\n")
    fields = {}
    for line in header.splitlines():
        name, separator, value = line.partition(":")
        if separator:
            fields[name.strip()] = value.strip()
    if fields.get("statut") not in story_files.STATUSES:
        raise ValueError(f"{where}: statut must be one of {story_files.STATUSES}")
    before, *parts = SECTION.split(body)
    notes, _ = split_notes(before)
    page = Page(fields, "", [], notes)
    for title, content in zip(parts[::2], parts[1::2], strict=True):
        if title.strip() == TAGLINE:
            page.tagline = " ".join(split_notes(content)[1])
        else:
            page.anecdotes.append(parse_anecdote(title.strip(), content, where))
    if page.status == story_files.TO_ENRICH:
        return page
    if not page.tagline or not page.anecdotes:
        raise ValueError(f"{where}: a page needs « {TAGLINE} » and anecdotes")
    if not page.has_quiz and any(told.question for told in page.anecdotes):
        raise ValueError(f"{where}: a question, though the header says no quiz")
    return page


def render_page(page: Page) -> str:
    lines = ["---", *(f"{name}: {value}" for name, value in page.fields.items())]
    lines += ["---", "", f"# {page.title}", ""]
    for note in page.notes:
        lines += [f"{NOTE}{' '.join(note.split())}", ""]
    if page.status == story_files.TO_ENRICH:
        lines += ["Les sources ne suffisent pas : le lieu reste à enrichir.", ""]
        return "\n".join(lines)
    lines += [f"## {TAGLINE}", "", page.tagline, ""]
    for told in page.anecdotes:
        lines += [f"## {told.title}", ""]
        for note in told.notes:
            lines += [f"{NOTE}{' '.join(note.split())}", ""]
        lines += [told.text, ""]
        if told.question is not None:
            lines += [f"{QUESTION}{told.question.question}", ""]
            lines += [f"{RIGHT}{told.question.answer}"]
            lines += [f"{WRONG}{wrong}" for wrong in told.question.wrong_answers]
            lines += [""]
    return "\n".join(lines)


def path_of(key: str, folder: Path = ANECDOTES_DIR) -> Path:
    return folder / story_files.file_name(key)


def read_pages(folder: Path = ANECDOTES_DIR) -> dict[str, Page]:
    """Every review file, by place."""
    pages = {}
    for path in sorted(folder.glob("*.md")):
        page = parse_page(path.read_text(encoding="utf-8"), path.name)
        pages[page.key] = page
    return pages


def write_page(page: Page, folder: Path = ANECDOTES_DIR) -> None:
    path_of(page.key, folder).write_text(render_page(page), encoding="utf-8")


def without_notes(notes: Sequence[str], *kinds: str) -> list[str]:
    return [note for note in notes if not note.startswith(kinds)]
