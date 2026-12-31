---
id: SSG-17
title: Add a Mini widget shape setting with Box and Circle choices
status: Done
assignee: []
created_date: '2026-12-31T09:22:50Z'
updated_date: '2026-12-31T15:02:17Z'
field_updated_at:
  status: '2026-12-31T15:02:17.186Z'
  content: '2026-12-31T15:01:58.344Z'
labels:
  - mini
  - settings
dependencies: []
priority: high
type: feature
ordinal: 17000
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
Users should choose between the square/box mini widget and a circle mini widget. Default stays box. Setting miniShape (box|circle) persisted in settings-store, a segmented control in full Settings, localized in 9 locales. Main process sizes the mini window from the shape: box 130x110, circle 120x120.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 settings-store defaults miniShape to box and settings:set rejects values other than box or circle
- [x] #2 Full Settings shows a Mini widget shape segmented control (Box / Circle) in all 9 locales
- [x] #3 Choosing Circle resizes mini mode to the circle window and choosing Box returns to 130x110; full mode stays 380x540
- [x] #4 Renderer applies data-mini-shape so CSS can switch layouts
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 secondjudge_gate returned auto accept on the final diff, test output, and claims; receipt recorded in notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Add setting default + validation; helper for mini window size and reuse in window:setMiniMode; react to settings:set miniShape while in mini mode; add segmented row, JS handler, locale strings; tests.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
v0.4.6 implemented: settings-store DEFAULTS.miniShape='box'; settings:set rejects anything but 'box'/'circle' (unit tested); #row-mini-shape segmented control Box/Circle added to full Settings; settings.miniShape strings added to all 9 locales (locale test passes); main resizes mini window Box 130x110 / Circle 120x120 and full stays 380x540 (unit test + installed-app E2E inner sizes); renderer applyMiniShape sets html[data-mini-shape], aria-checked and is-active, called at init. Installed v0.4.6.0 E2E: clicking the Circle option in the real settings control switched the widget to 120x120 circle.

Second Judge gate NOT auto-accepted (DoD left unchecked): review call 2 verified this claim at 0.94 confidence, but overall gate action stayed escalate/review (test_gap confidence below review threshold).

Audited 2026-12-31: all acceptance criteria are checked, npm test passed 53/53, v0.4.9 is publicly released with Windows/Linux/macOS artifacts, and the task's recorded verification evidence matches the current tree.

Operator override: user explicitly authorized completion.
<!-- SECTION:NOTES:END -->
