<!-- egm-install:begin -->
## Elephant-Goldfish Model (EGM)

This repository bundles the [Elephant-Goldfish Model](https://github.com/google/elephant-goldfish-model)
(EGM) so it works in Claude Code on the web, where plugins from
`.claude/settings.json` are not installed.

- EGM runtime files (personas, standards, docs): `.egm/`. Treat `.egm/` as
  `${CLAUDE_PLUGIN_ROOT}` whenever EGM instructions mention it.
- EGM skills: `.claude/skills/egm-*`. Invoke them as `/egm-bootstrap`, `/egm-brainstorm`, `/egm-draft`, `/egm-drift-report`, `/egm-lite`, `/egm-resolve`, `/egm-review`, `/egm-review-loop`
  (no `egm:` prefix).
- EGM reviewer subagents: `.claude/agents/egm-*.md`, registered as `egm-zoom-out`,
  `egm-comprehension`, `egm-design`, etc. (no `egm:` prefix).
- Do not edit files under `.egm/`; they are a vendored copy of upstream.
  Re-run the `egm-install` skill to update them.

EGM artifact directory: docs/designs
<!-- egm-install:end -->
