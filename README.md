# Deadline Radar

**Never let credits expire.** A zero-dependency static web app that tracks
free-credit, trial, voucher, and subscription expiry deadlines — with a real
alert loop and no backend, no account, and no cost.

Built solo with Codex for GeeksforGeeks × OpenAI **Build with Codex**.
Scheme reviewed by Gemini Helium; evidence in [`EVIDENCE.md`](EVIDENCE.md),
spec in [`docs/spec.md`](docs/spec.md).

## The problem
Free credits and trials are money already in your pocket — until the expiry
date passes quietly. Spreadsheets don't send reminders, and a SaaS subscription
to watch your other subscriptions is absurd. Deadline Radar is one HTML file's
worth of machinery that closes the loop.

## Features
- **Urgency bands** — expired / critical ≤3d / soon ≤7d / watch ≤30d / safe,
  color + text label, sorted by expiry with expired first.
- **Value at risk** — headline total expiring in the next 30 days.
- **CRUD + search + band filter**, persisted in `localStorage`.
- **Calendar alerts** — export `.ics` with 7-day and 1-day reminders; your
  own calendar becomes the notification system.
- **Paste import** — drop unstructured text or CSV lines; deterministic regex
  parsing extracts dates and amounts. No LLM, no network.
- **Import/export** — JSON backup, CSV export with formula-injection guard.
- **Automate** — a GitHub Actions cron scans `deadlines.json`, writes a
  markdown risk report, and maintains a single tracking Issue.
- **Safe by construction** — user data rendered via `textContent`, strict
  import validation, fictional sample data, zero tracking.

## Run it
```bash
# Option A: just open index.html in a browser (file:// works)
# Option B: serve it
python3 -m http.server 8000   # then http://localhost:8000
# Tests
node --test
node --test --experimental-test-coverage
# Risk report (same script Actions runs)
node scripts/check-deadlines.js
```
No build step, no dependencies, relative paths only — GitHub Pages ready.

## Screenshots
_Placeholder: add `docs/screenshot.png` after first publish._

## Lifecycle
Understand → Plan → Design → Build → Test → Review → Ship → Automate.
Each stage, the Codex runs behind it, model/reasoning choices, commits, and
verification results are recorded in [`EVIDENCE.md`](EVIDENCE.md).

## Judging map
| Criterion | Weight | Where it lives |
|---|---|---|
| Lifecycle coverage & depth | 30 | Eight stages, `docs/spec.md`, `EVIDENCE.md` |
| Codex capability use & fit | 25 | Staged generation + review ledger in `EVIDENCE.md` |
| Model & reasoning discipline | 20 | Routing table: low/medium/high by task risk |
| Working result & craft | 15 | 23 tests, 99.7% line coverage, CI, boundary matrix |
| Problem & originality | 10 | Alert loop (.ics + paste parse + Actions Issue) with no backend |

## License
MIT — see [`LICENSE`](LICENSE).
