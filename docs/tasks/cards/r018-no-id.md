# R018 · No ID — Manual collection import from approved image folders

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** PARKED / unconfirmed  
**Mode:** CONDITIONAL / PARKED OR PARTIAL  
**Evidence:** GitHub — current code/docs  
**Current audit:** Manual approved local image-folder import explicitly parked; saved-HTML import is not the same thing.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Keep deferred until core signed-in import reliable; do not treat as implemented merely because saved HTML exists.

## Work
Design local press-kit/folder intake for user-authorized files. Manifest tracks filename, exact source URL/credit/rights, show and documented look; preview selected records before import; reuse current storage and dedup.

## Deliverable
Design + fixture manifest, later implementation only after approval

## Acceptance criteria
Duplicate file can remain distinct documented reference; missing facts unknown; unselected files absent; original non-destructive.

## Boundaries
Parked until core browser import verified; no unapproved download or folder scan.

## Model recommendation
- Quality-first: If reopened: Codex / GPT-6.2 Sol
- Economical option: Codex / Luna for bounded edits; DeepSeek V4.1 Flash (1214) for isolated draft
- Suggested effort / output: 0 now; Medium; small diff, ≤2k report
- Review or escalation: Parked / unconfirmed; recover prior return and confirm need first. Needs checkout and tests; send only relevant files/contract, run exact checks; no blanket refactor.
- Handoff eligibility: NO — parked or unconfirmed. Not active. Recover context and existing work before any recommissioning.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/roadmap.md
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/roadmap.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/EYE-002-manual-harvester.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/roadmap.md

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
