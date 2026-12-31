---
id: SSG-24
title: Restyle README with LobeHub wizard formatting
status: In Progress
assignee: []
created_date: '2026-12-31T16:33:18Z'
updated_date: '2026-12-31T16:39:09Z'
field_updated_at:
  content: '2026-12-31T16:39:09.010Z'
labels:
  - documentation
dependencies: []
modified_files:
  - README.md
priority: medium
type: docs
ordinal: 24000
workflow_history:
  - at: '2026-12-31T16:33:18Z'
    status: In Progress
  - at: '2026-12-31T16:39:09Z'
    checked: {ac: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Preserve the reviewed SitStandGo README content and claims while reorganizing the page into the LobeHub lobe-readme-wizard product-page format. Formatting only, with no attribution line.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Preserve existing product claims, download targets, screenshots, links, privacy statements, roadmap, contributing guidance, and license terms
- [x] #2 Use the LobeHub wizard layout: centered hero, badge matrix, linked table of contents, icon-led sections, checkbox feature groups, installation block, contributing section, links, repeated back-to-top links, and license footer
- [x] #3 Do not add Readme Wizard credit or attribution
- [x] #4 Run tests and formatting checks, then publish the final README update
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
README.md restyled in the requested LobeHub format with approved content, links, screenshots, download assets, and license retained.

Verification: npm test 53/53 passing; git diff --check clean; all README references and local assets resolve; six v0.4.9 assets retained; no wizard attribution present.

Advisory Second Judge gate reported no contradictions and no failed items, but escalated due low confidence in the subjective style-preservation claim.
<!-- SECTION:FINAL_SUMMARY:END -->
