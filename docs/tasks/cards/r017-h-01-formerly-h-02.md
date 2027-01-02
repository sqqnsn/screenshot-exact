# R017 · H-01 (formerly H-02) — Image variant parser

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** COVERED — alias/superseded  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** Comma-aware srcset and bestVariant are directly present. Exact standalone H-01 API/return not confirmed (current bestVariant is not the documented empty→null API). No duplicate parser.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Inspect existing variants parser for overlap; verify exact return before reissuing.

## Work
Use strict TypeScript standalone image variant parser contract parseSrcset/selectBestVariant with width, density, descriptorless, commas in URLs, relative URL and malformed entries. Compare existing parser before change.

## Deliverable
Two complete TS files or conformance report

## Acceptance criteria
Best variant deterministic; no naive comma splitting; invalid candidates ignored safely; no I/O or mutation; standalone Vitest tests.

## Boundaries
Do not duplicate existing parser if already conforms; preserve exact original contract.

## Model recommendation
- Quality-first: None — completed/covered
- Economical option: No model needed
- Suggested effort / output: 0 new tokens
- Review or escalation: Do not reassign; preserve original evidence or use the canonical linked card.
- Handoff eligibility: NO — existing / covered. Completed or overlapping existing scope. No new assignment just because a prompt is standalone.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/src/lib/harvester/extract-page.ts
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/src/lib/harvester/extract-page.ts
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/lib/harvester/extract-page.ts

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
