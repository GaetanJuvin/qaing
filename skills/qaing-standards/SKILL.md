---
name: qaing-standards
description: Use when managing QAIng quality standards — regenerate from code, update individual standards, view current standards, or diff standards against code. Triggers on "qaing standards", "update standards", "regenerate standards", "view QA standards".
---

# QAIng Standards Manager

View, update, or regenerate quality standards in `.qaing/standards/`.

## Commands

This skill handles multiple actions. Ask the user what they want to do, or infer from context:

### View Standards

Show a summary of all current standards:

1. Read `.qaing/INDEX.md` for the overview
2. For each standard file, show:
   - Name and last generated date
   - Number of rules/patterns defined
   - Quick summary of what's covered

### Regenerate All

Re-scan the codebase and regenerate all standards (same as `/qaing-init` but preserves config):

1. Read current `.qaing/config.md` (preserve user settings)
2. Perform the same scan as `qaing-init` Steps 2a-2d
3. Generate new standards files
4. Show a diff of what changed:
   - New rules added
   - Rules removed (patterns no longer found in code)
   - Rules modified
5. Ask the user to confirm before overwriting

### Update Single Standard

Update one specific standard file:

1. Ask which standard to update (code-quality, architecture, or feature-quality)
2. Re-scan only the relevant aspects of the codebase
3. Show the proposed changes
4. Apply if confirmed

### Add Custom Rule

Add a manual rule to a standard:

1. Ask which standard to add to
2. Ask for the rule text and severity (MUST, SHOULD, MAY)
3. Ask for the section (e.g., "Anti-patterns", "Dependency Rules")
4. Add the rule to the appropriate section
5. Note it as manually added (not auto-generated)

### Update Baselines

Re-capture visual and API baselines:

1. Run `npx qaing capture-baselines --root <project-root>`
2. Or use BraveMCP if that's the configured backend
3. Show what baselines were captured/updated
4. Confirm before committing to baselines directory

## Important

- Always show diffs before overwriting standards. The user may have manually refined auto-generated rules.
- Mark manually-added rules so they survive regeneration.
- When regenerating, preserve custom rules and only update auto-generated sections.
- Standards should only contain rules that are verifiable — vague guidelines should be flagged for refinement.
