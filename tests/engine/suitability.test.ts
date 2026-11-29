import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoSelectLineup, computeRoleSuitability, createDemoClubs, FORMATIONS, roleExperienceOf, type Player } from '../../src/game-engine/index';

const [club] = createDemoClubs();
const p0 = club.squad[1]!;

test('Adequação à Função: 1–100, depende da função e do contexto com/sem posse', () => {
  for (const p of club.squad) for (const r of ['GK', 'DF', 'MF', 'FW'] as const) {
    const v = computeRoleSuitability(p, r);
    assert.ok(Number.isInteger(v) && v >= 1 && v <= 100);
  }
  const gk = club.squad[0]!; // perfil goleiro
  assert.ok(computeRoleSuitability(gk, 'GK') > computeRoleSuitability(gk, 'FW'));
  assert.notEqual(computeRoleSuitability(p0, 'DF', 'withBall'), computeRoleSuitability(p0, 'DF', 'withoutBall'));
});

test('Adequação à Função: experiência na função aumenta a adequação (Ricardo 28/11)', () => {
  const noExp: Player = { ...structuredClone(p0), roleExperience: {} };
  const someExp: Player = { ...structuredClone(p0), roleExperience: { MF: 50 } };
  const fullExp: Player = { ...structuredClone(p0), roleExperience: { MF: 100 } };
  assert.equal(roleExperienceOf(noExp, 'MF'), 0);
  assert.ok(computeRoleSuitability(someExp, 'MF') > computeRoleSuitability(noExp, 'MF'));
  assert.ok(computeRoleSuitability(fullExp, 'MF') > computeRoleSuitability(someExp, 'MF'));
  assert.equal(computeRoleSuitability(fullExp, 'DF'), computeRoleSuitability(noExp, 'DF'), 'experiência em outra função não conta');
});

test('Adequação à Função: atributos físicos e mentais influenciam', () => {
  const weak = structuredClone(p0);
  const strong = structuredClone(p0);
  weak.attributes.physical.stamina = 10; strong.attributes.physical.stamina = 95;
  weak.attributes.mental.decisionMaking = 10; strong.attributes.mental.decisionMaking = 95;
  assert.ok(computeRoleSuitability(strong, 'MF') > computeRoleSuitability(weak, 'MF'));
});

test('demo: todo jogador tem experiência na função do seu perfil; escalação automática põe goleiro no gol', () => {
  for (const p of club.squad) assert.ok(Object.values(p.roleExperience ?? {}).some((v) => (v ?? 0) > 0));
  const lineup = autoSelectLineup(club, '4-3-3');
  const gk = club.squad.find((p) => p.id === lineup[0])!;
  assert.ok(roleExperienceOf(gk, 'GK') > 0);
  assert.equal(FORMATIONS['4-3-3'].slots.length, 11);
});
