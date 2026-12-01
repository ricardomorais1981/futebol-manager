import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHANCE_COEFFS,
  chanceQuality,
  chanceZ,
  createDemoClubs,
  finisherRating,
  geometricInputs,
  goalProbability,
  goalkeeperRating,
  visibleGoalAngle,
  type ChanceInputs,
  type Player,
} from '../../src/game-engine/index';

const base: ChanceInputs = { distance: 11, angle: 0.65, header: false, gkDistance: 8, gkCoverage: 0.5, defendersInPath: 0, nearestDefender: 6, pressure: 0 };

test('Z segue a ESTRUTURA da fórmula 7.5 termo a termo (coeficientes calibrados pelo xG)', () => {
  const i: ChanceInputs = { distance: 16, angle: 0.4, header: true, gkDistance: 6, gkCoverage: 0.7, defendersInPath: 2, nearestDefender: 2, pressure: 2, dir: 0.1, alt: -0.05 };
  const c = CHANCE_COEFFS;
  const z = c.intercept + c.distance * 16 + c.angle * 0.4 + c.header * 1 + c.gkDistance * 4 + c.gkCoverage * 0.7 + c.defendersInPath * 2 + c.nearestDefender * 3 + c.pressure * 2 + 0.1 - 0.05;
  assert.ok(Math.abs(chanceZ(i) - z) < 1e-12);
  // P_op = 100/(1+e^-Z), sempre entre 0 e 100
  assert.ok(Math.abs(chanceQuality(i) - 100 / (1 + Math.exp(-z))) < 1e-9);
});

test('limites: N no máximo 3; DIR em ±0,15 e ALT em ±0,08', () => {
  assert.equal(chanceZ({ ...base, defendersInPath: 7 }), chanceZ({ ...base, defendersInPath: 3 }));
  assert.equal(chanceZ({ ...base, dir: 1 }), chanceZ({ ...base, dir: CHANCE_COEFFS.dirMax }));
  assert.equal(chanceZ({ ...base, alt: -1 }), chanceZ({ ...base, alt: CHANCE_COEFFS.altMin }));
});

test('monotonia: mais longe, cabeceio, marcação e pressão pioram; ângulo melhora', () => {
  const p = chanceQuality(base);
  assert.ok(chanceQuality({ ...base, distance: 25 }) < p);
  assert.ok(chanceQuality({ ...base, header: true }) < p);
  assert.ok(chanceQuality({ ...base, defendersInPath: 1 }) < p);
  assert.ok(chanceQuality({ ...base, pressure: 3 }) < p);
  assert.ok(chanceQuality({ ...base, nearestDefender: 1 }) < p);
  assert.ok(chanceQuality({ ...base, gkCoverage: 1 }) < p);
  assert.ok(chanceQuality({ ...base, angle: 1.0 }) > p);
});

test('P_gol = P_op + M_fin − M_gol + I, I em ±2 p.p., limitado a 0–100', () => {
  assert.equal(goalProbability(30, 50, 50, 0.5), 30);
  assert.ok(Math.abs(goalProbability(30, 100, 50, 0.5) - 34) < 1e-9); // +4 p.p.
  assert.ok(Math.abs(goalProbability(30, 50, 100, 0.5) - 26) < 1e-9); // −4 p.p.
  assert.ok(Math.abs(goalProbability(30, 50, 50, 0) - 28) < 1e-9);
  assert.equal(goalProbability(1, 0, 100, 0), 0);
  assert.equal(goalProbability(99.5, 100, 0, 0.99), 100);
});

test('geometria: ângulo visível maior de frente e perto; defensores na trajetória e mais próximo', () => {
  assert.ok(visibleGoalAngle({ x: 94, y: 34 }, 1) > visibleGoalAngle({ x: 80, y: 34 }, 1));
  assert.ok(visibleGoalAngle({ x: 94, y: 34 }, 1) > visibleGoalAngle({ x: 94, y: 10 }, 1));
  assert.ok(Math.abs(visibleGoalAngle({ x: 11, y: 34 }, -1) - visibleGoalAngle({ x: 94, y: 34 }, 1)) < 1e-12);
  const g = geometricInputs({ x: 89, y: 34 }, 1, { x: 103, y: 34 }, [{ x: 95, y: 34.3 }, { x: 90, y: 40 }]);
  assert.ok(Math.abs(g.distance - 16) < 1e-9);
  assert.equal(g.defendersInPath, 1);
  assert.ok(Math.abs(g.nearestDefender - Math.hypot(6, 0.3)) < 1e-9);
  assert.ok(Math.abs(g.gkDistance - 14) < 1e-9);
});

test('A e G: 1–100 e crescem com os atributos citados', () => {
  const [club] = createDemoClubs();
  const p = club.squad[10]!;
  const set = (q: Player, g: 'technical' | 'mental' | 'physical', k: string, v: number) =>
    ({ ...q, attributes: { ...q.attributes, [g]: { ...q.attributes[g], [k]: v } } }) as Player;
  const a = finisherRating(p, { header: false, distance: 12 });
  assert.ok(a >= 1 && a <= 100);
  assert.ok(finisherRating(set(p, 'technical', 'finishing', 100), { header: false, distance: 12 }) >= a);
  assert.ok(finisherRating(set(p, 'technical', 'offensiveHeading', 100), { header: true, distance: 8 }) > finisherRating(set(p, 'technical', 'offensiveHeading', 1), { header: true, distance: 8 }));
  assert.ok(finisherRating(set(p, 'technical', 'longShots', 100), { header: false, distance: 25 }) > finisherRating(set(p, 'technical', 'longShots', 1), { header: false, distance: 25 }));
  const gk = club.squad[0]!;
  const g = goalkeeperRating(gk);
  assert.ok(g >= 1 && g <= 100);
  assert.ok(goalkeeperRating(set(gk, 'physical', 'reactionSpeed', 100)) >= g);
});

import { goalkeeperCoverage } from '../../src/game-engine/index';

test('GC (PROVISÓRIO): goleiro centrado cobre parte do gol; fora do caminho cobre menos; atrás do chute, nada', () => {
  const shooter = { x: 94, y: 34 };
  const centered = goalkeeperCoverage(shooter, { x: 103.5, y: 34 }, 1);
  assert.ok(centered > 0.2 && centered < 0.8, `centrado ${centered.toFixed(2)}`);
  assert.ok(goalkeeperCoverage(shooter, { x: 103.5, y: 38 }, 1) < centered);
  assert.ok(goalkeeperCoverage(shooter, { x: 99, y: 34 }, 1) > centered, 'saindo do gol fecha o ângulo');
  assert.equal(goalkeeperCoverage(shooter, { x: 90, y: 34 }, 1), 0);
  assert.equal(goalkeeperCoverage(shooter, { x: 94.5, y: 34 }, 1), 1);
  // espelhado para quem ataca para x = 0
  assert.ok(Math.abs(goalkeeperCoverage({ x: 11, y: 34 }, { x: 1.5, y: 34 }, -1) - centered) < 1e-9);
});
