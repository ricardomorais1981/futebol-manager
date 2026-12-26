import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateClub, dominantFootFromUnit, finisherRating } from '../../src/game-engine';

test('pé dominante: faixas 75/24/1', () => {
  assert.equal(dominantFootFromUnit(0), 'right');
  assert.equal(dominantFootFromUnit(0.74), 'right');
  assert.equal(dominantFootFromUnit(0.75), 'left');
  assert.equal(dominantFootFromUnit(0.989), 'left');
  assert.equal(dominantFootFromUnit(0.99), 'both');
});

test('pé dominante: elencos gerados ficam perto de 75/24/1 e todos têm o campo', () => {
  const c = { right: 0, left: 0, both: 0 };
  for (let seed = 1; seed <= 60; seed++) {
    const club = generateClub(seed, { id: `c${seed}`, name: 'X', shortName: 'X', colors: { primary: '#000', secondary: '#fff' }, level: 60 });
    for (const p of club.squad) {
      assert.ok(p.dominantFoot);
      c[p.dominantFoot!]++;
    }
  }
  const n = c.right + c.left + c.both;
  assert.ok(Math.abs(c.right / n - 0.75) < 0.05, `destros ${c.right / n}`);
  assert.ok(Math.abs(c.left / n - 0.24) < 0.05, `canhotos ${c.left / n}`);
  assert.ok(c.both / n < 0.04);
});

test('chute com o pé não dominante é pior quando weakFoot < finalização', () => {
  const club = generateClub(3, { id: 'c', name: 'X', shortName: 'X', colors: { primary: '#000', secondary: '#fff' }, level: 60 });
  const p = structuredClone(club.squad[9]!);
  p.attributes.technical.finishing = 80;
  p.attributes.technical.weakFoot = 20;
  const bom = finisherRating(p, { header: false, distance: 10 });
  const ruim = finisherRating(p, { header: false, distance: 10, weakFoot: true });
  assert.ok(ruim < bom);
});
