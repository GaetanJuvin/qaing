import { execSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import type { QAIngConfig, FeatureStandards } from "../config.js";

export interface ScreenshotResult {
  page: string;
  viewport: string;
  screenshotPath: string;
  baselinePath: string | null;
  status: "captured" | "match" | "diff" | "new" | "error";
  diffPercentage?: number;
  error?: string;
}

export interface PlaywrightRunnerResult {
  screenshots: ScreenshotResult[];
  appProcess: ChildProcess | null;
}

function waitForServer(url: string, timeoutMs = 30000): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const check = () => {
      try {
        execSync(`curl -sf "${url}" > /dev/null 2>&1`);
        resolve();
      } catch {
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Server at ${url} did not start within ${timeoutMs}ms`));
        } else {
          setTimeout(check, 1000);
        }
      }
    };
    check();
  });
}

export async function startApp(config: QAIngConfig): Promise<ChildProcess> {
  const parts = config.startCommand.split(" ");
  const proc = spawn(parts[0], parts.slice(1), {
    stdio: "pipe",
    detached: true,
    shell: true,
  });

  await waitForServer(config.healthCheckUrl);
  return proc;
}

export function stopApp(proc: ChildProcess): void {
  if (proc.pid) {
    try {
      process.kill(-proc.pid, "SIGTERM");
    } catch {
      // Process already exited
    }
  }
}

export async function captureScreenshots(
  config: QAIngConfig,
  standards: FeatureStandards,
  projectRoot: string,
  mode: "capture" | "compare" = "compare"
): Promise<ScreenshotResult[]> {
  let playwright;
  try {
    playwright = await import("playwright");
  } catch {
    throw new Error(
      "Playwright is not installed. Run: npm install -D @playwright/test && npx playwright install"
    );
  }

  const results: ScreenshotResult[] = [];
  const screenshotsDir = join(projectRoot, ".qaing", "baselines", "screenshots");
  const reportsDir = join(projectRoot, ".qaing", "reports", "screenshots");
  mkdirSync(screenshotsDir, { recursive: true });
  mkdirSync(reportsDir, { recursive: true });

  const browser = await playwright.chromium.launch({ headless: true });

  try {
    for (const page of standards.pages) {
      for (const [vpName, vp] of Object.entries(config.viewports)) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
        });
        const browserPage = await context.newPage();

        const safeName = page.path.replace(/\//g, "_").replace(/^_/, "") || "root";
        const filename = `${safeName}-${vpName}.png`;
        const baselinePath = join(screenshotsDir, filename);
        const currentPath = join(reportsDir, filename);

        try {
          const url = `${config.baseUrl}${page.path}`;
          await browserPage.goto(url, { waitUntil: "networkidle", timeout: 15000 });
          await browserPage.screenshot({ path: currentPath, fullPage: true });

          if (mode === "capture" || !existsSync(baselinePath)) {
            // Capture mode: copy screenshot as baseline (avoid taking a second screenshot)
            copyFileSync(currentPath, baselinePath);
            results.push({
              page: page.path,
              viewport: vpName,
              screenshotPath: baselinePath,
              baselinePath: null,
              status: mode === "capture" ? "captured" : "new",
            });
          } else {
            // Compare mode: diff against baseline
            results.push({
              page: page.path,
              viewport: vpName,
              screenshotPath: currentPath,
              baselinePath,
              status: "match", // Will be updated by comparator
            });
          }
        } catch (err) {
          results.push({
            page: page.path,
            viewport: vpName,
            screenshotPath: currentPath,
            baselinePath: existsSync(baselinePath) ? baselinePath : null,
            status: "error",
            error: err instanceof Error ? err.message : String(err),
          });
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }

  return results;
}
