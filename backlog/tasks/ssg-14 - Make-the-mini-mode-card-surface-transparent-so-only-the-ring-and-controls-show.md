---
id: SSG-14
title: Make the mini-mode card surface transparent so only the ring and controls show
status: Done
assignee: []
created_date: '2026-12-31T08:59:07Z'
updated_date: '2026-12-31T15:02:16Z'
field_updated_at:
  status: '2026-12-31T15:02:16.647Z'
  content: '2026-12-31T15:01:57.762Z'
labels:
  - mini
  - visual
dependencies: []
modified_files:
  - index.html
  - test/widget-window.test.js
priority: high
type: bug
ordinal: 14000
workflow_history:
  - at: '2026-12-31T08:59:07Z'
    status: To Do
  - at: '2026-12-31T09:16:51Z'
    from: To Do
    status: In Progress
    checked: {ac: [1, 2, 3, 4]}
  - at: '2026-12-31T15:02:16Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
In mini mode the card still paints an opaque square glass panel that reads as a black tile on the desktop. The user wants the card transparent in mini mode because it is a widget, not a window. Full mode keeps the existing glass card.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Mini-mode card renders with transparent background and no card border, shadow, or backdrop blur
- [x] #2 The ring keeps a translucent inner disc that preserves label and countdown contrast on light and dark wallpapers in both themes
- [x] #3 Icon column icons remain legible over varied wallpapers
- [x] #4 Full-mode card styling and geometry are unchanged
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 secondjudge_gate returned auto accept on the final diff, test output, and claims; receipt recorded in notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Override html.is-mini-mode .card to transparent; tune ring-track fill per theme as the only scrim; add subtle icon drop-shadow; remove light-mode opaque white override; verify in installed app screenshots.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
v0.4.5 fixed and locally verified; kept In Progress because secondjudge_gate did not auto-accept. Installed-app screenshot pixel audit showed a first pass that made only .card transparent still left pixels outside the ring opaque rgb(21,25,53) because the full-mode .app gradient remained; added background: transparent and border-radius: 0 to html.is-mini-mode .app. Final installed-app CDP screenshot pixels (0,0),(1,1),(2,55),(65,1),(125,55),(65,108) all alpha 0; computed card bg rgba(0,0,0,0), border 0px none, shadow none, blur none. Ring track dark rgba(10,14,26,0.62), light rgba(255,255,255,0.74); icon column drop-shadow tuned per theme. Full-mode .card still uses --card-fill tokens. Gate escalated on patch review (claims verified); DoD #1 unchecked.

Audited 2026-12-31: all acceptance criteria are checked, npm test passed 53/53, v0.4.9 is publicly released with Windows/Linux/macOS artifacts, and the task's recorded verification evidence matches the current tree.

Operator override: user explicitly authorized completion.
<!-- SECTION:NOTES:END -->
