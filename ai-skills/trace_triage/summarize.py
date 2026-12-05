#!/usr/bin/env python3
"""Turn a Playwright trace zip into the evidence for triaging a failed test.

A trace holds everything, which is too much to read: hundreds of log lines,
snapshots, every request. This pulls out what decides a triage: the step that
failed and what it expected versus what it found, the steps before it, console
errors, and the API calls with their status codes. Works on traces from any
Playwright language (.NET, Python, JS): they share the format.

    python3 summarize.py path/to/trace.zip > summary.md
"""
from __future__ import annotations

import json
import sys
import zipfile
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import urlparse

STATIC = (".js", ".css", ".png", ".jpg", ".svg", ".ico", ".woff", ".woff2", ".webm", ".mp4", ".html")


@dataclass
class Call:
    id: str
    name: str
    selector: str | None
    expected: list[str]
    start: float
    logs: list[str] = field(default_factory=list)
    error: str | None = None
    done: bool = False


def _name(event: dict) -> str:
    return event.get("title") or event.get("apiName") or f"{event.get('class', '?')}.{event.get('method', '?')}"


def _expected(params: dict) -> list[str]:
    values = []
    for item in params.get("expectedText") or []:
        if "string" in item:
            values.append(item["string"])
        elif "regexSource" in item:
            values.append(f"/{item['regexSource']}/")
    # .NET sends expectedNumber (0) with every assertion; it only means something for counts.
    if "expectedNumber" in params and params.get("expression") == "to.have.count":
        values.append(str(params["expectedNumber"]))
    return values


def read(path: Path) -> tuple[list[Call], list[str], list[tuple[str, str, int]]]:
    calls: dict[str, Call] = {}
    console: list[str] = []
    requests: list[tuple[str, str, int]] = []
    with zipfile.ZipFile(path) as z:
        for name in z.namelist():
            if name.endswith(".trace"):
                for line in z.read(name).decode("utf-8", "replace").splitlines():
                    if not line.strip():
                        continue
                    e = json.loads(line)
                    kind = e.get("type")
                    if kind == "before":
                        params = e.get("params") or {}
                        calls[e["callId"]] = Call(e["callId"], _name(e), params.get("selector"), _expected(params), e.get("startTime", 0))
                    elif kind == "log" and e.get("callId") in calls:
                        calls[e["callId"]].logs.append(e.get("message", "").strip())
                    elif kind == "after" and e.get("callId") in calls:
                        call = calls[e["callId"]]
                        call.done = True
                        if e.get("error"):
                            call.error = (e["error"].get("message") or "").splitlines()[0]
                    elif kind == "console" and e.get("messageType") in ("error", "warning"):
                        console.append(f"{e['messageType']}: {e.get('text', '')}")
                    elif kind in ("pageError", "error"):
                        console.append(f"page error: {e.get('error', {}).get('message') or e.get('message', '')}")
            elif name.endswith(".network"):
                for line in z.read(name).decode("utf-8", "replace").splitlines():
                    if not line.strip():
                        continue
                    e = json.loads(line)
                    if e.get("type") != "resource-snapshot":
                        continue
                    snap = e["snapshot"]
                    url = snap["request"]["url"]
                    requests.append((snap["request"]["method"], url, int(snap.get("response", {}).get("status", 0))))
    ordered = sorted(calls.values(), key=lambda c: c.start)
    return ordered, console, requests


def _last(logs: list[str], prefix: str) -> str | None:
    hits = [line for line in logs if line.startswith(prefix)]
    return hits[-1][len(prefix):].strip() if hits else None


def summarize(path: Path) -> str:
    calls, console, requests = read(path)
    failed = next((c for c in calls if c.error), None) or next((c for c in calls if not c.done), None)
    out = [f"# Trace summary: {path.name}", ""]

    if failed is None:
        out += ["No step failed in this trace.", ""]
    else:
        out += ["## The step that failed", "", f"- **Step:** {failed.name}"]
        if failed.selector:
            out.append(f"- **Locator:** `{failed.selector}`")
        if failed.expected:
            out.append(f"- **Expected:** {', '.join(repr(v) for v in failed.expected)}")
        if (found := _last(failed.logs, "unexpected value")) is not None:
            out.append(f"- **Found instead:** {found}")
        if (element := _last(failed.logs, "locator resolved to")) is not None:
            out.append(f"- **Element:** `{element}`")
        elif failed.selector:
            out.append("- **Element:** never found")
        out.append(f"- **Error:** {failed.error or 'the step never finished (test timed out or was stopped)'}")
        out.append("")

    before = [c for c in calls if failed is None or c.start < failed.start][-8:]
    if before:
        out += ["## Steps before it", ""]
        out += [f"{i}. {c.name}" + (f" `{c.selector}`" if c.selector else "") + (" (failed)" if c.error else "")
                for i, c in enumerate(before, 1)]
        out.append("")

    out += ["## Console errors and warnings", ""]
    out += [f"- {line}" for line in console] or ["None."]
    out.append("")

    api = [(m, u, s) for m, u, s in requests if not urlparse(u).path.endswith(STATIC) and urlparse(u).path != "/"]
    out += ["## API calls", ""]
    out += [f"- `{m} {urlparse(u).path}{'?' + urlparse(u).query if urlparse(u).query else ''}` -> {s}" for m, u, s in api[-15:]] or ["None."]
    out.append("")
    return "\n".join(out)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    print(summarize(Path(sys.argv[1])))
