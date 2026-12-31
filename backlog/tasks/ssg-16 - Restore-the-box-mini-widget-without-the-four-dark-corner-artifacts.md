---
id: SSG-16
title: Restore the box mini widget without the four dark corner artifacts
status: Done
assignee: []
created_date: '2026-12-31T09:22:50Z'
updated_date: '2026-12-31T15:02:17Z'
field_updated_at:
  status: '2026-12-31T15:02:17.004Z'
  content: '2026-12-31T15:01:58.138Z'
labels:
  - mini
  - visual
dependencies: []
priority: high
type: bug
ordinal: 16000
workflow_history:
  - at: '2026-12-31T09:22:50Z'
    status: To Do
  - at: '2026-12-31T09:41:53Z'
    from: To Do
    status: In Progress
    checked: {ac: [1, 2, 3, 4]}
  - at: '2026-12-31T15:02:17Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
v0.4.5 removed all surfaces in mini mode, which turned the widget into a floating ring only. The user wants the box widget back by default (readable dark glass card like v0.4.4) with the four dark corner slivers removed. Root cause of the corner slivers: the .app shell gradient (radius 20px) peeked out behind the .card (radius 14px).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Box mode mini widget paints one rounded card surface filling the 130x110 window with readable opaque background in dark and light themes
- [x] #2 No shell gradient, dark triangles, or artifacts remain at the four rounded corners
- [x] #3 Mini ring disc, dot column, quick settings panel, pending next-action display, and click-to-start behavior still work in box mode
- [x] #4 Full-mode card styling is unchanged
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 secondjudge_gate returned auto accept on the final diff, test output, and claims; receipt recorded in notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Keep html.is-mini-mode .app transparent; move the gradient background onto html.is-mini-mode .card with radius 14 filled to the window edge; restore light box card; restore box ring track tokens.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
v0.4.6 implemented: html.is-mini-mode .app is transparent; .card paints the theme gradient at 14px in dark and opaque #ffffff in light; box ring track tokens restored (rgba(0,0,0,0.26) / rgba(20,22,40,0.04)). Verified in installed v0.4.6.0: box inner 130x110, app bg rgba(0,0,0,0), radius 0px, card radius 14px, 1px border, gradient background, dots 5 visible, quick panel + ring click-proof via unit tests. Screenshot pixels: corners alpha 15-49 pure black (faint drop shadow only), interior alpha 255. npm test 42/42.

Second Judge gate NOT auto-accepted (DoD left unchecked): call 1 action=escalate (3 verified, 2 unsupported); call 2 with extra source excerpts action=escalate/review, composite 0.815, safe_to_apply 0.86, correctness 1.95, spec 1.89, 1 verified / 1 unsupported.

Audited 2026-12-31: all acceptance criteria are checked, npm test passed 53/53, v0.4.9 is publicly released with Windows/Linux/macOS artifacts, and the task's recorded verification evidence matches the current tree.

Operator override: user explicitly authorized completion.
<!-- SECTION:NOTES:END -->
