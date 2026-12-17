"""Choose the photo each place will be drawn from, and gather them to draw.

The drawings of the places (`drawings`) are made with Gemini from a photo of
Commons, and the first photo that the app shows is not always the one to draw
from: works, a distant view, a crowd. This step serves a page on this
computer that shows, for each place not drawn yet, the photos that the
Commons step kept for it, the first one chosen. A click chooses another, a
link brings one found on Commons, a button sets the place aside; each choice
goes to review/drawing_photos.csv at once, which only lists the places whose
first photo was not the one.

With --export, the step then downloads the photo chosen for each place into
data/raw/drawings/a-dessiner/, named after the number of the place in the
collection, with the prompt to give Gemini and the credits of the photos.

Run with: uv run python -m lutece_pipeline.drawing_photos
    then: uv run python -m lutece_pipeline.drawing_photos --export
"""

import argparse
import csv
import io
import json
import logging
import re
import sqlite3
import threading
import time
import unicodedata
import webbrowser
from collections.abc import Iterable, Mapping, Sequence
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, NamedTuple
from urllib.parse import unquote

import httpx
import pandas as pd
from PIL import Image

from lutece_pipeline import drawings, ingest_commons, landmark_places, web
from lutece_pipeline.paths import PIPELINE_ROOT, REVIEW_DIR
from lutece_pipeline.tables import to_records
from lutece_pipeline.web import Pause

logger = logging.getLogger(__name__)

# The bundle of the app (`export_bundle.BUNDLE_DB`, read here without
# importing that step, which brings the image model along).
BUNDLE_DB = PIPELINE_ROOT.parent / "apps" / "mobile" / "assets" / "data" / "lutece.db"
FILES_PARQUET = ingest_commons.FILES_PARQUET
PLACE_FILES_PARQUET = landmark_places.FILES_PARQUET
CHOICES_CSV = REVIEW_DIR / "drawing_photos.csv"
PROMPT_TXT = REVIEW_DIR / "drawing_prompt.txt"
EXPORT_FOLDER = drawings.SOURCE_FOLDER / "a-dessiner"
LIST_CSV = "liste.csv"
LIST_COLUMNS = (
    "fichier",
    "numero",
    "lieu",
    "cle",
    "photo",
    "page",
    "auteur",
    "licence",
)
PAGE_HTML = Path(__file__).with_suffix(".html")

PORT = 8765
# What the review says of a place for which no photo will do.
SET_ASIDE = "aucune"
# The photos offered for a place, the best first: enough to find a good one,
# few enough for the page to stay light.
MAX_CANDIDATES = 48
# Gemini draws from a photo this wide, or the original when it is narrower.
EXPORT_WIDTH = 1920
JPEG_QUALITY = 92
# Commons asks for one request at a time and no haste.
PAUSE_SECONDS = 1.0
USER_AGENT = "LutecePipeline/0.1"

THUMBNAIL_WIDTH = re.compile(r"/\d+px-")
FILE_LINK = re.compile(r"(?:File|Fichier|Image):([^#?|/]+)", re.IGNORECASE)
UPLOAD_LINK = re.compile(
    r"upload\.wikimedia\.org/wikipedia/commons/(?:thumb/)?[0-9a-f]/[0-9a-f]{2}/([^/?#]+)"
)
# Sorted as the app sorts the names of the places (`localeCompare` in
# French): accents and case aside, a space before a hyphen, a hyphen before
# any other sign, and signs before letters.
SIGN_ORDER = {" ": "0", "-": "1"}
LIGATURES = str.maketrans({"œ": "oe", "Œ": "Oe", "æ": "ae", "Æ": "Ae"})

type Record = Mapping[str, Any]


class Candidate(NamedTuple):
    # The title of the file on Commons, "File:…".
    title: str
    # A thumbnail at the width the app shows, or the original if narrower.
    thumb_url: str
    author: str | None


class Place(NamedTuple):
    # The Mérimée reference of a monument, or the Wikidata item of a place.
    key: str
    id: str
    # Its number in the collection of the app (« N° 007 »).
    number: int
    name: str
    arrondissement: int | None
    candidates: tuple[Candidate, ...]

    @property
    def default(self) -> str | None:
        """The photo the place is drawn from unless the review says otherwise."""
        return self.candidates[0].title if self.candidates else None


class FileInfo(NamedTuple):
    title: str
    page_url: str
    image_url: str
    mime: str
    author: str | None
    licence: str | None


def plain(text: str) -> str:
    """The text without accents, ligatures nor case."""
    decomposed = unicodedata.normalize("NFD", text.translate(LIGATURES))
    return "".join(c for c in decomposed if not unicodedata.combining(c)).casefold()


def name_order(name: str) -> tuple[str, str]:
    """Where a name goes among the others, as the app sorts them."""
    letters = "".join(
        f"1{c}" if c.isalnum() else f"0{SIGN_ORDER.get(c, '2')}" for c in plain(name)
    )
    return letters, name


def slug(name: str) -> str:
    """« Église Saint-Eustache » → « eglise-saint-eustache »."""
    return re.sub(r"[^a-z0-9]+", "-", plain(name)).strip("-")


def file_name(place: Place) -> str:
    """The name of the photo of a place in the folder to draw from."""
    return f"{place.number:03d}-{slug(place.name)}.jpg"


def title_of(page_url: str) -> str:
    """The title of a file from the address of its page."""
    return unquote(page_url.rsplit("/wiki/", 1)[-1]).replace("_", " ")


def candidate_order(file: Record) -> tuple[int, float, str]:
    """The photos that the Commons step selected first, by rank, then the newest."""
    if file["selected"]:
        return 0, float(file["rank"]), file["title"]
    return 1, -float(file["year"] or 0), file["title"]


def gather_candidates(
    app_photos: Sequence[Record], files: Sequence[Record]
) -> tuple[Candidate, ...]:
    """The photos of a place: those of the app first, then the others kept."""
    found: dict[str, Candidate] = {}
    for photo in app_photos:
        title = title_of(photo["page_url"])
        found.setdefault(title, Candidate(title, photo["thumb_url"], photo["author"]))
    kept = [file for file in files if file["reject_reason"] is None]
    for file in sorted(kept, key=candidate_order):
        author = ingest_commons.credit_name(file["author"]) or file["uploader"]
        found.setdefault(
            file["title"], Candidate(file["title"], file["thumb_url"], author)
        )
    return tuple(found.values())[:MAX_CANDIDATES]


def read_places(database: Path, files: Iterable[Record]) -> list[Place]:
    """The places of the app, numbered as in its collection, with their photos."""
    with sqlite3.connect(database) as connection:
        connection.row_factory = sqlite3.Row
        places = connection.execute(
            "select id, coalesce(merimee_id, wikidata_qid) as key, title, arrondissement"
            " from monuments"
        ).fetchall()
        photos = connection.execute(
            "select monument_id, page_url, thumb_url, author from photos"
            " order by monument_id, rank"
        ).fetchall()
    app_photos: dict[str, list[Record]] = {}
    for photo in photos:
        app_photos.setdefault(photo["monument_id"], []).append(dict(photo))
    by_key: dict[str, list[Record]] = {}
    for file in files:
        by_key.setdefault(file["merimee_id"], []).append(file)
    ordered = sorted(
        places,
        key=lambda place: (
            place["arrondissement"] is None,
            place["arrondissement"] or 0,
            name_order(place["title"]),
        ),
    )
    return [
        Place(
            key=place["key"],
            id=place["id"],
            number=number,
            name=place["title"],
            arrondissement=place["arrondissement"],
            candidates=gather_candidates(
                app_photos.get(place["id"], []), by_key.get(place["key"], [])
            ),
        )
        for number, place in enumerate(ordered, start=1)
    ]


def read_choices(path: Path) -> dict[str, str]:
    """The photo chosen for each place whose first one was not the one."""
    if not path.exists():
        return {}
    choices: dict[str, str] = {}
    with path.open(newline="", encoding="utf-8") as file:
        for line_number, row in enumerate(csv.DictReader(file), start=2):
            where = f"{path.name} line {line_number}"
            key, photo = row["key"].strip(), row["photo"].strip()
            if not (
                drawings.MERIMEE_KEY.match(key) or drawings.WIKIDATA_KEY.match(key)
            ):
                raise ValueError(f"{where}: {key!r} is neither a notice nor an item")
            if key in choices:
                raise ValueError(f"{where}: {key} is chosen twice")
            if photo != SET_ASIDE and not photo.startswith("File:"):
                raise ValueError(f"{where}: {photo!r} is not a file of Commons")
            choices[key] = photo
    return choices


def write_choices(
    path: Path, choices: Mapping[str, str], places: Sequence[Place]
) -> None:
    """Write the choices in the order of the collection."""
    names = {place.key: place.name for place in places}
    numbers = {place.key: place.number for place in places}
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow(["key", "name", "photo"])
    for key in sorted(choices, key=lambda key: numbers.get(key, 0)):
        writer.writerow([key, names.get(key, ""), choices[key]])
    # Written aside then renamed: a page closed mid-write leaves no half review.
    partial = path.with_suffix(".part")
    partial.write_text(buffer.getvalue(), encoding="utf-8")
    partial.replace(path)


def choose(choices: dict[str, str], place: Place, photo: str | None) -> None:
    """Record a choice; the first photo of a place needs none."""
    if photo is None or photo == place.default:
        choices.pop(place.key, None)
    else:
        choices[place.key] = photo


def chosen_photo(place: Place, choices: Mapping[str, str]) -> str | None:
    """The photo to draw a place from, if any will do."""
    photo = choices.get(place.key, place.default)
    return None if photo == SET_ASIDE else photo


def read_link(link: str) -> str | None:
    """The title of the file of Commons that a pasted link or name points to."""
    text = unquote(link.strip()).replace("_", " ")
    found = FILE_LINK.search(text) or UPLOAD_LINK.search(text)
    if found is None:
        return None
    name = found.group(1).strip()
    return f"File:{name[:1].upper()}{name[1:]}" if name else None


def sized(thumb_url: str, width: int) -> str:
    """The same thumbnail at another width that Commons keeps ready."""
    return THUMBNAIL_WIDTH.sub(f"/{width}px-", thumb_url.split("?", 1)[0], count=1)


def make_client(transport: httpx.BaseTransport | None = None) -> httpx.Client:
    # A generic name: no contact of the person goes out with these requests.
    return httpx.Client(
        transport=transport,
        headers={"User-Agent": USER_AGENT},
        timeout=120.0,
        follow_redirects=True,
    )


def describe_files(
    client: httpx.Client, titles: Sequence[str], *, pause: Pause = time.sleep
) -> dict[str, FileInfo]:
    """What Commons says of these files today, by the title they were asked by."""
    found: dict[str, FileInfo] = {}
    for start in range(0, len(titles), ingest_commons.TITLES_PER_REQUEST):
        batch = titles[start : start + ingest_commons.TITLES_PER_REQUEST]
        params = {
            **ingest_commons.FILE_PARAMS,
            "iiurlwidth": str(EXPORT_WIDTH),
            "titles": "|".join(batch),
        }
        answer = ingest_commons.call_api(client, params, pause=pause)
        query = answer.get("query", {})
        asked = {title: title for title in batch}
        for change in query.get("normalized", []):
            asked[change["to"]] = change["from"]
        for page in query.get("pages", []):
            record = ingest_commons.file_record(page)
            if record is None:
                continue
            photo = ingest_commons.describe(record)
            info = page["imageinfo"][0]
            found[asked.get(photo.title, photo.title)] = FileInfo(
                title=photo.title,
                page_url=photo.page_url,
                image_url=info.get("thumburl") or info["url"],
                mime=photo.mime or "",
                author=ingest_commons.credit_name(photo.author) or photo.uploader,
                licence=photo.licence,
            )
        pause(PAUSE_SECONDS)
    return found


# The page


def page_data(
    places: Sequence[Place], choices: Mapping[str, str], drawn: frozenset[str]
) -> list[dict[str, Any]]:
    """What the page shows: the places not drawn yet, their photos and choice."""
    return [
        {
            "key": place.key,
            "number": place.number,
            "name": place.name,
            "arrondissement": place.arrondissement,
            "photos": [
                {
                    "title": c.title,
                    "url": c.thumb_url.split("?", 1)[0],
                    "author": c.author,
                }
                for c in place.candidates
            ],
            "choice": choices.get(place.key, place.default),
        }
        for place in places
        if place.key not in drawn
    ]


def render_page(data: Sequence[Mapping[str, Any]]) -> bytes:
    # The JSON sits in a script element: "</" must not close it.
    payload = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    page = PAGE_HTML.read_text(encoding="utf-8").replace("/*DATA*/[]", payload)
    return page.encode("utf-8")


class Review:
    """The choices being made on the page, kept in step with the review file."""

    def __init__(
        self, places: Sequence[Place], path: Path, drawn: frozenset[str]
    ) -> None:
        self.places = {place.key: place for place in places}
        self.ordered = list(places)
        self.path = path
        self.drawn = drawn
        self.choices = read_choices(path)
        self.lock = threading.Lock()

    def page(self) -> bytes:
        with self.lock:
            return render_page(page_data(self.ordered, self.choices, self.drawn))

    def choose(self, key: str, photo: str | None) -> str | None:
        place = self.places[key]
        with self.lock:
            choose(self.choices, place, photo)
            write_choices(self.path, self.choices, self.ordered)
            return self.choices.get(key, place.default)

    def paste(self, client: httpx.Client, key: str, link: str) -> dict[str, Any]:
        title = read_link(link)
        if title is None:
            return {"error": "Ce lien ne mène pas à un fichier de Commons."}
        info = describe_files(client, [title], pause=lambda _: None).get(title)
        if info is None:
            return {"error": f"{title} n’est pas sur Commons."}
        if not info.mime.startswith("image/"):
            return {"error": f"{info.title} n’est pas une image."}
        self.choose(key, info.title)
        url = sized(info.image_url, 960)
        return {"photo": {"title": info.title, "url": url, "author": info.author}}


def make_handler(review: Review, client: httpx.Client) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            if self.path != "/":
                self.send_error(HTTPStatus.NOT_FOUND)
                return
            self.answer(review.page(), "text/html; charset=utf-8")

        def do_POST(self) -> None:
            length = int(self.headers.get("content-length", 0))
            body = json.loads(self.rfile.read(length) or b"{}")
            key = body.get("key")
            if key not in review.places:
                self.send_error(HTTPStatus.BAD_REQUEST, "unknown place")
                return
            if self.path == "/choice":
                photo = body.get("photo")
                if not (
                    photo is None
                    or photo == SET_ASIDE
                    or str(photo).startswith("File:")
                ):
                    self.send_error(HTTPStatus.BAD_REQUEST, "not a file of Commons")
                    return
                result: dict[str, Any] = {"choice": review.choose(key, photo)}
            elif self.path == "/paste":
                result = review.paste(client, key, str(body.get("link", "")))
            else:
                self.send_error(HTTPStatus.NOT_FOUND)
                return
            self.answer(json.dumps(result).encode("utf-8"), "application/json")

        def answer(self, content: bytes, kind: str) -> None:
            self.send_response(HTTPStatus.OK)
            self.send_header("content-type", kind)
            self.send_header("content-length", str(len(content)))
            self.end_headers()
            self.wfile.write(content)

        def log_message(self, format: str, *args: object) -> None:
            logger.debug(format, *args)

    return Handler


# The folder to draw from


class Wanted(NamedTuple):
    place: Place
    photo: str
    file: str


def plan_export(
    places: Sequence[Place], choices: Mapping[str, str], drawn: frozenset[str]
) -> tuple[list[Wanted], list[Place], list[Place]]:
    """The photos to draw from; the places set aside; those without a photo."""
    wanted, set_aside, without = [], [], []
    for place in places:
        if place.key in drawn:
            continue
        photo = chosen_photo(place, choices)
        if choices.get(place.key) == SET_ASIDE:
            set_aside.append(place)
        elif photo is None:
            without.append(place)
        else:
            wanted.append(Wanted(place, photo, file_name(place)))
    return wanted, set_aside, without


def read_list(folder: Path) -> dict[str, str]:
    """Which photo each file of the folder was downloaded from, by a previous run."""
    path = folder / LIST_CSV
    if not path.exists():
        return {}
    with path.open(newline="", encoding="utf-8") as file:
        return {row["fichier"]: row["photo"] for row in csv.DictReader(file)}


def as_jpeg(content: bytes, mime: str) -> bytes:
    """Gemini takes any image, but one kind is simpler to look through."""
    if mime.startswith("image/jpeg"):
        return content
    with Image.open(io.BytesIO(content)) as image:
        buffer = io.BytesIO()
        image.convert("RGB").save(buffer, "JPEG", quality=JPEG_QUALITY)
        return buffer.getvalue()


def export_photos(
    client: httpx.Client,
    wanted: Sequence[Wanted],
    folder: Path,
    prompt: str,
    *,
    pause: Pause = time.sleep,
) -> dict[str, int]:
    """Download the photos to draw from, list them with their credits, and count."""
    folder.mkdir(parents=True, exist_ok=True)
    before = read_list(folder)
    infos = describe_files(client, [want.photo for want in wanted], pause=pause)
    counts = {"already_there": 0, "downloaded": 0, "gone": 0, "removed": 0}
    rows = []
    for want in wanted:
        info = infos.get(want.photo)
        if info is None:
            logger.warning(
                "%s: %s is no longer on Commons", want.place.name, want.photo
            )
            counts["gone"] += 1
            continue
        destination = folder / want.file
        if destination.exists() and before.get(want.file) == want.photo:
            counts["already_there"] += 1
        else:
            response = web.get(client, info.image_url, pause=pause)
            pause(PAUSE_SECONDS)
            kind = response.headers.get("content-type", "")
            if not kind.startswith("image/"):
                raise RuntimeError(
                    f"{info.image_url} did not answer with an image: {kind!r}"
                )
            partial = destination.with_suffix(".part")
            partial.write_bytes(as_jpeg(response.content, kind))
            partial.replace(destination)
            counts["downloaded"] += 1
            if counts["downloaded"] % 50 == 0:
                logger.info("Downloaded %d photos", counts["downloaded"])
        rows.append(
            {
                "fichier": want.file,
                "numero": want.place.number,
                "lieu": want.place.name,
                "cle": want.place.key,
                "photo": want.photo,
                "page": info.page_url,
                "auteur": info.author or "",
                "licence": info.licence or "",
            }
        )
    # A photo of a previous run that no place wants any more (drawn since,
    # set aside, or renumbered) leaves the folder.
    kept = {row["fichier"] for row in rows}
    for stale in sorted(set(before) - kept):
        (folder / stale).unlink(missing_ok=True)
        counts["removed"] += 1
    pd.DataFrame(rows, columns=list(LIST_COLUMNS)).to_csv(
        folder / LIST_CSV, index=False
    )
    (folder / "prompt.txt").write_text(prompt, encoding="utf-8")
    return counts


def load(drawn_csv: Path = drawings.DRAWINGS_CSV) -> tuple[list[Place], frozenset[str]]:
    files = [
        *to_records(pd.read_parquet(FILES_PARQUET)),
        *to_records(pd.read_parquet(PLACE_FILES_PARQUET)),
    ]
    places = read_places(BUNDLE_DB, files)
    drawn = frozenset(drawing.key for drawing in drawings.read_drawings(drawn_csv))
    return places, drawn


def serve(
    places: Sequence[Place], drawn: frozenset[str], port: int, *, open_page: bool
) -> None:
    review = Review(places, CHOICES_CSV, drawn)
    with make_client() as client:
        server = ThreadingHTTPServer(("127.0.0.1", port), make_handler(review, client))
        address = f"http://localhost:{port}/"
        logger.info("The page is at %s (Ctrl-C to stop)", address)
        if open_page:
            webbrowser.open(address)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            logger.info("Stopped; the choices are in %s", CHOICES_CSV.name)
        finally:
            server.server_close()


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Choose the photo each place will be drawn from, and gather them to draw."
    )
    parser.add_argument(
        "--export",
        action="store_true",
        help="download the chosen photos into the folder to draw from",
    )
    parser.add_argument("--port", type=int, default=PORT)
    parser.add_argument(
        "--no-browser", action="store_true", help="serve the page without opening it"
    )
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)

    places, drawn = load()
    if not args.export:
        serve(places, drawn, args.port, open_page=not args.no_browser)
        return 0

    wanted, set_aside, without = plan_export(places, read_choices(CHOICES_CSV), drawn)
    with make_client() as client:
        counts = export_photos(
            client, wanted, EXPORT_FOLDER, PROMPT_TXT.read_text(encoding="utf-8")
        )
    for label, count in counts.items():
        logger.info("  %-14s %4d", label, count)
    logger.info(
        "%d photos to draw in %s; %d places drawn already, %d set aside, %d without a photo",
        len(wanted) - counts["gone"],
        EXPORT_FOLDER,
        len(drawn),
        len(set_aside),
        len(without),
    )
    for place in without:
        logger.info("  no photo: N° %03d %s", place.number, place.name)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
