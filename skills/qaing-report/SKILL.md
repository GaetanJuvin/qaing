---
name: qaing-report
description: Use when synthesizing QAIng findings from multiple agents into a unified report. Ranks by severity, generates recommendations, formats for terminal/markdown/PR comment. Triggers on "qaing report", "generate QA report", "synthesize findings".
---

# QAIng Report — Synthesizer

Combine findings from code quality, architecture, and feature quality agents into a single unified report.

## Input

Expects structured findings from each agent in this format:

```
## QAIng [Pillar] Report

### Summary
- FAIL: N
- WARN: N
- PASS: N

### Findings
- [PASS/WARN/FAIL] Description
  - Details with file:line references
```

## Step 1: Parse Findings

Extract all findings from each agent's report. For each finding, capture:
- **Pillar**: code-quality | architecture | feature-quality
- **Severity**: FAIL | WARN | PASS
- **Description**: One-line summary
- **Details**: File:line references, diff info, error messages

## Step 2: Rank and Prioritize

Sort findings by:
1. Severity: FAIL first, then WARN, then PASS
2. Within same severity, by pillar priority: feature-quality > architecture > code-quality
3. Within same pillar, by specificity (findings with file:line references first)

## Step 3: Generate Recommendations

For each FAIL finding, generate an actionable recommendation:
- **What to fix**: Clear description of the issue
- **How to fix**: Specific steps or code changes
- **Where to fix**: File paths and line numbers

For clusters of related WARN findings, suggest a single improvement action.

## Step 4: Format Output

Support three output formats:

### Terminal (default)

Human-readable markdown with severity prefixes. Used when presenting to the user in Claude Code.

### Markdown File

Full report saved to `.qaing/reports/check-<date>.md` for archival.

### PR Comment

Condensed format suitable for GitHub PR comments:
- Summary table at top
- Only FAIL and WARN findings (skip PASS)
- Collapsible details sections
- Link to full report

## Step 5: Determine Overall Status

- **PASS**: Zero FAIL findings
- **FAIL**: One or more FAIL findings

Report the overall status prominently at the top.
