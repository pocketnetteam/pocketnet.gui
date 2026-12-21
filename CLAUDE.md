@AGENTS.md

## Claude Code

- `AGENTS.md` (imported above) is the single source of project rules for every agent. Edit it there, not here.
- Cursor rules and skills are ported to `.claude/`. Keep each pair in sync when one changes:
  - `.cursor/rules/pntbstprx-proxy-deploy.mdc` → `.claude/rules/pntbstprx-proxy-deploy.md` (loaded for `proxy16/deploy/**` and the fleet/frontend deploy workflows).
  - `.cursor/skills/next-step-local-node-proxy/` → `.claude/skills/next-step-local-node-proxy/` (invoke as `/next-step-local-node-proxy`).
