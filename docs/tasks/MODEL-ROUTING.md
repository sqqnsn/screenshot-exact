# The Eye — model routing

[Task register](README.md) · [Classification plan](CLASSIFICATION.md)

Recommendations based on project experience and task fit, not benchmark rankings or guaranteed cost. Review current capabilities/pricing before using paid services. No live model calls made.

| Model | Best use | Input/output USD per million tokens at Venice (Jan 1 snapshot) | Official docs |
| --- | --- | --- | --- |
| Claude Opus 5.6 | Deep research, foundational definitions, nuanced evidence | 4 / 20 | [Model](https://docs.venice.ai/models/claude-opus-5-6) |
| Claude Sonnet 5.6 | Balanced research, workflows, nuanced cases | 2 / 10 | [Model](https://docs.venice.ai/models/claude-sonnet-5-6) |
| GPT-6.2 Sol | Default scoped local engineering with tests | 2 / 10 | [Model](https://docs.venice.ai/models/gpt-6-2-sol) |
| GPT-6.2 Astra | Escalate for cross-system defects, architecture or geometry | 8 / 40 | [Model](https://docs.venice.ai/models/gpt-6-2-astra) |
| DeepSeek V4.1 Flash (1214) | Synthetic fixtures, contract drafting, first-pass suggestions | 0.15 / 0.60 | [Model](https://docs.venice.ai/models/deepseek-v4-1-flash) |
| GPT-6 Luna | Routine structured work, bounded edits, reports | 0.10 / 0.50 | [Model](https://docs.venice.ai/models/gpt-6-luna) |
| Mistral 5 Flash | Structured drafting and formatting alternative | 0.168 / 0.48 | [Model](https://docs.venice.ai/models/mistral-5-flash) |

API rate snapshot does not describe ChatGPT quotas, credits, actual billed tokens or tool fees. Reasoning tokens can be billed as output. Use fresh focused contexts, exact synthetic contracts, small batches and actual measured cost per accepted result; stronger reasoning only when it materially reduces errors/rework. Use model access and tools actually available.

## Standalone queue

No prior chat, repository or image access required for 12 card-only tasks. D05 requires live web sources. Full exact prompts embedded in each linked card, not merely descriptive links.

| Card | Task | Quality-first | Economical alternative | Effort |
| --- | --- | --- | --- | --- |
| [R115](cards/r115-d01.md) | Photography attribution standards | Opus 5.6 | Sonnet 5.6 (prefer over bulk Flash) | Medium; 2–3k output |
| [R116](cards/r116-d02.md) | Garment classification methodology | Opus 5.6 | Sonnet 5.6 | Medium/high; 2–4k output |
| [R120](cards/r120-d06.md) | Classification test cases | DeepSeek V4.1 Flash (1214) | GPT-6 Luna or Mistral 5 Flash | Low/high as needed; 50 compact rows, 2–4k output |
| [R117](cards/r117-d03.md) | Image quality assessment | Sonnet 5.6 | DeepSeek V4.1 Flash (1214) or Luna | Low/medium; 1–2k output |
| [R118](cards/r118-d04.md) | Duplicate detection research | Opus 5.6 | Sonnet 5.6; DeepSeek V4.1 Flash (1214) for test matrix | Medium/high; 2–3k output |
| [R121](cards/r121-d07.md) | Image preparation standards | Sonnet 5.6 | DeepSeek V4.1 Flash (1214) for checklist; verify with source pages if needed | Medium; 1–2k output |
| [R122](cards/r122-d08.md) | Annotation efficiency | Sonnet 5.6 | DeepSeek V4.1 Flash (1214) | Medium; 1–2k output |
| [R025](cards/r025-exc-001.md) | Validate taxonomy exchange | GPT-6.2 Sol / Codex scratch | DeepSeek V4.1 Flash (1214) | Medium; module + focused tests, ≤4k output |
| [R026](cards/r026-exc-002.md) | Preview proposed taxonomy changes | GPT-6.2 Sol / Codex scratch | DeepSeek V4.1 Flash (1214) | Medium; module + tests, ≤4k output |
| [R028](cards/r028-exc-004.md) | Detect overlapping names / definitions | Sonnet 5.6 / Codex scratch | DeepSeek V4.1 Flash (1214) | Medium; module + tests, ≤4k output |
| [R029](cards/r029-exc-005.md) | Audit saved taxonomy tags | GPT-6.2 Sol / Codex scratch | DeepSeek V4.1 Flash (1214) | Medium; module + tests, ≤4k output |
| [R030](cards/r030-skt-001.md) | Claude 23-field skirt report parser | GPT-6.2 Sol / Codex scratch | DeepSeek V4.1 Flash (1214) | Medium; parser + fixtures, ≤4k output |
| [R119](cards/r119-d05.md) | Fashion photography source discovery | Opus 5.6 + web | Sonnet 5.6 + web; DeepSeek V4.1 Flash (1214) for candidate discovery | Medium; batches of 5–10 verified sources |

EXC-001 before EXC-002/004/005; SKT-001 may be independent. No-context code is a draft until actual tests pass; integration requires current repository. D01/D02 then D06 are useful research/test preparation; D05 web access required. Other conditional pilots must first have a verified gap. Do not dispatch completed, covered or parked cards or choose a model to bypass safeguards.
