import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORMATION_IDS, aiChooseFormation, aiTeamSetup, createDemoClubs, createMatch, formationFitOf, step, validateTeamSetup } from '../../src/game-engine/index';

test('Fase 8: a IA escolhe a formação de maior encaixe e a escalação é válida', () => {
  for (const seed of [1, 2, 3, 4]) {
    for (const club of createDemoClubs(seed)) {
      const { formation, fits } = aiChooseFormation(club);
      for (const id of FORMATION_IDS) assert.ok(fits[id]! <= fits[formation]! + 1e-9);
      assert.ok(Math.abs(fits[formation]! - formationFitOf(club, formation)) < 1e-9);
      const setup = aiTeamSetup(club);
      assert.deepEqual(validateTeamSetup(club, setup), []);
      assert.equal(setup.formationWithBall, formation);
      assert.equal(setup.formationWithoutBall, formation);
    }
  }
});

test('Fase 8: determinística, e a partida com a escalação da IA roda sem erro', () => {
  const [h, a] = createDemoClubs(2026);
  assert.deepEqual(aiTeamSetup(h), aiTeamSetup(h));
  let s = createMatch(h, a, { seed: 9, autoPlay: true, homeSetup: aiTeamSetup(h), awaySetup: aiTeamSetup(a) });
  s = step(s, 600);
  assert.ok(Number.isFinite(s.ball.pos.x) && Math.abs(s.timeSeconds - 600) < 1e-6);
});

test('demo: positionExperience preenchido com a experiência do setor (Adequação inalterada)', () => {
  const [h] = createDemoClubs(2026);
  for (const p of h.squad) {
    const sectors = Object.entries(p.roleExperience ?? {});
    assert.ok(p.positionExperience && Object.keys(p.positionExperience).length >= 1);
    for (const v of Object.values(p.positionExperience!)) assert.equal(v, sectors[0]![1]);
  }
});
