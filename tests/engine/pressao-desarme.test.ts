import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECISION_PARAMS, createDemoClubs, createMatch, giveBall, shotInputsFor } from '../../src/game-engine';

const [home, away] = createDemoClubs(2026);

function cena(distDefensor: number) {
  let s = createMatch(home, away, { seed: 7, autoPlay: false });
  const carrier = s.players[9]!;
  s = giveBall(s, carrier.playerId);
  for (const [i, p] of s.players.entries()) { p.pos = { x: p.side === 'home' ? 2 : 100, y: 2 + (i % 11) }; p.vel = { x: 0, y: 0 }; }
  const c = s.players.find((p) => p.playerId === carrier.playerId)!;
  c.pos = { x: 85, y: 34 };
  s.ball.pos = { ...c.pos };
  const foe = s.players.find((p) => p.side !== c.side && !p.isGoalkeeper)!;
  foe.pos = { x: 85 - distDefensor, y: 34 };
  return { s, c };
}

test('7.3: pressão do finalizador — livre, próximo, direta e tentativa de desarme (3)', () => {
  const casos: [number, number][] = [
    [12, 0],
    [DECISION_PARAMS.shootNearDistance - 0.5, 1],
    [DECISION_PARAMS.shootDirectPressure - 0.2, 2],
    [DECISION_PARAMS.tackleRange - 0.2, 3],
  ];
  for (const [d, esperado] of casos) {
    const { s, c } = cena(d);
    assert.equal(shotInputsFor(s, c).pressure, esperado, `defensor a ${d} m`);
  }
});

import { INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT, evaluatePassOptions } from '../../src/game-engine';
import { tryTackle } from '../../src/game-engine/decisions';

test('75 proteger a bola: menos desarmes certos contra o portador; 0 não muda nada', () => {
  const contar = (nivel: number | undefined) => {
    let n = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const { s, c } = cena(10);
      const foe = s.players.find((p) => p.side !== c.side && !p.isGoalkeeper)!;
      foe.pos = { x: c.pos.x - 1, y: c.pos.y };
      s.rngState = seed * 104729;
      if (nivel !== undefined) s.homeSetup.individualInstructions = { [c.playerId]: { withBall: { shieldBall: nivel } } };
      for (let i = 0; i < 20; i++) if (tryTackle(s, c, foe, 0.5)) { n++; break; }
    }
    return n;
  };
  const base = contar(undefined);
  assert.equal(contar(0), base);
  assert.ok(base > 50);
  assert.ok(contar(10) < base);
});

test('79 arriscar passes: dá mais peso à progressão e menos à segurança; 0 não muda nada', () => {
  const nota = (nivel: number | undefined) => {
    const { s, c } = cena(10);
    c.pos = { x: 30, y: 34 };
    s.ball.pos = { ...c.pos };
    const mate = s.players.find((p) => p.side === c.side && p.playerId !== c.playerId && !p.isGoalkeeper)!;
    mate.pos = { x: 45, y: 34 };
    if (nivel !== undefined) s.homeSetup.individualInstructions = { [c.playerId]: { withBall: { riskyPasses: nivel } } };
    return evaluatePassOptions(s, c).find((o) => o.receiverId === mate.playerId)!.score;
  };
  assert.equal(nota(0), nota(undefined));
  assert.notEqual(nota(10), nota(undefined));
  assert.ok(INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT.includes('shieldBall'));
  assert.ok(INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT.includes('riskyPasses'));
});
