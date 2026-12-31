---
id: SSG-18
title: 'Circle mode: reveal controls on hover and make the circle draggable'
status: Done
assignee: []
created_date: '2026-12-31T09:22:50Z'
updated_date: '2026-12-31T15:02:17Z'
field_updated_at:
  status: '2026-12-31T15:02:17.371Z'
  content: '2026-12-31T15:01:58.537Z'
labels:
  - mini
  - ux
dependencies: []
priority: high
type: feature
ordinal: 18000
workflow_history:
  - at: '2026-12-31T09:22:50Z'
    status: To Do
  - at: '2026-12-31T09:42:06Z'
    from: To Do
    status: In Progress
    checked: {ac: [1, 2, 3, 4]}
  - at: '2026-12-31T15:02:17Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
In circle mode, hovering the circle should reveal enlarge, reset, minimize, and close. The circle must be draggable to move the window anywhere. Clicking without dragging still plays/pauses or starts the pending next action. Use a manual pointer-driven window move through main-process screen cursor deltas instead of -webkit-app-region drag, because drag regions swallowed clicks on child buttons on Windows.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Circle mode shows a readable circular widget with the ring filling the window and no box card
- [x] #2 Hovering or focusing the circle reveals the enlarge, reset, minimize, and close buttons; moving the pointer away hides them; buttons work
- [x] #3 Pressing and dragging the circle moves the window; a plain click still triggers play/pause or start-next-action
- [x] #4 Drag works cross-platform through screen.getCursorScreenPoint and BrowserWindow.setPosition and is covered by harness tests
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 secondjudge_gate returned auto accept on the final diff, test output, and claims; receipt recorded in notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Add window:dragStart/dragMove/dragEnd IPC using screen cursor deltas and current bounds; preload API; renderer pointerdown/move/up with 4px threshold and click suppression; CSS hover/focus-within pill row; hide gear and drag pads in circle; tests.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
v0.4.6 implemented: circle 120x120, ring-wrap 112x112 centered, card transparent radius 50%, ring-track fill rgba(12,16,30,0.90) dark / rgba(255,255,255,0.94) light. Hover/focus-within reveals bottom pill with Enlarge, Reset, Minimize, Close (gear + box drag pads + quick panel hidden in circle); hidden state opacity 0 and pointer-events none. Pointerdown/move/up on ring-wrap calls window.api.startWindowDrag/moveWindowDrag/endWindowDrag; main moves window by screen cursor delta; 4px threshold, pointer capture, click suppression flag consumed by click handler and reset on next pointerdown. Unit tests cover IPC size/drag math. Installed v0.4.6.0 E2E: idle dots opacity 0/PE none -> hover opacity 1/PE auto -> leave opacity 0; Enlarge click expanded to 380x540; Reset reset timer 2594s -> 2700s; drag moved window +45px x (and y by cursor delta), dragging class toggled, timer kept running (no play/pause toggle).

Second Judge gate NOT auto-accepted (DoD left unchecked): gate call 1 verified the drag claim at confidence 1.0 and the box claim at 0.97; the hover-controls claim was flagged unsupported in both calls (0.29 verified / 0.71 unsupported), despite CSS excerpt + CDP E2E log; overall action escalate/review.

Audited 2026-12-31: all acceptance criteria are checked, npm test passed 53/53, v0.4.9 is publicly released with Windows/Linux/macOS artifacts, and the task's recorded verification evidence matches the current tree.

Operator override: user explicitly authorized completion.
<!-- SECTION:NOTES:END -->
