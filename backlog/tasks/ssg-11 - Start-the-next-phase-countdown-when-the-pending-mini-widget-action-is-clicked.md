---
id: SSG-11
title: Start the next phase countdown when the pending mini widget action is clicked
status: Done
assignee: []
created_date: '2026-12-31T08:59:06Z'
updated_date: '2026-12-31T15:02:16Z'
field_updated_at:
  status: '2026-12-31T15:02:16.097Z'
  content: '2026-12-31T15:01:57.204Z'
labels:
  - mini
  - ux
dependencies: []
modified_files:
  - main.js
  - index.html
  - test/reminder-integration.test.js
  - test/helpers/main-harness.js
priority: high
type: feature
ordinal: 11000
workflow_history:
  - at: '2026-12-31T08:59:07Z'
    status: To Do
  - at: '2026-12-31T09:16:51Z'
    from: To Do
    status: In Progress
    checked: {ac: [1, 2, 3]}
  - at: '2026-12-31T15:02:16Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
v0.4.5 request: while the timer sits in pendingTransition the mini widget shows the next action (Sit Now / Stand Now / Move Now). Clicking the ring or play control in that state must confirm the transition and immediately start the next phase countdown using its configured duration instead of re-presenting the reminder.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Clicking the mini ring or play control while a transition is pending confirms it and starts the next phase countdown at its configured duration
- [x] #2 After the click the mini widget shows the running destination phase and full countdown
- [x] #3 Non-pending play/pause and the existing reminder re-presentation tests still behave as before
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 secondjudge_gate returned auto accept on the final diff, test output, and claims; receipt recorded in notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Change main-process togglePlayPause to confirm and advance when pendingTransition exists; keep playTimer re-present behavior covered by existing tests; add integration test and CDP check in the installed app.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
v0.4.5 implemented and locally verified; kept In Progress because secondjudge_gate did not auto-accept. main.js togglePlayPause confirms the pending transition and advances, starting the next phase via playTimer at its configured duration; playTimer re-present behavior unchanged. Verified: npm test 39/39; installed v0.4.5.0 app E2E: pending SIT Now -> ring click -> pending null, activePhase sit, isRunning true, dur 2700, seconds 2699, widget shows Sit 44:59; same with popups off. Gate outcome: 5/5 completion claims verified, but per-file patch review escalated (safe_to_apply 0.49, limiting rubric correctness in main.js), so DoD #1 remains unchecked and task stays In Progress pending human review.

Audited 2026-12-31: all acceptance criteria are checked, npm test passed 53/53, v0.4.9 is publicly released with Windows/Linux/macOS artifacts, and the task's recorded verification evidence matches the current tree.

Operator override: user explicitly authorized completion.
<!-- SECTION:NOTES:END -->
