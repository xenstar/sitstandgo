---
id: SSG-22
title: Fix issue 1 zero-duration phases and publish v0.4.9
status: In Progress
assignee: []
created_date: '2026-12-31T14:10:03Z'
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
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Resolve the remaining GitHub issue #1 logic gap: allow any individual sit, stand, or move duration to be zero while rejecting an all-zero schedule and skipping disabled phases. Repair the invalid release workflow, trim README release/privacy noise, publish downloadable cross-platform v0.4.9 assets, and close the issue after verification.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Zero-minute schedules preserve explicit zero values, skip disabled phases, repeat the only enabled phase, and reject all-zero schedules.
- [ ] #2 Popup Skip advances the pending transition with the matching transition ID, and regression tests cover zero-duration scheduling and destination-aware reminder copy.
- [ ] #3 The release workflow is valid, uses release notes from releases/v0.4.9.md, and produces Windows, Linux, and macOS assets.
- [ ] #4 README removes the unnecessary analytics/update bullets and What's new section; SECURITY.md and docs/CONFIGURATION.md retain the required tracker disclosure.
- [ ] #5 SitStandGo v0.4.9 is published with downloadable assets and issue #1 is updated and closed after verification.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 secondjudge_gate returned auto accept on the final diff, test output, and claims; receipt recorded in notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Finish tests and docs, bump version to 0.4.9, push to main, trigger the release workflow, verify draft assets, publish the release, then comment and close issue #1.
<!-- SECTION:PLAN:END -->
