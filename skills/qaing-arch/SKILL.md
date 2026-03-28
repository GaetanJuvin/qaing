---
name: qaing-arch
description: Use when checking code architecture against QAIng standards. Analyzes directory structure, import graphs, layer violations, and module boundaries. Returns structured PASS/WARN/FAIL findings. Triggers on "check architecture", "qaing arch", "architecture review".
---

# QAIng Architecture Agent

Evaluate code architecture by analyzing directory structure, import graphs, and dependency rules against the project's `.qaing/standards/architecture.md`.

## Pre-flight

1. Verify `.qaing/` directory exists. If not, tell the user to run `/qaing-init` first.
2. Read `.qaing/config.md` to identify the project type and language.
3. Read `.qaing/standards/architecture.md` to load the architecture standards.

## Step 1: Determine Scope

- **If invoked during a PR/commit review**: Focus analysis on changed files and their import chains. Run `git diff --name-only HEAD~1` or `git diff --name-only main...HEAD`.
- **If invoked manually with a path argument**: Analyze the specified path.
- **If invoked with no context**: Analyze the entire project source.

## Step 2: Analyze Directory Structure

### 2a. Map Actual Structure

Use Glob to discover the actual directory layout:
```
Glob: src/**/* or app/**/* (top 2-3 levels)
```

Build a map of:
- Top-level directories and their apparent purpose
- How files are organized (by feature? by type? hybrid?)
- Where shared code lives

### 2b. Compare Against Standards

For each layer defined in `architecture.md`:
- Verify the directory exists
- Check that files in the directory match the described role
- Flag new directories not covered by the standards (not a violation, just a note)

## Step 3: Analyze Import Dependencies

This is the core of the architecture check. For each layer/module defined in standards:

### 3a. Extract Import Statements

Use Grep to find all import/require statements in source files:

**JavaScript/TypeScript:**
```
Grep: ^import .+ from ['"]
Grep: require\(['"]
```

**Python:**
```
Grep: ^from .+ import
Grep: ^import .+
```

**Go:**
```
Grep: import \(
Grep: ^import "
```

### 3b. Build Dependency Map

For each file, determine:
- What layer/module it belongs to (based on its path and the layer structure in standards)
- What layers/modules it imports from

### 3c. Check Dependency Rules

For each dependency rule in `architecture.md`:
- Verify the rule is followed
- Example rule: "UI layer → Features → Shared (never upward)"
  - Check: Does any file in `shared/` import from `features/`? Does any file in `features/` import from `components/`?
- Example rule: "API routes must not import from components/"
  - Grep for imports from `components/` in API route files
- Example rule: "No circular dependencies between features"
  - Check if `features/auth` imports from `features/dashboard` AND `features/dashboard` imports from `features/auth`

### 3d. Detect Common Violations

Beyond explicit rules, check for:

- **Circular dependencies**: A imports B, B imports A (trace import chains up to 3 levels deep)
- **God modules**: Single files imported by > 30% of source files (indicates too much responsibility)
- **Orphan modules**: Source files not imported by anything and not entry points
- **Layer leaking**: Internal module files imported directly instead of through an index/barrel export
- **Cross-feature coupling**: Feature A directly importing Feature B's internals instead of shared abstractions

## Step 4: Analyze Module Boundaries

### 4a. Check Boundary Enforcement

For each module boundary in standards:
- Are internal files accessed directly from outside the module?
- Is there a public API (index file / barrel export)?
- Are types/interfaces shared appropriately?

### 4b. Check File Organization

For each file organization rule in standards:
- Verify naming conventions are followed
- Check co-location rules (tests next to source? types next to implementation?)
- Verify file placement matches the expected layer

## Step 5: Generate Findings

Produce findings in this exact format:

```
## QAIng Architecture Report

**Scope**: [files/directories analyzed]
**Standards**: .qaing/standards/architecture.md
**Date**: [current date]

### Summary

- FAIL: [count]
- WARN: [count]
- PASS: [count]

### Findings

#### Layer Structure

- [PASS] `app/` directory exists and contains route files
- [PASS] `components/` contains reusable UI components
- [WARN] New directory `scripts/` not covered by architecture standards
  - Consider adding to architecture.md or moving contents to appropriate layer

#### Dependency Rules

- [PASS] UI components do not import from API layer
- [FAIL] Upward dependency: shared/ imports from features/
  - lib/shared/utils.ts:5 — `import { AuthContext } from '@/features/auth/context'`
  - This violates "Shared layer must not depend on Features layer"

#### Circular Dependencies

- [FAIL] Circular dependency detected:
  - features/auth/hooks.ts → features/user/api.ts → features/auth/types.ts
  - Chain: auth → user → auth

#### Module Boundaries

- [PASS] All feature modules export through index.ts
- [WARN] Direct internal import detected:
  - pages/dashboard.tsx:3 — `import { helper } from '@/features/auth/internal/helper'`
  - Should import from `@/features/auth` (public API)

#### File Organization

- [PASS] Test files co-located with source (*.test.ts pattern)
- [WARN] 3 utility files in root `src/` instead of `lib/` or `utils/`
  - src/helpers.ts, src/constants.ts, src/types.ts
```

## Severity Rules

- **FAIL**: Violates an explicit dependency rule or creates circular dependency. Blocks quality gate.
- **WARN**: Structural inconsistency, uncovered directory, or minor boundary violation. Should be addressed.
- **PASS**: Rule is followed. Include to show what was checked.

## Output

Return the full report as structured text. When invoked as a sub-agent by the coordinator (`qaing-check`), the coordinator will synthesize this with other agent reports.

## Important

- Import analysis is the highest-value check. Prioritize it over file organization.
- Trace circular dependencies up to 3 levels deep. Beyond that, note "potential deep circular dependency" as a WARN.
- Do NOT flag test files, config files, or scripts for architecture violations — only production source code.
- When a violation is found, include the full import chain so the developer can understand the dependency path.
- If the architecture standards are incomplete (e.g., missing layers that clearly exist), note this as a WARN suggesting to update standards.
- For monorepos, respect package boundaries — each package has its own import rules.
