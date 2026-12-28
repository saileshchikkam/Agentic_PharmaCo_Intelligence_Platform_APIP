import test from 'node:test';
import assert from 'node:assert/strict';
import { request as httpRequest } from 'node:http';
import { spawnSync } from 'node:child_process';
import express from 'express';
import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { registerModelADemo } from '../server/model-a-demo';
import {
  extractWithLocalMlAsync,
  getSemanticHealth,
  shutdownSemanticExtractor,
} from '../server/local-ml-extractor';
import { scriptedVocabulary } from '../src/features/medassist-conversation/scripted';

const TEST_TOKEN = 'test-medassist-phase2d-token-0123456789abcdef';

const validVocabulary = {
  ...scriptedVocabulary,
  items: scriptedVocabulary.items.map(({ value_labels, ...rest }) => {
    const cleaned = value_labels
      ? Object.fromEntries(Object.entries(value_labels).filter(([, v]) => typeof v === 'string'))
      : undefined;
    return cleaned && Object.keys(cleaned).length > 0 ? { ...rest, value_labels: cleaned } : rest;
  }),
};

function createTestServer() {
  const app = express();
  registerModelADemo(app, { mode: 'development', host: '127.0.0.1', port: 3000, legacyAgentsEnabled: false }, {
    enabled: true,
    token: TEST_TOKEN,
    fetchImpl: (async (url: string) => {
      if (String(url).endsWith('/natural/vocabulary')) {
        return Response.json(validVocabulary);
      }
      return new Response(JSON.stringify({ error: 'UNUSED' }), { status: 404 });
    }) as typeof fetch,
  });
  return app;
}

async function localApi(port: number, path: string, method = 'GET', body?: unknown) {
  return new Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: any }>((resolve, reject) => {
    const req = httpRequest({
      host: '127.0.0.1',
      port,
      path: `/api/research/model-a${path}`,
      method,
      headers: {
        Host: '127.0.0.1:3000',
        Origin: 'http://127.0.0.1:3000',
        'Content-Type': 'application/json',
      },
    }, res => {
      let text = '';
      res.on('data', chunk => { text += chunk; });
      res.on('end', () => {
        resolve({
          status: res.statusCode ?? 0,
          headers: res.headers,
          body: text ? JSON.parse(text) : null,
        });
      });
    });
    req.on('error', reject);
    if (body !== undefined) req.end(JSON.stringify(body));
    else req.end();
  });
}

test('Phase 2D semantic fusion health, checksum verification, warmup, and genuine /natural/extract', async () => {
  const app = createTestServer();
  const server = await new Promise<import('node:http').Server>(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;

  try {
    // Load vocabulary once to enable /natural/extract route cleanly
    const vRes = await localApi(port, '/natural/vocabulary');
    assert.equal(vRes.status, 200);

    // Warmup & verify semantic health endpoint
    const hRes = await localApi(port, '/language/health?warmup=1');
    assert.equal(hRes.status, 200);
    const health = hRes.body;
    assert.equal(health.configured, true);
    assert.equal(health.fusion_active, true);
    assert.equal(health.checksums_valid, true);
    assert.equal(health.worker_ready, true);
    assert.equal(health.embedding_dim, 384);
    assert.ok(typeof health.artifact_sha256_prefix === 'string' && health.artifact_sha256_prefix.length === 16);

    const lRes = await localApi(port, '/language');
    assert.equal(lRes.status, 200);
    const lang = lRes.body;
    assert.equal(lang.configured, true);
    assert.equal(lang.provider, 'local-ml-v1');
    assert.equal(lang.model, 'medassist-nlu-fusion-v1');
    assert.equal(lang.semantic_fusion, true);
    assert.equal(lang.semantic_ready, true);

    // Single + Multi-symptom genuine semantic extraction over HTTP
    const exRes = await localApi(port, '/natural/extract', 'POST', {
      schema_version: 'medassist.natural-extract-request.v2',
      fictional_only: true,
      text: 'I have blurred vision alongside a persistent dry cough and chills',
      prior_context: [],
      question_id: null,
    });
    assert.equal(exRes.status, 200);
    assert.equal(exRes.headers['x-extraction-method'], 'local_ml_calibrated.v1');
    assert.equal(exRes.headers['x-semantic-fusion'], 'active');
    const prop = exRes.body;
    const eids = new Set(prop.observations.map((o: any) => o.evidence_id));
    assert.ok(eids.has('E_201') || eids.has('E_94'));

    // Concurrent extraction safety (no IPC interleaving)
    const inputs = [
      'severe headache and light hurts my eyes',
      'no diarrhea at all',
      'maybe running a fever',
      'coughing up blood earlier today',
      'itchy skin rash on arms',
    ];
    const concurrent = await Promise.all(
      inputs.map(text =>
        localApi(port, '/natural/extract', 'POST', {
          schema_version: 'medassist.natural-extract-request.v2',
          fictional_only: true,
          text,
          prior_context: [],
          question_id: null,
        })
      )
    );
    for (const c of concurrent) {
      assert.equal(c.status, 200);
      assert.equal(c.body.schema_version, 'medassist.natural-extraction.v1');
    }

    // Emergency route operates independently before language/model
    const emRes = await localApi(port, '/natural/extract', 'POST', {
      schema_version: 'medassist.natural-extract-request.v2',
      fictional_only: true,
      text: 'crushing chest pain radiating to left arm and cannot breathe',
      prior_context: [],
      question_id: null,
    });
    assert.equal(emRes.status, 409);
    assert.equal(emRes.body.error, 'SAFETY_ESCALATION');
  } finally {
    server.close();
    await shutdownSemanticExtractor();
  }
});

test('Phase 2D strict semantic mode fails explicitly with HTTP 503 while preserving safety checks', async () => {
  const childScript = `
    import { request as httpRequest } from 'node:http';
    import express from 'express';
    import { registerModelADemo } from './server/model-a-demo';
    import { scriptedVocabulary } from './src/features/medassist-conversation/scripted';
    const validVocab = {
      ...scriptedVocabulary,
      items: scriptedVocabulary.items.map(({ value_labels, ...rest }) => {
        const cleaned = value_labels
          ? Object.fromEntries(Object.entries(value_labels).filter(([, v]) => typeof v === 'string'))
          : undefined;
        return cleaned && Object.keys(cleaned).length > 0 ? { ...rest, value_labels: cleaned } : rest;
      }),
    };
    const app = express();
    registerModelADemo(app, { mode: 'development', host: '127.0.0.1', port: 3000, legacyAgentsEnabled: false }, {
      enabled: true,
      token: '${TEST_TOKEN}',
      fetchImpl: async () => Response.json(validVocab),
    });
    const server = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
    const port = server.address().port;
    const reqJson = (path, method, body) => new Promise((resolve, reject) => {
      const req = httpRequest({ host: '127.0.0.1', port, path: '/api/research/model-a' + path, method,
        headers: { Host: '127.0.0.1:3000', Origin: 'http://127.0.0.1:3000', 'Content-Type': 'application/json' } }, res => {
        let t = ''; res.on('data', c => t += c); res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(t) }));
      });
      req.on('error', reject);
      req.end(body ? JSON.stringify(body) : undefined);
    });
    try {
      const v = await reqJson('/natural/vocabulary', 'GET');
      if (v.status !== 200) throw new Error('vocab ' + v.status);
      const ex = await reqJson('/natural/extract', 'POST', { schema_version: 'medassist.natural-extract-request.v2', fictional_only: true, text: 'persistent cough and fever', prior_context: [], question_id: null });
      const em = await reqJson('/natural/extract', 'POST', { schema_version: 'medassist.natural-extract-request.v2', fictional_only: true, text: 'crushing chest pain and cannot breathe', prior_context: [], question_id: null });
      console.log(JSON.stringify({ ex, em }));
    } finally { server.close(); }
  `;
  const proc = spawnSync(
    process.execPath,
    ['--import', 'tsx', '--input-type=module', '-e', childScript],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        MEDASSIST_REQUIRE_SEMANTIC_NLU: '1',
        MEDASSIST_BGE_DIR: 'C:/apip_research/semantic_models/__missing_nonexistent_dir__',
      },
      encoding: 'utf8',
      timeout: 20000,
    },
  );
  assert.equal(proc.status, 0, `child failed: ${proc.stderr}`);
  const parsed = JSON.parse(proc.stdout.trim());
  assert.equal(parsed.ex.status, 503);
  assert.equal(parsed.ex.body.error, 'SEMANTIC_MODEL_UNAVAILABLE');
  assert.equal(parsed.em.status, 409);
  assert.equal(parsed.em.body.error, 'SAFETY_ESCALATION');
});

test('Phase 2D manifest and frozen independent_test.json integrity remain intact', async () => {
  const manifest = JSON.parse(readFileSync('models/medassist_ai/nlu/semantic-encoder-manifest.json', 'utf8'));
  assert.equal(manifest.encoder_name, 'bge-small-en-v1.5');
  assert.equal(manifest.license, 'MIT');
  const expectedIndSha = readFileSync('models/medassist_ai/evaluation/human-language-corpus-v1/independent_test.sha256', 'utf8').trim();
  assert.equal(expectedIndSha.toUpperCase(), 'E9E58B7A43FB59DD6DA86E90E1161447AC02B0A591D4EFA31AA0A42A3C9D2B3B');

  const h = getSemanticHealth();
  assert.equal(h.checksums_valid, true);
  assert.equal(typeof extractWithLocalMlAsync, 'function');
});
