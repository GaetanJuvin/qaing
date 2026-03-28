# QAIng

AI-powered QA/QC agent swarm for evaluating code quality, architecture, and feature correctness.

## Project Structure

- `.claude-plugin/` — Claude Code plugin config (plugin.json, hooks.json)
- `skills/` — QAIng skills (SKILL.md files)
- `commands/` — User-facing slash commands
- `templates/` — Template files used by /qaing-init
- `cli/` — Lightweight TypeScript CLI for feature testing (Playwright, API tests, screenshot diffs)

## Skills

Each skill lives in `skills/<skill-name>/SKILL.md`. Skills are the AI logic.

| Skill | Command | Purpose |
|-------|---------|---------|
| `qaing-init` | `/qaing-init` | Scan codebase, generate quality standards, create `.qaing/` directory |
| `qaing-check` | `/qaing-check` | Coordinator: dispatch all 3 quality agents in parallel |
| `qaing-code` | `/qaing-code` | Code quality agent: linters + AI pattern analysis |
| `qaing-arch` | `/qaing-arch` | Architecture agent: structure, layers, dependency rules |
| `qaing-feature` | `/qaing-feature` | Feature quality agent: run app, screenshots, API tests |
| `qaing-standards` | `/qaing-standards` | Manage and regenerate quality standards |
| `qaing-report` | — | Synthesize unified report from agent findings |

## Architecture

QAIng uses an agent swarm pattern:
1. **Coordinator** (`qaing-check`) dispatches 3 specialized agents in parallel
2. **Code Quality Agent** runs linters + AI analysis against `code-quality.md` standards
3. **Architecture Agent** checks structure and dependencies against `architecture.md` standards
4. **Feature Quality Agent** runs the app and verifies UI/API against `feature-quality.md` standards
5. **Report** synthesizes findings into a unified severity-ranked report

## Standards Format

Standards are auto-generated `.md` files stored in `.qaing/standards/` inside target projects. They capture what "good" looks like for that specific codebase.

## Development

- Skills must have `name` and `description` in frontmatter only (max 1024 chars total)
- Skill descriptions start with "Use when..."
- Commands reference skills with "Invoke the qaing:<skill-name> skill"
- Commands use `disable-model-invocation: true` frontmatter
