#!/usr/bin/env python3
"""Find the habits that make Playwright tests flaky or blind, in C# test files.

Each rule is a pattern a reviewer would flag on sight. Judgment calls (is this
the right thing to test? is the name honest?) are for the review skill; this
catches the mechanical ones, so a review never spends attention on them.

    python3 lint.py tests/FilmRoom.E2ETests            # findings; exit 1 if any
    python3 lint.py --check-markers examples/          # the rules find exactly what's marked
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

RULES: dict[str, tuple[re.Pattern[str], str]] = {
    "fixed-sleep": (
        re.compile(r"WaitForTimeoutAsync\(|Task\.Delay\(|Thread\.Sleep\("),
        "a fixed wait is too long on a fast run and too short on a slow one; wait for the state instead (Expect(...))",
    ),
    "forced-action": (
        re.compile(r"Force\s*=\s*true"),
        "Force skips the checks a person's click would need (visible, enabled, not covered), so it hides real bugs",
    ),
    "xpath-selector": (
        re.compile(r"""Locator\(\s*\$?"(xpath=|//|\(//)"""),
        "XPath breaks on any layout change; find it by role, label or text",
    ),
    "positional-selector": (
        re.compile(r"nth-child|nth-of-type|\.Nth\(\s*[1-9]"),
        "position isn't meaning: a new row or reorder breaks it silently; filter by what the element says",
    ),
    "snapshot-assertion": (
        re.compile(r"\(await [^;]*?\.(TextContentAsync|InnerTextAsync|InputValueAsync|IsVisibleAsync|IsHiddenAsync|IsCheckedAsync|GetAttributeAsync)\([^;]*?\)\)\s*\.Should"),
        "reads the page once and asserts, with no retry: it races the UI; use Expect(locator).ToHaveTextAsync and friends",
    ),
    "hardcoded-url": (
        re.compile(r"""GotoAsync\(\s*\$?"https?://"""),
        "a full URL pins the test to one server; navigate relative to BaseURL",
    ),
}

TEST_ATTRIBUTE = re.compile(r"^\s*\[(Fact|Theory)\b")
ASSERTS = re.compile(r"\bExpect\(|\.Should[A-Z]|\bAssert\.")
MARKER = re.compile(r"//\s*expect:\s*([\w-]+(?:\s*,\s*[\w-]+)*)")


def without_comment(line: str) -> str:
    """The line up to a // comment; a // inside a string ("http://...") isn't one."""
    in_string = False
    i = 0
    while i < len(line):
        c = line[i]
        if c == "\\" and in_string:
            i += 2
            continue
        if c == '"':
            in_string = not in_string
        elif not in_string and line.startswith("//", i):
            return line[:i]
        i += 1
    return line


def lint(path: Path) -> list[tuple[int, str]]:
    lines = path.read_text().splitlines()
    found: list[tuple[int, str]] = []
    for number, line in enumerate(lines, 1):
        code = without_comment(line)
        for rule, (pattern, _) in RULES.items():
            if pattern.search(code):
                found.append((number, rule))

    # A test with no assertion passes whatever the page does.
    for number, line in enumerate(lines, 1):
        if not TEST_ATTRIBUTE.match(line):
            continue
        body, depth, started = [], 0, False
        for later in lines[number:]:
            depth += later.count("{") - later.count("}")
            started = started or "{" in later or "=>" in later
            body.append(later)
            if started and depth <= 0 and (later.rstrip().endswith("}") or later.rstrip().endswith(";")):
                break
        method_line = number + next((i for i, b in enumerate(body) if "(" in b and "[" not in b.strip()[:1]), 0) + 1
        if not ASSERTS.search("\n".join(body)):
            found.append((method_line, "no-assertion"))
    return sorted(found)


def files(root: Path) -> list[Path]:
    return [root] if root.is_file() else sorted(p for p in root.rglob("*.cs") if "bin" not in p.parts and "obj" not in p.parts)


def main(argv: list[str]) -> int:
    check = "--check-markers" in argv
    paths = [Path(a) for a in argv if not a.startswith("--")]
    if not paths:
        sys.exit(__doc__)
    ok = True
    for root in paths:
        for path in files(root):
            found = set(lint(path))
            if check:
                marked = {(n, rule.strip()) for n, line in enumerate(path.read_text().splitlines(), 1)
                          if (m := MARKER.search(line)) for rule in m.group(1).split(",")}
                for n, rule in sorted(marked - found):
                    ok = False
                    print(f"MISSED   {path}:{n} should be flagged {rule}")
                for n, rule in sorted(found - marked):
                    ok = False
                    print(f"WRONG    {path}:{n} flagged {rule}, which isn't marked")
                if found == marked:
                    print(f"ok       {path}: all {len(marked)} marked problems found, nothing else")
            else:
                for n, rule in sorted(found):
                    ok = False
                    rule_message = RULES[rule][1] if rule in RULES else "a test that asserts nothing passes whatever the page does"
                    print(f"{path}:{n}: {rule}: {rule_message}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
