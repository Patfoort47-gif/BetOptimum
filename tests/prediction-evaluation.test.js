import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
test('le résultat du test final ne change jamais le choix fait sur la validation ; snapshots après coup d’envoi refusés', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'bet-prediction-')),
    file = join(dir, 'history.json');
  try {
    const rows = Array.from({ length: 40 }, (_, i) => {
        const kickoff = Date.UTC(2026, 0, i + 1, 18) / 1000;
        return {
          captured: kickoff - 7200,
          kickoff,
          match: {
            id: String(i),
            date: new Date(kickoff * 1000).toISOString().slice(0, 10),
            home: 'A',
            away: 'B',
            homeGoals: 1.2 + (i % 3) * 0.2,
            awayGoals: 1.1,
            odds: { home: 2, draw: 3.5, away: 4, over: 1.9, btts: 1.8 }
          },
          homeScore: i % 3,
          awayScore: i % 2
        };
      }),
      run = () =>
        spawnSync(process.execPath, ['scripts/evaluate-prediction-model.mjs', file], {
          encoding: 'utf8'
        });
    await writeFile(file, JSON.stringify({ rows }));
    const initial = run();
    assert.equal(initial.status, 0, initial.stderr);
    const baseline = JSON.parse(initial.stdout);
    for (let i = 28; i < rows.length; i++) {
      rows[i].homeScore = 8;
      rows[i].awayScore = 7;
    }
    await writeFile(file, JSON.stringify({ rows }));
    const changed = JSON.parse(run().stdout);
    assert.equal(changed.selected, baseline.selected);
    assert.deepEqual(changed.validation, baseline.validation);
    assert.notDeepEqual(changed.test, baseline.test);
    rows[0].captured = rows[0].kickoff + 1;
    await writeFile(file, JSON.stringify({ rows }));
    const invalid = run();
    assert.notEqual(invalid.status, 0);
    assert.match(invalid.stderr, /Snapshot non prématch/);
    rows[0].captured = null;
    await writeFile(file, JSON.stringify({ rows }));
    assert.match(run().stderr, /Snapshot non prématch/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
