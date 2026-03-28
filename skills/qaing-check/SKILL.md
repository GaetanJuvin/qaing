---
name: qaing-check
description: Use when running a full QA check across all pillars — dispatches code quality, architecture, and feature quality agents in parallel. Synthesizes unified report. Triggers on "qaing check", "run QA", "quality check", "full QA review".
---

# QAIng Check — Coordinator

Orchestrate a full quality check by dispatching three specialized agents in parallel, then synthesizing their findings into a unified report.

## Pre-flight

1. Verify `.qaing/` directory exists. If not, tell the user to run `/qaing-init` first.
2. Read `.qaing/config.md` to understand the project.
3. Read `.qaing/INDEX.md` for an overview of available standards.

## Step 1: Determine Scope

Decide what to check based on context:

- **Full check** (default): All 3 pillars on the entire codebase.
- **PR/commit check**: All 3 pillars but scoped to changed files. Determine changed files with `git diff --name-only`.
- **Quick check** (if user asks for "quick"): Code quality + architecture only, skip feature quality (it's slower).

Announce the scope to the user:
```
Running QAIng full quality check...
  - Code Quality: checking against .qaing/standards/code-quality.md
  - Architecture: checking against .qaing/standards/architecture.md
  - Feature Quality: checking against .qaing/standards/feature-quality.md
```

## Step 2: Dispatch Agents in Parallel

Launch all three agents simultaneously using the Agent tool. Send a single message with multiple Agent tool calls.

### Agent 1: Code Quality

```
Dispatch Agent with prompt:
"You are the QAIng Code Quality agent. Run the qaing:qaing-code skill on this project.

Project root: <project root path>
Scope: <full | changed files list>

Read .qaing/config.md and .qaing/standards/code-quality.md, then:
1. Run all detected linters
2. AI-analyze code patterns against standards
3. Return structured findings in PASS/WARN/FAIL format

Return ONLY the findings report, no preamble."
```

### Agent 2: Architecture

```
Dispatch Agent with prompt:
"You are the QAIng Architecture agent. Run the qaing:qaing-arch skill on this project.

Project root: <project root path>
Scope: <full | changed files list>

Read .qaing/config.md and .qaing/standards/architecture.md, then:
1. Analyze directory structure
2. Check import dependency rules
3. Detect circular dependencies and layer violations
4. Return structured findings in PASS/WARN/FAIL format

Return ONLY the findings report, no preamble."
```

### Agent 3: Feature Quality

```
Dispatch Agent with prompt:
"You are the QAIng Feature Quality agent. Run the qaing:qaing-feature skill on this project.

Project root: <project root path>
Browser backend: <playwright | brave-mcp>

Read .qaing/config.md and .qaing/standards/feature-quality.md, then:
1. Start the application
2. Capture screenshots and compare against baselines
3. Test API endpoints and compare against baselines
4. Stop the application
5. Return structured findings in PASS/WARN/FAIL format

Return ONLY the findings report, no preamble."
```

## Step 3: Collect Results

Wait for all three agents to complete. Collect their reports.

If any agent fails or times out:
- Include the error in the report
- Continue with results from the other agents
- Mark the failed pillar as ERROR in the summary

## Step 4: Synthesize Report

Invoke the qaing-report logic (inline, no separate skill needed):

### Unified Report Format

```
# QAIng Quality Report

**Project**: [project name]
**Date**: [current date]
**Scope**: [full | PR #X | changed files]

## Overall Score

| Pillar | FAIL | WARN | PASS | Status |
|--------|------|------|------|--------|
| Code Quality | X | X | X | PASS/FAIL |
| Architecture | X | X | X | PASS/FAIL |
| Feature Quality | X | X | X | PASS/FAIL |
| **Total** | **X** | **X** | **X** | **PASS/FAIL** |

## Critical Findings (FAIL)

[List all FAIL findings across all pillars, sorted by severity]

1. [Architecture] Circular dependency: auth → user → auth
   - features/auth/hooks.ts → features/user/api.ts → features/auth/types.ts
2. [Feature] POST /api/auth/login returned 500 (expected 200)
3. [Code] 5 files use `any` type (violates MUST NOT rule)

## Warnings (WARN)

[List all WARN findings]

## Passing Checks (PASS)

[Summarize — don't list every single pass, just counts]

- Code Quality: X/Y checks passed
- Architecture: X/Y checks passed
- Feature Quality: X/Y checks passed

## Recommendations

[AI-generated actionable recommendations based on the findings]

1. Fix the circular dependency between auth and user features by extracting shared types to a common module
2. Replace `any` types with proper TypeScript types in the 5 flagged files
3. Investigate the 500 error on POST /api/auth/login
```

## Step 5: Save and Present

1. Save the full report to `.qaing/reports/check-<date>.md`
2. Present the report to the user
3. If there are FAIL findings, suggest running individual pillar checks for more detail:
   - `/qaing-code` for code quality details
   - `/qaing-arch` for architecture details
   - `/qaing-feature` for feature quality details

## Exit Codes (for CI)

When determining overall status:
- **PASS**: Zero FAIL findings across all pillars
- **FAIL**: One or more FAIL findings in any pillar

## Important

- Always dispatch all 3 agents in PARALLEL using multiple Agent tool calls in a single message. This is the key performance advantage of the swarm.
- The coordinator does NOT perform checks itself — it only orchestrates and synthesizes.
- If feature quality check is slow (> 2 min), the other two agents will finish first. Present partial results if the user is waiting.
- The unified report should prioritize FAIL findings at the top — these are what the developer needs to act on.
- Include the AI-generated recommendations section — this is where the LLM adds value beyond raw findings.
