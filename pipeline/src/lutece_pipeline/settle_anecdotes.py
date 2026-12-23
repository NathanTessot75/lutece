"""The doubts of `check_anecdotes` settled, so that a person reads clean texts.

Each page that still has a line « Doute : … » goes back to Claude with its
sources and its doubts. For each one it mends the text, takes another fact of the
sources, moves the question to an anecdote that is fairer to ask about, or finds
the doubt unfounded. The code makes sure that what changes is proved by a passage
of the sources and that the quiz keeps its questions.

The checker then has a second look, this time only at what matters: a fact that
is wrong or unclear, an answer that does not hold. What it still doubts is
settled once more; what remains after that is for the person. A page marked
"relu" is never touched.

It runs on the Claude plan and takes up where it left off. What was decided is
kept in `data/raw/anecdotes/settled.jsonl`.

Run with: uv run python -m lutece_pipeline.settle_anecdotes [--keys KEY ...]
"""

import argparse
import copy
import json
import logging
from collections import Counter
from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from lutece_pipeline import anecdote_files, check_anecdotes, claude_plan, story_files
from lutece_pipeline.anecdote_files import DOUBT, REDO, Page, Question
from lutece_pipeline.check_anecdotes import NUMBER, TEXT, items
from lutece_pipeline.write_anecdotes import QUESTIONS, WRONG_ANSWERS

logger = logging.getLogger(__name__)

MODEL = "claude-opus-5-5"
EFFORT = "medium"
ROUNDS = 2
SETTLED_JSONL = check_anecdotes.CHECKS_JSONL.with_name("settled.jsonl")
# A little more than the instructions ask for: a word too many is no fault.
MOST_WORDS, MOST_ANSWER_WORDS = 45, 8

SYSTEM = """Tu termines les fiches de Lutèce, un jeu où l'on se promène dans Paris \
et où l'on photographie les monuments. Devant un lieu, le joueur répond à trois \
questions ; chaque réponse, bonne ou fausse, lui révèle une anecdote. Le joueur \
est n'importe quel promeneur, de 12 à 80 ans, sans connaissances en histoire.

Un relecteur a noté des doutes sur la fiche, dans des lignes « Doute : … ». Règle \
chaque doute. Après toi, il ne doit plus rien rester à vérifier.

Doute sur un fait

- Relis les sources. Si le texte les suit et que le doute ne tient pas, garde le \
texte.
- Si les sources donnent tort au texte, corrige-le.
- Si le relecteur sait que les sources se trompent ou sont dépassées, écris un \
texte qui reste vrai dans tous les cas : retire le détail contesté, ou dis en \
passant de qui vient l'histoire (« d'après le restaurant »). N'écris jamais « mais \
ce n'est pas sûr ». N'ajoute pas le fait que lui seul affirme.
- Une bonne histoire se garde : corrige-la, même s'il faut en changer une phrase. \
Si elle ne tient plus du tout sans ce détail, ou si elle est peu intéressante, \
remplace-la par un autre fait étonnant des sources, absent de la fiche.

Doute sur une question

- « Trop dure » : ajoute un indice à la question, ou rends les fausses réponses \
nettement moins probables. Si rien n'aide un promeneur à trouver, pose plutôt une \
question sur une autre anecdote de la fiche, qui n'en a pas encore.
- « Réponse soufflée ? » vient d'un programme qui compare les mots. Si la question \
ou le nom du lieu donne vraiment la réponse, change-la ; si c'est un hasard, \
garde-la.
- Une réponse comptée fausse alors qu'elle est vraie est la pire des fautes.

Comment écrire

- Une à trois phrases qui s'enchaînent, 25 mots au plus chacune, jamais une suite de \
phrases courtes sans lien. Des mots de tous les jours, sans métaphore ni \
vocabulaire savant. 45 mots au plus par anecdote, 6 mots au plus par titre.
- Une question de 20 mots au plus, aux mots exacts, sans devinette, sans date ni \
chiffre à retrouver. Trois réponses de 6 mots au plus, de même forme ; les fausses \
sont crédibles, jamais ridicules. L'anecdote confirme la bonne réponse.
- Seulement des faits des sources. Le ton reste digne à propos d'un drame.

Ce que tu rends

- decisions : une ligne par doute, avec le numéro de l'anecdote, ce que tu as fait \
(« gardé », « corrigé », « remplacé » ou « déplacé ») et pourquoi, en une phrase.
- anecdotes : seulement celles que tu changes, avec leur numéro, leur titre et leur \
texte complets. proof est le passage des sources qui prouve le fait principal, \
recopié mot pour mot, 25 mots au plus.
- quiz : les trois questions de la fiche au complet, chacune avec le numéro de \
l'anecdote qu'elle révèle, toutes sur des anecdotes différentes. Recopie telles \
quelles celles que tu ne changes pas. Vide si le lieu n'a pas de quiz."""

DECISIONS = ["gardé", "corrigé", "remplacé", "déplacé"]
ANSWER_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "decisions": items(
            {
                "anecdote": NUMBER,
                "decision": {"type": "string", "enum": DECISIONS},
                "why": TEXT,
            }
        ),
        "anecdotes": items(
            {"number": NUMBER, "title": TEXT, "text": TEXT, "proof": TEXT}
        ),
        "quiz": items(
            {
                "anecdote": NUMBER,
                "question": TEXT,
                "answer": TEXT,
                "wrong_answers": {"type": "array", "items": TEXT},
            }
        ),
    },
    "required": ["decisions", "anecdotes", "quiz"],
    "additionalProperties": False,
}


def is_doubted(page: Page) -> bool:
    """Whether a page waits for its doubts to be settled, and for nothing else."""
    notes = page.every_note()
    return (
        page.status == story_files.TO_REVIEW
        and any(note.startswith(DOUBT) for note in notes)
        and not any(note.startswith(REDO) for note in notes)
    )


def describe(page: Page) -> str:
    """The page as the check reads it, each doubt under its anecdote."""
    parts = []
    for number, told in enumerate(page.anecdotes, start=1):
        alone = Page(page.fields, "", [told])
        text = check_anecdotes.describe_page(alone).split("\n", 1)[1]
        lines = [f"Anecdote {number} : {told.title}", text.split("\n\nCe lieu")[0]]
        parts.append("\n".join(lines + told.notes))
    if not page.has_quiz:
        parts.append("Ce lieu de mémoire n'a pas de quiz : quiz reste vide.")
    return "\n\n".join(parts)


def problems(page: Page, said: Mapping[str, Any], sources: str) -> list[str]:
    """What makes an answer unusable, the page then keeping its doubts."""
    found = []
    numbers = range(1, len(page.anecdotes) + 1)
    for new in said["anecdotes"]:
        if new["number"] not in numbers:
            found.append(f"no anecdote {new['number']}")
        if not new["title"].strip() or not new["text"].strip():
            found.append(f"anecdote {new['number']} is empty")
        if len(new["text"].split()) > MOST_WORDS:
            found.append(f"anecdote {new['number']} is too long")
        if not check_anecdotes.is_in(new["proof"], sources):
            found.append(f"anecdote {new['number']}: proof not in the sources")
    expected = QUESTIONS if page.has_quiz else 0
    revealed = {asked["anecdote"] for asked in said["quiz"]}
    if len(said["quiz"]) != expected or len(revealed) != expected:
        found.append(f"{len(said['quiz'])} questions on {len(revealed)} anecdotes")
    if not revealed <= set(numbers):
        found.append(f"a question reveals no anecdote: {sorted(revealed)}")
    for asked in said["quiz"]:
        answers = [asked["answer"], *asked["wrong_answers"]]
        distinct = {check_anecdotes.flat(answer) for answer in answers} - {""}
        if len(answers) != 1 + WRONG_ANSWERS or len(distinct) != len(answers):
            found.append(f"answers of « {asked['question']} »")
        if any(len(answer.split()) > MOST_ANSWER_WORDS for answer in answers):
            found.append(f"an answer of « {asked['question']} » is too long")
    return found


def apply(page: Page, said: Mapping[str, Any]) -> None:
    """Bring what was decided into the page, its doubts settled."""
    for told in page.anecdotes:
        told.notes = []
    page.notes = []
    for new in said["anecdotes"]:
        told = page.anecdotes[new["number"] - 1]
        told.title, told.text = new["title"].strip(), new["text"].strip()
    before = [told.question for told in page.anecdotes]
    for told in page.anecdotes:
        told.question = None
    for asked in said["quiz"]:
        told = page.anecdotes[asked["anecdote"] - 1]
        wrong = [answer.strip() for answer in asked["wrong_answers"]]
        told.question = Question(
            asked["question"].strip(), asked["answer"].strip(), wrong
        )
        given = check_anecdotes.giveaway(page.title, told.question)
        # A question left as it was has been judged fair.
        if given is not None and told.question not in before:
            told.notes.append(given)


def only_serious(found: Mapping[str, Any]) -> dict[str, Any]:
    """What the check says, without how hard or how striking it finds things."""
    serious = copy.deepcopy(dict(found))
    for said in serious["anecdotes"]:
        said["interest"] = max(said["interest"], 2)
    for said in serious["questions"]:
        said["guess"] = check_anecdotes.FAIR
    return serious


def write_line(path: Path, line: Mapping[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as file:
        file.write(json.dumps(line, ensure_ascii=False) + "\n")


def is_unchanged(page: Page, folder: Path) -> bool:
    """Whether the file still says what was asked about: a person may have it open."""
    path = anecdote_files.path_of(page.key, folder)
    return path.read_text(encoding="utf-8") == anecdote_files.render_page(page)


def settle_round(
    keys: Sequence[str] | None,
    sources: Mapping[str, tuple[str, str]],
    ask: claude_plan.Ask,
    *,
    folder: Path = anecdote_files.ANECDOTES_DIR,
    settled_path: Path = SETTLED_JSONL,
) -> tuple[int, Counter]:
    """Settle the pages with doubts: how many are left unasked, what came out."""
    pages = {
        key: page
        for key, page in anecdote_files.read_pages(folder).items()
        if is_doubted(page) and key in sources and (not keys or key in keys)
    }
    messages = {
        key: f"{sources[key][0]}\n\n<fiche>\n{describe(page)}\n</fiche>"
        for key, page in pages.items()
    }
    outcomes: Counter = Counter()
    logger.info("%d pages to settle", len(messages))

    def keep(key: str, answer: claude_plan.Answer) -> None:
        said, page = answer["structured_output"], pages[key]
        wrong = problems(page, said, sources[key][1])
        if wrong:
            logger.info("  %s keeps its doubts: %s", key, "; ".join(wrong))
            outcomes["unusable"] += 1
            return
        if not is_unchanged(page, folder):
            logger.info("  %s changed meanwhile: left as it is", key)
            return
        before = anecdote_files.render_page(page)
        apply(page, said)
        anecdote_files.write_page(page, folder)
        outcomes.update(settled["decision"] for settled in said["decisions"])
        line = {
            "key": key,
            "settled_at": datetime.now(UTC).isoformat(timespec="seconds"),
            "usage": claude_plan.usage_of(answer),
            "before": before,
            "said": said,
        }
        write_line(settled_path, line)

    return claude_plan.ask_all(messages, ask, keep), outcomes


def look_round(
    keys: Sequence[str] | None,
    sources: Mapping[str, tuple[str, str]],
    ask: claude_plan.Ask,
    *,
    folder: Path = anecdote_files.ANECDOTES_DIR,
    settled_path: Path = SETTLED_JSONL,
    checks_path: Path = check_anecdotes.CHECKS_JSONL,
) -> tuple[int, Counter]:
    """Look again at what was settled: how many are left unasked, what came out."""
    settled = set()
    if settled_path.exists():
        lines = settled_path.read_text(encoding="utf-8").splitlines()
        settled = {json.loads(line)["key"] for line in lines}
    checks = check_anecdotes.read_checks(checks_path)
    pages, messages = {}, {}
    for key, page in anecdote_files.read_pages(folder).items():
        if page.status != story_files.TO_REVIEW or key not in settled:
            continue
        if keys and key not in keys:
            continue
        fiche = check_anecdotes.describe_page(page)
        message = f"{sources[key][0]}\n\n<fiche>\n{fiche}\n</fiche>"
        if check_anecdotes.fingerprint(message) not in checks.get(key, []):
            pages[key], messages[key] = page, message
    outcomes: Counter = Counter()
    logger.info("%d pages to look at again", len(messages))

    def keep(key: str, answer: claude_plan.Answer) -> None:
        found, page = answer["structured_output"], pages[key]
        if not is_unchanged(page, folder):
            logger.info("  %s changed meanwhile: left as it is", key)
            return
        given = [
            [note for note in told.notes if note.startswith(check_anecdotes.GIVEAWAY)]
            for told in page.anecdotes
        ]
        check_anecdotes.apply(page, only_serious(found), sources[key][1], fix=False)
        for told, left_by_settling in zip(page.anecdotes, given, strict=True):
            # Only those the settling itself left: the others were judged chance.
            kept = anecdote_files.without_notes(told.notes, check_anecdotes.GIVEAWAY)
            told.notes = kept + left_by_settling
        anecdote_files.write_page(page, folder)
        outcomes["doubted" if page.every_note() else "clean"] += 1
        line = {
            "key": key,
            "version": check_anecdotes.PROMPT_VERSION,
            "fingerprint": check_anecdotes.fingerprint(messages[key]),
            "checked_at": datetime.now(UTC).date().isoformat(),
            "usage": claude_plan.usage_of(answer),
            "found": found,
        }
        write_line(checks_path, line)

    return claude_plan.ask_all(messages, ask, keep), outcomes


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Settle the doubts of the check.")
    parser.add_argument("--keys", nargs="+", help="settle only these places")
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    sources = check_anecdotes.sources_by_place()
    settle = claude_plan.asker(
        model=MODEL, effort=EFFORT, system=SYSTEM, schema=ANSWER_SCHEMA
    )
    look = claude_plan.asker(
        model=check_anecdotes.MODEL,
        effort=check_anecdotes.EFFORT,
        system=check_anecdotes.SYSTEM,
        schema=check_anecdotes.ANSWER_SCHEMA,
    )
    for number in range(1, ROUNDS + 1):
        for name, step, ask in (
            ("settled", settle_round, settle),
            ("looked at", look_round, look),
        ):
            left, outcomes = step(args.keys, sources, ask)
            for outcome, count in sorted(outcomes.items()):
                logger.info("  round %d, %s, %s: %d", number, name, outcome, count)
            if left:
                return 0
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
