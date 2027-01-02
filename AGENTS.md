<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Start here

- Open the [Eye task register](docs/tasks/README.md) before prioritizing or committing to a task. Use the audit key as well as the original task ID; read the linked card, current code, and named acceptance gates. The register preserves completed, candidate, deferred and superseded work; it does not authorize assignments or reopen completed scope.
- Follow the [model-routing guide](docs/tasks/MODEL-ROUTING.md). A no-context contract can be drafted separately; integration and acceptance still require current project evidence. Keep private source inputs out of the public repository, use the smallest authorized context, and do not dispatch or spend model credits without authorization.

- Before editing or preparing a task for another AI, read the relevant [Design and Engineering Standards](docs/STANDARDS.md) and [mistake register](docs/STANDARDS.md#mistake-register). Apply the prevention checks that match the task.
- When a working feature breaks, follow [Debugging regressions](docs/STANDARDS.md#debugging-regressions). Compare our changes with the last working version, check prior mistakes and existing evidence, and test locally before spending credits on external checks.
- For realistic illustrations, follow the [F02 photo comparison](docs/STANDARDS.md#illustrations) on one prototype before extending it to variants. Report visual review separately from software tests.
- Include the relevant rules and previous mistakes in [handoffs](docs/STANDARDS.md#handoff) to tools without repository access. Update the register when a consequential defect or repeat mistake is confirmed.

## Architecture
- Use TanStack Start file routes with shared archive UI in src/components; each archive section has a real route so navigation remains addressable.
- Keep future archive contracts in src/lib/archive.ts; no browser storage for durable research, and no mock worker or simulated analysis.

- Private collection RPCs use generated Cloud auth middleware and owner-scoped RLS; keep demos on public routes and durable research under the managed _authenticated layout to avoid SSR session leakage.
- The Harvester adapters live under src/lib/harvester. Public page retrieval supports HTTPS sites and blocks private network addresses. Preserve source, attribution and permissions when retaining images.

## Project maintenance

- Read [roadmap.md](roadmap.md) and [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) before planning substantial changes. Check the current connected branch and preserve concurrent work.
- When behavior changes, update the affected developer or feature documentation and add a dated entry to [CHANGELOG.md](CHANGELOG.md). Keep [README.md](README.md) accurate for setup and navigation.
- When a task's state changes, update its card and the [task index](docs/tasks/README.md) with the exact evidence, outstanding acceptance, and any successor or alias. Do not mark a candidate as assigned or a build as live verification.
- Distinguish implementation from verified behavior. Record the exact checks run, their scope and outstanding acceptance criteria. Avoid treating an old test, a build or a source retrieval as proof of end-to-end persistence.
- Keep extraction evidence, source attribution, reviewed fields, reference tags and individual piece evidence distinct. Leave unknown fields unfilled unless supported and reviewed. Historical data repair is separate from changes to the new-import workflow.
- Keep changes scoped and reviewable. Preserve stable taxonomy IDs and unrelated metadata. Do not write to production data or run chargeable acquisition merely to update documentation.

## Commit checkpoints

- Treat commit discipline as a standing requirement for every development task, not a one-time TODO. Review the accumulated working-tree diff at task milestones and before starting unrelated work.
- Proactively notify the user with a **Commit checkpoint** when changes form a coherent, independently reviewable unit or the diff is becoming difficult to review. Prefer logical boundaries over fixed file or line counts.
- State the proposed commit scope, suggested descriptive commit message, verification actually performed, and remaining limitations. Flag unrelated changes and preserve concurrent work.
- Recommend committing before expanding scope; do not commit or push without user authorization. Never rewrite published history.
