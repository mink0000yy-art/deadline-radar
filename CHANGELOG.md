# Changelog

## v0.1.0 — 2026-12-21
- Core logic: urgency bands, sorting, value-at-risk, strict validation.
- Alert loop: .ics calendar export with reminders, paste/CSV deterministic
  import, GitHub Actions deadline-check cron + risk report + tracking Issue.
- UI: CRUD, search/filter, summary cards, JSON/CSV/ICS export, JSON import.
- Safety: textContent-only rendering, escapeHtml, CSV formula-injection guard,
  corrupt-import tolerance.
- 23 tests (DST, leap, month-end, XSS payload, empty state), 99.7% line
  coverage, CI with coverage on push/PR.
- Built in staged Codex runs with low/medium/high reasoning routing;
  see EVIDENCE.md.
