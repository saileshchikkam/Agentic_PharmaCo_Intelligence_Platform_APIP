# Local fictional specialist review demo

The optional `VITE_APIP_SPECIALIST_DEMO_ENABLED=1` build configuration enables
`#/specialist/reviews/demo` only on localhost/127.0.0.1/IPv6 loopback. It defaults
off; no backend flag is changed. The current local 3602 build opts in explicitly.
A verified SPECIALIST portal role and submitted/pending or approved application
remain necessary. Pending users get Explore Demo Reviews alongside the disabled
live-review action. Expired/revoked/rejected accounts do not receive demo access.

DemoReviewWorkspace contains five invented records (DEMO-ADR-001 through 005):
three new, one draft and one final. No patient database content is imported. Case
selection displays a read-only original, honest missing-PDF state, and five
chronological simulated Patient/Specialist/System messages scoped to that case.
Messages never amend the original report. No message sending API is exposed.
Assessment fields share reviewFields with ProfessionalReview. Draft/final versions
are React memory only, reset on refresh/unmount/account change. Final versions
cannot be edited, and professional fields also disable their finalized controls.
Unsaved edits have navigation/unload warnings. No archive or PDF is fabricated.

Files: DemoReviewWorkspace.tsx and demoAccess.ts implement isolated content/gating;
SpecialistExperience and SpecialistWorkspace connect the pending card and guarded
route; AccessPreview parses the demo path. specialist.css scopes its 60:40 report
layout, stacked mobile view and scrolling message thread. reviewFields.ts holds
the existing shared field specification without backend changes.

Verification: five focused demo/identity tests, TypeScript, production build and
secret scan pass. specialist-demo.browser.ts mounts the actual built application
against disposable PostgreSQL with mocked Auth/Storage, signs in a SUBMITTED
fixture, opens the demo, saves/finalizes a simulation, verifies disabled final
fields, two completed examples, chronological case-scoped messages and zero
sharing/review/archive/ADR requests during exploration. The real review route
stays restricted and its assignments API returns 403 for that fixture. Screenshots
and no-overflow checks cover 1440/1024/768/375/320px. This is fixture evidence,
not authenticated hosted acceptance. Unified 3602 frontend/API health are checked
separately; existing private accounts and hosted data are untouched.

Real access still requires independent unexpired specialist approval, separately
authorized sharing/pool/review activation, an exact finalized-revision consent
and current assignment. Archive use additionally needs its own consent, service
configuration and independently authorized developer entitlement. No migration,
personal grant, RLS change or hosted activation is included. No automatic push.
