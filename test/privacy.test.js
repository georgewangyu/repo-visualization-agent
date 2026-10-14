import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { analyzeRepo } from '../src/analyze.js';
import { renderHtml } from '../src/render.js';

test('reports omit capture and credential stores and absolute source root', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'repo-report-fixture-'));
  try {
    await writeFile(path.join(root, 'README.md'), '# Synthetic example\nReusable example.');
    await writeFile(path.join(root, 'credentials.json'), '{"token":"synthetic-private-marker"}');
    await mkdir(path.join(root, 'browser-captures'));
    await writeFile(path.join(root, 'browser-captures', 'capture.txt'), 'synthetic-private-marker');
    await mkdir(path.join(root, '.tokens'));
    await writeFile(path.join(root, '.tokens', 'secret.env'), 'synthetic-private-marker');
    await mkdir(path.join(root, 'src'));
    for (const name of ['secrets.json', 'token-cache.json', 'auth.json', 'cookies.json', 'session.json', 'service-account.json']) {
      await writeFile(path.join(root, 'src', name), '{"token":"synthetic-private-marker"}');
    }
    for (const key of ['private_key', 'token', 'secret', 'api_key', 'auth_token', 'clientSecret']) {
      await writeFile(path.join(root, 'src', 'ordinary-' + key + '.json'), JSON.stringify({ [key]: 'synthetic-private-marker' }));
    }
    await writeFile(path.join(root, 'package.json'), '{"scripts":{"start":"ACCESS_TOKEN=synthetic-private-marker run"}}');
    await writeFile(path.join(root, 'README.md'), '# Synthetic\naccess_token: synthetic-private-marker');
    const report = await analyzeRepo(root);
    assert.equal(report.stats.files, 0);
    const html = renderHtml(report);
    assert.ok(!html.includes(root));
    assert.ok(!html.includes('synthetic-private-marker'));
  } finally { await rm(root, { recursive: true, force: true }); }
});
