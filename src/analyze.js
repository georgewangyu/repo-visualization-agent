import path from "node:path";
import { readdir, readFile, stat } from "node:fs/promises";

const SKIP_DIRS = new Set([
  ".git",
  ".next",
  ".turbo",
  ".venv",
  "__pycache__",
  "build",
  "coverage",
  "dist",
  "node_modules",
  "output",
  "target",
  "vendor",
  "browser-captures",
  "browser-profiles",
]);

const TEXT_EXTENSIONS = new Set([
  ".c",
  ".cc",
  ".css",
  ".go",
  ".h",
  ".html",
  ".js",
  ".json",
  ".jsx",
  ".md",
  ".mjs",
  ".py",
  ".rs",
  ".sh",
  ".sql",
  ".swift",
  ".toml",
  ".ts",
  ".tsx",
  ".yaml",
  ".yml",
]);

const ENTRY_NAMES = [
  "package.json",
  "README.md",
  "CLAUDE.md",
  ".env.example",
  "AGENTS.md",
  "AGENT.md",
  "Makefile",
  "Cargo.toml",
  "pyproject.toml",
  "requirements.txt",
  "src/cli.js",
  "src/index.js",
  "src/main.py",
  "index.js",
  "main.py",
];

export async function analyzeRepo(repoPath) {
  const rootStat = await stat(repoPath);
  if (!rootStat.isDirectory()) {
    throw new Error(`${repoPath} is not a directory`);
  }

  const name = path.basename(repoPath);
  const files = [];
  await walk(repoPath, repoPath, files);

  const packageJson = await readJson(path.join(repoPath, "package.json"));
  const rootReadme = await readOptional(path.join(repoPath, "README.md"));
  const englishReadme = await readOptional(path.join(repoPath, "docs", "README_en.md"));
  const readme = chooseReadme(rootReadme, englishReadme);
  const scripts = packageJson?.scripts || {};

  const extensions = summarizeExtensions(files);
  const tree = buildTree(files);
  const keyFiles = await collectKeyFiles(repoPath, files);
  const riskAreas = detectRiskAreas(files, scripts);
  const safeTasks = suggestSafeTasks(files, scripts);
  const snippets = await collectSnippets(repoPath, keyFiles);

  return {
    name,
    slug: slugify(name),
    repoPath,
    generatedAt: new Date().toISOString(),
    stats: {
      files: files.length,
      directories: countDirectories(files),
    },
    summary: summarizeReadme(readme, name),
    scripts,
    extensions,
    tree,
    keyFiles,
    riskAreas,
    safeTasks,
    snippets,
  };
}

async function walk(root, dir, files, depth = 0) {
  if (files.length > 5000 || depth > 8) return;

  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory() && SKIP_DIRS.has(entry.name)) continue;
    if (entry.name.startsWith(".") && entry.name !== ".github" && entry.name !== ".env.example") {
      continue;
    }

    const abs = path.join(dir, entry.name);
    const rel = path.relative(root, abs);

    if (entry.isDirectory()) {
      await walk(root, abs, files, depth + 1);
    } else if (entry.isFile() && !isGeneratedFile(entry.name) && !isCredentialFile(entry.name)) {
      if (TEXT_EXTENSIONS.has(path.extname(entry.name))) {
        const text = await readFile(abs, "utf8");
        if (containsSensitiveContent(text)) continue;
      }
      files.push(rel);
    }
  }
}

function isCredentialFile(name) {
  return /^(credentials?|secrets?|tokens?|client[_-]?secret|service[_-]?account|oauth|auth|sessions?|cookies?)([._-].*)?\.(json|env|txt)$/i.test(name)
    || /\.(pem|key|p12|pfx)$/i.test(name);
}

function isGeneratedFile(name) {
  return /\.(pyc|pyo|class|o|so|dylib|dll)$/.test(name);
}

async function readJson(filePath) {
  try {
    return JSON.parse(await readOptional(filePath));
  } catch {
    return null;
  }
}

// Fail closed for secret-shaped contents regardless of filename. This also
// gates direct README/package metadata reads, which do not pass through walk.
function containsSensitiveContent(text) {
  return /\b([a-z0-9_-]*(?:token|secret|password|passwd|authorization|cookie|private[_-]?key|api[_-]?key))\b/i.test(text)
    || /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:sk|rk)_live_[A-Za-z0-9]+|\bAKIA[A-Z0-9]{16}\b|\bgh[pousr]_[A-Za-z0-9]+/.test(text);
}

async function readOptional(filePath) {
  try {
    const text = await readFile(filePath, "utf8");
    return containsSensitiveContent(text) ? "" : text;
  } catch {
    return "";
  }
}

function chooseReadme(rootReadme, englishReadme) {
  if (englishReadme && englishScore(cleanText(englishReadme)) > 0.55) {
    return englishReadme;
  }
  return rootReadme;
}

function summarizeReadme(readme, fallbackName) {
  const title = extractTitle(readme) || fallbackName;
  const paragraphs = readme
    .split(/\n\s*\n/)
    .map((p) => cleanText(p))
    .map((p) => removeTitlePrefix(p, title))
    .filter((p) => p && !p.startsWith("#") && !p.startsWith("```"))
    .filter((p) => !isNavigationText(p))
    .filter((p) => englishScore(p) > 0.45)
    .filter((p) => p.length > 20)
    .slice(0, 2);

  return {
    title,
    description: paragraphs.join(" ") || "No English README summary found. Start by reading key entry files.",
  };
}

function extractTitle(readme) {
  const markdownTitle = readme.match(/^#\s+(.+)$/m)?.[1];
  const htmlTitle = readme.match(/<h1[^>]*>(.*?)<\/h1>/is)?.[1];
  return cleanText(markdownTitle || htmlTitle || "");
}

function cleanText(value) {
  return String(value || "")
    .replace(/<img\b[^>]*>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)]\([^)]+\)/g, "$1")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function removeTitlePrefix(value, title) {
  const text = String(value || "").trim();
  const cleanTitle = String(title || "").trim();
  if (cleanTitle && text.toLowerCase().startsWith(cleanTitle.toLowerCase())) {
    return text.slice(cleanTitle.length).trim();
  }
  return text;
}

function isNavigationText(value) {
  return /quick start/i.test(value) && /platforms?/i.test(value) && /philosophy/i.test(value);
}

function englishScore(value) {
  const text = String(value || "");
  if (!text.trim()) return 0;
  const asciiLettersAndSpaces = (text.match(/[A-Za-z0-9\s.,;:'"!?()[\]`/+\-$%&]+/g) || []).join("").length;
  return asciiLettersAndSpaces / text.length;
}

function summarizeExtensions(files) {
  const counts = new Map();
  for (const file of files) {
    const ext = path.extname(file) || "[none]";
    counts.set(ext, (counts.get(ext) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([ext, count]) => ({ ext, count }));
}

function countDirectories(files) {
  const dirs = new Set();
  for (const file of files) {
    let dir = path.dirname(file);
    while (dir && dir !== ".") {
      dirs.add(dir);
      dir = path.dirname(dir);
    }
  }
  return dirs.size;
}

function buildTree(files) {
  return files
    .filter((file) => file.split(path.sep).length <= 3)
    .sort()
    .slice(0, 120);
}

async function collectKeyFiles(repoPath, files) {
  const candidates = new Set();
  for (const name of ENTRY_NAMES) {
    if (files.includes(name)) candidates.add(name);
  }

  for (const file of files) {
    if (isLikelyEntryPoint(file)) candidates.add(file);
  }

  for (const file of files) {
    if (/^(src|app|packages|scripts|skills|docs|tests|agent_reach|lib|bin)\//.test(file)) {
      const ext = path.extname(file);
      if (TEXT_EXTENSIONS.has(ext) && candidates.size < 18) {
        candidates.add(file);
      }
    }
  }

  const keyFiles = [];
  for (const file of candidates) {
    const text = await readOptional(path.join(repoPath, file));
    keyFiles.push({
      path: file,
      reason: reasonForFile(file),
      lines: text ? text.split("\n").length : 0,
      score: scoreKeyFile(file),
    });
  }
  return keyFiles.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
}

function reasonForFile(file) {
  if (/README/i.test(file)) return "Human-facing overview. Read this before touching code.";
  if (/AGENTS?\.md$|CLAUDE\.md$/.test(file)) {
    return "Agent instructions. This should constrain future automation.";
  }
  if (/\.env\.example$/.test(file)) return "Configuration contract. Shows required secrets without exposing real values.";
  if (file === "package.json") return "Node scripts, package metadata, and workflow clues.";
  if (file === "pyproject.toml") return "Python package metadata, dependencies, and command entry points.";
  if (/test|spec/i.test(file)) return "Verification surface. Useful for safe behavior changes.";
  if (/script|cli/i.test(file)) return "Operational entry point or command surface.";
  if (/config/i.test(file)) return "Configuration loading surface. Changes here can affect every environment.";
  if (/core|main|index|server/i.test(file)) return "Core execution surface likely to coordinate the main behavior.";
  if (/src|app|packages|agent_reach|lib/.test(file)) return "Implementation surface likely to contain core behavior.";
  return "Potentially important repo file.";
}

function isLikelyEntryPoint(file) {
  return /(^|\/)(cli|main|index|server|app|core|config)\.(js|mjs|ts|tsx|py|go|rs|swift)$/.test(file);
}

function scoreKeyFile(file) {
  let score = 0;
  if (/^(README\.md|AGENTS?\.md|CLAUDE\.md)$/.test(file)) score += 100;
  if (/^(package\.json|pyproject\.toml|Cargo\.toml|Makefile)$/.test(file)) score += 95;
  if (/\.env\.example$/.test(file)) score += 90;
  if (isLikelyEntryPoint(file)) score += 85;
  if (/\/(cli|core|config|main|index|server)\./.test(file)) score += 75;
  if (/^(src|app|packages|agent_reach|lib)\//.test(file)) score += 55;
  if (/tests?\//.test(file)) score += 35;
  if (/docs?\//.test(file)) score += 20;
  if (/README/i.test(file) && file !== "README.md") score -= 10;
  return score;
}

function detectRiskAreas(files, scripts) {
  const risks = [];
  const riskPatterns = [
    [/\.github\/workflows\//, "CI/workflow automation can publish, deploy, or mutate external state."],
    [/migrations?\//, "Database migrations are durable and hard to casually undo."],
    [/auth|token|secret|oauth|credential/i, "Auth, token, or credential code needs tighter review."],
    [/cookie|session|\.env\.example/i, "Cookie, session, and environment config paths can expose or mishandle account access."],
    [/\/channels\/|\/integrations\//, "External platform adapters can trigger network calls, scraping, rate limits, or account-specific behavior."],
    [/deploy|release|publish/i, "Deploy/release paths can affect users or public artifacts."],
    [/schema|prisma|sql/i, "Schema changes can break stored data or downstream callers."],
  ];

  for (const [pattern, reason] of riskPatterns) {
    const matches = files.filter((file) => pattern.test(file)).slice(0, 4);
    if (matches.length) risks.push({ reason, files: matches });
  }

  const deployScripts = Object.entries(scripts).filter(([name, value]) =>
    /deploy|release|publish|prod/i.test(`${name} ${value}`),
  );
  if (deployScripts.length) {
    risks.push({
      reason: "Package scripts include deployment or publishing commands.",
      files: deployScripts.map(([name]) => `package.json#${name}`),
    });
  }

  return risks.slice(0, 6);
}

function suggestSafeTasks(files, scripts) {
  const tasks = [
    "Read README and agent instruction files before editing.",
    "Run the cheapest available verification command before and after changes.",
    "Start with docs, examples, or tests before touching core implementation.",
  ];

  if (scripts.test) tasks.push("Run `npm test` after behavior changes.");
  if (scripts.build) tasks.push("Run `npm run build` after structural or UI changes.");
  if (files.some((file) => /docs\//.test(file))) {
    tasks.push("Improve or cross-link docs when behavior is unclear.");
  }
  if (files.some((file) => /tests?\//.test(file))) {
    tasks.push("Add a focused regression test before changing shared behavior.");
  }

  return [...new Set(tasks)].slice(0, 7);
}

async function collectSnippets(repoPath, keyFiles) {
  const snippets = [];
  const snippetFiles = keyFiles
    .filter((file) => !/README/i.test(file.path) || file.path === "README.md")
    .sort((a, b) => snippetScore(b.path) - snippetScore(a.path) || a.path.localeCompare(b.path))
    .slice(0, 5);

  for (const file of snippetFiles) {
    const ext = path.extname(file.path);
    if (!TEXT_EXTENSIONS.has(ext) && ext !== "") continue;

    const text = await readOptional(path.join(repoPath, file.path));
    const lines = text.split("\n");
    const excerpt = chooseExcerpt(lines);
    if (!excerpt.code.trim()) continue;

    snippets.push({
      path: file.path,
      startLine: excerpt.startLine,
      code: excerpt.code,
      english: explainSnippet(file.path),
    });
  }
  return snippets;
}

function snippetScore(file) {
  let score = scoreKeyFile(file);
  if (/README/i.test(file)) score -= 60;
  if (/\.env\.example$/.test(file)) score -= 20;
  if (/__init__\./.test(file)) score -= 50;
  if (/\.(py|js|ts|tsx|go|rs|swift)$/.test(file)) score += 50;
  if (/tests?\//.test(file)) score += 10;
  return score;
}

function chooseExcerpt(lines) {
  const start = lines.findIndex((line) =>
    /function |class |export |module\.exports|scripts|^# |def |const |let |var /.test(line),
  );
  const safeStart = Math.max(0, start === -1 ? 0 : start);
  const excerptLines = lines.slice(safeStart, safeStart + 12);
  return {
    startLine: safeStart + 1,
    code: excerptLines.join("\n"),
  };
}

function explainSnippet(file) {
  if (file === "package.json") {
    return "This is the repo control panel: scripts here tell an agent how to run, test, build, or ship the project.";
  }
  if (/README/i.test(file)) {
    return "This is the user-facing contract. Treat it as the fastest path to the repo's purpose and promised behavior.";
  }
  if (/AGENTS?\.md$/.test(file)) {
    return "These are local operating rules. A coding agent should obey them before making edits.";
  }
  if (/test|spec/i.test(file)) {
    return "This shows how the project proves behavior. Copy this style for narrow regression tests.";
  }
  if (/cli|script/i.test(file)) {
    return "This is an execution entry point. Small mistakes here can change how users or automation run the repo.";
  }
  return "This snippet is a likely implementation anchor. Read it with nearby imports and callers before changing it.";
}

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
