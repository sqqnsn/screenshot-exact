# R024 · EXPORT-001 — Selected JSON/CSV/Markdown exports

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** IMPLEMENTED — verify  
**Mode:** HISTORICAL / VERIFY REMAINDER, DO NOT REBUILD  
**Evidence:** GitHub — current code/docs  
**Current audit:** Export functions present; selected local JSON tested. CSV/Markdown and vocabulary signed-in smoke tests/validated return import remain.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: CSV/Markdown signed-in smoke and validated return/import; portability beyond local backup open.

## Work
Verify existing versioned JSON/CSV/Markdown exports on selected records and terms. Compare field allowlist, IDs, evidence links, escaping and private omissions. Use local M16 JSON result as baseline, not proof other formats.

## Deliverable
Export smoke report and sample synthetic files

## Acceptance criteria
Selection exact; JSON roundtrip valid; CSV quotes/newline safe; Markdown source links accurate; no private signed URLs or notes leaked.

## Boundaries
No return-import or full archive dump in this card.

## Model recommendation
- Quality-first: Codex / GPT-6.2 Sol
- Economical option: Codex / Luna for scripted smoke checks
- Suggested effort / output: Low/medium; ≤1k findings, attach test log
- Review or escalation: Do not regenerate implementation. Run stated acceptance checks with authorized local/browser environment; exact evidence only.
- Handoff eligibility: NO — project inputs needed. Needs existing repository, actual artifact, source records/visuals, current state, or direct validation; a generic answer would not complete the remaining scope.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/docs/DEVELOPMENT.md#local-import-and-recovery-checks
- https://github.com/sqqnsn/screenshot-exact/commit/3275fa8b9b5fd39eca507e8f6388ae79f59bec6e
- https://github.com/sqqnsn/screenshot-exact/commit/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4
- https://github.com/sqqnsn/screenshot-exact/tree/ddd2303c7a131a72415d53594ed9f91543e62d12/src/lib/exports

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
