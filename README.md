# QAIng

AI-powered QA/QC agent swarm that evaluates **code quality**, **architecture**, and **feature correctness** through parallel specialized agents.

QAIng auto-generates quality standards from your codebase, then enforces them by actually running your app — taking screenshots, testing API endpoints, and comparing against baselines.

## How It Works

```
/qaing-check (coordinator)
    ├── Code Quality Agent    → runs linters + AI pattern analysis
    ├── Architecture Agent    → checks structure, layers, dependency rules
    └── Feature Quality Agent → runs app, captures screenshots, tests APIs
         └── uses: Playwright or BraveMCP (configurable)
```

The coordinator dispatches all three agents **in parallel**. Each agent checks against auto-generated `.md` standards files stored in your project's `.qaing/` directory.

## Getting Started

### 1. Install the Plugin

Add QAIng as a Claude Code plugin:

```bash
claude plugin add GaetanJuvin/qaing
```

### 2. Initialize Standards

In your project directory:

```
/qaing-init
```

This scans your codebase and generates quality standards in `.qaing/standards/`:

- `code-quality.md` — naming conventions, patterns, anti-patterns, linter configs
- `architecture.md` — layer structure, dependency rules, module boundaries
- `feature-quality.md` — pages, API endpoints, visual baselines

### 3. Run Quality Checks

```
/qaing-check        # Full check (all 3 pillars in parallel)
/qaing-code         # Code quality only
/qaing-arch         # Architecture only
/qaing-feature      # Feature quality only (runs the app)
```

## Three Pillars

### Code Quality

Runs your project's existing linters (ESLint, Prettier, RuboCop, Ruff, etc.) plus AI-driven analysis for:

- Naming consistency
- Pattern violations
- Dead code and duplication
- Anti-pattern detection (e.g., `any` types, deep relative imports)

### Architecture

Analyzes directory structure and import graphs to detect:

- Layer violations (e.g., shared code importing from features)
- Circular dependencies
- Module boundary breaches
- Orphan and god modules

### Feature Quality

Actually runs the application and verifies it works:

- Captures screenshots at desktop and mobile viewports
- Compares against visual baselines (pixelmatch)
- Tests API endpoints and compares response shapes
- Supports [Themis](https://github.com/GaetanJuvin/Themis) contracts as feature specs

## Execution Contexts

| Context | How |
|---------|-----|
| **During development** | `/qaing-check` in Claude Code, or automatic via SessionStart hook |
| **Manual review** | `/qaing-code`, `/qaing-arch`, `/qaing-feature` for individual pillars |
| **CI/CD** | `npx qaing check --ci` (deterministic, no Claude API needed) |

## CLI

The TypeScript CLI handles deterministic operations (Playwright, screenshot diffs, API testing) without requiring Claude API access:

```bash
cd cli && npm install

# Run all deterministic checks
npx qaing check --root /path/to/project --ci

# Run feature tests only
npx qaing feature-test --root /path/to/project --format json

# Capture fresh baselines
npx qaing capture-baselines --root /path/to/project
```

## CI/CD Integration

Copy `templates/ci/github-action.yml` to `.github/workflows/qaing.yml` in your project:

```yaml
name: QAIng Quality Check
on:
  pull_request:
    branches: [main]

jobs:
  qaing:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
      - run: npm ci
      - run: npm install -g @qaing/cli && npx playwright install --with-deps chromium
      - run: npx qaing check --root . --ci
```

## Standards Format

Standards are Markdown files with YAML frontmatter, stored in `.qaing/standards/`:

```markdown
---
name: Code Quality Standards
type: code-quality
generated: 2026-03-28
status: active
---

## Patterns
- State management: Zustand stores in `stores/`
- Data fetching: React Query hooks in `hooks/use*.ts`

## Anti-patterns (MUST NOT)
- No `any` type usage
- No `console.log` outside dev utilities
```

Standards are **auto-generated from your codebase** — every rule references actual patterns found in your code, not generic advice.

## Themis Integration

If your project uses [Themis](https://github.com/GaetanJuvin/Themis) QA contracts, QAIng's feature quality agent automatically:

- Reads locked `.contract.md` files
- Maps **Visual** clauses to screenshot assertions
- Maps **Behavior** clauses to interaction tests
- Maps **Data** clauses to API response validation
- Maps **Rules** (MUST/MUST NOT) to direct assertions

## Project Structure

```
qaing/
├── .claude-plugin/        # Plugin manifest + hooks
├── skills/                # 7 agent skills (SKILL.md files)
├── commands/              # 6 slash commands
├── cli/                   # TypeScript CLI (Playwright, API tests, diffs)
└── templates/             # Standards templates + CI workflow
```

## Commands

| Command | Purpose |
|---------|---------|
| `/qaing-init` | Scan codebase, generate quality standards |
| `/qaing-check` | Run all 3 agents in parallel |
| `/qaing-code` | Code quality checks |
| `/qaing-arch` | Architecture checks |
| `/qaing-feature` | Feature quality checks (runs the app) |
| `/qaing-standards` | View, update, or regenerate standards |

## License

MIT
