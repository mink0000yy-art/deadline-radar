# Deadline Radar — Spec

Design scheme externally reviewed before implementation (Gemini Helium,
2026-12-21): a plain CRUD tracker scores
mid-pack; the differentiator is a real alert/input loop at zero cost, a hard
engineering charter, and evidence of non-trivial boundary work.

## Problem
Free credits, trials, vouchers, and subscriptions expire silently. Value that
is already yours evaporates because nobody watched the date.

## Scope
- Entries: name, provider, amount, expiry date, note. CRUD + localStorage.
- Urgency bands: expired / critical ≤3d / soon ≤7d / watch ≤30d / safe.
  Sorted by expiry, expired first. Headline: value at risk in next 30 days.
- Search + band filter. Import/export JSON.
- **Alert loop (zero cost, no backend):**
  - `.ics` calendar export with 7-day and 1-day reminders per entry — the
    user's own calendar becomes the notification system.
  - Paste import: unstructured text / CSV lines parsed deterministically
    (regex for ISO dates and amounts; no LLM, no network).
  - GitHub Actions cron (`.github/workflows/deadline-check.yml`) scans a
    committed `deadlines.json`, writes a markdown risk report, and
    creates/updates a single tracking Issue. File only until published.
- Sample data is fictional. No accounts, no sync, no tracking, no network.

## Non-goals
Push notifications, email sending, currency conversion, multi-user, paid APIs.

## Boundary-case matrix
| Case | Rule | Where proven |
|---|---|---|
| Expires today | critical, not expired | band boundary tests |
| DST transition weeks | calendar-day math in UTC; DST cannot shift a date | DST tests (Mar/Nov) |
| Leap day | 2028-02-29 valid; 2026-02-29 rejected | parseDate tests |
| Cross-year | Dec→Jan day counts exact | daysUntil tests |
| Month-end renewal | Jan 31 + 1 month clamps to Feb 28/29, never Mar 3 | addMonthsClamped tests |
| Corrupt JSON import | never throws; valid rows kept, errors listed | parseImport tests |
| Malicious payload in name/note | rendered via textContent / escapeHtml; stored inert | escapeHtml + payload tests |
| CSV formula injection | cells starting `= + - @` are quote-prefixed on export | toCSV tests |
| Empty state | zero entries → 0 at risk, friendly empty UI | logic + UI |
| Amount as string / junk | numeric strings accepted, junk rejected | validateEntry tests |
| Duplicate paste lines | imported as separate entries (user can delete) | documented, by design |

## Threat model (light)
- Assets: the user's deadline list (low sensitivity, stays in browser).
- Threats: XSS via imported JSON/text (mitigated: no innerHTML with user
  data; escapeHtml for any string interpolation), CSV injection when opening
  exports in a spreadsheet (mitigated: formula-prefix escaping), corrupt or
  hostile import files (mitigated: strict validation, size-agnostic, no eval),
  data loss (mitigated: JSON export + .ics export + optional repo copy).
- Out of scope: device compromise, browser extension snooping.

## Architecture
`logic.js` pure + testable in Node · `app.js` thin DOM shell (rendering and
event wiring only; every rule it displays — bands, sorting, validation,
formatting incl. `dayText` — lives in `logic.js` and is Node-tested; the
shell itself is verified by headless render + screenshot, not unit tests) ·
`scripts/check-deadlines.js` reuses `logic.js` in Actions ·
zero runtime dependencies, no build step, `file://` + GitHub Pages safe.

## Judging map
Lifecycle 30 → eight stages in EVIDENCE.md · Codex use 25 → staged Codex runs
with ledger · Model discipline 20 → routing table + varied reasoning effort ·
Craft 15 → tests/coverage/CI · Originality 10 → alert loop without a backend.
