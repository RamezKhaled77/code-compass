"""Shared concurrency budget for sandboxed execution.

The judge and the competition grader share one semaphore so a busy competition
cannot multiply the number of containers running on the host.
"""
from __future__ import annotations

import asyncio
import os

CONCURRENCY = int(os.environ.get("CPJUDGE_CONCURRENCY", "2"))
SEMAPHORE = asyncio.Semaphore(CONCURRENCY)
