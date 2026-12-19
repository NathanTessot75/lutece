"""Help draw the places one after the other with Gemini, by hand.

The Gemini app is not driven from this computer: it is used by hand. All
around it can be done for the person drawing, though: this step puts
the photo of the next place alone in a folder kept open in the Finder, to be
dragged into Gemini, and the prompt in the clipboard. It then watches the
downloads: the drawing Gemini gives is named after the number of the place,
moved into data/raw/drawings/dessins/, and the next place comes. What is left
to do by hand is to drag the photo, paste, send and download.

The places come in the order of the collection, from the folder that
`drawing_photos --export` gathered, and those already drawn are skipped:
a session can stop at any time and the next one picks up where it was.

Run with: uv run python -m lutece_pipeline.drawing_session
"""

import argparse
import csv
import os
import re
import select
import shutil
import subprocess
import sys
from collections.abc import Callable, Sequence
from pathlib import Path
from typing import NamedTuple

from lutece_pipeline import drawing_photos, drawings

PHOTOS_FOLDER = drawing_photos.EXPORT_FOLDER
DRAWINGS_FOLDER = drawings.SOURCE_FOLDER / "dessins"
CURRENT_FOLDER = drawings.SOURCE_FOLDER / "en-cours"
DOWNLOADS = Path.home() / "Downloads"
GEMINI_URL = "https://gemini.google.com/app"

# How Gemini names what one downloads from it.
GEMINI_FILE = re.compile(
    r"^Gemini_Generated_Image_.*\.(png|jpe?g|webp)$", re.IGNORECASE
)
DRAWING_FILE = re.compile(r"^(\d{3})\.(png|jpe?g|webp)$", re.IGNORECASE)
POLL_SECONDS = 1.0

HELP = """\
À chaque lieu : nouvelle discussion dans Gemini, glissez la photo depuis la
fenêtre « en-cours », Cmd-V pour le prompt, Entrée, puis téléchargez le dessin.
Le dessin est rangé tout seul et le lieu suivant arrive.

Dans ce terminal (puis Entrée) :  p  passer ce lieu   r  refaire le dernier dessin   q  arrêter
"""


class Turn(NamedTuple):
    number: int
    name: str
    photo: Path


def read_turns(folder: Path) -> list[Turn]:
    """The places to draw, in the order of the collection, with their photo."""
    with (folder / drawing_photos.LIST_CSV).open(newline="", encoding="utf-8") as file:
        rows = list(csv.DictReader(file))
    turns = [
        Turn(int(row["numero"]), row["lieu"], folder / row["fichier"]) for row in rows
    ]
    return sorted(turns)


def drawn_numbers(folder: Path) -> set[int]:
    """The numbers of the places whose drawing is in the folder."""
    if not folder.exists():
        return set()
    found = (DRAWING_FILE.match(path.name) for path in folder.iterdir())
    return {int(match.group(1)) for match in found if match}


def gemini_files(folder: Path) -> set[str]:
    """The drawings of Gemini in the downloads. A file being downloaded has
    another name (.crdownload, .download) until it is whole."""
    if not folder.exists():
        return set()
    return {path.name for path in folder.iterdir() if GEMINI_FILE.match(path.name)}


def file_drawing(download: Path, number: int, folder: Path) -> Path:
    """Move a drawing into the folder under the number of its place, in place
    of an earlier drawing of that place."""
    folder.mkdir(parents=True, exist_ok=True)
    for earlier in folder.glob(f"{number:03d}.*"):
        if DRAWING_FILE.match(earlier.name):
            earlier.unlink()
    destination = folder / f"{number:03d}{download.suffix.lower()}"
    shutil.move(download, destination)
    return destination


def stage(turn: Turn, folder: Path) -> Path:
    """Leave the photo of the place alone in the folder that the Finder shows."""
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.iterdir():
        if old.is_file():
            old.unlink()
    staged = folder / turn.photo.name
    shutil.copy2(turn.photo, staged)
    return staged


class Session:
    """The places left to draw, the one on screen, and what has been done."""

    def __init__(
        self,
        turns: Sequence[Turn],
        drawings_folder: Path,
        show: Callable[[Turn, int, int], None],
    ) -> None:
        done = drawn_numbers(drawings_folder)
        self.queue = [turn for turn in turns if turn.number not in done]
        self.numbers = {turn.number for turn in turns}
        self.total = len(turns)
        self.drawings_folder = drawings_folder
        self.show = show
        self.position = 0
        self.last: Turn | None = None
        self.redoing = False
        self.drawn = 0

    @property
    def current(self) -> Turn | None:
        return self.queue[self.position] if self.position < len(self.queue) else None

    def start(self) -> None:
        if self.current is not None:
            self.present()

    def present(self) -> None:
        turn = self.current
        if turn is not None:
            self.show(turn, self.done(), self.total)

    def done(self) -> int:
        """How many places of the list have their drawing."""
        return len(drawn_numbers(self.drawings_folder) & self.numbers)

    def receive(self, download: Path) -> tuple[Turn, Path] | None:
        """File a drawing that Gemini gave; then comes the next place, unless
        the drawing redoes the last one. The caller presents it."""
        turn = self.last if self.redoing else self.current
        if turn is None:
            return None
        filed = file_drawing(download, turn.number, self.drawings_folder)
        if self.redoing:
            self.redoing = False
        else:
            self.drawn += 1
            self.last = turn
            self.position += 1
        return turn, filed

    def skip(self) -> Turn | None:
        """Leave this place for another session; the caller presents the next."""
        turn = self.current
        if turn is not None:
            self.position += 1
        return turn

    def redo(self) -> Turn | None:
        """The next drawing downloaded replaces the last one filed."""
        if self.last is not None:
            self.redoing = True
        return self.last


# What the session does on this computer


def copy_to_clipboard(text: str) -> None:
    subprocess.run(
        ["pbcopy"],
        input=text.encode("utf-8"),
        check=True,
        env={**os.environ, "LANG": "en_US.UTF-8"},
    )


def notify(text: str) -> None:
    script = [
        "-e",
        "on run argv",
        "-e",
        'display notification (item 1 of argv) with title "Lutèce"',
    ]
    subprocess.run(["osascript", *script, "-e", "end run", text], check=False)


def make_show(prompt: str, current_folder: Path) -> Callable[[Turn, int, int], None]:
    def show(turn: Turn, done: int, total: int) -> None:
        stage(turn, current_folder)
        # Again at each place, in case something else was copied meanwhile.
        copy_to_clipboard(prompt)
        print(
            f"\nN° {turn.number:03d} · {turn.name}   ({done} sur {total} déjà dessinés)"
        )
        notify(f"N° {turn.number:03d} · {turn.name}")

    return show


def read_command() -> str | None:
    """A line typed in the terminal, if one came within the poll."""
    ready, _, _ = select.select([sys.stdin], [], [], POLL_SECONDS)
    return sys.stdin.readline().strip().lower() if ready else None


def run(session: Session, downloads: Path) -> None:
    seen = gemini_files(downloads)
    session.start()
    while session.current is not None:
        command = read_command()
        if command == "q":
            break
        if command == "p":
            skipped = session.skip()
            if skipped:
                print(
                    f"   passé : N° {skipped.number:03d} reviendra à la prochaine séance"
                )
                session.present()
        elif command == "r":
            last = session.redo()
            print(
                f"   le prochain dessin téléchargé remplacera celui du N° {last.number:03d}"
                if last
                else "   rien à refaire dans cette séance"
            )
        arrived = sorted(gemini_files(downloads) - seen)
        if not arrived:
            continue
        seen |= set(arrived)
        newest = max(
            (downloads / name for name in arrived),
            key=lambda path: path.stat().st_mtime,
        )
        if len(arrived) > 1:
            print(
                f"   {len(arrived)} fichiers sont arrivés d'un coup : je garde le plus récent"
            )
        redoing = session.redoing
        result = session.receive(newest)
        if result:
            turn, filed = result
            print(f"   ✓ rangé : {filed.name} ({turn.name})")
            if not redoing:
                session.present()
    print(
        f"\n{session.drawn} dessins dans cette séance, rangés dans {session.drawings_folder}"
    )
    left = session.total - session.done()
    print(
        f"Il reste {left} lieux à dessiner."
        if left
        else "Tous les lieux de la liste sont dessinés."
    )


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Help draw the places one after the other with Gemini, by hand."
    )
    parser.add_argument("--downloads", type=Path, default=DOWNLOADS)
    parser.add_argument(
        "--no-browser", action="store_true", help="do not open Gemini in the browser"
    )
    args = parser.parse_args(argv)

    turns = read_turns(PHOTOS_FOLDER)
    prompt = (PHOTOS_FOLDER / "prompt.txt").read_text(encoding="utf-8")
    session = Session(turns, DRAWINGS_FOLDER, make_show(prompt, CURRENT_FOLDER))
    if session.current is None:
        print("Tous les lieux de la liste sont déjà dessinés.")
        return 0
    print(HELP)
    CURRENT_FOLDER.mkdir(parents=True, exist_ok=True)
    subprocess.run(["open", CURRENT_FOLDER], check=False)
    if not args.no_browser:
        subprocess.run(["open", GEMINI_URL], check=False)
    try:
        run(session, args.downloads)
    except KeyboardInterrupt:
        print(f"\n{session.drawn} dessins dans cette séance.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
