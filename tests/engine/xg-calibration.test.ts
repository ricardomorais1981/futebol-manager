/**
 * Calibração PROVISÓRIA da 7.5 pelo xG real (resposta do Ricardo, 01/12/2026).
 * P_oportunidade (0–1) por situação, com goleiro médio (alcance 1,5 m) e GC geométrico.
 * A tabela completa está no comentário de CHANCE_COEFFS (src/game-engine/shooting.ts).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECISION_PARAMS, GK_POSITIONING_PARAMS, chanceQuality, createDemoClubs, geometricInputs, goalkeeperCoverage, shotDecisionThreshold, shotDecisionValue, SHOOTING_PARAMS, typicalXg, TYPICAL_XG_PARAMS, type ChanceInputs, type Player } from '../../src/game-engine/index';

/** Chute em (x,y) atacando x = 105; goleiro em (gx,gy); marcação opcional. */
function xg(x: number, y: number, o: { gx?: number; gy?: number; header?: boolean; N?: number; PR?: 0 | 1 | 2 | 3; DF?: number } = {}): number {
  const gk = { x: o.gx ?? 105, y: o.gy ?? 34 };
  const g = geometricInputs({ x, y }, 1, gk, []);
  const i: ChanceInputs = {
    ...g,
    nearestDefender: o.DF ?? Infinity,
    defendersInPath: o.N ?? 0,
    pressure: o.PR ?? 0,
    header: o.header ?? false,
    gkCoverage: goalkeeperCoverage({ x, y }, gk, 1, SHOOTING_PARAMS.gkReachMeters),
  };
  return chanceQuality(i) / 100;
}
const marked = { N: 1, PR: 2 as const, DF: 2 };
const near = (v: number, lo: number, hi: number, msg: string) => assert.ok(v >= lo && v <= hi, `${msg}: ${v.toFixed(3)} fora de [${lo}, ${hi}]`);

test('âncoras do Ricardo (01/12): pênalti ≈ 0,76–0,79; 30 m livre central ≈ 0,03', () => {
  near(xg(94, 34), 0.76, 0.79, 'pênalti');
  near(xg(75, 34), 0.025, 0.035, '30 m');
});

test('tabela de calibração (PROVISÓRIA): situações livres', () => {
  near(xg(99, 34), 0.88, 0.96, '6 m, goleiro na linha');
  near(xg(99, 34, { gx: 103 }), 0.8, 0.92, '6 m, goleiro saiu 2 m');
  near(xg(92, 34), 0.58, 0.7, '13 m');
  near(xg(89, 34), 0.38, 0.5, '16 m');
  near(xg(85, 34), 0.18, 0.26, '20 m');
  near(xg(80, 34), 0.06, 0.11, '25 m');
  near(xg(103, 26, { gx: 104.5, gy: 30.5 }), 0.1, 0.3, 'ângulo fechado perto da linha de fundo');
});

test('tabela de calibração (PROVISÓRIA): com marcação (1 na trajetória, pressão direta, 2 m) ≈ xG real médio', () => {
  near(xg(99, 34, { gx: 103, ...marked }), 0.35, 0.55, '6 m marcado');
  near(xg(89, 34, marked), 0.08, 0.12, '16 m marcado');
  near(xg(75, 34, marked), 0, 0.01, '30 m marcado');
  near(xg(103, 26, { gx: 104.5, gy: 30.5, ...marked }), 0, 0.06, 'ângulo fechado marcado');
});

test('cabeceio, pressão e defensores na trajetória reduzem; distância e ângulo fechado reduzem', () => {
  const p = xg(94, 34);
  assert.ok(xg(94, 34, { header: true }) < p);
  assert.ok(xg(94, 34, { PR: 2 }) < p);
  assert.ok(xg(94, 34, { N: 1 }) < xg(94, 34));
  for (let x = 75; x < 99; x++) assert.ok(xg(x, 34) < xg(x + 1, 34), `monótono em ${x}`);
  assert.ok(xg(100, 20, { gx: 104.5, gy: 31 }) < xg(94, 34));
});

test('decisão (resp. 01/12, alternativa b): média × min(1, xG ÷ xG típico da distância), comparada com 1', () => {
  const [club] = createDemoClubs();
  const p = club.squad[5]!;
  const star = { ...p, attributes: { ...p.attributes, technical: { ...p.attributes.technical, finishing: 100, longShots: 100 }, mental: { ...p.attributes.mental, composure: 100, tacticalDiscipline: 100 } } } as Player;
  const t16 = typicalXg(16);
  // xG típico: curva "marcado" × typicalScale (PROVISÓRIO), decrescente com a distância
  // (âncora da curva "marcado" com o goleiro na linha: vale com o Posicionamento desligado; ligado o goleiro típico também se posiciona)
  const wasOn = GK_POSITIONING_PARAMS.enabled;
  (GK_POSITIONING_PARAMS as { enabled: boolean }).enabled = false;
  try {
    assert.ok(Math.abs(typicalXg(16) - Math.min(1, xg(89, 34, marked) * TYPICAL_XG_PARAMS.typicalScale)) < 1e-9);
  } finally {
    (GK_POSITIONING_PARAMS as { enabled: boolean }).enabled = wasOn;
  }
  for (let d = 6; d < 30; d++) assert.ok(typicalXg(d + 1) <= typicalXg(d));
  // xG da jogada = metade do típico → média 100% × 0,5 = 0,5: no nível 5 não passa; no 6 chuta
  assert.ok(Math.abs(shotDecisionValue(star, 100, 16, 50 * t16) - 0.5) < 1e-9);
  assert.ok(!(shotDecisionValue(star, 100, 16, 50 * t16) > shotDecisionThreshold(5)));
  assert.ok(shotDecisionValue(star, 100, 16, 50 * t16) > shotDecisionThreshold(6));
  // acima do típico: limitado a 1 (o máximo é 1)
  assert.equal(shotDecisionValue(star, 100, 16, 100), 1);
  // xG muito baixo para a distância → não chuta
  assert.ok(!(shotDecisionValue(star, 100, 16, 1) > shotDecisionThreshold(5)));
  assert.equal(DECISION_PARAMS.shotDecisionThresholdNeutral, 0.5);
});
