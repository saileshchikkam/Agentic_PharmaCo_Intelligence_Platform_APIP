<h1 align="center">APIP</h1>
<p align="center"><strong>Agentic Pharma Co-intelligence Platform</strong><br>Human-centered pharmacovigilance and carefully bounded AI research.</p>
<p align="center"><a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/License-MIT-334155?style=flat-square"></a> <img alt="Research prototype" src="https://img.shields.io/badge/Status-Research_prototype-475569?style=flat-square"> <img alt="Clinical use not validated" src="https://img.shields.io/badge/Clinical_use-Not_validated-92400e?style=flat-square"></p>
<p align="center"><a href="#engineering-architecture">Architecture</a> · <a href="#research-and-verification-evidence">Research evidence</a> · <a href="#existing-demonstration">Development setup</a> · <a href="docs/README.md">Documentation</a></p>

> [!IMPORTANT]
> APIP is a fictional-case software and ML research project. It is not a clinically validated diagnostic, triage, prescribing or official regulatory submission service. Do not enter real patient information. A passing synthetic evaluation is not clinical approval.

## Project at a glance

APIP addresses the friction between a patient's description of a suspected adverse drug reaction (ADR) and a structured record that a qualified professional can review. The ADR reporting pathway is the primary product scope; the separate MedAssist research stream investigates confirmed symptom evidence and adaptive questioning.

| Area | Implementation evidence and boundary |
|---|---|
| ADR reporting | Guided fictional intake, owner-isolated draft storage, revisions, confirmation and native PvPI PDF export for supported English cases |
| MedAssist | Development-only symptom understanding, evidence proposals and explicit user confirmation; clinical conclusions disabled |
| Research | Offline NHAMCS baseline and synthetic DDXPlus Model A experiments; preserved protocols and gated artifacts |
| Professional review | Intended human review and evidence retrieval workflow; production coordination not established by the documented checkpoints |
| Deployment | Local development previews and verification; no validated public clinical deployment |

## Engineering architecture

```mermaid
flowchart TD
 A[React and Material Web interface] --> B[Direct fictional ADR reporting]
 A --> C[Development-only MedAssist]
 B --> D[Deterministic question planner]
 D --> E[User-confirmed revisioned draft]
 E --> F[Owner-isolated local storage]
 E --> G[Native PvPI PDF export]
 C --> H[Language evidence proposal]
 H --> I[Explicit confirmation]
 I --> J[Guarded research adapter]
 J --> K[Offline Model A research]
 E -. Planned .-> L[Qualified specialist review]
 L -. Planned .-> M[Evidence retrieval and descriptive analysis]
```

Solid lines summarize documented development/research paths, not clinical certification. Dashed lines mark intended professional workflows. Model A execution is subject to explicit research gates; the current campaign and clinical Model B are not authorized by this diagram.

**Stack:** React, TypeScript, Vite, Material Web, Tailwind, Node/Express; optional Supabase configuration and a separate FastAPI research adapter. SQLite local accounts and fictional drafts are documented in the ADR checkpoint. See [architecture](docs/architecture.md), [ADR domain design](docs/adr/02-domain-and-database-design.md) and [research adapter](models/medassist_v2/research_adapter/README.md).

## Research and verification evidence

| Recorded checkpoint | Result | Scope |
|---|---|---|
| [MedAssist Phase 4A](models/medassist/reports/2026-10-19-phase4a/README.md) | Clinical use NO-GO | Offline high-acuity error audit and independent-study gates |
| [Historical Model A](models/medassist_v2/README.md) | Recall@20 77.1866% on 132,448 synthetic validation interviews | Research selection only; not diagnostic accuracy |
| [Natural symptom understanding v2](docs/history/2026-11-12.md) | 240/240 author-created fictional cases | Narrow deterministic language evaluation, not clinical validation |
| [Main integration, Nov 13](docs/history/2026-11-13.md) | Recorded type/build, ADR and MedAssist tests passed | Historical software verification; emergency agent remains quarantined |

The new Model A campaign requires its own validation completion and seal. Historical emergency recognition misses and clinical safety limitations remain unresolved outside the narrow fictional suite. No new clinical evaluation, model training or locked testing was performed for this README.

## Detailed checkpoints and research navigation

[![How it works](https://www.gitskins.com/api/badge/diagram?repo=saileshchikkam/Agentic_PharmaCo_Intelligence_Platform_APIP)](https://www.gitskins.com/saileshchikkam/Agentic_PharmaCo_Intelligence_Platform_APIP)

Documented ADR checkpoint: [guided reporting checkpoint](docs/adr/09-adr-1a-checkpoint.md) implements fictional owner-isolated intake, editing and native official PvPI PDF export with continuation pages and an accessible reveal. Supported English cases pass export checks; unsupported scripts and multiple seriousness selections remain explicit export limits.

APIP aims to make suspected adverse drug reaction (ADR) reporting simple for patients and useful for the professionals who review it. It connects medical assistance, guided reporting, and evidence-based professional review in one platform.

**Current research and prototype status (updated 2026-12-25):** the running app offers welcome, patient-home, sign-in, fictional ADR drafts, and the development-only MedAssist research prototype ([Step 7 closure report](docs/evaluation/medassist-step7-closure-and-evaluation.md), [UX redesign verification](docs/evaluation/medassist-ux-redesign-and-verification.md)) integrating sealed Model A adaptive questioning (`soft-boost-global.v3`), 218-field evidence understanding with explicit user confirmation, provisional safety/emergency assistance dialogs (`tel:108` / `112`), modal Precautions & A4 PDF export, on-demand consent-based Maps facility discovery (`GOOGLE_MAPS_API_KEY` required for live lookup; Google Maps fallback otherwise), and complete session summary export (`Download Session`). Independent provisional safety rules remain unreviewed clinically, **Model B remains disabled (`unable_to_assess`)**, and MedAssist remains restricted to fictional research use. Fictional ADR drafts save to local accounts with revision checks; local signup, cookie sessions and SQLite profiles work in development while cloud/clinical workflows remain pending. This is an academic research prototype, not clinically validated or production-ready. See the [checkpoint and limitations](models/medassist_ai/docs/checkpoint-2026-10-25.md) and [roadmap](docs/roadmap.md).

## The product

- **MedAssist AI:** conversational assistance and care navigation, with a proposed custom-ML research component. Approximately 20–30% of intended scope.
- **ADR reporting and professional intelligence:** guided intake, user-confirmed reports, PDF export, follow-up, professional review, evidence retrieval, and descriptive analytics. Approximately 70–80% of intended scope.
- **Four coordinated agents:** Reporting, Validation, Knowledge, and Analysis. Their production workflow is planned; experimental endpoints do not establish validated capability.

ADR reporting must work directly, without requiring MedAssist first. Important decisions remain reviewable by people. Read the [product vision](docs/product.md) for origin, team, journeys, and scope.

**Current direction:** English only, no required paid services, and all-age scope with caregiver-managed child profiles. Clinical model coverage is not established.

## Start here

- [MedAssist Symptom Assessment v2](models/medassist_v2/README.md): Task 4B official training/validation completed with a verified pre-test seal. All 132,448 synthetic validation interviews were evaluated; selected ranker recall@20 is 77.1866%. This is evidence collection, not clinical accuracy. Locked testing and clinical integration remain unexecuted; five questions remain quarantined and read-only checksum portability is covered by the [authenticated compatibility verifier](docs/model-a-protocol-portability.md); frozen study commands retain their strict original gate.
- [Model A research adapter](models/medassist_v2/research_adapter/README.md): opt-in local FastAPI reuses the preserved ranker through the fictional lab and DEV-only conversation. Frozen scoring/encoding and the A-to-B contract are unchanged; this is not a clinical route.
- [Fictional Model A question lab](src/features/model-a-research/README.md): Day 2 adds a development-only loopback workflow with typed answer controls, explicit UNKNOWN/conflict/stop states and unchanged versioned evidence export. Model B stays disabled; the screen is excluded from the production client and has no patient-navigation link.

- [MedAssist Phase 4A error audit and validation plan](models/medassist/reports/2026-10-19-phase4a/README.md): preserved benchmark, cached error patterns, dataset feasibility and independent-study gates. Offline research only.

- [MedAssist Phase 3 actual ML results](models/medassist/reports/2026-10-19-phase3/README.md): completed offline training, locked evaluation, error findings and model cards. Clinical inference remains disabled.

- [MedAssist Phase 2 baseline protocol](models/medassist/baseline-protocol.md): frozen offline binary/secondary tasks and split reuse. Its freeze-time readiness evidence precedes the completed Phase 3 training.

- [MedAssist ML Phase 1](models/medassist/reports/2026-10-19-phase1/README.md): acquired/profiled NHAMCS offline, reproducible Python pipeline and actual quality/split blockers. No model training or clinical integration.

- [Documentation guide](docs/README.md): where to find information and how to maintain it.
- [Account and shared-profile setup](database/README.md): working local signup/storage, optional Google/cloud setup, ownership rules and limitations.
- [Development setup](docs/development.md): commands, configuration, and verification limits.
- [Architecture](docs/architecture.md): actual code and proposed application design.
- [Layer guides](docs/layers/README.md): responsibilities, boundaries, and acceptance criteria.
- [Roadmap](docs/roadmap.md): sequenced milestones, blockers, and future ideas.
- [AI implementation guide](docs/ai-implementation.md): custom ML, local/API models, evidence-backed RAG, agents, and budget-aware evaluation.
- [Model catalogue and local checks](models/README.md): installed Ollama inventory, hosted-provider candidates, and reproducible fictional diagnostics.
- [Decisions](docs/decisions.md): confirmed direction versus engineering proposals.
- [Research and validation](docs/research-and-validation.md): evidence, datasets, experiments, and release gates.
- [Development history](docs/history/README.md): dated records of actual work and checks.
- [Changelog](CHANGELOG.md): concise notable changes.
- [Contributor and agent instructions](AGENTS.md): mandatory working and documentation rules.

## Existing demonstration

The declared stack includes React, TypeScript, Vite, Tailwind CSS, Material Web, Node.js/Express, and Google GenAI. The repository includes a Bun lockfile.

With Bun available, the intended local workflow is:

```sh
bun install --frozen-lockfile
bun run dev
```

For unified research-mode MedAssist local evaluation (starting both the Python Model A research adapter on port 8766 and APIP development server on port 3000 with automatic port detection and loopback health checks):

```sh
npm run dev:medassist
```

See the [MedAssist Deployment Architecture](docs/architecture/medassist-deployment-architecture.md) for production container topology, non-root sandboxing, fail-closed guards, and compliance with the INR 500/month planning ceiling.

Development uses loopback port `3000`; legacy APIs default off and cannot run in production. `dev` and `start` explicitly select runtime modes. See [runtime configuration](docs/development.md#legacy-api-security-boundary). In the current checkout, the frozen Bun install, frontend lint, and production build passed on 2026-10-17; a clean-clone setup and deployment remain unverified. See [development setup](docs/development.md). The optional AI key is server-side, and the current startup script does not automatically load `.env`.

Open the main page and choose **Sign in**. Patient signup/sign-in uses development-only local account storage when hosted configuration is absent; specialist and developer forms remain previews without role enforcement. Use fictional credentials and details only. See the [welcome/sign-in guide](src/features/access/README.md) and [account setup](database/README.md).

The Developer view includes an explicit **Open developer reference preview** link to the preserved Domain Components, Core Components, and Design Tokens. Appearance settings remain available throughout. The ADR intake can be previewed from the patient sign-in route after selecting ADR reporting; it is fictional-only and supports local account storage or an explicitly separate browser demo. Earlier patient/report/records experiments remain separate. See the [design-system guide](src/design-system/README.md).

## Design direction

All future interfaces must follow [Material Design 3](https://m3.material.io/components) and use [Material Web](https://github.com/material-components/material-web) where available. Preserve the current showcase as reference. Verify responsive behavior, accessibility, interaction states, typography, color roles, and motion rather than assuming the demo already meets every requirement.

## How progress is recorded

Every meaningful change includes relevant documentation and verification results in the same commit. Codex has standing authorization to commit and sync completed APIP work automatically; the repository's post-commit hook performs GitHub sync. See [automatic workflow setup and recovery](scripts/README.md). We use milestones and dated history rather than a fixed-duration project label. Completed work, plans, experiments, and unverified claims remain distinct.

Use fictional cases during development. No official reporting integration, public clinical deployment, or permission to publish patient records is established.

## Team and licence

The team is Sailesh, Jayanth, Mitravind, and Mahesh P; see the [product overview](docs/product.md).

See [LICENSE](LICENSE) for the repository licence. Third-party components, datasets, templates, and terminology retain their own terms.

MedAssist engineering: [modular research composition](models/medassist_ai/README.md) preserves sealed Model A, confirmed evidence and separate language/safety/navigation boundaries. The narrow Groq benchmark does not qualify the broader experimental conversation. Jayanth disease execution and live urgency remain disabled. Provisional safety is incomplete and unreviewed; Maps hands off only consented location, with no verified facility suitability or availability. [Latest understanding evidence](models/medassist_ai/docs/symptom-understanding.md) distinguishes development checks from clinical evaluation.

## Contributor backend and main-branch reconciliation

APIP combines MedAssist with direct ADR reporting and the planned Reporting, Validation, Knowledge and Analysis agents; their production coordination and professional review remain unfinished. The standalone FastAPI/PostgreSQL disease-classifier contribution under `app/` is preserved alongside the APIP React/Express application, not activated as clinical Model B. Its original documentation is [preserved separately](docs/contributors/jayanth-medassist-backend.md) with current safety and execution caveats. Do not use its import-time model/database startup as the APIP preview command. Root `requirements.txt` belongs to that isolated contributor backend; it is not a replacement for the frozen Model A environment. [Reconciliation evidence and remaining limits](docs/reconciliation-2026-10-26.md).

Read-only Model A protocol portability: [verified repair and fresh-checkout results](docs/model-a-protocol-portability.md). This does not authorize training/locked testing or qualify clinical use. The seventeen sealed artifacts and historical evidence remain unchanged.
