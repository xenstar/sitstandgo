---
id: SSG-7
title: Play exactly one transition sound per reminder channel
status: Done
assignee: []
created_date: '2026-12-31T04:47:42Z'
updated_date: '2026-12-31T15:02:15Z'
field_updated_at:
  status: '2026-12-31T15:02:15.718Z'
  content: '2026-12-31T15:01:56.810Z'
labels:
  - ux
  - audio
dependencies: []
references:
  - main.js:453
  - main.js:504
  - main.js:552
  - index.html:2898
priority: medium
type: bug
ordinal: 7000
workflow_history:
  - at: '2026-12-31T04:47:43Z'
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
The main process starts bundled audio before selecting a channel. Stand-to-move also calls playPhaseTransitionSound inside the in-app popover, producing two bundled sounds plus a system beep. Hidden-window native notifications and stand-to-move combine bundled audio, system beep, and the OS notification sound.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Assign sound ownership to one layer per delivery channel
- [x] #2 Native notifications are silent when the app plays its own chime and vice versa
- [x] #3 In-app popover and floating popup each play at most one configured sound
- [x] #4 Tests use mocked audio and notification APIs to assert call counts by channel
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
