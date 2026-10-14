#!/usr/bin/env node
import path from "node:path";
import os from "node:os";
import { analyzeRepo } from "./analyze.js";
import { renderHtml } from "./render.js";
import { writeFile, mkdir } from "node:fs/promises";

function usage() {
  console.error("Usage: node src/cli.js <repo-path> [--out output/report.html]");
}

function parseArgs(argv) {
  const args = argv.slice(2);
  const target = args[0];
  let out = null;

  for (let i = 1; i < args.length; i += 1) {
    if (args[i] === "--out") {
      out = args[i + 1];
      i += 1;
    }
  }

  return { target, out };
}

const { target, out } = parseArgs(process.argv);

if (!target) {
  usage();
  process.exit(1);
}

const cwd = process.cwd();
const repoPath = path.resolve(cwd, target);
const report = await analyzeRepo(repoPath);
const html = renderHtml(report);

const defaultName = `${report.slug || "repo"}-visualization.html`;
const outputPath = path.resolve(
  cwd,
  out || path.join(process.env.REPO_VISUALIZATION_OUTPUT_DIR || path.join(os.homedir(), ".config", "repo-visualization-agent", "artifacts"), defaultName),
);

await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, html, "utf8");

console.log(`Wrote ${outputPath}`);
