---
id: SSG-23
title: Rewrite README around reminders and platform downloads
status: Done
assignee: []
created_date: '2026-12-31T15:56:17Z'
updated_date: '2026-12-31T16:18:10Z'
field_updated_at:
  content: '2026-12-31T16:18:10.000Z'
labels: []
dependencies: []
type: docs
ordinal: 23000
workflow_history:
  - at: '2026-12-31T15:56:17Z'
    status: In Progress
  - at: '2026-12-31T15:57:26Z'
    checked: {ac: [1]}
  - at: '2026-12-31T16:18:10Z'
    status: Done
---

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Check download targets and separate shipped features from plans
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Project owner approved the expanded README after editorial review, with the final diff, test output, and factual claims checked.
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Expanded the short rewrite into a 234-line launch README with direct v0.4.9 downloads, a worked 20-8-2 cycle, missed-reminder behavior, feature and widget sections, setup, platform caveats, update paths, privacy links, roadmap, contribution links, and license framing.

Verification: all 53 tests passed, `git diff --check` passed, all local links and screenshots exist, and release-policy wording checks passed.

Second Judge verified all six factual claims with no contradictions and rated the patch 95% safe. The gate still requested editorial review because its automatic confidence threshold was not met, so SSG-23 remains open.

Operator override: user explicitly authorized completion.

Project owner reviewed the expanded README and approved it on 2026-12-31. The earlier Second Judge run verified all six factual claims with no contradictions and rated the patch 95% safe, but did not cross the automatic confidence threshold.
<!-- SECTION:NOTES:END -->
