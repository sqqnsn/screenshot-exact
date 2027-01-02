# R007 · Pilot 2 — Extract picture and image source variants

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** READY — not confirmed done  
**Mode:** DRAFT / NOT DISPATCHED  
**Evidence:** GitHub — current code/docs  
**Current audit:** Current imageVariants takes img srcset/data-srcset/data-src/data-original/src; no picture-source helper in inspected path. Need actual permitted picture fixture before implementation.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Only implement if permitted source uses picture elements.

## Work
Use a sanitized permitted HTML picture with source srcset, media/type alternatives and img fallback, including width/density descriptors, relative URLs and lazy placeholders. Compare current source parsing; implement only uncovered behavior.

## Deliverable
Fixture, variant collector or precise no-change report

## Acceptance criteria
One reference per actual image; preferred usable variant selected; fallback placeholder cannot collapse two photos; URL provenance retained.

## Boundaries
No network downloads, image modifications or broadened host rules.

## Model recommendation
- Quality-first: Codex / GPT-6.2 Sol
- Economical option: Codex / Luna for bounded edits; DeepSeek V4.1 Flash (1214) for isolated draft
- Suggested effort / output: Medium; small diff, ≤2k report
- Review or escalation: First confirm this exact gap with a current fixture; do not repeat completed pilot scope. Needs checkout and tests; send only relevant files/contract, run exact checks; no blanket refactor.
- Handoff eligibility: CONDITIONAL — verify need first. Original pure prototype prompt can be used from its embedded contract, but current repo behavior must be checked first; do not commission a duplicate or stale fix.

## Historical pilot contract (conditional)
This older contract is preserved only for comparison. Confirm the remaining gap against current code before assigning it.

Find larger photos inside picture tags

- [ ] **Hook into** the extractor's existing URL and srcset helpers. Only add this when the page actually uses picture markup.

```text
Write one browser TypeScript helper pictureSources(img: HTMLImageElement) returning {srcset:string, media:string|null, type:string|null}[] from direct source children preceding this img in its own picture element. Support data-srcset when srcset is blank. Preserve source order and media conditions. No URL parsing, network calls, rendering, or external packages. Give one small inert HTML example and two checks. Code only.
```

**Pass** — A large source is available alongside the thumbnail. A mobile crop keeps its media condition. Unrelated pictures stay separate.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/ddd2303c7a131a72415d53594ed9f91543e62d12/src/lib/harvester/extract-page.ts
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/src/lib/harvester/extract-page.ts
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/lib/harvester/extract-page.ts
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/src/test/harvester-page-coverage.test.tsx

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
