import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoTeamSetup, createDemoClubs, FORMATION_IDS, FORMATIONS, validateTeamSetup } from '../../src/game-engine/index';

test('as 10 formações aprovadas têm 11 posições, 1 goleiro e somam a numeração', () => {
  assert.equal(FORMATION_IDS.length, 10);
  for (const id of FORMATION_IDS) {
    const f = FORMATIONS[id];
    assert.equal(f.slots.length, 11, id);
    assert.equal(f.slots.filter((s) => s.role === 'GK').length, 1);
    const outfield = id.split('-').map(Number).reduce((a, b) => a + b, 0);
    assert.equal(outfield, 10);
    for (const s of f.slots) {
      assert.ok(s.x > 0 && s.x < 52.5, `${id} ${s.label} no próprio campo`);
      assert.ok(s.y > 0 && s.y < 68);
    }
  }
  const f442 = FORMATIONS['4-4-2'];
  assert.deepEqual(['GK', 'DF', 'MF', 'FW'].map((r) => f442.slots.filter((s) => s.role === r).length), [1, 4, 4, 2]);
});

test('escolha automática: 11 titulares distintos do elenco, goleiro com perfil de goleiro', () => {
  const [club] = createDemoClubs();
  const setup = autoTeamSetup(club, '4-4-2');
  assert.deepEqual(validateTeamSetup(club, setup), []);
  const gk = club.squad.find((p) => p.id === setup.slotsWithBall[0])!;
  const others = club.squad.filter((p) => p.id !== gk.id);
  const gkScore = (p: typeof gk) => p.attributes.physical.reactionSpeed + p.attributes.mental.positioning + p.attributes.physical.jumping + p.attributes.physical.agility + p.attributes.mental.concentration;
  // o goleiro escolhido está entre os 3 melhores do elenco no critério de goleiro
  assert.ok(others.filter((p) => gkScore(p) > gkScore(gk)).length < 3);
});

test('validação: rejeita jogadores diferentes entre formação com e sem posse', () => {
  const [club] = createDemoClubs();
  const setup = autoTeamSetup(club);
  const bench = club.squad.find((p) => !setup.slotsWithBall.includes(p.id))!;
  const bad = { ...setup, slotsWithoutBall: [bench.id, ...setup.slotsWithoutBall.slice(1)] };
  assert.ok(validateTeamSetup(club, bad).length > 0);
});

test('withFormationWithoutBall: mesmos 11, goleiro mantido, deslocamento total menor que o mapeamento por índice', async () => {
  const { withFormationWithoutBall } = await import('../../src/game-engine/index');
  const [club] = createDemoClubs();
  const base = autoTeamSetup(club, '4-3-3');
  const s = withFormationWithoutBall(base, '5-4-1');
  assert.deepEqual(validateTeamSetup(club, s), []);
  assert.equal(s.slotsWithoutBall[0], s.slotsWithBall[0]);
  const total = (slotsB: string[]) =>
    s.slotsWithBall.reduce((acc, id, i) => {
      const a = FORMATIONS['4-3-3'].slots[i]!;
      const b = FORMATIONS['5-4-1'].slots[slotsB.indexOf(id)]!;
      return acc + Math.hypot(a.x - b.x, a.y - b.y);
    }, 0);
  assert.ok(total(s.slotsWithoutBall) < total(base.slotsWithoutBall));
});
