"""Request-local counters. Never retain prompts, credentials, or provider bodies."""
import time
from contextlib import contextmanager
from contextvars import ContextVar

_current: ContextVar[dict | None] = ContextVar("query_profile", default=None)


@contextmanager
def profile_query():
    values = {}
    token = _current.set(values)
    try:
        yield values
    finally:
        _current.reset(token)


def record(name: str, value: float = 1) -> None:
    values = _current.get()
    if values is not None:
        values[name] = round(values.get(name, 0) + value, 2)


@contextmanager
def measure(name: str):
    started = time.perf_counter()
    try:
        yield
    finally:
        record(name + "_ms", (time.perf_counter() - started) * 1000)
