# P138 · PERF-001 (overfetch alias) — Eliminate unnecessary Harvester fetches

[Task register](../README.md) · [The Eye / candidate backlog](../README.md)

**Status:** READY — not confirmed done  
**Mode:** CANDIDATE DRAFT / NOT ASSIGNED  
**Evidence:** Library benchmark prep  
**Current audit:** Optimization proposal; code suspects or design only. No actual PERF-001 baseline measurements documented; measure first.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Measure latest code before change.

## Work
After measured PERF-001 audit, check Jobs/Sources/References route hooks and server signing. Split page-specific queries to avoid 50 unused retained previews outside reference views; regression verify selection/job state/auth.

## Deliverable
Targeted patch proposal + before/after measurement plan

## Acceptance criteria
Actual baseline and changed request count, no cross-owner leak, job/source view renders without unneeded signing, reference gallery unchanged.

## Boundaries
Proposal distinct from PERF-001 audit; no blind optimization.

## Model recommendation
- Quality-first: Codex / GPT-6.2 Sol
- Economical option: Browser/DevTools + Luna for summarizing
- Suggested effort / output: Low for measurements; medium for code analysis; ≤1k report
- Review or escalation: Measure cold/warm baseline before optimizing; real timing requires environment and reproducible dataset.
- Handoff eligibility: NO — project inputs needed. Proposed scope needs an approved narrow card and/or actual project evidence first. No no-context assignment presumed.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/components/harvester-workspace.tsx

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
