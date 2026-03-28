---
name: qaing-feature
description: Use when checking feature quality — runs the app, captures screenshots, tests API endpoints, compares against baselines. Supports Playwright and BraveMCP backends. Triggers on "check features", "qaing feature", "test UI", "visual regression".
---

# QAIng Feature Quality Agent

Evaluate feature quality by actually running the application, capturing screenshots, testing API endpoints, and comparing against baselines.

## Pre-flight

1. Verify `.qaing/` directory exists. If not, tell the user to run `/qaing-init` first.
2. Read `.qaing/config.md` to get:
   - Start command
   - Base URL
   - Health check URL
   - Browser backend preference (playwright | brave-mcp)
   - Viewport sizes
3. Read `.qaing/standards/feature-quality.md` to load pages and API endpoints to test.

## Step 1: Determine Scope and Mode

- **Capture mode**: If no baselines exist in `.qaing/baselines/`, automatically use capture mode to establish initial baselines.
- **Compare mode**: If baselines exist, compare current state against them.
- **Selective**: If the user specifies pages or endpoints, only test those.

## Step 2: Start the Application

Run the start command from `config.md` via Bash in the background:

```bash
# Start the app in background
<start_command> &

# Wait for it to be ready (poll health check URL)
```

Wait for the health check URL to respond (up to 30 seconds). If it doesn't start, report an error and abort.

## Step 3: Run Tests Based on Browser Backend

### Option A: Playwright (CLI)

If `browser: playwright` in config:

```bash
# Compare mode (default)
npx qaing feature-test --root <project-root> --mode compare --format json

# Capture mode (first run or explicit)
npx qaing feature-test --root <project-root> --mode capture --format json
```

Parse the JSON output for results.

### Option B: BraveMCP

If `browser: brave-mcp` in config, use BraveMCP MCP tools directly:

For each page in standards:
1. `BraveMcpToolsNavigate` to the page URL
2. Wait for page load: `BraveMcpToolsWaitForSelector` on `body`
3. `BraveMcpToolsScreenshot` to capture the page
4. `BraveMcpToolsGetText` to verify text content
5. `BraveMcpToolsGetHtml` to check DOM structure

For each API endpoint:
1. `BraveMcpToolsEvaluate` to run `fetch()` calls
2. Parse response status and body
3. Compare against baselines

Note: BraveMCP mode is interactive and slower but works without installing Playwright. It's best for development-time exploration. For CI, always use Playwright.

## Step 4: Test API Endpoints

For each endpoint listed in `feature-quality.md`:

1. Send a request with the specified HTTP method
2. Record status code, response time, response body shape
3. If baseline exists: compare response shape (keys and types, not values)
4. If no baseline: save as new baseline

Handle authentication:
- If config specifies auth tokens or login flow, perform login first
- Store session cookies/tokens for subsequent requests

## Step 5: Interpret Results and Generate Findings

### Screenshot Results

For each page/viewport combination:
- **PASS**: Screenshot matches baseline (< 0.5% pixel difference)
- **WARN**: Minor visual difference (0.5% - 5% pixel difference)
- **FAIL**: Significant visual change (> 5% pixel difference) or page failed to load
- **NEW**: No baseline exists, captured as new baseline

### API Results

For each endpoint:
- **PASS**: Same status code, same response shape as baseline
- **WARN**: Response shape has new fields (additive change)
- **FAIL**: Missing fields, changed types, different status code, or endpoint unreachable
- **NEW**: No baseline, captured as new baseline

### Themis Contract Integration

If Themis contracts exist (check for `themis-qa/` directory):

1. Read `themis-qa/INDEX.md` to find all contracts and their paths
2. Filter to `status: locked` contracts only (draft contracts are not enforced)
3. For each locked contract, match it to tested pages/endpoints:
   - Page contracts (`themis-qa/pages/<path>/`): Match by URL path
   - API contracts (`themis-qa/api/<path>/<method>.contract.md`): Match by method + path
   - Component contracts (`themis-qa/components/`): Match by component usage on tested pages
   - Feature contracts (`themis-qa/features/`): Match by feature scope

4. For matched contracts, validate each section:

   **Visual clauses** → Screenshot validation:
   - For each bullet in the Visual section, use BraveMCP's `GetText` or `QuerySelectorAll` (or Playwright's `page.locator()`) to verify the element exists
   - Example: "Login form must have email and password fields" → Check for `input[type=email]` and `input[type=password]`
   - Example: "Navigation bar shows user avatar" → Check for avatar element in nav

   **Behavior clauses** → Interaction testing:
   - For each behavioral expectation, attempt the interaction
   - Example: "Clicking submit with empty fields shows validation errors" → Click submit, check for error messages
   - Example: "Pressing Enter in search field triggers search" → Type in search, press Enter, verify results
   - Note: Only test behaviors that can be automated. Skip behaviors requiring complex user flows unless explicitly configured.

   **Data clauses** → API response validation:
   - For each data shape expectation, compare against actual API response
   - Example: "Login returns {token, user: {id, email, name}}" → Verify response shape matches
   - Example: "User list is paginated with {items, total, page}" → Verify pagination fields

   **Rules (MUST/MUST NOT)** → Direct assertions:
   - MUST rules → Assert the condition holds
   - MUST NOT rules → Assert the condition does not hold
   - Example: "MUST redirect to /dashboard after login" → After login flow, verify URL
   - Example: "MUST NOT expose user password in API response" → Check response has no password field

5. Report contract violations separately in the findings under "### Themis Contract Violations"

## Step 6: Generate Report

```
## QAIng Feature Quality Report

**Scope**: [pages and endpoints tested]
**Standards**: .qaing/standards/feature-quality.md
**Browser**: [playwright | brave-mcp]
**Date**: [current date]

### Summary

- FAIL: [count]
- WARN: [count]
- PASS: [count]
- NEW: [count] (baselines captured)

### Screenshot Results

- [PASS] /login (desktop) — 0.02% diff
- [FAIL] /dashboard (desktop) — 12.4% diff
  - Diff image: .qaing/reports/diffs/dashboard-desktop-diff.png
  - Sidebar navigation appears to have changed layout
- [NEW] /settings (mobile) — baseline captured

### API Results

- [PASS] GET /api/user/me (200) — 45ms
- [FAIL] POST /api/auth/login (500) — Expected 200
  - Error: Internal Server Error
- [WARN] GET /api/posts (200) — 230ms
  - New field added: `posts[].metadata`

### Themis Contract Violations (if applicable)

- [FAIL] Contract: pages/login/login.contract.md
  - Visual clause violated: "Login form must have email and password fields"
  - Password field not found in screenshot
```

## Step 7: Stop the Application

Kill the background app process started in Step 2.

## Important

- Always stop the app when done, even if tests fail partway through.
- For screenshot comparison, use the diff percentage threshold from config (default 0.5%).
- Don't test pages or endpoints not listed in `feature-quality.md` unless the user explicitly asks.
- If Playwright is not installed and backend is `playwright`, provide clear install instructions:
  `npm install -D @playwright/test && npx playwright install`
- In BraveMCP mode, be patient with page loads — wait for network idle before screenshots.
- API baselines compare **shape** (keys and types), not **values**. Dynamic data like timestamps and IDs are expected to change.
- Save reports to `.qaing/reports/` (gitignored) so they don't pollute the repo.
