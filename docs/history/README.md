# Development history

- [2026-11-04](2026-11-04.md): ADR-1A PDF fidelity, guided UX and authenticated navigation corrections.

- [2026-11-03](2026-11-03.md): ADR-0 architecture and partial ADR-1A guided-intake implementation; official PDF blocked.

Use actual dated entries to preserve the project's journey without a fixed-duration label. This is the detailed record; [CHANGELOG.md](../../CHANGELOG.md) is the short summary and [the roadmap](../roadmap.md) tracks remaining work.

## Entries

- [2027-01-01](2027-01-01.md): Targeted MedAssist NLU & lifecycle stabilization achieving `90.56%` (`163/180`) multi-symptom recognition and `99.17%` (`119/120`) correction/retraction accuracy on a fresh single-shot `420`-case prospective benchmark (`phase5-prospective-v1`) alongside strict `66/69` Model A E2E, browser, test, lint, and build verification.

- [2026-12-19](2026-12-19.md): Step 5B resolution of all 18 Step 5A critical failures, genuine Model A E2E/browser verification (excluding Scripted Demo), seen Step 5A regression comparison (`18/18` criticals -> `0`), and fresh 78-case unseen evaluation (`step5b-independent-v1`).

- [2026-12-05](2026-12-05.md): Step 5A critical safety/NLU closure, genuine Model A adapter + live browser verification, explicit Scripted fallback check, and fresh 320-case prospective evaluation (`step5a-independent-v1`: `NO-GO` with 18 critical generalization failures).

- [2026-12-03](2026-12-03.md): Step 1 consolidation onto `feat/medassist-jayanth`, Step 2 independent baseline evaluation (`NO-GO`), Step 3 remediation & prospective verification (`CONDITIONAL PASS`), and Step 4 residual stabilization (`CONDITIONAL PASS`).

- [2026-11-08](2026-11-08.md): post-L7 context repair, bounded wording work and Prompt 1 final scoped remediation; verified known browser journeys and exports, with fresh evaluation still pending.

- [2026-11-07](2026-11-07.md): post-L6 bounded coverage and L7 fresh frozen evaluation, including semantic failures, browser evidence and unchanged implementation.

- [2026-10-18](2026-10-18.md): English-only account/profile foundation, local PostgreSQL ownership tests, connected SQLite authentication/storage, and deferred cloud provisioning.

- [2026-10-17](2026-10-17.md): model-access research, the earlier fictional ADR draft slice, the developer-reference/palette correction, and the rough welcome/sign-in UI.

- [2026-10-16](2026-10-16.md): repository connection/context reconstruction, authoritative vision, planning, and documentation consolidation.

## Recording work

Use one `YYYY-MM-DD.md` per active date in the user's local timezone. Append a separate heading for each meaningful work session; keep earlier events intact. New real entries must be linked above. Do not pre-create future diary pages.

Each entry should state:

- Outcome and purpose.
- Product layer and affected paths.
- Concrete changes and decisions.
- Checks actually run, results, and unrun checks.
- Remaining limitations, blockers, and next action.
- Commit/issue links when available; the current commit is discoverable from Git history, so do not invent its hash before committing.

Plans and targets belong in the roadmap/research pages, not as completed diary events. Report failures and scope reductions honestly. Do not include private chat identifiers, credentials, patient narratives, or workstation paths.

Earlier template notes contained “Day 1” labels without reliable dates. Their useful mission and research content was consolidated into the product, decision, roadmap, and research pages; no calendar history has been fabricated.
