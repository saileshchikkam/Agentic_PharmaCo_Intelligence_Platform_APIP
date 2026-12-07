# APIP development instructions

## Project identity and scope

- APIP means **Agentic Pharma Co-intelligence Platform**.
- Read [product vision](docs/product.md), [architecture](docs/architecture.md), and the affected [layer guide](docs/layers/README.md) before changing behavior.
- Start with [current implementation and operating status](docs/implementation-status.md). Distinguish local, fixture, hosted-development and clinical evidence.
- ADR reporting is the core. MedAssist is optional; a person can report directly.
- The current user task determines authorized work. A roadmap entry is not permission to implement or deploy it automatically.

## Required design and data behavior

- Follow [Material Design 3](https://m3.material.io/components) and [Material Web](https://github.com/material-components/material-web) strictly. Use official components where provided; document specification-based implementations for gaps. Do not silently switch design systems.
- Support phone, tablet, desktop, keyboard access, accessible labels, and reduced motion.
- Preserve user statements, AI suggestions, confirmed fields, and professional conclusions separately. Unknown values must remain unknown.
- RAG retrieves approved evidence; deterministic code computes statistics. Report proportions are not incidence or proof of causality.
- Keep keys server-side and use fictional cases by default. Project permission does not establish patient-data rights, clinical validation, or authority to share records.
- New reports must not automatically retrain models or become trusted medical evidence.
- The initial test scope is English and Telugu with fictional cases. Evaluate Telugu script, transliteration, and mixed-language input separately; bilingual clinical wording needs qualified review.
- The user confirmed an INR 500 monthly planning ceiling. Use installed local models for development and optional bounded APIs; deployment should support a selected hosted provider. Keep weights and credentials outside Git; see [model catalogue](models/README.md). Do not infer that free quotas fund reliable public operation.
- Sailesh identifies Mahesh P as the pharmacy reviewer, with limited availability. Codex can perform engineering/evidence checks and prepare review cases, but must label these as AI-assisted checks and cannot supply human clinical sign-off. Obtain the appropriate clinical review before enabling clinical guidance; limited reviewer availability does not prevent fictional-case software work.

## Integration and operating boundaries

- Work on the requested branch and preserve unrelated worktrees and changes. The current integration work uses PR #16. Verify remote ancestry and use normal pushes.
- Use verified server roles for portal navigation and current professional capability for specialist access. Preserve owner authorization, RLS, exact-revision consent, assignment checks and separate archive entitlement.
- Keep patient finalization distinct from consent to share. Keep professional assessment history separate from patient answers. Preserve the original PvPI template and verify PDF changes with the configured native interpreter.
- Keep the pending-specialist demo default-off, loopback-only, synthetic and free of protected data requests. Preserve research-only MedAssist behavior and the four unassessed severity levels.
- The unified local preview uses port 3602 and proxies to port 3601. Check frontend rendering and API readiness separately. Use private masked credential entry and keep machine-only diagnostic scripts, secrets and generated files out of commits.
- Source sync authorizes no migration replay, credential change, hosted flags, data reset, privilege grants or public deployment. Follow separately authorized operator procedures for those changes.

## Working practice

- Inspect Git state and relevant code first; preserve unrelated work.
- Keep changes focused and verify affected behavior. Report actual checks, failures, and limitations.
- Current scripts are in [development setup](docs/development.md); `lint` checks frontend TypeScript, not the whole server or security.
- Do not create duplicate repositories, invent recovered history, or claim integrations, releases, or approvals without evidence.

## Automatic commit and GitHub sync

- The user gives standing authorization to commit and push completed, user-authorized APIP changes to this repository without asking again after each task.
- At task start, note existing dirty/staged work. After completing the task, update its documentation/history and run the relevant checks; commit only this task's explicit files with a meaningful message.
- Use `node scripts/git-workflow.mjs complete --message "summary" -- file1 file2 ...`; the installed post-commit hook pushes to the matching branch on the reviewed origin.
- Do not commit after every intermediate edit, sweep unrelated work into a commit, or claim unrun checks passed. If required checks fail, fix them or report the incomplete task.
- Never force-push, reset, bypass checks/approvals, or resolve conflicts destructively. Report blocked syncs; a local commit is not proof of GitHub backup. Verify the final commit and remote-tracking state.
- This workflow covers task completion and Git commit events, not a background watcher of arbitrary edits. See [workflow setup](scripts/README.md).

## Documentation is part of completion

- Follow [the documentation guide](docs/README.md). Update affected docs with the code in the same commit.
- Append meaningful work to `docs/history/YYYY-MM-DD.md` using the user's local date. Keep separate entries for distinct work on the same date; never invent future entries or overwrite prior events.
- Record what changed, why, affected layer/files, checks/results, limitations, and next action. Never log a plan as completed.
- Update `CHANGELOG.md` for notable changes, `docs/decisions.md` for durable decisions, and `docs/roadmap.md` when milestone evidence changes.
- Keep root and documentation READMEs accurate. Add a focused directory README when a substantial new subsystem needs navigation; avoid repetitive READMEs for every component.
- Maintain one source per concern. Consolidate duplicate task lists and placeholders after preserving useful content.
- Keep private machine paths, chat identifiers, credentials, and patient data out of public docs.
- Before committing, check links, Markdown structure, staged scope, and factual accuracy. Claim a build/test passed only after successful execution.
