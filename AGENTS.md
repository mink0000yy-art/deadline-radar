# Deadline Radar — Engineering Charter

Hard rules for Codex (and any coding agent) in this repo. The design scheme
was externally reviewed before implementation (Gemini Helium, 2026-12-21).
Spec: `docs/spec.md`.

## Non-negotiables
- Zero runtime dependencies. No build step, bundler, CDN, external fonts or
  scripts. Plain HTML + CSS + vanilla JS. Relative paths only; must work from
  `file://` and GitHub Pages.
- No private data anywhere: no real emails, accounts, tokens, passwords, or
  personal amounts. Sample data fictional only.
- Data stays in the browser (`localStorage`). No network calls, no analytics.
- Clean light UI, responsive to phone width. Color is never the only signal:
  every urgency band also has a text label.

## Separation
- `logic.js` — pure functions only. No DOM, no localStorage, no `Date.now()`
  (today is always a parameter). Browser global `DeadlineLogic` + Node
  `module.exports`, so Node tests need no DOM shim.
- `app.js` — thin DOM shell over `logic.js`. Never re-implement a logic rule.
- `scripts/` — Node scripts (Actions report) reuse `logic.js`, never fork it.

## Date/timezone rules
- Dates are calendar dates `YYYY-MM-DD`, strictly validated (real dates only).
- Day differences use UTC day math: DST and local timezone can never shift a
  deadline. "Expires today" is critical, not expired.
- Month arithmetic clamps to month-end (Jan 31 + 1mo → Feb 28/29).

## Security rules
- User data is rendered with `textContent` or `escapeHtml`. Never interpolate
  unescaped user strings into `innerHTML`.
- Imports are hostile until validated: strict schema, no eval, never throw on
  corrupt input, keep valid rows and report invalid ones.
- CSV export escapes formula injection (leading `= + - @` gets quote-prefixed).
- ICS export escapes commas, semicolons, backslashes, and newlines.

## Test gate
- Every logic change ships with tests. `node --test` must pass before commit.
- Boundary cases in `docs/spec.md` each need a named test.
- Prefer the smallest change that works; reuse before writing new code.
- Commit in small logical stages, conventional messages
  (`feat:` `fix:` `test:` `docs:` `ci:` `chore:`).
