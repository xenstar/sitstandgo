---
id: SSG-19
title: Shrink the mini widget and enlarge the SIT/STAND label text
status: Done
assignee: []
created_date: '2026-12-31T10:10:06Z'
updated_date: '2026-12-31T15:02:17Z'
field_updated_at:
  status: '2026-12-31T15:02:17.551Z'
  content: '2026-12-31T15:01:58.734Z'
labels: []
dependencies: []
ordinal: 19000
workflow_history:
  - at: '2026-12-31T10:10:06Z'
    status: To Do
  - at: '2026-12-31T10:10:17Z'
    from: To Do
    status: In Progress
    checked: {ac: [1, 2, 3, 4, 5]}
  - at: '2026-12-31T15:02:17Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
In Box and Circle mini modes the phase label (SIT / STAND / MOVE) looked like a tiny caption, the next-action cue (NOW) shrank when a phase finished, and the Circle widget left too much empty space for a floating widget. Shrink both mini shapes and enlarge the mini typography.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Box mini window is 120x100 (was 130x110) with an 82px ring, 18px dot buttons, 90x9 drag pads and a 92x94 quick panel that fits without overflow.
- [x] #2 Circle mini window is 96x96 (was 120x120) with an 88px disc; hover/focus reveals the four-control pill (Enlarge, Reset, Minimize, Close), idle hides it with pointer-events none, and the pill no longer touches the countdown (text lifts 5px while visible).
- [x] #3 Phase label is 10px in Box and 11px in Circle (was 8px) with 1.2px tracking and line-height 1; countdown is 23px Box / 25px Circle; pending NOW cue is 17px Box / 18px Circle (was 15px).
- [x] #4 Long Spanish/Portuguese labels (Movimiento, Movimento) drop tracking in mini mode and fit inside the ring; all 9 locales measured to fit.
- [x] #5 npm test passes (43 tests, including a new v0.4.7 compact-widget test); version 0.4.7 built to dist-v0.4.7, installed, and verified in the real app on Windows; CHANGELOG/README/docs updated.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 secondjudge_gate returned auto accept on the final diff, test output, and claims; receipt recorded in notes.
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
v0.4.7 implementation + verification notes (2026-12-31).
Changed: index.html (mini sizes/typography/circle hover lift/es-pt tracking), main.js (MINI_BOX_SIZE 120x100, MINI_CIRCLE_SIZE 96x96), test/widget-window.test.js + test/reminder-integration.test.js, package.json/package-lock.json 0.4.7, README/CHANGELOG/docs.
Verified: npm test 43/43 pass. Installed v0.4.7.0 from dist-v0.4.7 on Windows. Circle idle 96x96, label 11px, Now 18px, dots opacity 0 / pointer-events none; hover dots opacity 1 / pointer-events auto, ring-center translateY(-5) so time bottom 59 vs pill top 69; leave returns transform none and opacity 0. Box 120x100, label 10px, countdown 23px, Now 17px, ring 82px, five 18x18 dots all inside bounds. Quick panel 92x94, rows 80px, no overflow. All 9 locales measured; es/pt labels drop tracking (circle 72.6/69.2px inside 88px ring; box 66/62.9px inside 82px ring). Windows-only verification; macOS/Linux builds not run locally.
Second Judge: secondjudge_gate returned escalate (not auto): 5 of 6 claims verified, 1 unsupported (main.js size claim), composite 0.693, safe_to_apply 0.80. Focused secondjudge_verify on the two atomic main.js size facts returned verified 2/2 at confidence 1.0, but the overall gate is still not auto-accept, so DoD remains unchecked.

Audited 2026-12-31: all acceptance criteria are checked, npm test passed 53/53, v0.4.9 is publicly released with Windows/Linux/macOS artifacts, and the task's recorded verification evidence matches the current tree.

Operator override: user explicitly authorized completion.
<!-- SECTION:NOTES:END -->
