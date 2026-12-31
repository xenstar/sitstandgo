---
id: SSG-6
title: Reject stale prompt actions after reset or a newer transition
status: Done
assignee: []
created_date: '2026-12-31T04:47:42Z'
updated_date: '2026-12-31T15:02:15Z'
field_updated_at:
  status: '2026-12-31T15:02:15.531Z'
  content: '2026-12-31T15:01:56.606Z'
labels:
  - state-integrity
dependencies: []
references:
  - main.js:587
  - main.js:619
  - main.js:696
  - main.js:713
priority: medium
type: bug
ordinal: 6000
workflow_history:
  - at: '2026-12-31T04:47:42Z'
    status: To Do
  - at: '2026-12-31T05:41:40Z'
    from: To Do
    status: In Progress
    checked: {ac: [1, 2, 3, 4]}
  - at: '2026-12-31T15:02:15Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
resetPhase clears pendingTransition but does not close or invalidate the existing floating popup. transitionIdMatches accepts missing IDs when no transition is pending, so stale confirm can log a false confirmation and stale snooze can add time to the newly reset phase.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Reset closes or invalidates all prior prompt surfaces and action IDs
- [x] #2 Missing IDs are accepted only for explicit trusted tray/main controls, not stale renderer actions
- [x] #3 Stale confirm, snooze, and skip calls are no-ops after reset or a newer transition
- [x] #4 Tests cover stale actions from both floating popup and main-window popover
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
