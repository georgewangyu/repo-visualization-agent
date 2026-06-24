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

Then open the generated HTML file in a browser.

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
