from typing import Any

from lutece_pipeline import claude_plan


def test_only_a_limit_is_taken_for_one() -> None:
    reached = claude_plan.limit_reached
    assert reached({"is_error": True, "api_error_status": 429})
    assert reached({"is_error": True, "result": "You hit your limit"})
    assert not reached({"is_error": True, "result": "Overloaded"})
    assert not reached({"is_error": False, "result": "no limit"})


def test_nothing_more_is_asked_once_failures_follow_one_another() -> None:
    asked: list[str] = []

    def ask(message: str) -> dict[str, Any]:
        asked.append(message)
        raise OSError("no claude")

    messages = {f"P{number}": str(number) for number in range(40)}
    left = claude_plan.ask_all(messages, ask, lambda *_: None, workers=1)
    assert left == 40
    assert len(asked) == claude_plan.MOST_FAILURES


def test_a_single_failure_does_not_stop_the_others() -> None:
    kept: list[str] = []

    def ask(message: str) -> dict[str, Any]:
        failed = message == "deux"
        return {"is_error": failed, "result": "?", "structured_output": {"ok": 1}}

    messages = {"P1": "un", "P2": "deux", "P3": "trois"}
    left = claude_plan.ask_all(messages, ask, lambda key, _: kept.append(key))
    assert left == 1
    assert sorted(kept) == ["P1", "P3"]
