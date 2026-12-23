"""Asking Claude through Claude Code, on the plan it is signed in to.

The other way to ask is the API, paid with a key. Here each request counts
against the limits of the Claude plan (`claude auth login`), so a run may be cut
short: every answer is handed over as it comes, and the caller keeps it.
"""

import json
import logging
import os
import subprocess
import tempfile
import threading
from collections.abc import Callable, Mapping
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any

logger = logging.getLogger(__name__)

# Requests sent at once, and how long one may take.
WORKERS = 5
TIMEOUT_SECONDS = 600
# Failures in a row after which something is wrong beyond a single request.
MOST_FAILURES = 5
# Left out of what Claude Code sees: with a key it would bill the API instead.
HIDDEN = ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "CLAUDECODE")

type Answer = dict[str, Any]
type Ask = Callable[[str], Answer]
type Keep = Callable[[str, Answer], None]


def asker(*, model: str, effort: str, system: str, schema: Mapping[str, Any]) -> Ask:
    """How to ask one message, with these instructions and this form of answer."""
    command = [
        "claude",
        "--print",
        *("--model", model),
        *("--effort", effort),
        *("--system-prompt", system),
        *("--json-schema", json.dumps(schema)),
        *("--output-format", "json"),
        *("--tools", ""),
        *("--setting-sources", ""),
        "--strict-mcp-config",
        "--disable-slash-commands",
        "--no-session-persistence",
    ]

    def ask(message: str) -> Answer:
        environment = {
            name: value for name, value in os.environ.items() if name not in HIDDEN
        }
        # An empty folder, so that no instruction of a project slips in.
        with tempfile.TemporaryDirectory() as folder:
            done = subprocess.run(
                command,
                input=message,
                capture_output=True,
                text=True,
                env=environment,
                cwd=folder,
                timeout=TIMEOUT_SECONDS,
                check=False,
            )
        try:
            return json.loads(done.stdout)
        except json.JSONDecodeError:
            return {"is_error": True, "result": (done.stderr or done.stdout).strip()}

    return ask


def failed(answer: Mapping[str, Any]) -> bool:
    return bool(answer.get("is_error")) or not answer.get("structured_output")


def limit_reached(answer: Mapping[str, Any]) -> bool:
    return bool(answer.get("is_error")) and (
        answer.get("api_error_status") == 429
        or "limit" in str(answer.get("result")).lower()
    )


def usage_of(answer: Mapping[str, Any]) -> dict[str, int]:
    usage = answer.get("usage", {})
    names = ("input_tokens", "cache_creation_input_tokens", "output_tokens")
    return {name: usage.get(name, 0) for name in names}


def ask_all(
    messages: Mapping[str, str], ask: Ask, keep: Keep, *, workers: int = WORKERS
) -> int:
    """Ask every message, handing each answer over; how many are left at the end.

    It stops at the limit of the plan, or when failures follow one another.
    """
    stop = threading.Event()
    counting = threading.Lock()
    failures = 0

    def ask_one(message: str) -> Answer | None:
        nonlocal failures
        if stop.is_set():
            return None
        try:
            answer = ask(message)
        except (OSError, subprocess.SubprocessError) as error:
            answer = {"is_error": True, "result": f"{type(error).__name__}: {error}"}
        with counting:
            failures = failures + 1 if failed(answer) else 0
            if limit_reached(answer) or failures >= MOST_FAILURES:
                stop.set()
        return answer

    kept = 0
    with ThreadPoolExecutor(workers) as pool:
        asked = {
            pool.submit(ask_one, message): key for key, message in messages.items()
        }
        for future in as_completed(asked):
            key, answer = asked[future], future.result()
            if answer is None:
                continue
            if failed(answer):
                logger.warning("  no answer for %s: %s", key, answer.get("result"))
                continue
            keep(key, answer)
            kept += 1
            logger.info("  %d/%d %s", kept, len(messages), key)
    left = len(messages) - kept
    if left:
        logger.warning("%d places left: run the same command again later", left)
    return left
