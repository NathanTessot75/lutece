"""The anecdotes and the quiz of each place, drafted by Claude from its sources.

When a player captures a place, they play a quiz of three questions; each
answer, right or wrong, reveals a short anecdote, and the anecdotes then stay on
the page of the place. This replaces the long story of `write_stories`, which
nobody read.

As with the stories, a model drafts them in the pipeline, never in the app,
from the notice Mérimée and the Wikipedia article only, and a person reviews
them. Each draft lands in `review/anecdotes/<key>.md`, where it is read,
corrected and marked "relu"; a file already there is never overwritten. The
answers of the model are kept in `data/raw/anecdotes/answers.jsonl`, by place
and by the fingerprint of what was sent, so that a run asks only for what
changed.

By default the drafts go through the Message Batches API, paid with the API key.
With `--plan` they go through Claude Code, one place at a time, and count
against the limits of the Claude plan it is signed in to (`claude auth login`).
Each answer is kept as it comes: when the limit is reached, the run stops, and
the same command later takes up where it left off.

Run with: uv run python -m lutece_pipeline.write_anecdotes [--plan] [--keys KEY ...]
"""

import argparse
import hashlib
import json
import logging
import time
from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import anthropic
import pandas as pd
from anthropic.types.message_create_params import MessageCreateParamsNonStreaming
from anthropic.types.messages import MessageBatchIndividualResponse
from anthropic.types.messages.batch_create_params import Request

from lutece_pipeline import (
    anecdote_files,
    claude_plan,
    story_files,
    web,
    write_stories,
)
from lutece_pipeline.paths import RAW_DIR
from lutece_pipeline.tables import to_records

logger = logging.getLogger(__name__)

MODEL = "claude-opus-5-5"
# Simple writing and a fair quiz are worth more thought than a summary.
EFFORT = "high"
MAX_TOKENS = 16000
# Changed with the instructions, so that new drafts are asked for.
PROMPT_VERSION = "2026-12-21.3"
POLL_SECONDS = 30

ANECDOTES_DIR = anecdote_files.ANECDOTES_DIR
ANSWERS_JSONL = RAW_DIR / "anecdotes" / "answers.jsonl"
SOURCES = write_stories.SOURCES

QUESTIONS = 3
FEWEST_ANECDOTES = 3
MOST_ANECDOTES = 6
WRONG_ANSWERS = 2

SYSTEM = """Tu écris pour Lutèce, un jeu où l'on se promène dans Paris et où \
l'on photographie les monuments pour les collectionner. Quand un joueur capture \
un lieu, il joue un petit quiz de trois questions ; chaque réponse, bonne ou \
fausse, lui révèle une anecdote. Les anecdotes restent ensuite sur la fiche du \
lieu.

Le lecteur est n'importe quel promeneur, de 12 à 80 ans, debout devant le lieu, \
téléphone en main. Il n'y connaît rien en histoire ni en architecture. Il doit \
tout comprendre du premier coup, sans relire.

Comment écrire

- Écris comme on parle à un ami : des mots de tous les jours, des phrases \
simples et naturelles. Pas d'effets de style, pas de métaphores, pas de formules \
pour faire joli.
- Une idée par phrase, 15 mots au plus par phrase. Sujet, verbe, complément : \
pas d'inversion, pas de longue incise.
- Garde une seule histoire par anecdote et laisse tomber les détails qui ne la \
servent pas : noms secondaires, listes, chiffres en trop, précisions savantes. \
Mieux vaut un fait clair que trois faits entassés.
- Aucun mot que le grand public ne comprend pas : pas de vocabulaire \
d'architecture, d'art, de religion ou d'histoire (travée, fronton, stuc, \
satyre, théophilanthrope, Concordat, hospitalier, etc.). Dis la chose \
simplement, ou choisis une autre anecdote.
- Quand tu t'adresses au lecteur, vouvoie-le.

Exemple de phrase trop lourde : « Sous ses voûtes de plus de 33 mètres, \
Richelieu, Molière et Madame de Pompadour ont été baptisés, et Colbert, Rameau \
ou Marivaux reposent. » La même, simple : « Molière a été baptisé ici. \
Richelieu aussi. »

Les faits

Tu n'utilises que les faits des sources fournies, jamais tes propres \
connaissances : une date, un nom, un chiffre absents des sources n'apparaissent \
nulle part, ni dans les anecdotes ni dans le quiz. Quand une source rapporte une \
légende ou un fait incertain (« aurait », « selon la tradition »), garde cette \
prudence. Quand les sources se contredisent, suis la notice Mérimée. Reformule, \
sans recopier de phrases des sources.

Les anecdotes, de 4 à 6

- Une anecdote est une petite histoire qui étonne : une personne, un pari, un \
scandale, un hasard, un chiffre fou, un détail qu'on ne remarque pas. Pas un \
résumé de chantier ni une suite de dates.
- Un titre de 2 à 6 mots qui donne envie de lire, sans point final.
- Deux ou trois phrases courtes, 40 mots au plus en tout. Une date au plus, et \
seulement si elle aide à comprendre.
- Pas de « classé monument historique en », pas de liste d'architectes ou de \
propriétaires.
- Range-les dans l'ordre du temps.

Le quiz, 3 questions

- Le quiz est facile : on joue pour apprendre, pas pour être piégé. Un joueur \
qui ne connaît rien au lieu doit pouvoir trouver la bonne réponse en réfléchissant \
un peu : grâce à un indice dans la question, au bon sens, au nom du lieu ou à ce \
qu'il a sous les yeux. Il doit la trouver au moins deux fois sur trois.
- Chaque question porte sur une anecdote différente, que le joueur lit après \
avoir répondu.
- Pose la question avec les mots exacts, sans image ni devinette : « Quel \
animal géant décorait le jardin ? », jamais « Quel géant trônait dans le \
jardin ? ». 20 mots au plus ; elle peut commencer par une courte phrase qui \
donne l'indice.
- Une bonne réponse, que l'anecdote confirme, et deux fausses réponses que les \
sources excluent. Les fausses réponses sont nettement moins probables pour qui \
réfléchit, sans être absurdes ni ridicules.
- Des réponses de 6 mots au plus, de même forme et de même longueur.
- Pas de question sur une date précise, un nom propre peu connu ou un chiffre \
exact.
- La question aide sans souffler : ni elle ni l'accroche ne contiennent la \
réponse (« Le curé Cochin a fondé un hôpital. Comment s'appelle-t-il ? » ne se \
joue pas).

Exemple, pour une église voisine des Halles : anecdote « Né de la marée » : « Au \
XIIIe siècle, un riche Parisien aurait payé la première chapelle. En échange, il \
touchait une petite pièce sur chaque panier de poisson vendu aux Halles, juste à \
côté. » Sa question : « L'église est à côté des Halles, l'ancien grand marché. \
Avec quel argent a-t-on payé sa première chapelle ? » Bonne réponse : « Une \
taxe sur le poisson vendu ». Fausses réponses : « Un impôt sur les mariages », \
« L'argent d'une loterie royale ».

L'accroche

Une phrase simple de 12 mots au plus, montrée sous le nom du lieu au moment de \
la capture : ce qui rend ce lieu unique.

- anecdote, dans le quiz : le numéro de l'anecdote que la question révèle, en \
comptant à partir de 1.
- sources_used : les identifiants des sources dont viennent les faits.
- enough : false quand les sources ne donnent pas au moins 3 vraies anecdotes et \
3 questions fidèles ; tout le reste reste alors vide."""

ANSWER_SCHEMA = {
    "type": "object",
    "properties": {
        "enough": {"type": "boolean"},
        "tagline": {"type": "string"},
        "anecdotes": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "text": {"type": "string"},
                },
                "required": ["title", "text"],
                "additionalProperties": False,
            },
        },
        "quiz": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "anecdote": {"type": "integer"},
                    "question": {"type": "string"},
                    "answer": {"type": "string"},
                    "wrong_answers": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["anecdote", "question", "answer", "wrong_answers"],
                "additionalProperties": False,
            },
        },
        "sources_used": {
            "type": "array",
            "items": {"type": "string", "enum": list(SOURCES)},
        },
    },
    "required": ["enough", "tagline", "anecdotes", "quiz", "sources_used"],
    "additionalProperties": False,
}

type Record = Mapping[str, Any]


def fingerprint(message: str) -> str:
    """What makes a draft: the model, the instructions and the sources."""
    content = json.dumps(
        [MODEL, EFFORT, PROMPT_VERSION, SYSTEM, message], ensure_ascii=False
    )
    return hashlib.sha256(content.encode("utf-8")).hexdigest()[:16]


def request_params(message: str) -> MessageCreateParamsNonStreaming:
    return MessageCreateParamsNonStreaming(
        model=MODEL,
        max_tokens=MAX_TOKENS,
        system=SYSTEM,
        output_config={
            "effort": EFFORT,
            "format": {"type": "json_schema", "schema": ANSWER_SCHEMA},
        },
        messages=[{"role": "user", "content": message}],
    )


def problems(found: Record) -> list[str]:
    """What the schema cannot check in a draft: counts and the links between parts."""
    if not found["enough"]:
        return []
    found_problems = []
    count = len(found["anecdotes"])
    if not FEWEST_ANECDOTES <= count <= MOST_ANECDOTES:
        found_problems.append(
            f"{count} anecdotes, not {FEWEST_ANECDOTES} to {MOST_ANECDOTES}"
        )
    if len(found["quiz"]) != QUESTIONS:
        found_problems.append(f"{len(found['quiz'])} questions, not {QUESTIONS}")
    revealed = [question["anecdote"] for question in found["quiz"]]
    if any(not 1 <= number <= count for number in revealed):
        found_problems.append(f"a question reveals no anecdote: {revealed}")
    if len(set(revealed)) != len(revealed):
        found_problems.append(f"two questions reveal the same anecdote: {revealed}")
    for question in found["quiz"]:
        if len(question["wrong_answers"]) != WRONG_ANSWERS:
            found_problems.append(
                f"{len(question['wrong_answers'])} wrong answers to "
                f"{question['question']!r}, not {WRONG_ANSWERS}"
            )
    if not found["tagline"].strip():
        found_problems.append("no tagline")
    return found_problems


def read_result(
    result: MessageBatchIndividualResponse, fingerprints: Mapping[str, str]
) -> dict[str, Any]:
    """One result of a batch, as a line of the answers kept."""
    key = result.custom_id
    line: dict[str, Any] = {
        "key": key,
        "fingerprint": fingerprints[key],
        "model": MODEL,
        "drafted_at": datetime.now(UTC).date().isoformat(),
        "outcome": result.result.type,
    }
    if result.result.type != "succeeded":
        line["error"] = str(getattr(result.result, "error", ""))
        return line
    message = result.result.message
    line["stop_reason"] = message.stop_reason
    line["usage"] = {
        "input_tokens": message.usage.input_tokens,
        "output_tokens": message.usage.output_tokens,
    }
    text = next((block.text for block in message.content if block.type == "text"), None)
    if message.stop_reason == "end_turn" and text:
        line["draft"] = json.loads(text)
    return line


def draft(
    client: anthropic.Anthropic,
    messages: Mapping[str, str],
    answers_path: Path,
    *,
    pause: web.Pause = time.sleep,
) -> list[dict[str, Any]]:
    """Send the messages as one batch, wait for it, and keep every answer."""
    fingerprints = {key: fingerprint(message) for key, message in messages.items()}
    batch = client.messages.batches.create(
        requests=[
            Request(custom_id=key, params=request_params(message))
            for key, message in messages.items()
        ]
    )
    logger.info("Batch %s: %d drafts asked", batch.id, len(messages))
    while batch.processing_status != "ended":
        pause(POLL_SECONDS)
        batch = client.messages.batches.retrieve(batch.id)
        logger.info(
            "  %s: %d processing, %d done",
            batch.processing_status,
            batch.request_counts.processing,
            batch.request_counts.succeeded + batch.request_counts.errored,
        )
    lines = [
        read_result(result, fingerprints)
        for result in client.messages.batches.results(batch.id)
    ]
    answers_path.parent.mkdir(parents=True, exist_ok=True)
    with answers_path.open("a", encoding="utf-8") as file:
        for line in lines:
            file.write(json.dumps(line, ensure_ascii=False) + "\n")
    return lines


def draft_on_plan(
    messages: Mapping[str, str],
    answers_path: Path,
    *,
    ask: claude_plan.Ask | None = None,
    workers: int = claude_plan.WORKERS,
) -> list[dict[str, Any]]:
    """Ask the drafts one by one, keeping each as it comes, until the limit."""
    if ask is None:
        ask = claude_plan.asker(
            model=MODEL, effort=EFFORT, system=SYSTEM, schema=ANSWER_SCHEMA
        )
    lines: list[dict[str, Any]] = []

    def keep(key: str, answer: claude_plan.Answer) -> None:
        line = {
            "key": key,
            "fingerprint": fingerprint(messages[key]),
            "model": MODEL,
            "drafted_at": datetime.now(UTC).date().isoformat(),
            "outcome": "succeeded",
            "usage": claude_plan.usage_of(answer),
            "draft": answer["structured_output"],
        }
        with answers_path.open("a", encoding="utf-8") as file:
            file.write(json.dumps(line, ensure_ascii=False) + "\n")
        lines.append(line)

    answers_path.parent.mkdir(parents=True, exist_ok=True)
    claude_plan.ask_all(messages, ask, keep, workers=workers)
    return lines


def render_anecdotes(place: Record, answer: Record, article: Record | None) -> str:
    """The review file of a place: what the model wrote, to read and correct."""
    found = answer["draft"]
    used = [source for source in SOURCES if source in found["sources_used"]]
    enough = found["enough"]
    fields = {
        "cle": place["key"],
        "lieu": place["title"],
        "statut": story_files.TO_REVIEW if enough else story_files.TO_ENRICH,
        "sources": ", ".join(used),
    }
    if "wikipedia" in used and article is not None:
        fields["wikipedia"] = str(article["page_title"])
        fields["revision"] = str(article["revision"])
    fields["redaction"] = f"{answer['model']}, {answer['drafted_at']}"
    questions = {
        question["anecdote"]: anecdote_files.Question(
            question["question"].strip(),
            question["answer"].strip(),
            [wrong.strip() for wrong in question["wrong_answers"]],
        )
        for question in found["quiz"]
    }
    page = anecdote_files.Page(
        fields,
        found["tagline"].strip(),
        [
            anecdote_files.Anecdote(
                told["title"].strip(), told["text"].strip(), questions.get(number)
            )
            for number, told in enumerate(found["anecdotes"], start=1)
        ],
        [f"{anecdote_files.DOUBT}{problem}" for problem in problems(found)],
    )
    return anecdote_files.render_page(page)


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Draft the anecdotes and the quiz of each place."
    )
    parser.add_argument("--keys", nargs="+", help="draft only these places")
    parser.add_argument(
        "--plan",
        action="store_true",
        help="draft on the Claude plan Claude Code is signed in to, not the API key",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="count what would be sent, without asking the model",
    )
    parser.add_argument(
        "--write-only",
        action="store_true",
        help="write the missing review files from the answers kept, without asking",
    )
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)

    places = write_stories.read_places(write_stories.BUNDLE_DB)
    notices = {
        row["merimee_id"]: row
        for row in to_records(
            pd.read_parquet(
                write_stories.MERIMEE_PARQUET,
                columns=["merimee_id", "history_raw", "description_raw"],
            )
        )
    }
    articles = {
        row["title"]: row
        for row in to_records(pd.read_parquet(write_stories.ARTICLES_PARQUET))
    }
    if args.keys:
        places = [place for place in places if place["key"] in set(args.keys)]

    ANECDOTES_DIR.mkdir(parents=True, exist_ok=True)
    answers = write_stories.read_answers(ANSWERS_JSONL)
    messages, ready = {}, {}
    for place in places:
        if (ANECDOTES_DIR / story_files.file_name(place["key"])).exists():
            continue
        article = articles.get(place["wikipedia"])
        sources = write_stories.build_sources(
            place, notices.get(place["merimee_id"]), article
        )
        message = write_stories.build_message(place, sources)
        kept = answers.get((place["key"], fingerprint(message)))
        if kept is not None and "draft" in kept:
            ready[place["key"]] = kept
        else:
            messages[place["key"]] = message

    characters = sum(len(message) for message in messages.values()) + len(SYSTEM) * len(
        messages
    )
    logger.info(
        "%d places to draft (about %d input tokens), %d answers kept to write",
        len(messages),
        characters // 3,
        len(ready),
    )
    if messages and not (args.dry_run or args.write_only):
        lines = (
            draft_on_plan(messages, ANSWERS_JSONL)
            if args.plan
            else draft(anthropic.Anthropic(), messages, ANSWERS_JSONL)
        )
        for line in lines:
            if "draft" in line:
                ready[line["key"]] = line
            else:
                logger.warning(
                    "  no draft for %s: %s",
                    line["key"],
                    line.get("error") or line.get("stop_reason"),
                )

    by_key = {place["key"]: place for place in places}
    for key, answer in sorted(ready.items()):
        place = by_key[key]
        for problem in problems(answer["draft"]):
            logger.warning("  %s: %s", key, problem)
        text = render_anecdotes(place, answer, articles.get(place["wikipedia"]))
        (ANECDOTES_DIR / story_files.file_name(key)).write_text(text, encoding="utf-8")
    logger.info("Wrote %d review files to %s", len(ready), ANECDOTES_DIR)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
