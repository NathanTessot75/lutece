"""The anecdotes told again so that they flow, without a fact more or less.

They were first written with one idea per sentence, which reads like a machine.
Each page goes to Claude for its texts alone: titles, questions and answers stay
as they are. The code refuses a text with a number or a name that the former one
did not have. A second Claude then reads each new text against the former one: what
differs is mended and compared once more; what still says something else takes its
former text back.

Every page is told again, those marked "relu" included: Nathan asked for it, and
they stay "relu". It runs on the Claude plan and takes up where it left off. The
former texts are kept in `data/raw/anecdotes/restyled.jsonl`, what the comparison
said in `compared.jsonl`.

Run with: uv run python -m lutece_pipeline.restyle_anecdotes [--keys KEY ...]
With --show, the new texts are printed beside the former ones and nothing is written.
"""

import argparse
import json
import logging
import re
from collections import Counter
from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from lutece_pipeline import anecdote_files, check_anecdotes, claude_plan
from lutece_pipeline.anecdote_files import Anecdote, Page
from lutece_pipeline.check_anecdotes import NUMBER, TEXT, items
from lutece_pipeline.settle_anecdotes import is_unchanged, write_line

logger = logging.getLogger(__name__)

MODEL = "claude-opus-5-5"
EFFORT = "medium"
MOST_WORDS = 45
ROUNDS = 2
RESTYLED_JSONL = check_anecdotes.CHECKS_JSONL.with_name("restyled.jsonl")
COMPARED_JSONL = check_anecdotes.CHECKS_JSONL.with_name("compared.jsonl")

SYSTEM = """Tu réécris les anecdotes de Lutèce, un jeu où l'on se promène dans \
Paris et où l'on photographie les monuments. Elles sont justes, mais elles sonnent \
comme un robot : quatre phrases courtes posées côte à côte, sans lien entre elles. \
Raconte-les comme un ami qui marche à côté de toi et te montre le lieu.

Ce qu'il faut faire

- Ne recolle pas les phrases avec des virgules et des « et » : ferme les yeux, \
retiens l'histoire, et raconte-la à neuf autour de ce qui étonne. L'ordre des \
phrases peut changer, un détail sans intérêt peut disparaître.
- Une à trois phrases par anecdote, de longueurs différentes, 45 mots au plus en \
tout, 25 mots au plus par phrase. Une phrase courte a sa place quand elle fait \
chute ; jamais trois à la suite.
- Entre tout de suite dans l'histoire. Supprime les phrases qui annoncent (« Ce \
lieu servait à deux choses ») et celles qui expliquent ce qu'on a déjà compris.
- Garde pour la fin le détail qui surprend, quand il y en a un.
- Des mots de tous les jours, compris à 12 ans comme à 80. Un mot rare s'explique \
en passant, jamais par une phrase à part.
- Relis chaque phrase à voix haute : elle est correcte, et on sait toujours de qui \
ou de quoi elle parle.

Ce qu'il ne faut pas faire

- N'ajoute aucun fait, aucun nom, aucun chiffre, aucune émotion. Si le texte ne dit \
pas pourquoi une chose arrive, n'invente pas de cause : « parce que », « donc » et \
« pour » demandent que l'original le dise.
- Garde les nuances : « une des plus », « presque », « environ », « d'après ». \
N'écris jamais « mais ce n'est pas sûr ».
- Ne perds pas ce qui confirme la bonne réponse, quand l'anecdote a une question.
- Pas de tiret long, pas de question au lecteur, pas de « non seulement… mais \
aussi », pas de morale à la fin, pas de mot d'admiration (« incroyable », \
« fascinant »).
- À propos d'un drame, reste sobre.

Exemples

Avant : « Le milliardaire John Pierpont Morgan a volé ici un cognac très rare. Le \
restaurant n'en avait que deux. Il a envoyé une lettre d'excuses et un chèque en \
blanc. Le restaurant a accepté la lettre et rendu le chèque. »
Après : « Le milliardaire John Pierpont Morgan a volé ici un cognac dont le \
restaurant n'avait que deux bouteilles. Il a ensuite envoyé une lettre \
d'excuses et un chèque en blanc. Le restaurant n'a gardé que la lettre. »

Avant : « Ce lieu servait à deux choses. Sur la scène, on jouait des pièces de \
théâtre. Dans l'arène, des gladiateurs se battaient. Environ 16 000 personnes \
pouvaient s'asseoir. »
Après : « Jusqu'à 16 000 personnes s'asseyaient ici pour voir une pièce de théâtre \
sur la scène, ou des combats de gladiateurs dans l'arène. »

Avant : « La galerie n'attire pas assez de clients. Elle ferme, puis elle est \
détruite en 1975. On la reconstruit ensuite à l'identique. Elle accueille \
aujourd'hui des chercheurs en histoire de l'art. »
Après : « Faute de clients, la galerie a fermé, et on l'a même détruite en 1975. \
Celle que vous voyez est une copie exacte, où travaillent aujourd'hui des \
chercheurs en histoire de l'art. »

Rends toutes les anecdotes de la fiche, chacune avec son numéro et son texte. Si un \
texte se lit déjà bien, recopie-le tel quel."""

ANSWER_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {"anecdotes": items({"number": NUMBER, "text": TEXT})},
    "required": ["anecdotes"],
    "additionalProperties": False,
}

COMPARE_SYSTEM = """Des anecdotes sur des monuments de Paris ont été réécrites pour \
mieux se lire. Les faits de l'ancien texte ont été vérifiés : le nouveau doit dire la \
même chose. Compare-les, une anecdote après l'autre.

- same_facts : faux si le nouveau texte ajoute un fait, une cause, une intention ou \
un sentiment, s'il change qui fait quoi, l'ordre des événements ou une date, s'il \
affirme ce que l'ancien disait avec prudence (« une des plus », « presque », \
« environ », « d'après »), ou s'il ne confirme plus la bonne réponse de la question. \
Laisser tomber un détail secondaire n'est pas une faute.
- reads_well : faux si une phrase est incorrecte, si l'on ne sait plus de qui elle \
parle, si elle s'essouffle, ou si le texte reste une suite de phrases courtes sans \
lien. Ne sois pas pointilleux : une tournure simple est très bien.
- comment : ce qui ne va pas, en une phrase. Vide si tout va bien.
- new_text : si l'un des deux est faux, le texte corrigé : les faits de l'ancien, \
racontés d'une façon naturelle, en une à trois phrases, 45 mots au plus, sans « mais \
ce n'est pas sûr » ni tiret long. Vide sinon."""

YES_NO = {"type": "boolean"}
COMPARE_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "anecdotes": items(
            {
                "number": NUMBER,
                "same_facts": YES_NO,
                "reads_well": YES_NO,
                "comment": TEXT,
                "new_text": TEXT,
            }
        )
    },
    "required": ["anecdotes"],
    "additionalProperties": False,
}


def describe(page: Page) -> str:
    """The texts to tell again, with the questions they have to answer."""
    parts = [f"Lieu : {page.title}"]
    for number, told in enumerate(page.anecdotes, start=1):
        lines = [f"Anecdote {number} : {told.title}", told.text]
        if told.question is not None:
            lines.append(f"Question : {told.question.question}")
            lines.append(f"Bonne réponse : {told.question.answer}")
        parts.append("\n".join(lines))
    return "\n\n".join(parts)


def names_and_numbers(text: str) -> set[str]:
    """What a text states that a change of style has no reason to add."""
    inside = re.sub(r"(^|[.!?:«]\s+)\w+", " ", text)
    names = re.findall(r"\b[A-ZÉÈÀÂÎÔÇŒ][\w-]+", inside)
    return {check_anecdotes.flat(word) for word in names + re.findall(r"\d+", text)}


def added_to(page: Page, told: Anecdote, before: str, after: str) -> list[str]:
    """The names and numbers of a new text that nothing in the page gave it."""
    asked = told.question
    given = f"{asked.question} {asked.answer}" if asked is not None else ""
    known = check_anecdotes.flat(f"{page.title} {told.title} {given} {before}")
    return sorted(word for word in names_and_numbers(after) if word not in known)


def problems(page: Page, said: Mapping[str, Any]) -> list[str]:
    """What makes an answer unusable, the page then keeping its texts."""
    found = []
    numbers = [new["number"] for new in said["anecdotes"]]
    if sorted(numbers) != list(range(1, len(page.anecdotes) + 1)):
        return [f"anecdotes {numbers} for {len(page.anecdotes)}"]
    for new in said["anecdotes"]:
        told = page.anecdotes[new["number"] - 1]
        if not 0 < len(new["text"].split()) <= MOST_WORDS:
            found.append(f"anecdote {new['number']} is empty or too long")
        added = added_to(page, told, told.text, new["text"])
        if added:
            found.append(f"anecdote {new['number']} adds {added}")
    return found


def show(page: Page, said: Mapping[str, Any]) -> None:
    print(f"\n===== {page.key} {page.title}")
    for new in said["anecdotes"]:
        told = page.anecdotes[new["number"] - 1]
        print(f"\n[{told.title}]\n  avant : {told.text}\n  après : {new['text']}")


def read_lines(path: Path) -> dict[str, dict[str, Any]]:
    """What was kept of each place, the last line winning."""
    if not path.exists():
        return {}
    lines = map(json.loads, path.read_text(encoding="utf-8").splitlines())
    return {line["key"]: line for line in lines}


def restyle(
    keys: Sequence[str] | None,
    ask: claude_plan.Ask,
    *,
    folder: Path = anecdote_files.ANECDOTES_DIR,
    restyled_path: Path = RESTYLED_JSONL,
    only_show: bool = False,
) -> int:
    """Tell the pages again that were not yet: how many are left unasked."""
    done = set() if only_show else set(read_lines(restyled_path))
    pages = {
        key: page
        for key, page in anecdote_files.read_pages(folder).items()
        if key not in done and (not keys or key in keys)
    }
    logger.info("%d pages to tell again", len(pages))

    def keep(key: str, answer: claude_plan.Answer) -> None:
        said, page = answer["structured_output"], pages[key]
        wrong = problems(page, said)
        if wrong:
            logger.info("  %s keeps its texts: %s", key, "; ".join(wrong))
        if only_show:
            show(page, said)
        if wrong or only_show:
            return
        if not is_unchanged(page, folder):
            logger.info("  %s changed meanwhile: left as it is", key)
            return
        before = [told.text for told in page.anecdotes]
        for new in said["anecdotes"]:
            page.anecdotes[new["number"] - 1].text = new["text"].strip()
        anecdote_files.write_page(page, folder)
        line = {
            "key": key,
            "restyled_at": datetime.now(UTC).isoformat(timespec="seconds"),
            "usage": claude_plan.usage_of(answer),
            "before": before,
        }
        write_line(restyled_path, line)

    return claude_plan.ask_all(
        {key: describe(page) for key, page in pages.items()}, ask, keep
    )


def decide(
    page: Page, told: Anecdote, before: str, found: Mapping[str, Any], *, last: bool
) -> tuple[str, str]:
    """The text an anecdote gets after the comparison, and how it came to it."""
    if found["same_facts"] and found["reads_well"]:
        return told.text, "fine"
    mended = found["new_text"].strip()
    usable = 0 < len(mended.split()) <= MOST_WORDS
    if usable and not last and not added_to(page, told, before, mended):
        return mended, "mended"
    if found["same_facts"]:
        return told.text, "left"
    return before, "former text back"


def side_by_side(page: Page, before: Sequence[str]) -> str:
    parts = [f"Lieu : {page.title}"]
    for number, (told, former) in enumerate(
        zip(page.anecdotes, before, strict=True), start=1
    ):
        lines = [f"Anecdote {number} : {told.title}"]
        lines += [f"Ancien texte : {former}", f"Nouveau texte : {told.text}"]
        if told.question is not None:
            lines.append(f"Question : {told.question.question}")
            lines.append(f"Bonne réponse : {told.question.answer}")
        parts.append("\n".join(lines))
    return "\n\n".join(parts)


def compare(
    keys: Sequence[str] | None,
    ask: claude_plan.Ask,
    *,
    last: bool,
    folder: Path = anecdote_files.ANECDOTES_DIR,
    restyled_path: Path = RESTYLED_JSONL,
    compared_path: Path = COMPARED_JSONL,
) -> tuple[int, Counter]:
    """Read the new texts against the former ones: how many are left unasked."""
    restyled, compared = read_lines(restyled_path), read_lines(compared_path)
    pages = {}
    for key, page in anecdote_files.read_pages(folder).items():
        if key not in restyled or (keys and key not in keys):
            continue
        texts = [told.text for told in page.anecdotes]
        if compared.get(key, {}).get("fine") == texts:
            continue
        # An anecdote added or taken away since: there is nothing to compare with.
        if len(restyled[key]["before"]) == len(texts):
            pages[key] = page
    outcomes: Counter = Counter()
    logger.info("%d pages to compare", len(pages))

    def keep(key: str, answer: claude_plan.Answer) -> None:
        said, page = answer["structured_output"]["anecdotes"], pages[key]
        said = sorted(said, key=lambda found: found["number"])
        numbers = [found["number"] for found in said]
        if numbers != list(range(1, len(page.anecdotes) + 1)):
            logger.info("  %s: anecdotes %s compared", key, numbers)
            return
        if not is_unchanged(page, folder):
            logger.info("  %s changed meanwhile: left as it is", key)
            return
        before, came_out = restyled[key]["before"], []
        for told, former, found in zip(page.anecdotes, before, said, strict=True):
            told.text, outcome = decide(page, told, former, found, last=last)
            came_out.append(outcome)
        outcomes.update(came_out)
        anecdote_files.write_page(page, folder)
        texts = [told.text for told in page.anecdotes]
        line = {
            "key": key,
            "compared_at": datetime.now(UTC).isoformat(timespec="seconds"),
            "usage": claude_plan.usage_of(answer),
            "said": [found for found in said if found["comment"]],
            "outcomes": came_out,
            # A text just mended has yet to be compared.
            "fine": None if "mended" in came_out else texts,
        }
        write_line(compared_path, line)

    messages = {
        key: side_by_side(page, restyled[key]["before"]) for key, page in pages.items()
    }
    return claude_plan.ask_all(messages, ask, keep), outcomes


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Tell the anecdotes so they flow.")
    parser.add_argument("--keys", nargs="+", help="only these places")
    parser.add_argument("--show", action="store_true", help="print, write nothing")
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    ask = claude_plan.asker(
        model=MODEL, effort=EFFORT, system=SYSTEM, schema=ANSWER_SCHEMA
    )
    if args.show:
        restyle(args.keys, ask, only_show=True)
        return 0
    # Twice: a page whose answer was refused gets a second chance.
    for _ in range(ROUNDS):
        if restyle(args.keys, ask):
            return 0
    look = claude_plan.asker(
        model=MODEL, effort=EFFORT, system=COMPARE_SYSTEM, schema=COMPARE_SCHEMA
    )
    for number in range(1, ROUNDS + 1):
        left, outcomes = compare(args.keys, look, last=number == ROUNDS)
        for outcome, count in sorted(outcomes.items()):
            logger.info("  round %d, %s: %d", number, outcome, count)
        if left:
            return 0
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
