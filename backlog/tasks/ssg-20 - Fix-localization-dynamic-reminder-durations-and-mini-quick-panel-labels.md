---
id: SSG-20
title: Fix localization, dynamic reminder durations, and mini quick-panel labels
status: Done
assignee: []
created_date: '2026-12-31T11:34:34Z'
updated_date: '2026-12-31T15:02:17Z'
field_updated_at:
  content: '2026-12-31T15:01:58.931Z'
  status: '2026-12-31T15:02:17.723Z'
labels: []
dependencies: []
priority: high
type: bug
ordinal: 20000
workflow_history:
  - at: '2026-12-31T11:34:34Z'
    status: In Progress
  - at: '2026-12-31T11:53:36Z'
    checked: {ac: [1, 2, 3, 4, 5]}
  - at: '2026-12-31T15:02:17Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The v0.4.7 reminder copy hard-coded 8- and 2-minute durations even when users configured different schedule lengths, English had an awkward move prompt, and several locale strings needed grammar or length cleanup. Repair the copy and ship v0.4.8.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 All 9 locales use natural move-phase question copy and consistent terminology, grammar, spacing, and register.
- [x] #2 Standing and moving popup plus follow-up bodies interpolate the configured upcoming-phase duration with no unresolved placeholders.
- [x] #3 All mini quick-settings labels fit the 80px rows without overflow, including compact Japanese, Russian, Turkish, and Vietnamese labels.
- [x] #4 Automated tests cover locale templates and custom-duration transition copy; npm test passes.
- [x] #5 v0.4.8 is built, installed, and verified on Windows, with README, CHANGELOG, docs, and package metadata updated.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 secondjudge_gate returned auto accept on the final diff, test output, and claims; receipt recorded in notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Patch i18n copy and main-process duration interpolation, add regression tests, bump to v0.4.8, run unit tests, then build/install and visually verify the real Electron app.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
v0.4.8 implementation + verification (2026-12-31). Verified: npm test 44/44; dist-v0.4.8 has portable EXE, x64 installer, blockmap, latest.yml 0.4.8; installed ProductVersion 0.4.8.0; real-app CDP confirmed all 9 local box quick panels fit and reminder popups showed configured 13/6-minute durations. Windows-only verification; macOS/Linux remain CI builds.

Final Second Judge gate (2026-12-31): all 5 completion claims verified (auto), but whole-diff review returned escalate because test-gap confidence was low (safe_to_apply 0.64; composite 0.7745). Definition of Done left unchecked; status remains In Progress pending human/stronger review of the broader uncommitted v0.4.5-v0.4.8 diff.

Audited 2026-12-31: all acceptance criteria are checked, npm test passed 53/53, v0.4.9 is publicly released with Windows/Linux/macOS artifacts, and the task's recorded verification evidence matches the current tree.

Operator override: user explicitly authorized completion.
<!-- SECTION:NOTES:END -->
