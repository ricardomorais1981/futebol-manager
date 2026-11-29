import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDemoClubs, MOVEMENT_PARAMS, recoveryRateOf, updateEnergy, type Player, type PlayerMatchState } from '../../src/game-engine/index';

function ps(vx: number, energy: number): PlayerMatchState {
  return { playerId: 'x', side: 'home', shirtNumber: 1, isGoalkeeper: false, slotLabel: '', pos: { x: 50, y: 34 }, vel: { x: vx, y: 0 }, target: { x: 50, y: 34 }, energy, reactionTimer: 0 };
}
function withAttr(p: Player, key: keyof Player['attributes']['physical'], v: number): Player {
  const q = structuredClone(p);
  q.attributes.physical[key] = v;
  return q;
}
const base = createDemoClubs()[0].squad[5]!;

test('recuperação (Ricardo 28/11): fora do lance (andando/parado) recupera; envolvido (correndo) gasta', () => {
  const parado = ps(0, 60);
  updateEnergy(parado, base, 10);
  assert.equal(parado.involved, false);
  assert.ok(parado.energy > 60);
  const andando = ps(MOVEMENT_PARAMS.walkSpeedThreshold - 0.5, 60);
  updateEnergy(andando, base, 10);
  assert.ok(andando.energy > 60, 'andando também recupera');
  const correndo = ps(7, 60);
  updateEnergy(correndo, base, 10);
  assert.equal(correndo.involved, true);
  assert.ok(correndo.energy < 60);
  const disputando = ps(0, 60);
  updateEnergy(disputando, base, 10, true); // envolvido mesmo parado (Fase 6: disputa/pressão)
  assert.ok(disputando.energy < 60);
});

test('Capacidade de recuperação: maior atributo recupera mais rápido; teto 100', () => {
  const lo = withAttr(base, 'recoveryCapacity', 10);
  const hi = withAttr(base, 'recoveryCapacity', 95);
  assert.ok(recoveryRateOf(hi) > recoveryRateOf(lo));
  const a = ps(0, 50), b = ps(0, 50);
  updateEnergy(a, lo, 60);
  updateEnergy(b, hi, 60);
  assert.ok(b.energy > a.energy);
  const c = ps(0, 99.99);
  updateEnergy(c, hi, 600);
  assert.equal(c.energy, 100);
});

test('Resistência física continua modulando o gasto de quem está envolvido', () => {
  const lo = withAttr(base, 'stamina', 10);
  const hi = withAttr(base, 'stamina', 95);
  const a = ps(7, 80), b = ps(7, 80);
  updateEnergy(a, lo, 30);
  updateEnergy(b, hi, 30);
  assert.ok(b.energy > a.energy);
});
