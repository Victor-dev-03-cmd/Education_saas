import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const TARGET_DIRS = ["apps", "packages", "scripts", "tests"];
const FORBIDDEN_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\bSnapAttend\b/i, reason: "Project isolation violation: SnapAttend referenced in code" },
  { pattern: /\bSLBusinessIndex\b/i, reason: "Project isolation violation: SLBusinessIndex referenced in code" },
  { pattern: /from\s+["']express["']/, reason: "Express.js is prohibited by engineering directive" },
  { pattern: /dangerouslySetInnerHTML/, reason: "Avoid dangerouslySetInnerHTML for XSS safety" },
];

function walk(dir: string, files: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === ".next" || entry === ".cache" || entry === "drizzle") {
      continue;
    }
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      walk(full, files);
    } else if (/\.(ts|tsx|js|mjs)$/.test(entry)) {
      files.push(full);
    }
  }
  return files;
}

let errors = 0;
for (const dir of TARGET_DIRS) {
  const fullDir = join(ROOT, dir);
  let files: string[] = [];
  try {
    files = walk(fullDir);
  } catch {
    continue;
  }
  for (const file of files) {
    if (file.endsWith("scripts/lint.ts")) continue;
    const content = readFileSync(file, "utf8");
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.pattern.test(content)) {
        console.error(`LINT ERROR [${file}]: ${rule.reason}`);
        errors += 1;
      }
    }
  }
}

if (errors > 0) {
  console.error(`Lint failed with ${errors} issue(s).`);
  process.exit(1);
}
console.log("Lint checks passed (isolation, security, and static hygiene rules).");
