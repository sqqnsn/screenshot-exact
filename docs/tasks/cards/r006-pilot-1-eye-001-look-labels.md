# R006 · Pilot 1 / EYE-001 (look labels) — Read look labels

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** PARTIAL — gap remains  
**Mode:** DRAFT / NOT DISPATCHED  
**Evidence:** GitHub — current code/docs  
**Current audit:** Current extractPage reads closest data-look-number/data-look and retains alt/caption text only when permitted. General explicit textual Look N parsing still not established.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Fixture explicit labels vs inferred positioning/conflicting captions; avoid inventing numbers.

## Work
Create fixtures with explicit data-look-number/data-look, nested figure labels, textual alt/caption containing a numbered look, conflicting source evidence, and unlabeled photos. Inspect the newest parser; extend only missing documented-label cases.

## Deliverable
Parser test cases and isolated patch only if defect reproduced

## Acceptance criteria
Explicit corroborated positive integer survives; conflicts flagged; sequence or photo position never invented as a look; partial gallery warning retained.

## Boundaries
Do not rewrite extraction or infer numbering from filenames without evidence.

## Model recommendation
- Quality-first: Codex / GPT-6.2 Sol
- Economical option: Codex / Luna for bounded edits; DeepSeek V4.1 Flash (1214) for isolated draft
- Suggested effort / output: Medium; small diff, ≤2k report
- Review or escalation: First confirm this exact gap with a current fixture; do not repeat completed pilot scope. Needs checkout and tests; send only relevant files/contract, run exact checks; no blanket refactor.
- Handoff eligibility: CONDITIONAL — verify need first. Original pure prototype prompt can be used from its embedded contract, but current repo behavior must be checked first; do not commission a duplicate or stale fix.

## Historical pilot contract (conditional)
This older contract is preserved only for comparison. Confirm the remaining gap against current code before assigning it.

Read look numbers from image labels

- [ ] **Hook into** `extract-page.ts` before role classification. Today it only reads two data attributes. Use nearby text transiently and keep the retention switch intact.

```text
Write one pure TypeScript function readLook(labels: string[]): number | null. Inputs are the same image's alt text and its own figure caption. Recognize explicit Look 07, Look #7 and Look 7 of 42. Ignore years, filenames, measurements and bare numbers. Conflicting look numbers or a range mean null. No guessing from position. Return only the function and three short assertions including a conflict. No dependencies.
```

**Pass** — “Look 7 of 42” yields 7. “Spring 2011” yields null. Existing documented numbers take precedence and conflicts get reviewed.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/src/lib/harvester/extract-page.ts
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/lib/harvester/extract-page.ts
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/lib/harvester/public-review.server.ts
- https://github.com/sqqnsn/screenshot-exact/commit/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
