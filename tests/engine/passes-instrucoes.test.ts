import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COLLECTIVE_INSTRUCTIONS_WITH_EFFECT, DECISION_PARAMS, INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT, PASS_PARAMS,
  WITH_BALL_INSTRUCTION_KEYS, WITHOUT_BALL_INSTRUCTION_KEYS, INDIVIDUAL_WITH_BALL_KEYS, INDIVIDUAL_WITHOUT_BALL_KEYS,
  applyLongBall, choosePressers, createDemoClubs, createMatch, evaluatePassOptions, giveBall, progressionDeltaOf, step,
  tryClearance, tryShot, withInstructions, PITCH_LENGTH,
  type MatchState, type PlayerMatchState,
} from '../../src/game-engine';

const [home, away] = createDemoClubs(2026);

/** Portador (casa, linha) em x/y; todos os outros longe, no canto próprio. */
function scene(x = 20, y = 34): { s: MatchState; carrier: PlayerMatchState; mate: PlayerMatchState; foe: PlayerMatchState } {
  let s = createMatch(home, away, { seed: 7, autoPlay: false });
  const carrier = s.players[5]!;
  s = giveBall(s, carrier.playerId);
  for (const [i, p] of s.players.entries()) { p.pos = { x: p.side === 'home' ? 2 : 100, y: 2 + (i % 11) }; p.vel = { x: 0, y: 0 }; }
  const c = s.players[5]!;
  c.pos = { x, y };
  s.ball.pos = { x, y };
  return { s, carrier: c, mate: s.players[9]!, foe: s.players[15]! };
}

test('resp. 6: curto até 20 m, longo 20–40 m, lançamento acima de 30 m para a frente', () => {
  for (const [d, kinds] of [[12, ['short']], [25, ['long']], [35, ['long', 'launch']], [48, ['launch']], [60, []]] as const) {
    const { s, carrier, mate } = scene(20);
    mate.pos = { x: 20 + d, y: 34 };
    assert.deepEqual(evaluatePassOptions(s, carrier).filter((o) => o.receiverId === mate.playerId).map((o) => o.kind), kinds, `${d} m`);
  }
});

test('lançamento: vai pelo alto, no espaço à frente, ninguém domina no alto, e cai no ponto visado', () => {
  const { s, carrier, mate } = scene(20);
  mate.pos = { x: 62, y: 34 };
  applyLongBall(s, carrier.playerId, mate.playerId, 'launch');
  assert.ok(s.ball.flight && s.ball.flight.to.x > 55);
  assert.match(s.events.at(-1)!.text, /^Lançamento:/);
  const T = s.ball.flight!.total;
  let cur = step(s, T / 2);
  assert.ok(cur.ball.z > PASS_PARAMS.controlHeight);
  assert.equal(cur.ball.carrierId, undefined);
  cur = step(cur, T / 2 + 0.2);
  assert.equal(cur.ball.z, 0);
  assert.equal(cur.ball.flight, undefined);
});

test('passe longo: rasteiro, no pé, e determinístico', () => {
  const run = () => {
    const { s, carrier, mate } = scene(20);
    mate.pos = { x: 48, y: 34 };
    applyLongBall(s, carrier.playerId, mate.playerId, 'long');
    return s;
  };
  const a = run();
  assert.equal(a.ball.flight, undefined);
  assert.match(a.events.at(-1)!.text, /^Passe longo:/);
  assert.deepEqual(a.ball, run().ball);
});

test('36/46 e 67 individual: progressão (individual tem prioridade; goleiro não conduz)', () => {
  const { s, carrier } = scene(20);
  assert.equal(progressionDeltaOf(s, carrier), 0);
  s.homeSetup = withInstructions(s.homeSetup, { withBall: { defBallProgression: 9, midBallProgression: 1 } });
  assert.equal(progressionDeltaOf(s, carrier), 4);
  carrier.pos = { x: 50, y: 34 };
  assert.equal(progressionDeltaOf(s, carrier), -4);
  s.homeSetup.individualInstructions = { [carrier.playerId]: { withBall: { ballCarrying: 10 } } };
  assert.equal(progressionDeltaOf(s, carrier), 5);
});

test('51 chutão: só acima de 5, no próprio terço e sob pressão', () => {
  const count = (level: number, near: boolean, x: number) => {
    let n = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const { s, carrier, foe } = scene(x);
      s.rngState = seed * 7919;
      s.homeSetup = withInstructions(s.homeSetup, { withBall: { defLongClearance: level } });
      if (near) foe.pos = { x: x + 1.5, y: 34 };
      if (tryClearance(s, carrier)) { n++; assert.ok(s.ball.flight); }
    }
    return n;
  };
  assert.equal(count(5, true, 20), 0);
  assert.equal(count(0, true, 20), 0);
  assert.equal(count(10, false, 20), 0);
  assert.equal(count(10, true, 60), 0);
  assert.ok(count(10, true, 20) > count(6, true, 20));
});

test('55 direcionamento da pressão: 0 e 10 deslocam o pressionador para lados opostos; 5 não muda', () => {
  const targetY = (level: number) => {
    const { s, carrier, foe } = scene(20);
    foe.pos = { x: 23, y: 34 };
    s.awaySetup = withInstructions(s.awaySetup, { withoutBall: { pressDirection: level } });
    return choosePressers(s, carrier)[0]!.target.y;
  };
  assert.equal(targetY(5), 34);
  // time visitante (ataca −x): a direita dele é +y. Nível 10 manda o adversário para +y → fecha o lado −y.
  assert.ok(targetY(10) < 34 && targetY(0) > 34);
  assert.ok(Math.abs(targetY(10) - 34 + (targetY(0) - 34)) < 1e-9);
});

test('86 pressionar o portador: o jogador pressiona mesmo com a pressão do time em 0', () => {
  const { s, carrier, foe } = scene(20);
  foe.pos = { x: 26, y: 34 };
  s.awaySetup = withInstructions(s.awaySetup, { withoutBall: { pressOnDefenders: 0, midPressIntensity: 0, defPressIntensity: 0 } });
  assert.equal(choosePressers(s, carrier).length, 0);
  s.awaySetup.individualInstructions = { [foe.playerId]: { withoutBall: { pressCarrier: 8 } } };
  assert.deepEqual(choosePressers(s, carrier).map((p) => p.id), [foe.playerId]);
});

test('69 finalizações individual: vale no lugar da coletiva', () => {
  const shoots = (team: number, own?: number) => {
    const { s, carrier } = scene(PITCH_LENGTH - 24);
    s.players[11]!.pos = { x: PITCH_LENGTH - 1, y: 34 };
    s.homeSetup = withInstructions(s.homeSetup, { withBall: { shotFrequency: team } });
    if (own !== undefined) s.homeSetup.individualInstructions = { [carrier.playerId]: { withBall: { shotFrequency: own } } };
    return tryShot(s, carrier) !== undefined;
  };
  assert.ok(24 <= DECISION_PARAMS.shootMaxDistance);
  assert.equal(shoots(0), false);
  assert.equal(shoots(0, 10), true);
  assert.equal(shoots(10, 0), false);
});

test('listas de instruções com efeito só têm chaves existentes', () => {
  const col: string[] = [...WITH_BALL_INSTRUCTION_KEYS, ...WITHOUT_BALL_INSTRUCTION_KEYS];
  const ind: string[] = [...INDIVIDUAL_WITH_BALL_KEYS, ...INDIVIDUAL_WITHOUT_BALL_KEYS];
  assert.ok(COLLECTIVE_INSTRUCTIONS_WITH_EFFECT.every((k) => col.includes(k)));
  assert.ok(INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT.every((k) => ind.includes(k)));
});

test('partidas completas com todas as instruções novas nos extremos: sem NaN, bola dentro do campo, há passes longos e lançamentos', () => {
  const texts: string[] = [];
  for (const level of [0, 10]) {
    let s = createMatch(home, away, { seed: 31 + level, autoPlay: true, halfLengthSeconds: 900 });
    s.homeSetup = withInstructions(s.homeSetup, { withBall: { defLongClearance: level, defBallProgression: level, midBallProgression: level }, withoutBall: { pressDirection: level } });
    while (!s.finished) {
      s = step(s, 5);
      assert.ok(Number.isFinite(s.ball.pos.x + s.ball.pos.y + s.ball.z));
      assert.ok(s.ball.pos.x >= -0.5 && s.ball.pos.x <= 105.5 && s.ball.pos.y >= -0.5 && s.ball.pos.y <= 68.5);
    }
    texts.push(...s.events.filter((e) => e.type === 'pass').map((e) => e.text.split(':')[0]!));
  }
  for (const k of ['Passe curto', 'Passe longo', 'Lançamento', 'Chutão']) assert.ok(texts.includes(k), k);
});
