---
id: decision-1
title: Unanswered phase reminders remain active until the user acts
date: '2026-12-31T04:47:00Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
A phase reminder must not disappear when a popup, toast, or notification is dismissed or expires. The user explicitly approved follow-up cadences: sit-to-stand reminders repeat every 5 minutes by default and stand-to-move reminders repeat every 2 minutes by default, with configurable intervals. Follow-up copy should ask whether the user is standing or moving rather than repeat the initial instruction verbatim.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Keep the underlying transition pending until confirm, explicit snooze, skip, or reset. Every dismissal or timeout other than an explicit user action schedules another presentation. Sit-to-stand follow-ups ask 'Hey, are you standing?' every 5 minutes by default. Stand-to-move follow-ups ask 'Hey, are you moving?' every 2 minutes by default. Re-present through the normal delivery channels and also surface the pending prompt when the app window or tray is opened. The cadence and copy for move-to-sit ('Time to sit') must be explicitly approved before implementation.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
No delivery channel may silently freeze the timer. Follow-up timers must survive window closes and app restarts. Copy and test coverage expand across every supported locale and delivery channel.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
One-time fixed snooze only (rejected because dismissal can still end the reminder); repeated identical prompts without context (rejected because follow-up copy should ask about current behavior); single hard-coded cadence (rejected because the user requested configurable intervals).
<!-- SECTION:ALTERNATIVES:END -->

