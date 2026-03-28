import type { ApiTestResult } from "../runners/api-runner.js";

export interface ApiDiffSummary {
  total: number;
  passed: number;
  failed: number;
  diffs: number;
  newEndpoints: number;
  errors: number;
  details: ApiTestResult[];
}

export function summarizeApiResults(results: ApiTestResult[]): ApiDiffSummary {
  return {
    total: results.length,
    passed: results.filter((r) => r.status === "pass").length,
    failed: results.filter((r) => r.status === "fail").length,
    diffs: results.filter((r) => r.status === "diff").length,
    newEndpoints: results.filter((r) => r.status === "new").length,
    errors: results.filter((r) => r.status === "error").length,
    details: results,
  };
}

export function formatApiReport(summary: ApiDiffSummary): string {
  const lines: string[] = [];

  lines.push("### API Endpoint Results\n");
  lines.push(`- Total: ${summary.total}`);
  lines.push(`- Passed: ${summary.passed}`);
  lines.push(`- Diffs: ${summary.diffs}`);
  lines.push(`- New: ${summary.newEndpoints}`);
  lines.push(`- Errors: ${summary.errors}`);
  lines.push("");

  for (const result of summary.details) {
    const icon =
      result.status === "pass"
        ? "PASS"
        : result.status === "diff"
          ? "WARN"
          : result.status === "new"
            ? "NEW"
            : result.status === "error"
              ? "FAIL"
              : "FAIL";

    lines.push(
      `- [${icon}] ${result.method} ${result.path}${result.statusCode ? ` (${result.statusCode})` : ""}${result.responseTimeMs ? ` — ${result.responseTimeMs}ms` : ""}`
    );

    if (result.shapeDiff && result.shapeDiff.length > 0) {
      for (const diff of result.shapeDiff) {
        lines.push(`  - ${diff}`);
      }
    }

    if (result.error) {
      lines.push(`  - Error: ${result.error}`);
    }
  }

  return lines.join("\n");
}
