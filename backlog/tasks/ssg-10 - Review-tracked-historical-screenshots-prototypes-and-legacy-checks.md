---
id: SSG-10
title: Review tracked historical screenshots, prototypes, and legacy checks
status: Done
assignee: []
created_date: '2026-12-31T05:01:19Z'
updated_date: '2026-12-31T16:22:50Z'
field_updated_at:
  content: '2026-12-31T16:22:50.000Z'
labels:
  - cleanup
dependencies: []
priority: low
type: chore
ordinal: 10000
workflow_history:
  - at: '2026-12-31T05:01:19Z'
    status: To Do
  - at: '2026-12-31T16:22:50Z'
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
SSG-9 only removed ignored build/test clutter. The source-v0.3.9 branch still tracks preview/test PNGs, mini-options prototype HTML, preview-server.py, and old verify-v025 through verify-v027c scripts. Canonical tests referenced by .planning (verify-v027c.cjs and verify-i18n.cjs) must be preserved. Review the rest before deleting tracked files so README/docs references and source history are handled deliberately.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Inventory tracked root screenshots, mini-options prototypes, and version-specific verify scripts
- [x] #2 Identify files referenced by README, docs, or .planning
- [x] #3 Keep canonical verification tests and documentation assets
- [x] #4 Approve a final removal list before changing tracked files
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 The cleanup was completed through superseding task SSG-21 and verified against the current release tree.
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Closed as already completed through SSG-21. Commit `9d953dc` removed the obsolete mini-options prototypes, preview images, `preview-server.py`, and version-specific verification scripts. The current release tree keeps the four README screenshots, application assets, and current automated tests. No obsolete prototype or legacy verification files remain outside historical Git history.
<!-- SECTION:NOTES:END -->
