# R048 · Footwear 01 — Reusable shoe recipe resolver

[Task register](../README.md) · [The Eye / footwear](../README.md)

**Status:** DONE — Git scope  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** Pure resolver implemented and tested for ancestry/changed fields. Original resolver deliverable complete; on-foot geometry separate.

## Context / prerequisites
The Eye footwear studies use stable plate and glossary identifiers, controlled views, real photo comparisons and an independent foot vs last vs shoe model. Geometry must be supported by evidence; F02 is the exposed-foot master candidate, F01 feedback found missing midfoot/ball thickness.

Remaining: Keep integrated work. Validate signed-in rendered plates/navigation and photo anatomy; do not rerun unrelated card.

## Work
Use resolveFootwear(id, recipes) existing strict contract. Verify arbitrary order, duplicate global ID, unknown/missing parent, cycle, completeness before compatibility, explicit false, deterministic changed list vs direct parent.

## Deliverable
Standalone TypeScript conformance tests

## Acceptance criteria
All ten parts resolved, invalid recipe gives typed issue, no mutation or defaults; plate ID never tag.

## Boundaries
Already integrated b24b3570; no geometry redesign, only focused checks.

## Model recommendation
- Quality-first: None — completed/covered
- Economical option: No model needed
- Suggested effort / output: 0 new tokens
- Review or escalation: Do not reassign; preserve original evidence or use the canonical linked card.
- Handoff eligibility: NO — existing / covered. Completed or overlapping existing scope. No new assignment just because a prompt is standalone.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/src/lib/resolve-footwear.ts
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/DEVELOPMENT.md#footwear-atlas-integration
- https://github.com/sqqnsn/screenshot-exact/commit/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
