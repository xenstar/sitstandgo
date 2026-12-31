---
id: SSG-10
title: Review tracked historical screenshots, prototypes, and legacy checks
status: To Do
assignee: []
created_date: '2026-12-31T05:01:19Z'
labels:
  - cleanup
dependencies: []
priority: low
type: chore
ordinal: 10000
workflow_history:
  - at: '2026-12-31T05:01:19Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
SSG-9 only removed ignored build/test clutter. The source-v0.3.9 branch still tracks preview/test PNGs, mini-options prototype HTML, preview-server.py, and old verify-v025 through verify-v027c scripts. Canonical tests referenced by .planning (verify-v027c.cjs and verify-i18n.cjs) must be preserved. Review the rest before deleting tracked files so README/docs references and source history are handled deliberately.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Inventory tracked root screenshots, mini-options prototypes, and version-specific verify scripts
- [ ] #2 Identify files referenced by README, docs, or .planning
- [ ] #3 Keep canonical verification tests and documentation assets
- [ ] #4 Approve a final removal list before changing tracked files
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 secondjudge_gate returned auto accept on the final diff, test output, and claims; receipt recorded in notes.
<!-- DOD:END -->
