---
name: qaing-code
description: Use when checking code quality against QAIng standards. Runs project linters, AI-analyzes patterns, naming, duplication, and anti-patterns. Returns structured PASS/WARN/FAIL findings. Triggers on "check code quality", "qaing code", "code review".
---

# QAIng Code Quality Agent

Evaluate code quality by running existing linters and performing AI-driven pattern analysis against the project's `.qaing/standards/code-quality.md`.

## Pre-flight

1. Verify `.qaing/` directory exists. If not, tell the user to run `/qaing-init` first.
2. Read `.qaing/config.md` to identify the project type, language, and configured linters.
3. Read `.qaing/standards/code-quality.md` to load the quality standards.

## Step 1: Determine Scope

Decide what code to check based on context:

- **If invoked during a PR/commit review**: Check only changed files. Run `git diff --name-only HEAD~1` or `git diff --name-only main...HEAD` to get the file list.
- **If invoked manually with a path argument**: Check only files in the specified path.
- **If invoked with no context**: Check the entire `src/` (or equivalent source directory from config).

## Step 2: Run Existing Linters

Based on the linters detected in `config.md`, run them via Bash and capture output:

### JavaScript/TypeScript
```bash
npx eslint --format json <files>
npx prettier --check <files>
npx tsc --noEmit
```

### Python
```bash
python -m ruff check <files> --output-format json
python -m mypy <files> --no-error-summary
```

### Ruby
```bash
bundle exec rubocop --format json <files>
```

### Go
```bash
go vet ./...
golangci-lint run --out-format json
```

### Rust
```bash
cargo clippy --message-format json
```

If a linter is not installed, note it as a WARN finding and continue with other checks.

Parse linter output and convert to structured findings.

## Step 3: AI Pattern Analysis

Beyond what linters catch, analyze the code against the standards using Grep and Read tools. Check each section of `code-quality.md`:

### 3a. Language & Style

For each convention listed in the standards:
- Use Grep to search for violations
- Example: If standard says "camelCase for variables", grep for `snake_case` variable declarations in the source language
- Example: If standard says "no deep relative imports", grep for `../../../`

### 3b. Patterns

For each expected pattern:
- Verify the pattern is being followed consistently
- Example: If standard says "React Query hooks in hooks/use*.ts", check that data fetching isn't done inline in components
- Example: If standard says "Zod schemas co-located with API routes", check for validation schemas near route files

### 3c. Anti-patterns

For each MUST NOT rule:
- Use Grep to find violations with file:line references
- Example: Grep for `any` type usage, `console.log` statements, banned imports

### 3d. Consistency Checks (AI-driven, beyond standards)

Perform additional analysis:
- **Naming consistency**: Are similar things named similarly? (e.g., all hooks start with `use`, all services end with `Service`)
- **Dead code**: Exported functions/components that are never imported elsewhere
- **Duplication**: Suspiciously similar code blocks across files (read files in the same directory and compare)
- **Error handling**: Inconsistent error handling patterns (some functions throw, others return null, others use Result types)

## Step 4: Generate Findings

Produce findings in this exact format:

```
## QAIng Code Quality Report

**Scope**: [files checked description]
**Standards**: .qaing/standards/code-quality.md
**Date**: [current date]

### Summary

- FAIL: [count]
- WARN: [count]
- PASS: [count]

### Findings

#### Linter Results

- [PASS] ESLint: 0 errors, 0 warnings
- [WARN] Prettier: 3 files need formatting
  - src/components/Button.tsx:1
  - src/utils/helpers.ts:1
  - src/pages/login.tsx:1

#### Language & Style

- [PASS] TypeScript strict mode enabled
- [FAIL] Deep relative imports found (standard: use path aliases)
  - src/features/auth/components/LoginForm.tsx:3 — `import { validate } from '../../../../lib/validate'`

#### Patterns

- [PASS] React Query hooks in hooks/ directory
- [WARN] Inline data fetching found in 2 components (standard: use React Query hooks)
  - src/components/UserList.tsx:15 — raw `fetch()` call

#### Anti-patterns

- [FAIL] `any` type usage found in 5 files
  - src/utils/legacy.ts:42
  - src/api/handlers.ts:18
  ...

#### Consistency

- [WARN] Inconsistent naming: some hooks use `useGetX`, others use `useFetchX`
- [PASS] All service files follow `XService` naming convention
```

## Severity Rules

- **FAIL**: Violates a MUST NOT rule or breaks an explicit standard. Blocks quality gate.
- **WARN**: Inconsistency or minor deviation. Should be addressed but doesn't block.
- **PASS**: Standard is met. Include to show what was checked.

## Output

Return the full report as structured text. When invoked as a sub-agent by the coordinator (`qaing-check`), the coordinator will synthesize this with other agent reports.

## Important

- Always run linters FIRST — they are fast, deterministic, and authoritative for what they cover.
- AI analysis supplements linters, it doesn't replace them.
- Every finding MUST have a file:line reference when possible.
- Do NOT invent findings. If a standard is met, mark it PASS. Do not generate false warnings.
- If standards are too vague to check, mark as WARN with a note to refine the standard.
- Limit AI analysis to patterns actually listed in the standards + the consistency checks in 3d. Don't check things that aren't in scope.
