---
id: SSG-12
title: Add a master Popup notifications switch that suppresses every popup channel
status: Done
assignee: []
created_date: '2026-12-31T08:59:07Z'
updated_date: '2026-12-31T15:02:16Z'
field_updated_at:
  status: '2026-12-31T15:02:16.285Z'
  content: '2026-12-31T15:01:57.394Z'
labels:
  - notifications
  - settings
dependencies: []
modified_files:
  - main.js
  - settings-store.js
  - index.html
  - test/reminder-integration.test.js
  - locales/en.json
priority: high
type: feature
ordinal: 12000
workflow_history:
  - at: '2026-12-31T08:59:07Z'
    status: To Do
  - at: '2026-12-31T09:16:51Z'
    from: To Do
    status: In Progress
    checked: {ac: [1, 2, 3, 4, 5]}
  - at: '2026-12-31T15:02:16Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Users can turn pop-ups off. The existing floatingPopup setting only controls the floating popup style, so v0.4.5 adds a master popupNotifications setting (default true). When off, no popup reminders are delivered at all; the timer still enters pending state and the mini widget and tray stay actionable.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 settings-store defaults popupNotifications to true and persists changes
- [x] #2 When off, floating popup, native notification, in-app popover, and follow-up popup delivery are all suppressed and pendingPrompt is null
- [x] #3 The timer still enters pendingTransition, the mini widget shows the next action and shakes, and one bundled chime plays when Notification sound is on
- [x] #4 Turning the switch off while a reminder is pending clears the follow-up and closes open popups; turning it on re-presents the reminder
- [x] #5 Full Settings shows a Popup notifications row in all nine locales
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 secondjudge_gate returned auto accept on the final diff, test output, and claims; receipt recorded in notes.
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Gate deliverPendingReminder, schedulePendingFollowUp and buildSnapshot pendingPrompt on popupNotifications; react to settings:set; add locale strings and integration tests.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
v0.4.5 implemented and locally verified; kept In Progress because secondjudge_gate did not auto-accept. popupNotifications default true; buildSnapshot pendingPrompt gated; deliverPendingReminder returns after one optional chime when off; schedulePendingFollowUp clears followUpAt; settings:set validates boolean, off clears follow-up/closes floating popup/broadcasts, on calls presentPendingReminder(popup-enabled); renderer closes in-app popover when pendingPrompt is null. Strings added in all 9 locales. Verified by 3 new integration tests and installed-app E2E (popups off: pending sit, pendingPrompt null, followUpAt null, popover hidden; ring click still starts 45-minute sit). Native OS toast and floating window suppression are proven by unit harness and code path; installed E2E used floatingPopup=false. Gate escalated on patch review (claims 5/5 verified); DoD #1 unchecked.

Audited 2026-12-31: all acceptance criteria are checked, npm test passed 53/53, v0.4.9 is publicly released with Windows/Linux/macOS artifacts, and the task's recorded verification evidence matches the current tree.

Operator override: user explicitly authorized completion.
<!-- SECTION:NOTES:END -->
