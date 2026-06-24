export function renderHtml(report) {
  const title = `${report.summary.title} Repo Visualization`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;600;700;800&family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
  <style>${css()}</style>
</head>
<body>
  <nav class="topbar">
    <div class="progress" id="progress"></div>
    <span>${escapeHtml(report.name)}</span>
    <div class="dots" aria-label="Sections">
      ${["map", "files", "risks", "snippets"].map((id) => `<a href="#${id}" aria-label="${id}"></a>`).join("")}
    </div>
  </nav>

  <header class="hero module">
    <p class="eyebrow">Repo Visualization Agent</p>
    <h1>${escapeHtml(title)}</h1>
    <p class="lede">${escapeHtml(report.summary.description)}</p>
    <div class="stat-row">
      <div><strong>${report.stats.files}</strong><span>files scanned</span></div>
      <div><strong>${report.stats.directories}</strong><span>directories</span></div>
      <div><strong>${report.extensions[0]?.ext || "n/a"}</strong><span>dominant file type</span></div>
    </div>
  </header>

  <main>
    <section class="module" id="map">
      <div class="section-heading">
        <p class="eyebrow">Architecture Map</p>
        <h2>Start with the shape before touching code.</h2>
      </div>
      <div class="grid two">
        <article class="panel">
          <h3>File Mix</h3>
          <div class="bars">
            ${report.extensions.map((item) => bar(item, report.extensions[0]?.count || 1)).join("")}
          </div>
        </article>
        <article class="panel">
          <h3>Top-Level Tree</h3>
          <pre class="tree">${escapeHtml(renderTree(report.tree))}</pre>
        </article>
      </div>
    </section>

    <section class="module warm" id="files">
      <div class="section-heading">
        <p class="eyebrow">Agent Reading Order</p>
        <h2>These files are the first tour stops.</h2>
      </div>
      <div class="cards">
        ${report.keyFiles.slice(0, 12).map((file) => fileCard(file)).join("")}
      </div>
      ${renderScripts(report.scripts)}
    </section>

    <section class="module" id="risks">
      <div class="section-heading">
        <p class="eyebrow">Guardrails</p>
        <h2>Where an agent should slow down.</h2>
      </div>
      <div class="grid two">
        <article class="panel">
          <h3>Risk Areas</h3>
          ${report.riskAreas.length ? report.riskAreas.map(riskCard).join("") : "<p>No obvious high-risk paths found by deterministic scan.</p>"}
        </article>
        <article class="panel accent">
          <h3>Safe First Tasks</h3>
          <ol class="steps">
            ${report.safeTasks.map((task) => `<li>${escapeHtml(task)}</li>`).join("")}
          </ol>
        </article>
      </div>
    </section>

    <section class="module warm" id="snippets">
      <div class="section-heading">
        <p class="eyebrow">Exact Code, Plain English</p>
        <h2>Use real snippets as the trust anchor.</h2>
      </div>
      <div class="snippets">
        ${report.snippets.map(snippetBlock).join("")}
      </div>
    </section>
  </main>

  <footer>
    Generated ${escapeHtml(report.generatedAt)} from ${escapeHtml(report.repoPath)}.
  </footer>

  <script>
    const progress = document.getElementById("progress");
    addEventListener("scroll", () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      progress.style.width = max > 0 ? ((scrollY / max) * 100) + "%" : "0%";
    }, { passive: true });
  </script>
</body>
</html>`;
}

function renderScripts(scripts) {
  const entries = Object.entries(scripts || {});
  if (!entries.length) return "";
  return `<article class="panel scripts">
    <h3>Runnable Commands</h3>
    <div class="command-grid">
      ${entries.slice(0, 12).map(([name, command]) => `<div><code>npm run ${escapeHtml(name)}</code><span>${escapeHtml(command)}</span></div>`).join("")}
    </div>
  </article>`;
}

function fileCard(file) {
  return `<article class="file-card">
    <code>${escapeHtml(file.path)}</code>
    <p>${escapeHtml(file.reason)}</p>
    <span>${file.lines} lines</span>
  </article>`;
}

function riskCard(risk) {
  return `<div class="risk">
    <p>${escapeHtml(risk.reason)}</p>
    <ul>${risk.files.map((file) => `<li><code>${escapeHtml(file)}</code></li>`).join("")}</ul>
  </div>`;
}

function snippetBlock(snippet) {
  return `<article class="translation">
    <div class="code-pane">
      <span>${escapeHtml(snippet.path)}:${snippet.startLine}</span>
      <pre><code>${escapeHtml(snippet.code)}</code></pre>
    </div>
    <div class="english-pane">
      <span>Plain English</span>
      <p>${escapeHtml(snippet.english)}</p>
    </div>
  </article>`;
}

function bar(item, max) {
  const width = Math.max(8, Math.round((item.count / max) * 100));
  return `<div class="bar"><span>${escapeHtml(item.ext)}</span><div><i style="width:${width}%"></i></div><b>${item.count}</b></div>`;
}

function renderTree(files) {
  return files.map((file) => `./${file}`).join("\n");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function css() {
  return `
:root {
  --bg: #faf7f2;
  --bg-warm: #f5f0e8;
  --surface: #fffaf3;
  --ink: #2c2a28;
  --muted: #6b6560;
  --line: #e5dfd6;
  --accent: #d94f30;
  --accent-soft: #fdeee9;
  --code: #1e1e2e;
  --teal: #2a7b9b;
  --green: #2d8b55;
  --font-display: "Bricolage Grotesque", Georgia, serif;
  --font-body: "DM Sans", -apple-system, sans-serif;
  --font-mono: "JetBrains Mono", monospace;
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0;
  color: var(--ink);
  background: var(--bg);
  font-family: var(--font-body);
  line-height: 1.6;
}
.topbar {
  position: fixed;
  inset: 0 0 auto 0;
  height: 52px;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  background: rgba(250, 247, 242, 0.92);
  border-bottom: 1px solid var(--line);
  backdrop-filter: blur(10px);
  font-family: var(--font-display);
  font-weight: 700;
}
.progress {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 2px;
  width: 0;
  background: var(--accent);
}
.dots { display: flex; gap: 8px; }
.dots a {
  width: 10px;
  height: 10px;
  border-radius: 999px;
  border: 2px solid var(--accent);
}
.module {
  min-height: 100dvh;
  padding: 88px 24px 72px;
}
.warm { background: var(--bg-warm); }
.hero {
  display: grid;
  align-content: center;
  max-width: 1040px;
  margin: 0 auto;
}
.eyebrow {
  margin: 0 0 12px;
  color: var(--accent);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font: 700 12px var(--font-mono);
}
h1, h2, h3 {
  margin: 0;
  font-family: var(--font-display);
  line-height: 1.05;
}
h1 { max-width: 820px; font-size: clamp(44px, 8vw, 92px); }
h2 { max-width: 780px; font-size: clamp(34px, 5vw, 60px); }
h3 { margin-bottom: 18px; font-size: 24px; }
.lede { max-width: 760px; color: var(--muted); font-size: 20px; }
.stat-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-top: 36px;
}
.stat-row div, .panel, .file-card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 14px;
  box-shadow: 0 8px 24px rgba(44, 42, 40, 0.08);
}
.stat-row div { padding: 20px; }
.stat-row strong {
  display: block;
  font: 800 36px var(--font-display);
  color: var(--accent);
}
.stat-row span { color: var(--muted); }
.section-heading {
  max-width: 1040px;
  margin: 0 auto 32px;
}
.grid {
  max-width: 1040px;
  margin: 0 auto;
  display: grid;
  gap: 20px;
}
.two { grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr); }
.panel { padding: 24px; overflow: hidden; }
.accent { border-top: 4px solid var(--accent); }
.bars { display: grid; gap: 14px; }
.bar {
  display: grid;
  grid-template-columns: 64px 1fr 40px;
  align-items: center;
  gap: 10px;
  font-family: var(--font-mono);
  font-size: 13px;
}
.bar div { height: 10px; background: var(--accent-soft); border-radius: 999px; overflow: hidden; }
.bar i { display: block; height: 100%; background: var(--accent); border-radius: inherit; }
.tree {
  max-height: 460px;
  overflow: auto;
  padding: 18px;
  background: var(--code);
  color: #cdd6f4;
  border-radius: 10px;
  font: 13px/1.55 var(--font-mono);
}
.cards {
  max-width: 1040px;
  margin: 0 auto 22px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.file-card { padding: 18px; }
code {
  font-family: var(--font-mono);
  font-size: 13px;
  color: var(--teal);
}
.file-card p { margin: 12px 0; color: var(--muted); }
.file-card span { font: 700 12px var(--font-mono); color: var(--accent); }
.scripts { max-width: 1040px; margin: 0 auto; }
.command-grid { display: grid; gap: 12px; }
.command-grid div {
  display: grid;
  grid-template-columns: 190px 1fr;
  gap: 12px;
  align-items: start;
  padding: 12px 0;
  border-top: 1px solid var(--line);
}
.command-grid span { color: var(--muted); font-family: var(--font-mono); font-size: 13px; }
.risk { padding: 14px 0; border-top: 1px solid var(--line); }
.risk p { margin: 0 0 8px; }
.risk ul { margin: 0; padding-left: 18px; }
.steps { margin: 0; padding-left: 22px; }
.steps li { margin-bottom: 14px; }
.snippets {
  max-width: 1040px;
  margin: 0 auto;
  display: grid;
  gap: 22px;
}
.translation {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 12px 32px rgba(44, 42, 40, 0.1);
}
.code-pane {
  background: var(--code);
  color: #cdd6f4;
  padding: 22px;
  min-width: 0;
}
.code-pane span, .english-pane span {
  display: block;
  margin-bottom: 14px;
  opacity: 0.66;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font: 700 11px var(--font-mono);
}
.code-pane pre {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font: 13px/1.55 var(--font-mono);
}
.english-pane {
  padding: 22px;
  background: var(--surface);
  border-left: 4px solid var(--accent);
}
.english-pane p { margin: 0; color: var(--muted); font-size: 18px; }
footer {
  padding: 28px 24px;
  color: var(--muted);
  text-align: center;
  font: 12px var(--font-mono);
  background: var(--bg);
}
@media (max-width: 800px) {
  .stat-row, .two, .cards, .translation { grid-template-columns: 1fr; }
  .command-grid div { grid-template-columns: 1fr; }
  .topbar { padding: 0 14px; }
}
`;
}
