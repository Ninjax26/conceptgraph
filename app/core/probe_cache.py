"""Short-lived, single-flight caching for public endpoints that touch backing services.

A flood of requests to a public probe or sample endpoint should cost at most one
backing-service check per TTL, not one per request. Concurrent callers for the
same key wait for the one in-flight computation instead of starting their own.
"""

from __future__ import annotations

import asyncio
import time
from collections import OrderedDict
from collections.abc import Awaitable, Callable
from typing import Any


class SingleFlightCache:
    def __init__(self, *, max_entries: int = 32) -> None:
        self._values: OrderedDict[str, tuple[float, Any]] = OrderedDict()
        self._locks: dict[str, tuple[asyncio.Lock, int]] = {}
        self._max_entries = max_entries

    def _fresh(self, key: str, now: float) -> tuple[bool, Any]:
        entry = self._values.get(key)
        if entry is not None and entry[0] > now:
            self._values.move_to_end(key)
            return True, entry[1]
        return False, None

    async def get(self, key: str, ttl_seconds: float, compute: Callable[[], Awaitable[Any]],
                  *, clock: Callable[[], float] = time.monotonic) -> Any:
        hit, value = self._fresh(key, clock())
        if hit:
            return value
        entry = self._locks.get(key)
        lock, users = entry if entry is not None else (asyncio.Lock(), 0)
        self._locks[key] = (lock, users + 1)
        try:
            async with lock:
                hit, value = self._fresh(key, clock())
                if hit:
                    return value
                value = await compute()
                self._values[key] = (clock() + ttl_seconds, value)
                self._values.move_to_end(key)
                while len(self._values) > self._max_entries:
                    self._values.popitem(last=False)
                return value
        finally:
            _, users = self._locks[key]
            if users == 1:
                del self._locks[key]
            else:
                self._locks[key] = (lock, users - 1)

    def clear(self) -> None:
        self._values.clear()
