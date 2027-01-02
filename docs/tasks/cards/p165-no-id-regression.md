# P165 · No ID (regression) — Resolve Almond toe navigation test failure

[Task register](../README.md) · [The Eye / candidate backlog](../README.md)

**Status:** OPEN — confirmed defect/blocker  
**Mode:** CANDIDATE DRAFT / NOT ASSIGNED  
**Evidence:** GitHub — current code/docs  
**Current audit:** Committed changelog reports 171/172 full tests; duplicate “Almond toe” navigation assertion remains. Docs-only HEAD does not fix it.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Inspect duplicated link and test contract; smallest change.

## Work
Reproduce duplicate Almond toe link assertion in current full suite, inspect whether duplicate accessible links are legitimate or navigation bug. Fix smallest correct product/test issue and rerun focused plus full suite.

## Deliverable
Minimal patch and test result

## Acceptance criteria
Clear cause and exact assertion; don't weaken test to hide duplication; all other navigation IDs and atlas content unchanged; report full result honestly.

## Boundaries
Must not modify unrelated taxonomy or report all tests pass without running.

## Model recommendation
- Quality-first: Codex / GPT-6.2 Sol
- Economical option: Codex / Luna for bounded edits; DeepSeek V4.1 Flash (1214) for isolated draft
- Suggested effort / output: Medium; small diff, ≤2k report
- Review or escalation: Needs checkout and tests; send only relevant files/contract, run exact checks; no blanket refactor.
- Handoff eligibility: NO — project inputs needed. Proposed scope needs an approved narrow card and/or actual project evidence first. No no-context assignment presumed.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/CHANGELOG.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/CHANGELOG.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/DEVELOPMENT.md#footwear-atlas-integration

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
