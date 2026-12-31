---
id: SSG-1
title: Re-present unanswered phase reminders until the user acts
status: Done
assignee: []
created_date: '2026-12-31T04:47:41Z'
updated_date: '2026-12-31T15:02:14Z'
field_updated_at:
  status: '2026-12-31T15:02:14.558Z'
  content: '2026-12-31T15:01:55.659Z'
labels:
  - reminders
  - reliability
dependencies: []
references:
  - main.js:504
  - main.js:594
  - popup.html:482
  - index.html:2848
decisions:
  - decision-1
priority: high
type: bug
ordinal: 1000
workflow_history:
  - at: '2026-12-31T04:47:41Z'
    status: To Do
  - at: '2026-12-31T05:41:39Z'
    from: To Do
    status: In Progress
    checked: {ac: [1, 2, 3, 4, 5, 6]}
  - at: '2026-12-31T15:02:14Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Current transition delivery can leave pendingTransition set while the timer is stopped and no future presentation is scheduled. The default floating popup closes through transition:closePopup without snoozing; a native notification dismissal is not handled; notification-unsupported branches return without fallback. The in-app popover is inconsistent because its own close path does snooze.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Dismissing, closing, or expiring any reminder schedules the next follow-up without advancing the phase
- [x] #2 Sit-to-stand follows up every 5 minutes by default and stand-to-move every 2 minutes by default, with interval settings validated
- [x] #3 Follow-up copy asks whether the user is standing or moving as specified in decision-1
- [x] #4 Move-to-sit cadence and copy are explicitly approved before implementation
- [x] #5 Opening the app with a pending transition surfaces the current prompt and actions
- [x] #6 Integration tests cover floating popup, in-app popover, native notification, reopen, and unsupported-notification paths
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
