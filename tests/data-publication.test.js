import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { publishFixtures } from '../scripts/fixture-files.mjs';

const generatedAt = '2026-11-20T08:00:00Z';
const match = { id: 'espn-1', league: 'Ligue 1', date: '2026-11-20', home: 'A', away: 'B' };
const result = { ...match, completed: true, homeScore: 0, awayScore: 2 };
const snapshot = {
  generatedAt,
  scoresUpdatedAt: generatedAt,
  matches: [result],
  settlements: [result]
};
const script = (name) => fileURLToPath(new URL(`../scripts/${name}`, import.meta.url));

async function workdir(t) {
  const dir = await mkdtemp(join(tmpdir(), 'pronosafe-data-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, 'data'));
  await writeFile(join(dir, 'data/seo-forecasts.json'), '[]');
  assert.equal(spawnSync('git', ['init', '-q'], { cwd: dir }).status, 0);
  assert.equal(
    spawnSync(
      'git',
      [
        '-c',
        'user.name=Test',
        '-c',
        'user.email=test@example.test',
        'commit',
        '--allow-empty',
        '-qm',
        'Test'
      ],
      { cwd: dir }
    ).status,
    0
  );
  await writeFile(join(dir, 'data/fixtures.json'), JSON.stringify(snapshot));
  await writeFile(join(dir, 'data/predictions-history.json'), '[]');
  return dir;
}

test('Une panne ESPN ou une réponse sans tableau ne remplace aucun fichier public', async (t) => {
  const dir = await workdir(t);
  const mock = join(dir, 'fetch.mjs');
  for (const response of [
    'new Response("", { status: 503 })',
    'Response.json({ maintenance: true })'
  ]) {
    await writeFile(mock, `globalThis.fetch = async () => ${response};`);
    for (const name of ['update-results.mjs', 'update-fixtures.mjs']) {
      const run = spawnSync(process.execPath, ['--import', mock, script(name)], {
        cwd: dir,
        encoding: 'utf8',
        timeout: 10000
      });
      assert.equal(run.status, 1, run.stderr);
      assert.match(run.stderr, /ESPN : (HTTP 503|réponse invalide)/);
      assert.deepEqual(JSON.parse(await readFile(join(dir, 'data/fixtures.json'))), snapshot);
      assert.equal(await readFile(join(dir, 'data/predictions-history.json'), 'utf8'), '[]');
    }
  }
});

test('Collecte de scores vide réussie et rejouée : date actualisée et résultat conservé', async (t) => {
  const dir = await workdir(t);
  const mock = join(dir, 'fetch.mjs');
  await writeFile(mock, 'globalThis.fetch = async () => Response.json({ events: [] });');
  for (let attempt = 0; attempt < 2; attempt++) {
    const run = spawnSync(process.execPath, ['--import', mock, script('update-results.mjs')], {
      cwd: dir,
      env: { ...process.env, PROPLINE_H1_ENABLED: 'false' },
      encoding: 'utf8',
      timeout: 10000
    });
    assert.equal(run.status, 0, run.stderr);
    const data = JSON.parse(await readFile(join(dir, 'data/fixtures.json')));
    assert.ok(Date.parse(data.scoresUpdatedAt) > Date.parse(generatedAt));
    assert.deepEqual(data.settlements, [result]);
  }
});

test('La collecte du calendrier conserve la date des scores et les résultats antérieurs', async (t) => {
  const dir = await workdir(t);
  const mock = join(dir, 'fetch.mjs');
  await writeFile(mock, 'globalThis.fetch = async () => Response.json({ events: [] });');
  const run = spawnSync(process.execPath, ['--import', mock, script('update-fixtures.mjs')], {
    cwd: dir,
    env: { ...process.env, FOOTBALL_DATA_TOKEN: '', ODDS_SYNC_RESERVED_AT: '' },
    encoding: 'utf8',
    timeout: 10000
  });
  assert.equal(run.status, 0, run.stderr);
  const data = JSON.parse(await readFile(join(dir, 'data/fixtures.json')));
  assert.ok(Date.parse(data.generatedAt) > Date.parse(generatedAt));
  assert.equal(data.scoresUpdatedAt, generatedAt);
  assert.deepEqual(data.settlements, [result]);
  assert.deepEqual(data.matches, []);
});

test('Un instantané incohérent est refusé avant le remplacement des offres', async (t) => {
  const dir = await workdir(t);
  const file = join(dir, 'data/fixtures.json');
  const offersDir = join(dir, 'data/offers');
  await mkdir(offersDir);
  const old = join(offersDir, 'old');
  await writeFile(old, 'ancienne offre');
  for (const matches of [[match, match], [{ ...result, awayScore: null }]]) {
    await assert.rejects(
      publishFixtures({ ...snapshot, matches }, { file, offersDir }),
      /Match invalide/
    );
    assert.equal(await readFile(old, 'utf8'), 'ancienne offre');
  }
  assert.deepEqual(JSON.parse(await readFile(file)), snapshot);
});

test('La configuration frontend refuse les clés privilégiées sans les journaliser', async (t) => {
  const dir = await workdir(t);
  const configDir = join(dir, 'src/account');
  await mkdir(configDir, { recursive: true });
  const config = join(configDir, 'supabase-config.js');
  const jwt = (role) =>
    `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.signature`;
  const run = (key) =>
    spawnSync(process.execPath, [script('configure-supabase.mjs'), '--required'], {
      cwd: dir,
      env: { ...process.env, SUPABASE_URL: 'https://test.supabase.co', SUPABASE_ANON_KEY: key },
      encoding: 'utf8'
    });
  for (const key of [jwt('anon'), 'sb_publishable_fake_key_for_test_12345']) {
    assert.equal(run(key).status, 0);
    assert.ok((await readFile(config, 'utf8')).includes(key));
  }
  const last = await readFile(config, 'utf8');
  for (const key of [
    jwt('service_role'),
    'sb_secret_fake_key_for_testing_12345',
    jwt('authenticated')
  ]) {
    const response = run(key);
    assert.equal(response.status, 1);
    assert.ok(!response.stderr.includes(key));
    assert.equal(await readFile(config, 'utf8'), last);
  }
});
