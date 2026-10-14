# Repo Visualization Agent

Generate a polished static HTML visualization report for a codebase so humans
and coding agents can understand the repo quickly.

The output follows a warm developer-notebook artifact style aimed at agent work:

- architecture and folder map
- key files and entry points
- package scripts and likely workflows
- risk areas an agent should treat carefully
- safe first tasks
- exact snippets from the repo with plain-English explanation
- single-file HTML output with a warm notebook design language

## Usage

From this repo:

```bash
node src/cli.js ../inspiration-open-source-projects/agent-scripts --out output/agent-scripts.html
```

Then open the generated HTML file in a browser. Without `--out`, reports go to
`~/.config/repo-visualization-agent/artifacts/`, outside the implementation
checkout. `REPO_VISUALIZATION_OUTPUT_DIR` can select another private directory.
Reports contain source snippets; keep reports of private codebases private.
Only deliberately public examples belong in this repository. Hidden runtime
stores, browser capture directories, and credential files are excluded from
filesystem discovery. Secret-shaped contents are excluded from every report
input, including README and package metadata; this conservative check can omit
legitimate code that discusses credentials. It is not a guarantee that arbitrary
private information is safe to publish. Review report contents before publishing.

## Example

Generated proof objects are checked in here:

```text
examples/agent-scripts-visualization.html
examples/agent-reach-visualization.html
```

They were generated from:

```text
../inspiration-open-source-projects/agent-scripts
../inspiration-open-source-projects/Agent-Reach
```

## Current Scope

This v0 is deterministic and dependency-free. It scans filesystem structure,
README/package metadata, scripts, likely entry points, and risk heuristics. It
does not call an LLM yet.

The next useful version should add an optional LLM pass that turns the extracted
facts into sharper module summaries while keeping the same static HTML shell.
