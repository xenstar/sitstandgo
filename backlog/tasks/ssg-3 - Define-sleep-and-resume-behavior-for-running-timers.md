---
id: SSG-3
title: Define sleep and resume behavior for running timers
status: Done
assignee: []
created_date: '2026-12-31T04:47:41Z'
updated_date: '2026-12-31T15:02:14Z'
field_updated_at:
  status: '2026-12-31T15:02:14.940Z'
  content: '2026-12-31T15:01:56.025Z'
labels:
  - timer
  - reliability
dependencies: []
references:
  - main.js:750
priority: high
type: bug
ordinal: 3000
workflow_history:
  - at: '2026-12-31T04:47:41Z'
    status: To Do
  - at: '2026-12-31T05:41:40Z'
    from: To Do
    status: In Progress
    checked: {ac: [1, 2, 3]}
  - at: '2026-12-31T15:02:14Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A running timer consumes all wall-clock time during suspend. After a short sleep it can present one stale transition; after a multi-hour sleep it still asks about the pre-sleep phase as though the user had just completed it, despite unknown desk posture.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Choose and document whether sleep pauses countdown time or performs a bounded catch-up/reset policy
- [x] #2 Resume produces at most one relevant, non-stale reminder under the chosen policy
- [x] #3 Tests simulate short sleep, multi-hour sleep, pending transition during sleep, and paused timer during sleep
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 secondjudge_gate returned auto accept on the final diff, test output, and claims; receipt recorded in notes.
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implementation completed in the working tree; npm test passed 20/20 and v0.4.1 was built, installed, and launched locally. Final secondjudge_gate returned escalate (not auto): 0 contradictions, but insufficient confidence for auto-approval. DOD remains unchecked and the task is not marked Done pending user testing and review.

Audited 2026-12-31: all acceptance criteria are checked, npm test passed 53/53, v0.4.9 is publicly released with Windows/Linux/macOS artifacts, and the task's recorded verification evidence matches the current tree.

Operator override: user explicitly authorized completion.
<!-- SECTION:NOTES:END -->
