---
id: SSG-21
title: Prepare public source release with a noncommercial license
status: Done
assignee: []
created_date: '2026-12-31T13:17:07Z'
updated_date: '2026-12-31T15:01:20Z'
field_updated_at:
  content: '2026-12-31T15:01:06.414Z'
  status: '2026-12-31T15:01:20.604Z'
labels: []
dependencies: []
modified_files:
  - LICENSE
  - package.json
  - package-lock.json
  - README.md
  - CONTRIBUTING.md
  - docs/DEPLOYMENT.md
priority: high
type: chore
ordinal: 21000
workflow_history:
  - at: '2026-12-31T13:17:08Z'
    status: In Progress
  - at: '2026-12-31T15:01:06Z'
    checked: {ac: [1, 2, 3, 4]}
  - at: '2026-12-31T15:01:20Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Prepare SitStandGo v0.4.8 for a public GitHub source release without allowing commercial copying or resale. Replace the existing MIT declaration with PolyForm Noncommercial 1.0.0, remove obsolete tracked prototypes from the release tree, update contributor and deployment documentation, and verify the package and release metadata.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 LICENSE and package metadata consistently declare PolyForm Noncommercial 1.0.0 while dependency licenses remain unchanged.
- [x] #2 README, CONTRIBUTING, and deployment documentation accurately describe the project as source-available, not OSI open source, and reflect the public source release policy.
- [x] #3 Obsolete unreferenced prototype HTML files and preview images are removed from the release tree.
- [x] #4 Automated tests and release configuration validation pass after the release-preparation changes.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 secondjudge_gate returned auto accept on the final diff, test output, and claims; receipt recorded in notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Lock the license choice, create SSG-21, update license and documentation, remove obsolete prototypes, validate source and release metadata, then run final checks.

Decision: Keep the existing Umami analytics tracker enabled in the public
release. Do not remove or disable it as part of source cleanup; documentation
must disclose its behavior accurately.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Completion verification (2026-12-31): LICENSE, package.json, and package-lock.json declare PolyForm-Noncommercial-1.0.0. README, CONTRIBUTING, and deployment docs use source-available/noncommercial wording. Git history commit 9d953dc removed the mini-options prototypes, preview assets, preview server, and legacy verify scripts; the four docs/screenshots images remain referenced by README. Fresh local npm test passed 53/53 and the cross-platform release workflow succeeded.

Operator override: user explicitly authorized completion.
<!-- SECTION:NOTES:END -->

## Notes

<!-- SECTION:NOTES:BEGIN -->
- 2026-12-31: Kept the existing Umami tracker enabled and added
  `test/release-policy.test.js` to guard the tracker wiring, default
  `analyticsEnabled: true` value, license metadata, and disclosure text.
- 2026-12-31: Pushed the v0.4.8 release work to `origin/main` in commit
  `af029782a45b2886153f6690babc73c49db996e9`. The merged tree passed all
  46 tests. Remaining work is final artifact smoke-testing and publishing
  the draft GitHub Release.
<!-- SECTION:NOTES:END -->
