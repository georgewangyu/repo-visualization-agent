# Repo To Agent Onboarding

Generate a polished static HTML onboarding packet for a codebase so a coding
agent can start safely and quickly.

This is inspired by Zara Zhang's `codebase-to-course` taste and artifact shape,
but aimed at agent work instead of beginner education:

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

The first generated proof object is checked in here:

```text
examples/agent-scripts-onboarding.html
```

It was generated from:

```text
../inspiration-open-source-projects/agent-scripts
```

## Current Scope

This v0 is deterministic and dependency-free. It scans filesystem structure,
README/package metadata, scripts, likely entry points, and risk heuristics. It
does not call an LLM yet.

The next useful version should add an optional LLM pass that turns the extracted
facts into sharper module summaries while keeping the same static HTML shell.
