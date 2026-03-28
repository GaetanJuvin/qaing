import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { QAIngConfig, FeatureStandards } from "../config.js";

export interface ApiTestResult {
  method: string;
  path: string;
  status: "pass" | "fail" | "diff" | "new" | "error";
  statusCode?: number;
  responseTimeMs?: number;
  baselineExists: boolean;
  shapeDiff?: string[];
  error?: string;
}

async function fetchEndpoint(
  baseUrl: string,
  method: string,
  path: string
): Promise<{ statusCode: number; body: unknown; timeMs: number }> {
  const url = `${baseUrl}${path}`;
  const start = Date.now();

  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
  });

  const timeMs = Date.now() - start;
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = await response.text();
  }

  return { statusCode: response.status, body, timeMs };
}

function getShape(obj: unknown, prefix = ""): string[] {
  const shapes: string[] = [];
  if (obj === null || obj === undefined) {
    shapes.push(`${prefix}: null`);
  } else if (Array.isArray(obj)) {
    shapes.push(`${prefix}: array`);
    if (obj.length > 0) {
      shapes.push(...getShape(obj[0], `${prefix}[]`));
    }
  } else if (typeof obj === "object") {
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (typeof value === "object" && value !== null && !Array.isArray(value)) {
        shapes.push(`${path}: object`);
        shapes.push(...getShape(value, path));
      } else if (Array.isArray(value)) {
        shapes.push(`${path}: array`);
        if (value.length > 0) {
          shapes.push(...getShape(value[0], `${path}[]`));
        }
      } else {
        shapes.push(`${path}: ${typeof value}`);
      }
    }
  } else {
    shapes.push(`${prefix}: ${typeof obj}`);
  }
  return shapes;
}

function diffShapes(baseline: string[], current: string[]): string[] {
  const diffs: string[] = [];
  const baselineSet = new Set(baseline);
  const currentSet = new Set(current);

  for (const item of baseline) {
    if (!currentSet.has(item)) {
      diffs.push(`- REMOVED: ${item}`);
    }
  }
  for (const item of current) {
    if (!baselineSet.has(item)) {
      diffs.push(`+ ADDED: ${item}`);
    }
  }
  return diffs;
}

export async function testApiEndpoints(
  config: QAIngConfig,
  standards: FeatureStandards,
  projectRoot: string,
  mode: "capture" | "compare" = "compare"
): Promise<ApiTestResult[]> {
  const results: ApiTestResult[] = [];
  const baselinesDir = join(projectRoot, ".qaing", "baselines", "api-responses");
  mkdirSync(baselinesDir, { recursive: true });

  for (const endpoint of standards.apiEndpoints) {
    const safeFilename = `${endpoint.method}-${endpoint.path.replace(/\//g, "_").replace(/^_/, "")}.json`;
    const baselinePath = join(baselinesDir, safeFilename);
    const baselineExists = existsSync(baselinePath);

    try {
      const { statusCode, body, timeMs } = await fetchEndpoint(
        config.baseUrl,
        endpoint.method,
        endpoint.path
      );

      const currentShape = getShape(body);

      if (mode === "capture" || !baselineExists) {
        // Save baseline
        writeFileSync(
          baselinePath,
          JSON.stringify(
            { statusCode, shape: currentShape, sampleResponse: body },
            null,
            2
          )
        );
        results.push({
          method: endpoint.method,
          path: endpoint.path,
          status: mode === "capture" ? "pass" : "new",
          statusCode,
          responseTimeMs: timeMs,
          baselineExists: false,
        });
      } else {
        // Compare against baseline
        const baseline = JSON.parse(readFileSync(baselinePath, "utf-8"));
        const shapeDiffs = diffShapes(baseline.shape, currentShape);

        if (shapeDiffs.length === 0 && baseline.statusCode === statusCode) {
          results.push({
            method: endpoint.method,
            path: endpoint.path,
            status: "pass",
            statusCode,
            responseTimeMs: timeMs,
            baselineExists: true,
          });
        } else {
          results.push({
            method: endpoint.method,
            path: endpoint.path,
            status: "diff",
            statusCode,
            responseTimeMs: timeMs,
            baselineExists: true,
            shapeDiff: [
              ...(baseline.statusCode !== statusCode
                ? [`Status code changed: ${baseline.statusCode} → ${statusCode}`]
                : []),
              ...shapeDiffs,
            ],
          });
        }
      }
    } catch (err) {
      results.push({
        method: endpoint.method,
        path: endpoint.path,
        status: "error",
        baselineExists,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return results;
}
