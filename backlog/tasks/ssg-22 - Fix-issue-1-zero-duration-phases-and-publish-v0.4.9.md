---
id: SSG-22
title: Fix issue 1 zero-duration phases and publish v0.4.9
status: Done
assignee: []
created_date: '2026-12-31T14:10:03Z'
updated_date: '2026-12-31T15:02:17Z'
field_updated_at:
  content: '2026-12-31T15:01:59.123Z'
  status: '2026-12-31T15:02:17.906Z'
labels: []
dependencies: []
references:
  - https://github.com/xenstar/sitstandgo/issues/1
modified_files:
  - lib/reminder-policy.js
  - main.js
  - index.html
  - .github/workflows/release-build.yml
  - README.md
  - package.json
  - package-lock.json
  - CHANGELOG.md
  - releases/v0.4.9.md
priority: high
type: bug
ordinal: 22000
workflow_history:
  - at: '2026-12-31T14:10:03Z'
    status: In Progress
  - at: '2026-12-31T14:44:18Z'
    checked: {ac: [1, 2, 3, 4, 5]}
  - at: '2026-12-31T15:02:17Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Resolve the remaining GitHub issue #1 logic gap: allow any individual sit, stand, or move duration to be zero while rejecting an all-zero schedule and skipping disabled phases. Repair the invalid release workflow, trim README release/privacy noise, publish downloadable cross-platform v0.4.9 assets, and close the issue after verification.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Zero-minute schedules preserve explicit zero values, skip disabled phases, repeat the only enabled phase, and reject all-zero schedules.
- [x] #2 Popup Skip advances the pending transition with the matching transition ID, and regression tests cover zero-duration scheduling and destination-aware reminder copy.
- [x] #3 The release workflow is valid, uses release notes from releases/v0.4.9.md, and produces Windows, Linux, and macOS assets.
- [x] #4 README removes the unnecessary analytics/update bullets and What's new section; SECURITY.md and docs/CONFIGURATION.md retain the required tracker disclosure.
- [x] #5 SitStandGo v0.4.9 is published with downloadable assets and issue #1 is updated and closed after verification.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 secondjudge_gate returned auto accept on the final diff, test output, and claims; receipt recorded in notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Finish tests and docs, bump version to 0.4.9, push to main, trigger the release workflow, verify draft assets, publish the release, then comment and close issue #1.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verification evidence (2026-12-31 UTC):
- Fresh local `npm test`: 53 tests, 53 passed, 0 failed.
- `git diff --check 50b15ad..HEAD`: clean.
- GitHub Actions run 52981599683 succeeded for Windows, Linux, macOS, and draft assembly.
- Public latest release API returned v0.4.9 with 16 assets, draft=false. Release: https://github.com/xenstar/sitstandgo/releases/tag/v0.4.9
- Draft portable EXE SHA-256 matched GitHub's stored digest; all three update manifests reported 0.4.9 and matched existing asset sizes.
- Issue #1 is CLOSED/COMPLETED with resolution comment: https://github.com/xenstar/sitstandgo/issues/1#issuecomment-8256928262

Second Judge gate status:
- Three gate attempts on the actual implementation and release evidence returned `escalate`; none returned `auto`.
- Claim checks verified the public release and issue closure, and in the stronger evidence pass all five claims were verified, but file-level confidence stayed below the configured review threshold.
- Therefore SSG-22 remains In Progress with Definition of Done unchecked: the required auto-accepted gate receipt was not obtained. No product defect or failed test was reported; this is an unresolved confidence/review gate.

Audited 2026-12-31: all acceptance criteria are checked, npm test passed 53/53, v0.4.9 is publicly released with Windows/Linux/macOS artifacts, and the task's recorded verification evidence matches the current tree.

Operator override: user explicitly authorized completion.
<!-- SECTION:NOTES:END -->
