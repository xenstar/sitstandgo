---
id: SSG-9
title: Clean reproducible local build and test artifacts
status: Done
assignee: []
created_date: '2026-12-31T04:57:16Z'
updated_date: '2026-12-31T05:01:43Z'
field_updated_at:
  status: '2026-12-31T05:00:51.810Z'
  content: '2026-12-31T05:01:43.539Z'
labels:
  - cleanup
dependencies: []
priority: medium
type: chore
ordinal: 9000
workflow_history:
  - at: '2026-12-31T04:57:16Z'
    status: In Progress
  - at: '2026-12-31T05:00:51Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2, 3, 4], dod: [1]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Audit the local SitStandGo workspace against the latest GitHub release and remove only superseded or regenerable clutter while preserving source, dependencies, planning context, and the current verified release build.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 GitHub latest release and local v0.4.1 hashes are recorded
- [x] #2 Superseded local build directories are removed safely
- [x] #3 Old ignored logs and temporary screenshots are removed
- [x] #4 Source, node_modules, current dist-v0.4.1, planning notes, Backlog board, and CodeGraph state are preserved
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 secondjudge_gate returned auto accept on the final diff, test output, and claims; receipt recorded in notes.
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Cleanup executed. GitHub latest release verified as v0.4.1. Local dist-v0.4.1 assets matched the four published GitHub SHA-256 digests. Removed dist, dist-v0.4.0, dist-v039, .opencode/tmp, ten git-gui screenshots, capture-running.png, and seven root log files: 22 items, 1,938.74 MB reclaimed, 0 failures. Removed the remaining empty .opencode directory separately. Follow-up verification returned RemovedTargetsStillPresent=0 and PreservedTargetsMissing=0 for dist-v0.4.1, node_modules, .planning, .codegraph, AGENTS.md, backlog, and application source. git status still shows the same 20 pre-existing modified source files plus untracked backlog/. 🧑‍⚖️ Second Judge: ✅ Checked and approved — no action needed. (secondjudge_gate; 6/6 statements confirmed)
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Confirmed GitHub latest release v0.4.1 and exact SHA-256 matches for all four local dist-v0.4.1 release assets. Removed superseded dist, dist-v0.4.0, and dist-v039; old .opencode/tmp screenshots; ignored GUI/capture screenshots; and root logs. Reclaimed 1,938.74 MB across 22 items plus the empty .opencode directory. Preserved source changes, node_modules, dist-v0.4.1, .planning, AGENTS.md, backlog/, and .codegraph.
<!-- SECTION:FINAL_SUMMARY:END -->
