"""The anecdotes and quizzes checked against their sources by a second Claude.

The one that checks has not seen the instructions of the one that wrote. For
each anecdote it copies the passage of the sources that proves it, and the code
makes sure that this passage is there; for each question it says whether the
answers are what they claim, and whether a stroller can work it out.

What fails is corrected once, in the review file, then checked again; what still
fails then is left as it is, with a line « Doute : … » for a person to settle in
`review_anecdotes`. What that person wants redone (« À refaire : … ») is
rewritten the same way. A page marked "relu" is never touched.

It runs on the Claude plan, as `write_anecdotes --plan`, and takes up where it
left off. The checks are kept in `data/raw/anecdotes/checks.jsonl`.

Run with: uv run python -m lutece_pipeline.check_anecdotes [--keys KEY ...]
"""

import argparse
import hashlib
import json
import logging
import re
import unicodedata
from collections import Counter
from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pandas as pd

from lutece_pipeline import anecdote_files, claude_plan, story_files, write_stories
from lutece_pipeline.anecdote_files import DOUBT, REDO, Anecdote, Page, Question
from lutece_pipeline.paths import RAW_DIR
from lutece_pipeline.tables import to_records

logger = logging.getLogger(__name__)

MODEL = "claude-opus-5-5"
EFFORT = "medium"
# Changed with the instructions, so that every page is checked again.
PROMPT_VERSION = "2026-12-22.3"
# A first check that corrects, a second one that looks at the corrections.
ROUNDS = 2
CHECKS_JSONL = RAW_DIR / "anecdotes" / "checks.jsonl"
GIVEAWAY = f"{DOUBT}réponse soufflée ?"
FAIR = "devinable"
# What to say of a question whose only fault is how it is guessed.
UNFAIR = {
    "donnée": "trop facile, la réponse est donnée",
    "hasard": "trop dure, on ne peut que répondre au hasard",
}
# What a copied passage leaves out: « [...] », « … ».
CUT = re.compile(r"\[?(?:\.{3}|…)\]?")

SYSTEM = """Tu relis les fiches de Lutèce, un jeu où l'on se promène dans Paris \
et où l'on photographie les monuments. Devant un lieu, le joueur répond à trois \
questions ; chaque réponse lui révèle une anecdote. Le joueur est n'importe quel \
promeneur, de 12 à 80 ans, sans connaissances en histoire.

Tu es un relecteur exigeant : tu n'as pas écrit ces textes et tu cherches ce qui \
ne va pas. Mais ne corrige pas ce qui va : un texte juste, clair et simple reste \
tel quel, même si tu l'aurais écrit autrement.

Pour chaque anecdote

- proof : le passage des sources qui prouve le fait principal, recopié mot pour \
mot, 25 mots au plus. Vide si aucun passage ne le prouve.
- supported : false dès qu'un fait, un nom, une date ou un chiffre du texte n'est \
pas dans les sources, les déforme ou présente comme certain ce qu'elles donnent \
pour incertain. Simplifier n'est pas déformer : une date, un nom ou un détail \
laissés de côté, un chiffre arrondi ne sont pas des fautes.
- clear : false si un enfant de 12 ans buterait sur un mot ou une phrase, ou si \
une phrase tombe sans lien avec les autres.
- respectful : false si le ton est léger, drôle ou maladroit à propos d'un drame. \
Pense à ce que le lieu évoque aujourd'hui, même quand l'anecdote parle d'une \
autre époque.
- interest : 3 on a envie de la raconter, 2 elle se lit avec plaisir, 1 elle \
n'apprend rien d'étonnant.
- doubt : si tes connaissances contredisent les sources sur un fait de cette \
anecdote, dis-le en une phrase ; vide sinon.

Pour chaque question

- answer_right : la bonne réponse est juste, d'après les sources.
- wrong_are_wrong : les deux autres sont fausses. Sers-toi ici aussi de ce que tu \
sais : une réponse comptée fausse alors qu'elle est vraie est la pire des fautes.
- guess : « donnée » si la question ou le nom du lieu contient la réponse, ou si \
les autres réponses sont ridicules ; « devinable » si un indice, le bon sens ou \
ce qu'on a sous les yeux aide à trouver ; « hasard » si seul un spécialiste sait.
- respectful : comme pour les anecdotes.

Corriger

Quand un point ne va pas, dis lequel en une phrase dans comment, et propose une \
version corrigée : new_title et new_text pour une anecdote, new_question, \
new_answer et new_wrong_answers pour une question. Sinon, laisse ces champs \
vides. Une ligne « À refaire » vient de la personne qui relit : corrige toujours \
ce qu'elle demande, et les doutes notés à côté, au besoin avec un autre fait des sources.

- Change le moins de mots possible. N'ajoute ni date, ni nom, ni chiffre, sauf \
s'il répare la faute : ces textes doivent rester légers.
- Seulement des faits des sources. Une à trois phrases qui s'enchaînent, \
25 mots au plus chacune, des mots de tous les jours, 45 mots au plus par anecdote, \
sans métaphore.
- La question révèle la même anecdote, et ce texte confirme sa réponse. 20 mots \
au plus, un indice, sans souffler la réponse. Trois réponses de 6 mots au plus, \
de même forme ; les fausses sont crédibles, jamais ridicules."""


def items(properties: Mapping[str, Any]) -> dict[str, Any]:
    return {
        "type": "array",
        "items": {
            "type": "object",
            "properties": properties,
            "required": list(properties),
            "additionalProperties": False,
        },
    }


TEXT, YES_NO, NUMBER = {"type": "string"}, {"type": "boolean"}, {"type": "integer"}
ANSWER_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "anecdotes": items(
            {
                "number": NUMBER,
                "proof": TEXT,
                "supported": YES_NO,
                "clear": YES_NO,
                "respectful": YES_NO,
                "interest": {"type": "integer", "enum": [1, 2, 3]},
                "doubt": TEXT,
                "comment": TEXT,
                "new_title": TEXT,
                "new_text": TEXT,
            }
        ),
        "questions": items(
            {
                "anecdote": NUMBER,
                "answer_right": YES_NO,
                "wrong_are_wrong": YES_NO,
                "guess": {"type": "string", "enum": ["donnée", FAIR, "hasard"]},
                "respectful": YES_NO,
                "comment": TEXT,
                "new_question": TEXT,
                "new_answer": TEXT,
                "new_wrong_answers": {"type": "array", "items": TEXT},
            }
        ),
    },
    "required": ["anecdotes", "questions"],
    "additionalProperties": False,
}

# Words too common to give an answer away.
COMMON_WORDS = frozenset(
    [
        "avec",
        "avoir",
        "cette",
        "celui",
        "chez",
        "comme",
        "dan",
        "depuis",
        "elle",
        "elles",
        "entre",
        "etaient",
        "etait",
        "etre",
        "faire",
        "fait",
        "leur",
        "leurs",
        "mais",
        "pari",
        "pour",
        "plus",
        "quel",
        "quelle",
        "quoi",
        "san",
        "sous",
        "tou",
        "tout",
        "toute",
        "ver",
    ]
)


def telling_words(text: str) -> set[str]:
    """The words of a text that mean something, without accents nor plural."""
    plain = unicodedata.normalize("NFD", text.lower())
    plain = "".join(letter for letter in plain if not unicodedata.combining(letter))
    words = {word.rstrip("s") for word in re.findall(r"[a-z]{4,}", plain)}
    return words - COMMON_WORDS


def giveaway(title: str, asked: Question) -> str | None:
    """The words of the right answer that the question or the name already says.

    Words the wrong answers share give nothing away. Some are chance: a person
    decides.
    """
    wrong = telling_words(" ".join(asked.wrong_answers))
    own = telling_words(asked.answer) - wrong
    seen = own & telling_words(f"{title} {asked.question}")
    return f"{GIVEAWAY} {', '.join(sorted(seen))}" if seen else None


def flat(text: str) -> str:
    """A text without what a copy changes: spaces, quotes, dashes, capitals."""
    return " ".join(re.findall(r"\w+", unicodedata.normalize("NFKC", text).lower()))


def is_in(passage: str, sources: str) -> bool:
    """Whether a passage was copied from the sources, cuts aside."""
    pieces = [piece for piece in map(flat, CUT.split(passage)) if piece]
    known = flat(sources)
    return bool(pieces) and all(piece in known for piece in pieces)


def describe_page(page: Page) -> str:
    """The page as the model reads it: numbered.

    The doubts already noted are left out, so as not to sway a second look, but
    for the anecdotes to redo: there they say what to mend.
    """
    lines = []
    for number, told in enumerate(page.anecdotes, start=1):
        lines += [f"Anecdote {number} : {told.title}", told.text]
        if told.question is not None:
            wrong = " / ".join(told.question.wrong_answers)
            lines += [
                f"Question : {told.question.question}",
                f"Bonne réponse : {told.question.answer}",
                f"Fausses réponses : {wrong}",
            ]
        if any(note.startswith(REDO) for note in told.notes):
            lines += told.notes
        lines.append("")
    if not page.has_quiz:
        lines.append("Ce lieu de mémoire n'a pas de quiz : questions reste vide.")
    return "\n".join(lines).strip()


def fingerprint(message: str) -> str:
    content = json.dumps(
        [MODEL, EFFORT, PROMPT_VERSION, SYSTEM, message], ensure_ascii=False
    )
    return hashlib.sha256(content.encode("utf-8")).hexdigest()[:16]


def check_anecdote(told: Anecdote, said: Mapping[str, Any], fix: bool) -> str:
    """Correct an anecdote or note the doubt; what was done, for the count."""
    if all(said[point] for point in ("supported", "clear", "respectful")):
        return "good"
    if fix and said["new_text"].strip():
        told.title = said["new_title"].strip() or told.title
        told.text = said["new_text"].strip()
        return "corrected"
    told.notes.append(f"{DOUBT}{said['comment'].strip()}")
    return "doubt"


def check_question(told: Anecdote, said: Mapping[str, Any], fix: bool) -> str:
    sound = said["answer_right"] and said["wrong_are_wrong"] and said["respectful"]
    if sound and said["guess"] == FAIR:
        return "good"
    wrong = [answer.strip() for answer in said["new_wrong_answers"] if answer.strip()]
    question, answer = said["new_question"].strip(), said["new_answer"].strip()
    if fix and question and answer and len(wrong) == 2:
        told.question = Question(question, answer, wrong)
        return "corrected"
    told.notes.append(
        f"{DOUBT}question, {said['comment'].strip() or UNFAIR.get(said['guess'], 'à relire')}"
    )
    return "doubt"


def apply(page: Page, found: Mapping[str, Any], sources: str, *, fix: bool) -> Counter:
    """Bring what the check says into the page; how many of each outcome.

    With `fix`, what fails is replaced by the version proposed. What the person
    asked to redo is replaced in any case.
    """
    outcomes: Counter = Counter()
    asked_again = set()
    for number, told in enumerate(page.anecdotes, start=1):
        if any(note.startswith(REDO) for note in told.notes):
            asked_again.add(number)
        told.notes = []
    page.notes = []
    by_number = dict(enumerate(page.anecdotes, start=1))
    for said in found["anecdotes"]:
        told = by_number.get(said["number"])
        if told is None:
            continue
        redo = said["number"] in asked_again
        if redo and said["new_text"].strip():
            said = {**said, "supported": False}
        outcome = check_anecdote(told, said, fix or redo)
        outcomes[f"anecdote {outcome}"] += 1
        if outcome == "good" and not is_in(said["proof"], sources):
            told.notes.append(f"{DOUBT}preuve introuvable, « {said['proof']} »")
            outcomes["proof not found"] += 1
        if said["doubt"].strip():
            told.notes.append(f"{DOUBT}{said['doubt'].strip()}")
            outcomes["fact doubted"] += 1
        if said["interest"] == 1:
            told.notes.append(f"{DOUBT}peu intéressante")
            outcomes["dull"] += 1
    for said in found["questions"]:
        told = by_number.get(said["anecdote"])
        if told is None or told.question is None:
            continue
        redo = said["anecdote"] in asked_again
        if redo and said["new_question"].strip():
            said = {**said, "answer_right": False}
        outcomes[f"question {check_question(told, said, fix or redo)}"] += 1
    for told in page.anecdotes:
        given = giveaway(page.title, told.question) if told.question else None
        if given is not None:
            told.notes.append(given)
            outcomes["giveaway"] += 1
    return outcomes


def read_checks(path: Path) -> dict[str, list[str]]:
    """The fingerprints already checked, by place, with these instructions."""
    checks: dict[str, list[str]] = {}
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            check = json.loads(line)
            if check["version"] == PROMPT_VERSION:
                checks.setdefault(check["key"], []).append(check["fingerprint"])
    return checks


def sources_by_place() -> dict[str, tuple[str, str]]:
    """What the page of each place was written from: its facts, its sources."""
    columns = ["merimee_id", "history_raw", "description_raw"]
    notices = {
        row["merimee_id"]: row
        for row in to_records(
            pd.read_parquet(write_stories.MERIMEE_PARQUET, columns=columns)
        )
    }
    articles = {
        row["title"]: row
        for row in to_records(pd.read_parquet(write_stories.ARTICLES_PARQUET))
    }
    found = {}
    for place in write_stories.read_places(write_stories.BUNDLE_DB):
        sources = write_stories.build_sources(
            place,
            notices.get(place["merimee_id"]),
            articles.get(place["wikipedia"]),
        )
        message = write_stories.build_message(place, sources)
        found[place["key"]] = (message, "\n".join(sources.values()))
    return found


def check_round(
    keys: Sequence[str] | None,
    sources: Mapping[str, tuple[str, str]],
    *,
    folder: Path = anecdote_files.ANECDOTES_DIR,
    checks_path: Path = CHECKS_JSONL,
    ask: claude_plan.Ask | None = None,
    dry_run: bool = False,
) -> tuple[int, int, Counter]:
    """Check the pages that changed: how many asked, how many left, what came out."""
    checks = read_checks(checks_path)
    pages, messages = {}, {}
    for key, page in anecdote_files.read_pages(folder).items():
        if page.status != story_files.TO_REVIEW or key not in sources:
            continue
        if keys and key not in keys:
            continue
        message = f"{sources[key][0]}\n\n<fiche>\n{describe_page(page)}\n</fiche>"
        if fingerprint(message) not in checks.get(key, []):
            pages[key], messages[key] = page, message
    outcomes: Counter = Counter()
    logger.info("%d pages to check", len(messages))
    if dry_run or not messages:
        return len(messages), len(messages), outcomes
    if ask is None:
        ask = claude_plan.asker(
            model=MODEL, effort=EFFORT, system=SYSTEM, schema=ANSWER_SCHEMA
        )

    def keep(key: str, answer: claude_plan.Answer) -> None:
        found = answer["structured_output"]
        page = pages[key]
        text = anecdote_files.path_of(key, folder).read_text(encoding="utf-8")
        if text != anecdote_files.render_page(page):
            logger.info("  %s changed meanwhile: left as it is", key)
            return
        outcomes.update(apply(page, found, sources[key][1], fix=not checks.get(key)))
        anecdote_files.write_page(page, folder)
        line = {
            "key": key,
            "version": PROMPT_VERSION,
            "fingerprint": fingerprint(messages[key]),
            "checked_at": datetime.now(UTC).date().isoformat(),
            "usage": claude_plan.usage_of(answer),
            "found": found,
        }
        with checks_path.open("a", encoding="utf-8") as file:
            file.write(json.dumps(line, ensure_ascii=False) + "\n")

    checks_path.parent.mkdir(parents=True, exist_ok=True)
    left = claude_plan.ask_all(messages, ask, keep)
    return len(messages), left, outcomes


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Check the anecdotes and quizzes against their sources."
    )
    parser.add_argument("--keys", nargs="+", help="check only these places")
    parser.add_argument(
        "--dry-run", action="store_true", help="count the pages, without asking"
    )
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    sources = sources_by_place()
    for number in range(1, ROUNDS + 1):
        asked, left, outcomes = check_round(args.keys, sources, dry_run=args.dry_run)
        for outcome, count in sorted(outcomes.items()):
            logger.info("  round %d, %s: %d", number, outcome, count)
        if left or not asked:
            break
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
