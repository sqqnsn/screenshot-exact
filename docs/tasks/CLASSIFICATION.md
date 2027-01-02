# Classification — proposed workflow and acceptance gates

[Task register](README.md) · [Model routing](MODEL-ROUTING.md)

**Status: proposal only.** The Eye already stores evidence and manual tags; automatic garment classification is not confirmed implemented. Build from existing taxonomy and piece IDs, not from a new vocabulary or a new application.

## Dependency sequence

1. [R116](cards/r116-d02.md) D02: define evidence-aware classification methodology; [R120](cards/r120-d06.md) D06: 50 fictional edge cases. [R115](cards/r115-d01.md) D01 helps attribution, not garment identity.
2. [P155](cards/p155-a08.md) A08: audit current terms, stable IDs, observable criteria, counterexamples, compatible/exclusive attributes, confidence and missing-view rules.
3. [P156](cards/p156-a09.md) A09: define strict schema for multi-garment suggestions, evidence, source/crop, observed/inferred/unknown/occluded, review/revision. Validate against the current allowed IDs.
4. [P157](cards/p157-a10.md) A10: research candidate vision models and costs; prefer Venice API for capped evaluation. [P158](cards/p158-a11.md) A11: human review interface design; approve or correct proposed tags before saving.
5. [P159](cards/p159-a12.md) A12: after implementation and authorization, run a small isolated 10–20 reference pilot with manual ground truth. Compare cheap first-pass vs stronger model on identical inputs; record precise terms/uncertainty, invalid JSON, correction time, tokens and actual cost.

## Separation of responsibilities

- Deterministic: source identity, designer/season/look, existing metadata, approved tags, search/filter/indexing. No inference calls required.
- Vision-assisted: propose garment and component attributes on authorized media only; supply the taxonomy subset and rulebook. Never infer material/closure from a view that cannot establish it. Separate garments and evidence.
- Human: accept, correct, reject or leave unknown. Persist only reviewed tags in the existing owner-scoped workflow. Never silently overwrite manual review.

## Venice evaluation constraints

- Research only until approved. Verify current vision and structured output support and input limits. DeepSeek Flash first-pass, Sonnet for selected hard examples; validate JSON structure AND factual correctness.
- Use an inference-only key dedicated to testing; USD spending off, bounded DIEM consumption, stop on insufficient balance. Key stays server-side/out of Git and browser. Restrict requests to authenticated owners, selected authorized images, and allowlisted models; no broad proxy. No production or historical archive writes, public image links, or automated bulk charges.
- Existing Lovable-managed gateway, secrets and database rules in [AGENTS.md](../../AGENTS.md) remain in force. Start with an isolated local research harness if separately approved. Any alternate hosted provider route or schema change must be explicitly approved and respect the managed integration. Do not edit managed migrations or enable paid calls for this documentation task.

Official sources: [OpenAI-compatible Venice API](https://docs.venice.ai/guides/getting-started/openai-migration), [structured responses](https://docs.venice.ai/guides/features/structured-responses), [key setup and consumption caps](https://docs.venice.ai/guides/getting-started/generating-api-key).
