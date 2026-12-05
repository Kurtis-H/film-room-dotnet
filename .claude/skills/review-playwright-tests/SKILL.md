---
name: review-playwright-tests
description: Review Playwright tests (C# / .NET) for flakiness and for whether they can fail when the product breaks. Use when reviewing a PR that adds or changes Playwright tests, or when asked to check test quality.
---

# Review Playwright tests

A test is worth having if it fails when the product breaks, and only then. Review for both halves.

## 1. Run the linter

```sh
python3 ai-skills/test_review/lint.py <test folder or file>
```

It flags the mechanical problems: fixed sleeps, `Force = true`, XPath, positional selectors, read-once assertions (`(await x.TextContentAsync()).ShouldBe(...)`), hard-coded server URLs, and tests with no assertion. Report each finding with the fix. Don't spend more words on these than the linter does.

## 2. Then judge what a linter can't

For each test, ask:

1. **Could it fail?** Name the product change that would make it fail. If you can't, it's decoration. Common causes: asserting only that something is visible, asserting what the test itself just typed, catching the exception it should let through.
2. **Does it fail for one reason?** A test named for one rule that would also fail for three others gives a misleading failure. The planted-bug gate in this repo enforces this for the unit and API tests (`scripts/prove_bugs.py`); hold UI tests to the same standard.
3. **Is it isolated?** Every test makes its own team. Shared data or order dependence is a flake waiting to happen.
4. **Does it find things the way a person does?** By role, label and text: `GetByRole`, `GetByLabel`. A test that can't find an element by its label has also found an accessibility bug.
5. **Does it check the right layer?** A rule the API owns belongs in an API test; the UI test should check that the page shows the API's answer, not re-test the rule.
6. **Is the name the claim?** `A_clip_that_ends_before_it_starts_shows_the_reason` says what's promised. `Test3` doesn't.

## 3. Report

Use the pr-review format: a verdict, then findings ranked by how likely they are to let a bug through or cause a false failure. For each finding, give the file and line, what's wrong, and the fix as code. End with what's good, briefly, so the author knows what to keep.
