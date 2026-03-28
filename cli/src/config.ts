import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";

export interface QAIngConfig {
  projectName: string;
  projectType: string;
  language: string;
  framework: string;
  startCommand: string;
  baseUrl: string;
  healthCheckUrl: string;
  browserBackend: "playwright" | "brave-mcp";
  viewports: {
    desktop: { width: number; height: number };
    mobile: { width: number; height: number };
  };
}

export interface FeatureStandards {
  pages: Array<{ path: string; description: string }>;
  apiEndpoints: Array<{
    method: string;
    path: string;
    description: string;
  }>;
}

export function loadConfig(projectRoot: string): QAIngConfig {
  const configPath = join(projectRoot, ".qaing", "config.md");
  if (!existsSync(configPath)) {
    throw new Error(
      `.qaing/config.md not found at ${configPath}. Run /qaing-init first.`
    );
  }

  const raw = readFileSync(configPath, "utf-8");
  const { content } = matter(raw);

  // Parse the markdown content for config values
  const get = (label: string): string => {
    const match = content.match(
      new RegExp(`\\*\\*${label}\\*\\*:\\s*(.+)`, "i")
    );
    return match ? match[1].trim() : "";
  };

  return {
    projectName: get("Name"),
    projectType: get("Type"),
    language: get("Language"),
    framework: get("Framework"),
    startCommand: get("Start command"),
    baseUrl: get("Base URL") || "http://localhost:3000",
    healthCheckUrl: get("Health check") || get("Base URL") || "http://localhost:3000",
    browserBackend: (get("Browser backend") as "playwright" | "brave-mcp") ||
      (get("Default") as "playwright" | "brave-mcp") || "playwright",
    viewports: parseViewports(content),
  };
}

function parseViewports(content: string): QAIngConfig["viewports"] {
  const defaults = {
    desktop: { width: 1920, height: 1080 },
    mobile: { width: 375, height: 812 },
  };

  const desktopMatch = content.match(/\*\*Desktop\*\*:\s*(\d+)x(\d+)/);
  if (desktopMatch) {
    defaults.desktop = { width: parseInt(desktopMatch[1]), height: parseInt(desktopMatch[2]) };
  }
  const mobileMatch = content.match(/\*\*Mobile\*\*:\s*(\d+)x(\d+)/);
  if (mobileMatch) {
    defaults.mobile = { width: parseInt(mobileMatch[1]), height: parseInt(mobileMatch[2]) };
  }

  return defaults;
}

export function loadFeatureStandards(projectRoot: string): FeatureStandards {
  const standardsPath = join(
    projectRoot,
    ".qaing",
    "standards",
    "feature-quality.md"
  );
  if (!existsSync(standardsPath)) {
    return { pages: [], apiEndpoints: [] };
  }

  const raw = readFileSync(standardsPath, "utf-8");
  const { content } = matter(raw);

  const pages: FeatureStandards["pages"] = [];
  const apiEndpoints: FeatureStandards["apiEndpoints"] = [];

  // Parse pages section
  const pagesMatch = content.match(
    /## Pages\n([\s\S]*?)(?=\n## |$)/
  );
  if (pagesMatch) {
    const lines = pagesMatch[1].trim().split("\n");
    for (const line of lines) {
      const match = line.match(/^- (.+?) — (.+)$/);
      if (match) {
        pages.push({ path: match[1].trim(), description: match[2].trim() });
      }
    }
  }

  // Parse API endpoints section
  const apiMatch = content.match(
    /## API Endpoints\n([\s\S]*?)(?=\n## |$)/
  );
  if (apiMatch) {
    const lines = apiMatch[1].trim().split("\n");
    for (const line of lines) {
      const match = line.match(/^- (GET|POST|PUT|PATCH|DELETE) (.+?) — (.+)$/);
      if (match) {
        apiEndpoints.push({
          method: match[1],
          path: match[2].trim(),
          description: match[3].trim(),
        });
      }
    }
  }

  return { pages, apiEndpoints };
}
