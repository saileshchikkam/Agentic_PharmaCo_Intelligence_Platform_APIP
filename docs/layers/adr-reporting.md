# ADR reporting

See [current implementation status](../implementation-status.md) for the integration branch. The dated checkpoints below retain their original scope.

**2026-11-07:** authenticated owner case lists, filtering, details, guided deep-link editing, immutable historical viewing and exact-revision native PDF export are implemented in [Phase 3A](../adr/phase3/3a-implementation-and-verification.md). Drafts stay private; readiness/archive/deletion and specialist workflows remain gated.

**Earlier intake checkpoint:** the primary guided fictional intake supports local account-isolated SQLite cases, confirmation, reopen/edit and revision history, plus native official PvPI PDF generation with continuation pages and an accessible reveal. English export is checked; unsupported scripts and multiple seriousness selections are explicit limits. Legacy drafts and the signed-out browser demo remain separate. Professional review and submission are not implemented. See the [ADR checkpoint](../adr/09-adr-1a-checkpoint.md) and [storage guide](../../src/features/adr/README.md).

The [hospital requirements register](../hospital-requirements.md) maps the notes attributed to Mahesh P to actual modules, gaps, source uncertainties and phased integration. It is not an approved SOP or authorization to enable clinical workflows.

## Responsibility

Make it easy to describe a suspected medicine-related problem while preserving accurate, editable information for review. Reporting must work directly without MedAssist.

## Intake and case lifecycle

- Support narrative, guided choices, and optional medicine photos.
- Aim for 5–10 short steps for straightforward cases; complex/missing information can require more.
- Gather medicine/exposure, dose where known, timing, reaction, relevant history/outcome, and reporter details according to the reviewed template.
- Offer unknown/not-applicable states. Do not invent dates, doses, demographics, or clinical interpretations.
- Show proposed structured fields for correction/confirmation with their source.
- Save/resume drafts; confirm a version; generate a report; link professional clarification and follow-up versions.
- Use idempotent requests and review potential duplicates without silently merging different people.

The preview preserves reporter statements exactly, leaves optional blanks unknown, and requires a reaction narrative before review and explicit user confirmation. Account drafts may be saved unfinished. Back returns through internal steps; unsaved edits and active requests are guarded. Failed saves preserve edits, and failed deletion preserves the list. Server revisions reject stale changes. User confirmation is distinct from professional assessment.

The optional browser demo retains the previous validated local collection and legacy single-draft loading. It is shared by the browser profile and is not claimed by a login or imported into account storage. Use fictional data in both modes.

Current care urgency, symptom intensity, regulatory seriousness, and causality are separate fields/concepts. Reviewed urgent guidance can interrupt intake.

## Reports and sharing

Map confirmed data to the appropriate official consumer or healthcare-professional form. Record template/version and case version. Keep AMC/NCC-only sections unfilled unless an authorized receiving workflow supplies them.

PDFs need readable long narratives, multiple medicines, dates/unknowns, and attachment references. A medicine image/OCR suggestion requires user confirmation; appearance alone does not establish identification.

Allow download and deliberate recipient-specific sharing. Copy/share controls must expose what will be disclosed. Generated, downloaded, shared, and officially received are different states. Do not imply government approval or submission receipt without an authorized integration.

## Acceptance evidence

- Saved/reloaded cases preserve the user's confirmed details.
- Draft completion remains possible during optional-AI failure.
- PDFs reconcile to exact case versions without lost text.
- Follow-ups retain original provenance and do not overwrite history.
- File access, sharing, and professional-only fields obey permissions.
- Pharmacy review confirms questions, mappings, and receiving process.

## PostgreSQL foundation

See the [database foundation](../../database/adr-postgres-foundation.md) for the additive schema, owner access rules, repository boundary and development setup.
