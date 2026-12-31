---
id: SSG-2
title: Persist and restore timer state across app restarts and updates
status: In Progress
assignee: []
created_date: '2026-12-31T04:47:41Z'
updated_date: '2026-12-31T05:41:40Z'
field_updated_at:
  status: '2026-12-31T05:41:40.014Z'
  content: '2026-12-31T05:41:40.014Z'
labels:
  - reminders
  - reliability
dependencies: []
references:
  - main.js:258
  - main.js:1505
priority: high
type: bug
ordinal: 2000
workflow_history:
  - at: '2026-12-31T04:47:41Z'
    status: To Do
  - at: '2026-12-31T05:41:40Z'
    from: To Do
    status: In Progress
    checked: {ac: [1, 2, 3, 4]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
timerState exists only in memory. On launch the app always resets to the start of sit, paused unless autoStart is enabled, so quit, crash, restart, or update discards phase progress and any pending reminder.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Persist active phase, remaining time or absolute target, running/paused state, and pending transition/follow-up metadata
- [x] #2 Restore elapsed time correctly after a restart while preserving an explicit paused state
- [x] #3 Restored pending reminders schedule or display their next presentation immediately
- [x] #4 Restart tests cover running, paused, pending, and update-install scenarios
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 secondjudge_gate returned auto accept on the final diff, test output, and claims; receipt recorded in notes.
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implementation completed in the working tree; npm test passed 20/20 and v0.4.1 was built, installed, and launched locally. Final secondjudge_gate returned escalate (not auto): 0 contradictions, but insufficient confidence for auto-approval. DOD remains unchecked and the task is not marked Done pending user testing and review.
<!-- SECTION:NOTES:END -->
