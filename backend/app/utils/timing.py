"""Timing helper for AI move computation (feeds the dashboard's AI
Performance metrics via Match.avg_ai_move_time_ms)."""

import time
from typing import Callable, TypeVar

T = TypeVar("T")


def timed_ms(fn: Callable[..., T], *args, **kwargs) -> tuple[T, float]:
    """Runs fn(*args, **kwargs), returning (result, elapsed_milliseconds)."""
    start = time.perf_counter()
    result = fn(*args, **kwargs)
    elapsed_ms = (time.perf_counter() - start) * 1000
    return result, round(elapsed_ms, 1)
