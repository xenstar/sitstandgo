---
id: SSG-8
title: Fall back when native notifications are unavailable
status: Done
assignee: []
created_date: '2026-12-31T04:47:43Z'
updated_date: '2026-12-31T15:02:15Z'
field_updated_at:
  status: '2026-12-31T15:02:15.905Z'
  content: '2026-12-31T15:01:57.002Z'
labels:
  - reminders
  - platforms
dependencies: []
references:
  - main.js:504
  - main.js:552
priority: medium
type: bug
ordinal: 8000
workflow_history:
  - at: '2026-12-31T04:47:43Z'
    status: To Do
  - at: '2026-12-31T05:41:41Z'
    from: To Do
    status: In Progress
    checked: {ac: [1, 2, 3]}
  - at: '2026-12-31T15:02:15Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
When floatingPopup is off, mini mode is on or the main window is hidden, fireOsTransitionToast returns immediately if Notification.isSupported() is false. The timer remains stopped with an unfollowed pendingTransition.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Unsupported or failed native notifications select a visible fallback such as the floating popup
- [x] #2 Fallback selection shares the same persistent follow-up state machine
- [x] #3 Tests cover unsupported notifications, notification construction errors, and all three delivery modes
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
