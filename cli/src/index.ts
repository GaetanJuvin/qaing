#!/usr/bin/env node

import { Command } from "commander";
import { resolve, join } from "node:path";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { loadConfig, loadFeatureStandards } from "./config.js";
import {
  captureScreenshots,
  startApp,
  stopApp,
} from "./runners/playwright-runner.js";
import { testApiEndpoints } from "./runners/api-runner.js";
import { compareScreenshots } from "./comparators/screenshot-diff.js";
import { summarizeApiResults, formatApiReport } from "./comparators/api-diff.js";

const program = new Command();

program
  .name("qaing")
  .description("QAIng CLI — feature quality testing")
  .version("0.1.0");

program
  .command("feature-test")
  .description("Run feature quality tests (screenshots + API)")
  .option("-r, --root <path>", "Project root directory", process.cwd())
  .option(
    "-m, --mode <mode>",
    "Mode: capture (save baselines) or compare (diff against baselines)",
    "compare"
  )
  .option("--skip-screenshots", "Skip screenshot capture and comparison")
  .option("--skip-api", "Skip API endpoint testing")
  .option("--no-start", "Don't start the app (assume it's already running)")
  .option("--format <format>", "Output format: text or json", "text")
  .action(async (opts) => {
    const projectRoot = resolve(opts.root);
    const config = loadConfig(projectRoot);
    const standards = loadFeatureStandards(projectRoot);
    const mode = opts.mode as "capture" | "compare";

    let appProcess = null;

    try {
      // Start app if needed
      if (opts.start !== false) {
        console.log(`Starting app: ${config.startCommand}`);
        appProcess = await startApp(config);
        console.log(`App running at ${config.baseUrl}`);
      }

      const report: Record<string, unknown> = {};

      // Screenshot tests
      if (!opts.skipScreenshots && standards.pages.length > 0) {
        console.log(`Capturing screenshots for ${standards.pages.length} pages...`);
        const screenshotResults = await captureScreenshots(
          config,
          standards,
          projectRoot,
          mode
        );

        if (mode === "compare") {
          const diffResults = await compareScreenshots(screenshotResults, projectRoot);
          report.screenshots = {
            total: diffResults.length,
            matches: diffResults.filter((d) => d.status === "match").length,
            diffs: diffResults.filter((d) => d.status === "diff").length,
            sizeMismatches: diffResults.filter((d) => d.status === "size-mismatch")
              .length,
            details: diffResults,
          };
        } else {
          report.screenshots = {
            captured: screenshotResults.length,
            details: screenshotResults,
          };
        }
      }

      // API tests
      if (!opts.skipApi && standards.apiEndpoints.length > 0) {
        console.log(
          `Testing ${standards.apiEndpoints.length} API endpoints...`
        );
        const apiResults = await testApiEndpoints(
          config,
          standards,
          projectRoot,
          mode
        );
        const apiSummary = summarizeApiResults(apiResults);
        report.api = apiSummary;
      }

      // Output
      if (opts.format === "json") {
        console.log(JSON.stringify(report, null, 2));
      } else {
        console.log("\n--- QAIng Feature Test Report ---\n");

        if (report.screenshots) {
          const ss = report.screenshots as Record<string, unknown>;
          if (mode === "compare") {
            console.log(`Screenshots: ${ss.matches} match, ${ss.diffs} diffs, ${ss.sizeMismatches} size mismatches`);
          } else {
            console.log(`Screenshots: ${ss.captured} captured as baselines`);
          }
        }

        if (report.api) {
          console.log(formatApiReport(report.api as ReturnType<typeof summarizeApiResults>));
        }
      }

      // Save report
      const reportsDir = join(projectRoot, ".qaing", "reports");
      mkdirSync(reportsDir, { recursive: true });
      const reportPath = join(
        reportsDir,
        `feature-test-${new Date().toISOString().split("T")[0]}.json`
      );
      writeFileSync(reportPath, JSON.stringify(report, null, 2));
      console.log(`\nReport saved to: ${reportPath}`);

      // Exit code based on results
      if (mode === "compare") {
        const hasFailures =
          (report.screenshots as Record<string, number>)?.diffs > 0 ||
          (report.api as Record<string, number>)?.diffs > 0 ||
          (report.api as Record<string, number>)?.errors > 0;
        process.exitCode = hasFailures ? 1 : 0;
      }
    } finally {
      if (appProcess) {
        stopApp(appProcess);
        console.log("App stopped.");
      }
    }
  });

program
  .command("capture-baselines")
  .description("Capture fresh baselines (screenshots + API responses)")
  .option("-r, --root <path>", "Project root directory", process.cwd())
  .option("--no-start", "Don't start the app")
  .action(async (opts) => {
    // Delegate to feature-test with capture mode
    await program.parseAsync([
      "node",
      "qaing",
      "feature-test",
      "--root",
      opts.root,
      "--mode",
      "capture",
      ...(opts.start === false ? ["--no-start"] : []),
    ]);
  });

program
  .command("check")
  .description("Run deterministic quality checks (linters + feature tests)")
  .option("-r, --root <path>", "Project root directory", process.cwd())
  .option("--ci", "CI mode: exit code 1 on failures, minimal output")
  .option("--skip-features", "Skip feature quality tests (faster)")
  .option("--no-start", "Don't start the app for feature tests")
  .option("--format <format>", "Output format: text or json", "text")
  .action(async (opts) => {
    const projectRoot = resolve(opts.root);
    const config = loadConfig(projectRoot);
    const results: { linters: boolean; features: boolean } = {
      linters: true,
      features: true,
    };

    // Step 1: Run project linters
    console.log("Running linters...");
    const linterCommands: Array<{ name: string; cmd: string }> = [];

    if (existsSync(join(projectRoot, ".eslintrc.json")) ||
        existsSync(join(projectRoot, ".eslintrc.js")) ||
        existsSync(join(projectRoot, "eslint.config.js")) ||
        existsSync(join(projectRoot, "eslint.config.mjs"))) {
      linterCommands.push({ name: "ESLint", cmd: "npx eslint . --max-warnings 0" });
    }
    if (existsSync(join(projectRoot, ".prettierrc")) ||
        existsSync(join(projectRoot, ".prettierrc.json"))) {
      linterCommands.push({ name: "Prettier", cmd: "npx prettier --check ." });
    }
    if (existsSync(join(projectRoot, "tsconfig.json"))) {
      linterCommands.push({ name: "TypeScript", cmd: "npx tsc --noEmit" });
    }
    if (existsSync(join(projectRoot, "pyproject.toml"))) {
      linterCommands.push({ name: "Ruff", cmd: "python -m ruff check ." });
    }

    for (const linter of linterCommands) {
      try {
        execSync(linter.cmd, { cwd: projectRoot, stdio: opts.ci ? "pipe" : "inherit" });
        console.log(`  [PASS] ${linter.name}`);
      } catch {
        console.log(`  [FAIL] ${linter.name}`);
        results.linters = false;
      }
    }

    if (linterCommands.length === 0) {
      console.log("  No linters detected.");
    }

    // Step 2: Run feature tests (unless skipped)
    if (!opts.skipFeatures) {
      const standards = loadFeatureStandards(projectRoot);
      if (standards.pages.length > 0 || standards.apiEndpoints.length > 0) {
        let appProcess = null;
        try {
          if (opts.start !== false) {
            console.log(`Starting app: ${config.startCommand}`);
            appProcess = await startApp(config);
          }

          if (standards.pages.length > 0) {
            console.log("Running screenshot comparison...");
            const screenshotResults = await captureScreenshots(
              config, standards, projectRoot, "compare"
            );
            const diffResults = await compareScreenshots(screenshotResults, projectRoot);
            const diffs = diffResults.filter((d) => d.status !== "match").length;
            if (diffs > 0) {
              console.log(`  [FAIL] ${diffs} screenshot diffs detected`);
              results.features = false;
            } else {
              console.log(`  [PASS] ${diffResults.length} screenshots match`);
            }
          }

          if (standards.apiEndpoints.length > 0) {
            console.log("Running API tests...");
            const apiResults = await testApiEndpoints(
              config, standards, projectRoot, "compare"
            );
            const apiSummary = summarizeApiResults(apiResults);
            if (apiSummary.diffs > 0 || apiSummary.errors > 0) {
              console.log(`  [FAIL] ${apiSummary.diffs} API diffs, ${apiSummary.errors} errors`);
              results.features = false;
            } else {
              console.log(`  [PASS] ${apiSummary.passed} API endpoints match`);
            }
          }
        } finally {
          if (appProcess) {
            stopApp(appProcess);
          }
        }
      } else {
        console.log("No feature standards configured. Skipping feature tests.");
      }
    }

    // Summary
    const passed = results.linters && results.features;
    console.log(`\n${passed ? "PASS" : "FAIL"}: QAIng quality gate ${passed ? "passed" : "failed"}`);
    process.exitCode = passed ? 0 : 1;
  });

program.parse();
