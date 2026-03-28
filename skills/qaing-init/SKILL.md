---
name: qaing-init
description: Use when setting up QAIng quality standards in a project for the first time. Scans the codebase, auto-generates quality standards (.md files), and scaffolds the .qaing/ directory. Triggers on "set up qaing", "initialize quality checks", "add QA standards".
---

# QAIng Init

Set up QAIng quality standards by scanning the existing codebase and generating standards files.

## Pre-flight

1. Check if `.qaing/` already exists in the project root. If it does, warn the user and ask whether to regenerate or abort.
2. Read the project's `package.json`, `pyproject.toml`, `Gemfile`, `go.mod`, `Cargo.toml`, or equivalent to identify the tech stack.

## Step 1: Gather Project Info

Ask the user one question at a time:

1. **Project type** (multiple choice): web app, API-only, mobile, full-stack, monorepo, other
2. **Start command** (open-ended): How do you start the app? (e.g., `npm run dev`, `python manage.py runserver`)
3. **Base URL** (open-ended, skip if API-only without UI): What URL does the app run on? (default: `http://localhost:3000`)
4. **Browser backend** (multiple choice): playwright, brave-mcp (default: playwright)

## Step 2: Scan the Codebase

Perform a deep scan of the project to understand its patterns. Use Glob and Grep tools extensively.

### 2a. Detect Language & Stack

- Read config files: `tsconfig.json`, `package.json`, `.eslintrc*`, `.prettierrc*`, `pyproject.toml`, etc.
- Identify: primary language, framework, build tool, test framework
- Identify: existing linters and formatters (ESLint, Prettier, RuboCop, Black, etc.)

### 2b. Analyze Code Quality Patterns

Scan source files to identify:
- **Naming conventions**: variable/function/class/file naming patterns
- **Import patterns**: absolute vs relative, aliased imports, grouping conventions
- **Error handling patterns**: try-catch, error boundaries, result types
- **State management**: Redux, Zustand, Context, Pinia, etc.
- **Data fetching**: React Query, SWR, fetch, axios patterns
- **Validation**: Zod, Joi, class-validator, etc.
- **Testing patterns**: test file locations, naming, frameworks used

### 2c. Analyze Architecture

Scan directory structure and imports to identify:
- **Layer structure**: what directories exist and their roles (app, components, lib, utils, services, etc.)
- **Dependency direction**: which layers import from which (read import statements)
- **Module boundaries**: how features are organized (by feature vs by type)
- **API structure**: route organization, middleware patterns
- **Shared code**: utility locations, shared types/interfaces

### 2d. Discover Features (for Feature Quality)

Scan to identify:
- **Pages/Routes**: Read route definitions (Next.js `app/` directory, React Router config, Express routes, etc.)
- **API endpoints**: All HTTP endpoints with methods and paths
- **Key UI components**: Navigation, forms, modals, data tables
- **Auth flows**: Login, signup, password reset pages/endpoints

## Step 3: Generate Standards

Create the `.qaing/` directory structure:

```
.qaing/
├── config.md
├── standards/
│   ├── code-quality.md
│   ├── architecture.md
│   └── feature-quality.md
├── baselines/
│   ├── screenshots/
│   └── api-responses/
├── reports/
└── INDEX.md
```

### 3a. Generate `config.md`

Fill in the config template with gathered project info. Include:
- Project name, type, language, framework
- Start command and base URL
- Browser backend preference
- Detected linters (name + config file path)
- Viewport sizes (desktop: 1920x1080, mobile: 375x812)

### 3b. Generate `code-quality.md`

Based on the scan from 2b, populate:
- **Language & Style**: Detected conventions with specific examples from the codebase
- **Patterns**: Actual patterns found (state management, fetching, validation, etc.) with file references
- **Anti-patterns (MUST NOT)**: Infer from linter configs and code patterns what should be avoided
- **Existing Tool Integration**: List detected linters/formatters with their config file paths

Each bullet must be **specific and verifiable** — not generic advice. Reference actual patterns found in this codebase.

### 3c. Generate `architecture.md`

Based on the scan from 2c, populate:
- **Layer Structure**: Actual directory layout with the role of each directory
- **Dependency Rules**: Observed import direction rules (which layers import from which, which should NOT)
- **Module Boundaries**: How features are organized, what crosses boundaries
- **File Organization**: Naming conventions for files, co-location patterns

### 3d. Generate `feature-quality.md`

Based on the scan from 2d, populate:
- **Pages**: All discovered routes/pages with brief descriptions
- **API Endpoints**: All endpoints with method, path, and purpose
- **Visual Baselines**: Note that baselines will be captured on first `/qaing-feature` run
- **Interaction Flows**: Key user journeys (login flow, checkout flow, etc.)

### 3e. Generate `INDEX.md`

Create the standards index from the INDEX template, listing all generated files.

## Step 4: Present for Review

Show the user a summary of what was generated:

```
QAIng initialized for [project-name]

Standards generated:
  - code-quality.md: [N] patterns, [N] anti-patterns
  - architecture.md: [N] layers, [N] dependency rules
  - feature-quality.md: [N] pages, [N] API endpoints

Next steps:
  1. Review the generated standards in .qaing/standards/
  2. Run /qaing-code to check code quality
  3. Run /qaing-arch to check architecture
  4. Run /qaing-feature to capture baselines and verify features
  5. Run /qaing-check to run all checks at once
```

## Important

- Standards must be **specific to this codebase**, not generic best practices. Every rule should reference actual patterns found.
- Use the templates from the `templates/` directory in the QAIng plugin as starting points, but fill them with real data from the scan.
- If the project is too small or empty to generate meaningful standards, tell the user and suggest running `/qaing-init` again when the project has more code.
- Create the `baselines/screenshots/` and `baselines/api-responses/` directories but leave them empty — they'll be populated by `/qaing-feature`.
- Add `.qaing/reports/` to the project's `.gitignore` if one exists.
