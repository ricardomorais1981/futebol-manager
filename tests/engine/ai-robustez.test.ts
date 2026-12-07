/** Robustez da IA em jogo (07/12): invariantes em várias sementes/durações, sem jogador duplicado, limites de trocas. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDemoClubs, simulateAiVsAi, AI_MANAGER_PARAMS, PITCH_LENGTH, PITCH_WIDTH } from '../../src/game-engine/index';

for (const [seed, half] of [[1, 2700], [2, 300], [3, 900], [4, 60]] as Array<[number, number]>) {
  test(`IA × IA (semente ${seed}, tempo ${half}s): invariantes, trocas dentro do limite, determinismo`, () => {
    const [h, a] = createDemoClubs(2026 + seed);
    const r1 = simulateAiVsAi(h, a, seed, { halfLengthSeconds: half, dt: 5 });
    const s = r1.state;
    assert.ok(s.finished);
    for (const p of s.players) {
      for (const v of [p.pos.x, p.pos.y, p.energy]) assert.ok(Number.isFinite(v));
      assert.ok(p.pos.x >= -1 && p.pos.x <= PITCH_LENGTH + 1 && p.pos.y >= -1 && p.pos.y <= PITCH_WIDTH + 1);
      assert.ok(p.energy >= 0 && p.energy <= 100);
    }
    for (const side of ['home', 'away'] as const) {
      assert.ok((s.substitutions?.[side] ?? 0) <= AI_MANAGER_PARAMS.maxSubs, `trocas ${side}`);
      const ids = s.players.filter((p) => p.side === side).map((p) => p.playerId);
      assert.equal(new Set(ids).size, ids.length, `jogador duplicado em ${side}`);
    }
    const r2 = simulateAiVsAi(h, a, seed, { halfLengthSeconds: half, dt: 5 });
    assert.deepEqual(r2.state.score, s.score);
    assert.equal(r2.state.rngState, s.rngState);
    assert.equal(r2.state.events.length, s.events.length);
  });
}
