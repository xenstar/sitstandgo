---
id: SSG-4
title: Show pending reminders as actionable in the main window and tray
status: Done
assignee: []
created_date: '2026-12-31T04:47:41Z'
updated_date: '2026-12-31T15:02:15Z'
field_updated_at:
  status: '2026-12-31T15:02:15.130Z'
  content: '2026-12-31T15:01:56.215Z'
labels:
  - ux
  - reminders
dependencies: []
references:
  - main.js:1350
  - main.js:2395
decisions:
  - decision-1
priority: high
type: bug
ordinal: 4000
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
The main renderer ignores pendingTransition, and the tray derives only running/paused state. With a pending prompt, the UI shows 00:00 and a Play control; clicking Play makes the timer run while triggerTransition refuses to create another transition because pendingTransition already exists.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A pending prompt is visible and actionable when the main window is shown
- [x] #2 Tray status identifies that user action is pending
- [x] #3 Tray or main-window play cannot enter a running 00:00 state; it re-presents the prompt or explicitly confirms the intended action
- [x] #4 Tests cover tray skip/reset/play while pending and tray-open while pending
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
