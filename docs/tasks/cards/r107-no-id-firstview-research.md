# R107 · No ID (firstVIEW research) — firstVIEW link/evidence and image retention review

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** PARTIAL — gap remains  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** D&G firstVIEW Look 1 links documented and selected-file review exists; catalog-wide matching and live firstVIEW retrieval/save open.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Live firstVIEW gallery scan/catalog matching and real selected file save still open.

## Work
Review existing D&G Spring 2011 firstVIEW links and logged Look 1 runway/detail pair. Compare inspected on-page identifiers and exact show/look to source links; sync only selected blank fields or authorized additional photo in test archive; catalog-wide matching separate.

## Deliverable
Per-look source match matrix, local selected save result and live failures

## Acceptance criteria
Actual matching photo evidence, source/credit/rights preserved; unmatched/uncertain stays missing; no wrong-show links; selected only and no duplicate image.

## Boundaries
Do not download unauthorized photos, match by look number alone or backfill original 131.

## Model recommendation
- Quality-first: Opus 5.6 + web
- Economical option: Sonnet 5.6 + web; DeepSeek V4.1 Flash (1214) for candidate links
- Suggested effort / output: Medium; 1–2k per verified source batch
- Review or escalation: Check accessible primary pages for credit, rights and source dates; distinguish verified links from hypotheses.
- Handoff eligibility: NO — project inputs needed. Needs existing repository, actual artifact, source records/visuals, current state, or direct validation; a generic answer would not complete the remaining scope.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/src/lib/firstview-links.ts
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/CHANGELOG.md
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/docs/DEVELOPMENT.md#local-import-and-recovery-checks
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/CHANGELOG.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/lib/collection-review.server.ts
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/lib/firstview-links.ts
- https://github.com/sqqnsn/screenshot-exact/commit/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
