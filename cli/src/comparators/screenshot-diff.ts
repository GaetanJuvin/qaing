import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { PNG } from "pngjs";
import type { ScreenshotResult } from "../runners/playwright-runner.js";

export interface DiffResult {
  page: string;
  viewport: string;
  diffPercentage: number;
  diffPixels: number;
  totalPixels: number;
  diffImagePath: string | null;
  status: "match" | "diff" | "size-mismatch";
}

const DEFAULT_THRESHOLD = 0.1;
const DIFF_PERCENTAGE_THRESHOLD = 0.5;

export async function compareScreenshots(
  results: ScreenshotResult[],
  projectRoot: string,
  threshold = DEFAULT_THRESHOLD,
  diffThreshold = DIFF_PERCENTAGE_THRESHOLD
): Promise<DiffResult[]> {
  const { default: pixelmatch } = await import("pixelmatch");
  const diffResults: DiffResult[] = [];
  const diffsDir = join(projectRoot, ".qaing", "reports", "diffs");

  for (const result of results) {
    if (!result.baselinePath || result.status === "new" || result.status === "captured") {
      continue;
    }

    try {
      const baselineImg = PNG.sync.read(readFileSync(result.baselinePath));
      const currentImg = PNG.sync.read(readFileSync(result.screenshotPath));

      if (
        baselineImg.width !== currentImg.width ||
        baselineImg.height !== currentImg.height
      ) {
        diffResults.push({
          page: result.page,
          viewport: result.viewport,
          diffPercentage: 100,
          diffPixels: 0,
          totalPixels: 0,
          diffImagePath: null,
          status: "size-mismatch",
        });
        continue;
      }

      const { width, height } = baselineImg;
      const diff = new PNG({ width, height });
      const totalPixels = width * height;

      const diffPixels = pixelmatch(
        baselineImg.data,
        currentImg.data,
        diff.data,
        width,
        height,
        { threshold }
      );

      const diffPercentage = (diffPixels / totalPixels) * 100;

      let diffImagePath: string | null = null;
      if (diffPercentage > diffThreshold) {
        const safeName = result.page.replace(/\//g, "_").replace(/^_/, "") || "root";
        diffImagePath = join(diffsDir, `${safeName}-${result.viewport}-diff.png`);
        mkdirSync(dirname(diffImagePath), { recursive: true });
        writeFileSync(diffImagePath, PNG.sync.write(diff));
      }

      diffResults.push({
        page: result.page,
        viewport: result.viewport,
        diffPercentage: Math.round(diffPercentage * 100) / 100,
        diffPixels,
        totalPixels,
        diffImagePath,
        status: diffPercentage > diffThreshold ? "diff" : "match",
      });
    } catch {
      diffResults.push({
        page: result.page,
        viewport: result.viewport,
        diffPercentage: 100,
        diffPixels: 0,
        totalPixels: 0,
        diffImagePath: null,
        status: "diff",
      });
    }
  }

  return diffResults;
}
