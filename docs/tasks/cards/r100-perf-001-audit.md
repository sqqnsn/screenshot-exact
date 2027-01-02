# R100 · PERF-001 (audit) — Performance audit and baseline

[Task register](../README.md) · [The Eye / software](../README.md)

**Status:** PARTIAL — gap remains  
**Mode:** OPEN / MEASUREMENT ONLY  
**Evidence:** Mixed — code audit + Library prep  
**Current audit:** Benchmark instructions/CSV were delivered; no measured page-loading baseline documented. Model request counts are not timing results.

## Context / prerequisites
The Eye is a private fashion research archive, not a public image catalog. Active development is on sqqnsn/screenshot-exact dev/eye-002-manual-harvester. Jan 1 commit f0b80b2 adds local two-owner/reset/restore/import evidence. Distinguish current code, documented tests, live browser checks and deployment. Original 131 references are deferred.

Remaining: Run local benchmark against isolated synthetic 0/3/50/131 records; measure, then rank fixes. PERF-001 overfetching alias distinct.

## Work
Use existing Firefox benchmark and CSV. Confirm isolated backend, create synthetic 0/3/50/131 records with link-only vs retained photos. Measure cold/warm page load, opening gallery, first look, jumping/reopen; count requests, transfer, slowest XHR and readiness; distinguish local latency from hosted. Compare against code-modeled five scans/up to 182 sign calls, not measured time.

## Deliverable
Baseline measurements CSV, reproducible method, top 3 measured bottlenecks ranked by impact/effort

## Acceptance criteria
At least documented cold/warm runs at each size; no HAR or sensitive signed URLs; report variance, observed request counts and current SHA; no claim coded operation count equals latency.

## Boundaries
No optimization, paid Cloudflare/browser calls or data mutation outside isolated fixtures during audit.

## Model recommendation
- Quality-first: Codex / GPT-6.2 Sol
- Economical option: Browser/DevTools + Luna for summarizing
- Suggested effort / output: Low for measurements; medium for code analysis; ≤1k report
- Review or escalation: Measure cold/warm baseline before optimizing; real timing requires environment and reproducible dataset.
- Handoff eligibility: NO — project inputs needed. Needs existing repository, actual artifact, source records/visuals, current state, or direct validation; a generic answer would not complete the remaining scope.

## Public project evidence
- [Roadmap](../../../roadmap.md) · [Developer guide](../../DEVELOPMENT.md) · [Standards](../../STANDARDS.md)
- https://github.com/sqqnsn/screenshot-exact/blob/dev/eye-002-manual-harvester/roadmap.md
- https://github.com/sqqnsn/screenshot-exact/blob/f0b80b2fe5963f38c8db7155c5f5f0f390ac1eb4/roadmap.md

Private source material, internal conversation links, archive records and separate-project research are not committed. Where a task needs them, request the authorized minimal input from the maintainer. Historical task scope and current status are distinct.
