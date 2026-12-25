import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALL_PARAMS, createDemoClubs, createMatch, giveBall, launchSpeedFor, shortPass, step, type MatchState } from '../../src/game-engine/index';

function setup(seed = 1): MatchState {
  const [home, away] = createDemoClubs();
  return createMatch(home, away, { seed });
}
const homeOut = (s: MatchState) => s.players.filter((p) => p.side === 'home' && !p.isGoalkeeper);

test('portador: a bola acompanha quem a domina; posse vai para o time dele', () => {
  let s = setup();
  const mid = homeOut(s)[5]!;
  s = giveBall(s, mid.playerId);
  assert.equal(s.ball.carrierId, mid.playerId);
  assert.equal(s.possession, 'home');
  s = step(s, 3);
  const c = s.players.find((p) => p.playerId === mid.playerId)!;
  assert.ok(Math.hypot(s.ball.pos.x - c.pos.x, s.ball.pos.y - c.pos.y) <= BALL_PARAMS.carryOffset + 1e-9);
  assert.ok(c.involved, 'portador está envolvido no lance');
});

test('física: bola livre desacelera, percorre a distância prevista e para', () => {
  // v0 para chegar a 0 m/s depois de 20 m
  const v0 = launchSpeedFor(20, 0);
  assert.ok(Math.abs(v0 - Math.sqrt(2 * BALL_PARAMS.rollingDecel * 20)) < 1e-9);
  let s = setup();
  s = { ...s, ball: { pos: { x: 30, y: 2 }, vel: { x: v0, y: 0 }, z: 0 } }; // corredor sem jogadores perto
  const before = s.ball.pos.x;
  s = step(s, 60);
  assert.ok(Math.hypot(s.ball.vel.x, s.ball.vel.y) === 0, 'parou');
  assert.ok(Math.abs(s.ball.pos.x - before - 20) < 0.5, `percorreu ~20 m (${(s.ball.pos.x - before).toFixed(2)})`);
});

test('passe curto: chega ao companheiro, que domina; evento em PT; determinístico', () => {
  const run = () => {
    let s = setup(7);
    const [a, b] = [homeOut(s)[4]!, homeOut(s)[5]!]; // meio-campistas vizinhos
    s = giveBall(s, a.playerId);
    s = shortPass(s, a.playerId, b.playerId);
    assert.equal(s.ball.carrierId, undefined);
    assert.equal(s.ball.intendedReceiverId, b.playerId);
    assert.ok(s.events.some((e) => e.type === 'pass' && e.text.startsWith('Passe curto')));
    for (let i = 0; i < 100 && !s.ball.carrierId; i++) s = step(s, 0.1);
    return { s, b };
  };
  const { s, b } = run();
  assert.equal(s.ball.carrierId, b.playerId, 'destinatário dominou a bola');
  assert.equal(s.possession, 'home');
  assert.ok(s.events.some((e) => e.type === 'reception'));
  assert.deepEqual(run().s, s, 'mesma semente → mesmo resultado');
});

test('passe curto: Passe curto alto erra menos a direção que Passe curto baixo (média de muitas sementes)', () => {
  const errFor = (attr: number) => {
    let total = 0;
    for (let seed = 1; seed <= 60; seed++) {
      let s = setup(seed);
      const [a, b] = [homeOut(s)[4]!, homeOut(s)[5]!];
      s.roster = { ...s.roster, [a.playerId]: structuredClone(s.roster[a.playerId]!) };
      s.roster[a.playerId]!.attributes.technical.shortPassing = attr;
      s = giveBall(s, a.playerId);
      s = shortPass(s, a.playerId, b.playerId);
      const want = Math.atan2(b.pos.y - a.pos.y, b.pos.x - a.pos.x);
      const got = Math.atan2(s.ball.vel.y, s.ball.vel.x);
      total += Math.abs(Math.atan2(Math.sin(got - want), Math.cos(got - want)));
    }
    return total / 60;
  };
  assert.ok(errFor(95) < errFor(10) / 2);
});

test('passe: só o portador passa, só para companheiro, só até a distância de passe curto', () => {
  let s = setup();
  const [a, b] = [homeOut(s)[4]!, homeOut(s)[5]!];
  assert.throws(() => shortPass(s, a.playerId, b.playerId), /portador/);
  s = giveBall(s, a.playerId);
  const opp = s.players.find((p) => p.side === 'away')!;
  assert.throws(() => shortPass(s, a.playerId, opp.playerId), /companheiro/);
  const gk = s.players.find((p) => p.side === 'home' && p.isGoalkeeper)!;
  const far = homeOut(s).find((p) => Math.hypot(p.pos.x - gk.pos.x, p.pos.y - gk.pos.y) > BALL_PARAMS.shortPassMaxDistance)!;
  s = giveBall(s, gk.playerId);
  assert.throws(() => shortPass(s, gk.playerId, far.playerId), /limite/);
});

test('interceptação simples: adversário no caminho domina a bola e a posse muda', () => {
  let s = setup(2);
  const [a, b] = [homeOut(s)[4]!, homeOut(s)[5]!];
  const opp = s.players.find((p) => p.side === 'away' && !p.isGoalkeeper)!;
  // coloca um adversário parado (ainda reagindo) no meio da linha de passe
  const mid = { x: (a.pos.x + b.pos.x) / 2, y: (a.pos.y + b.pos.y) / 2 };
  s = { ...s, players: s.players.map((p) => (p.playerId === opp.playerId ? { ...p, pos: { ...mid }, target: { ...mid }, reactionTimer: 30 } : p)) };
  s = giveBall(s, a.playerId);
  s = shortPass(s, a.playerId, b.playerId);
  for (let i = 0; i < 100 && !s.ball.carrierId; i++) s = step(s, 0.1);
  assert.equal(s.ball.carrierId, opp.playerId);
  assert.equal(s.possession, 'away');
  // evento próprio (30/11): passe dominado por adversário = 'interception', não 'reception'
  const last = s.events.filter((e) => e.type === 'interception' || e.type === 'reception').at(-1)!;
  assert.equal(last.type, 'interception');
  assert.ok(last.text.startsWith('Interceptação: '));
  assert.equal(last.side, 'away');
});

import { carrySpeedFactorOf, maxSpeedOf } from '../../src/game-engine/index';

test('condução: portador corre mais devagar que sem bola; Condução de bola maior perde menos', () => {
  const p = setup().roster[homeOut(setup())[4]!.playerId]!;
  const lo = structuredClone(p); lo.attributes.technical.ballCarrying = 5;
  const hi = structuredClone(p); hi.attributes.technical.ballCarrying = 95;
  assert.ok(carrySpeedFactorOf(lo) < carrySpeedFactorOf(hi) && carrySpeedFactorOf(hi) < 1);
  // em jogo: portador numa transição longa não passa de vmax × fator
  let s = setup(4);
  const c = homeOut(s)[0]!;
  // afasta o portador 30 m do seu alvo: ele precisa correr com a bola
  s = { ...s, players: s.players.map((q) => (q.playerId === c.playerId ? { ...q, pos: { x: q.pos.x, y: q.pos.y > 34 ? q.pos.y - 30 : q.pos.y + 30 } } : q)) };
  s = giveBall(s, c.playerId);
  let maxV = 0;
  for (let i = 0; i < 50; i++) {
    s = step(s, 0.1);
    const ps = s.players.find((q) => q.playerId === c.playerId)!;
    maxV = Math.max(maxV, Math.hypot(ps.vel.x, ps.vel.y) / maxSpeedOf(s.roster[c.playerId]!, ps.energy));
  }
  assert.ok(maxV > 0.5, `correu com a bola (${maxV.toFixed(2)})`);
  assert.ok(maxV <= carrySpeedFactorOf(s.roster[c.playerId]!) + 1e-3, `${maxV} vs ${carrySpeedFactorOf(s.roster[c.playerId]!)}`);
  assert.equal(s.ball.carrierId, c.playerId);
});

test('plausibilidade: 10 min com passes curtos repetidos — sem NaN, bola no campo, portador coerente com a posse', () => {
  let s = setup(11);
  s = giveBall(s, homeOut(s)[3]!.playerId);
  let passes = 0, receptions = 0;
  for (let i = 0; i < 6000; i++) {
    const cid = s.ball.carrierId;
    if (cid && i % 20 === 0) {
      const c = s.players.find((p) => p.playerId === cid)!;
      const mates = s.players
        .filter((p) => p.side === c.side && p.playerId !== cid)
        .map((p) => ({ p, d: Math.hypot(p.pos.x - c.pos.x, p.pos.y - c.pos.y) }))
        .filter((m) => m.d > 5 && m.d < 25)
        .sort((a, b) => a.d - b.d);
      if (mates.length) { s = shortPass(s, cid, mates[0]!.p.playerId); passes++; }
    }
    const hadCarrier = !!s.ball.carrierId;
    s = step(s, 0.1);
    if (!hadCarrier && s.ball.carrierId) receptions++;
    const b = s.ball;
    assert.ok(Number.isFinite(b.pos.x + b.pos.y + b.vel.x + b.vel.y));
    assert.ok(b.pos.x >= 0 && b.pos.x <= 105 && b.pos.y >= 0 && b.pos.y <= 68);
    if (b.carrierId) assert.equal(s.players.find((p) => p.playerId === b.carrierId)!.side, s.possession);
    for (const p of s.players) assert.ok(Number.isFinite(p.pos.x + p.pos.y + p.energy));
  }
  // 24/12: passe mal batido (21) deixa a bola sem destinatário; menos passes consecutivos neste cenário
  assert.ok(passes > 8 && receptions > 8, `passes ${passes}, domínios ${receptions}`);
});

import { setPossession } from '../../src/game-engine/index';

test('invariante posse × portador: setPossession com bola dominada (bug relatado pelo VISUAL 02:45)', () => {
  let s = setup(3);
  s = giveBall(s, homeOut(s)[5]!.playerId);
  s = setPossession(s, 'away');
  for (let i = 0; i < 20; i++) {
    s = step(s, 0.1);
    if (s.ball.carrierId) assert.equal(s.players.find((p) => p.playerId === s.ball.carrierId)!.side, s.possession);
  }
  assert.equal(s.players.find((p) => p.playerId === s.ball.carrierId)!.side, 'away');
  // posse null: bola fica livre
  s = setPossession(s, null);
  assert.equal(s.ball.carrierId, undefined);
});
