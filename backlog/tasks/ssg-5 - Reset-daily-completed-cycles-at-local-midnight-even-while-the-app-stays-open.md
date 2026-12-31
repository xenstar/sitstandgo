---
id: SSG-5
title: Reset daily completed cycles at local midnight even while the app stays open
status: Done
assignee: []
created_date: '2026-12-31T04:47:42Z'
updated_date: '2026-12-31T15:02:15Z'
field_updated_at:
  status: '2026-12-31T15:02:15.337Z'
  content: '2026-12-31T15:01:56.417Z'
labels:
  - stats
  - date-time
dependencies: []
references:
  - main.js:429
  - main.js:433
  - main.js:447
priority: medium
type: bug
ordinal: 5000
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
todayIsoDate uses UTC rather than the user's local calendar day, and rollover is checked only on app launch. A continuously running app carries yesterday's count into the first completion after midnight.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The day key uses the user's local calendar date
- [x] #2 Use the same day-key helper for load and increment paths
- [x] #3 Before incrementing, reset the count if the stored day differs from the current local day
- [x] #4 Tests cover UTC offset boundaries and an open app crossing local midnight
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
