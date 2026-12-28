/** 25/12/2026: regras de arbitragem (Regra 12 e 13 — IFAB/CBF): DOGSO, jogo brusco grave, ataque promissor, barreira a 9,15 m. Ver docs/REGRAS-ARBITRAGEM-CBF.md. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoClubs, createMatch, step, resolveFoul, FOUL_PARAMS, foulContext, isDogso, disciplineFor, wallSlots, wallSizeFor, enforceFreeKickDistances } from '../../src/game-engine/index';
import { PITCH_LENGTH, PITCH_WIDTH, type MatchState } from '../../src/game-engine/types';

const [H, A] = createDemoClubs();

/** casa ataca para +x (1º tempo); vítima da casa com a bola, infrator visitante */
function setup(seed: number, victimPos: { x: number; y: number }, vx = 5) {
  const s = structuredClone(step(createMatch(H!, A!, { seed, autoPlay: true }), 5));
  const victim = s.players.find((p) => p.side === 'home' && !p.isGoalkeeper)!;
  const foulBy = s.players.find((p) => p.side === 'away' && !p.isGoalkeeper)!;
  victim.pos = { ...victimPos };
  victim.vel = { x: vx, y: 0 };
  s.ball = { ...s.ball, carrierId: victim.playerId, pos: { ...victimPos }, vel: { x: vx, y: 0 } };
  // limpa defensores: só o infrator e o goleiro ficam atrás da bola
  for (const p of s.players) if (p.side === 'away' && !p.isGoalkeeper && p.playerId !== foulBy.playerId) p.pos = { x: 20, y: 5 };
  foulBy.pos = { x: victimPos.x - 0.5, y: victimPos.y };
  return { s: s as MatchState, victim, foulBy };
}

test('DOGSO fora da área (último defensor, atacante lançado rumo ao gol) = vermelho direto com motivo', () => {
  const { s, victim, foulBy } = setup(1, { x: 80, y: 34 });
  resolveFoul(s, victim, foulBy);
  const red = s.events.find((e) => e.type === 'redCard');
  assert.ok(red, 'esperava vermelho');
  assert.equal(red!.reason, 'dogso');
  assert.equal(red!.side, 'away');
  assert.ok(s.sentOff?.includes(foulBy.playerId));
  assert.ok(!s.players.some((p) => p.playerId === foulBy.playerId));
  assert.equal(s.stats!.away.redCards, 1);
  assert.equal(s.cards![foulBy.playerId]!.red, true);
});

test('DOGSO: não é chance clara com defensor cobrindo, longe do gol, sem direção ao gol ou sem a bola', () => {
  const base = () => setup(2, { x: 80, y: 34 });
  let { s, victim, foulBy } = base();
  const cover = s.players.find((p) => p.side === 'away' && !p.isGoalkeeper && p.playerId !== foulBy.playerId)!;
  cover.pos = { x: 92, y: 36 };
  assert.equal(isDogso(foulContext(s, victim, foulBy, victim.pos, 1)), false, 'defensor cobrindo');
  ({ s, victim, foulBy } = setup(2, { x: 50, y: 34 }));
  assert.equal(isDogso(foulContext(s, victim, foulBy, victim.pos, 1)), false, 'longe do gol');
  ({ s, victim, foulBy } = setup(2, { x: 80, y: 34 }, 0));
  assert.equal(isDogso(foulContext(s, victim, foulBy, victim.pos, 1)), false, 'sem direção ao gol');
  ({ s, victim, foulBy } = setup(2, { x: 80, y: 34 }));
  s.ball.carrierId = undefined;
  assert.equal(isDogso(foulContext(s, victim, foulBy, victim.pos, 1)), false, 'sem a bola');
});

test('DOGSO na área: tentando jogar a bola = amarelo; agarrando/sem chance de jogar a bola = vermelho (e pênalti)', () => {
  const { s, victim, foulBy } = setup(3, { x: PITCH_LENGTH - 10, y: PITCH_WIDTH / 2 });
  const ctx = foulContext(s, victim, foulBy, victim.pos, 1);
  assert.equal(ctx.inBox, true);
  assert.deepEqual(disciplineFor(ctx, 0.9, 0.9, 0.9), { card: 'yellow', reason: 'dogsoAttempt' });
  assert.deepEqual(disciplineFor(ctx, 0.9, 0.9, 0.0), { card: 'red', reason: 'dogsoHolding' });
  resolveFoul(s, victim, foulBy);
  assert.ok(s.events.some((e) => e.type === 'penalty'));
});

test('jogo brusco grave = vermelho direto; ataque promissor (fora da área, sem DOGSO) = amarelo; falta comum raramente cartão', () => {
  const { s, victim, foulBy } = setup(4, { x: 60, y: 20 }, 0);
  const ctx = foulContext(s, victim, foulBy, victim.pos, 1);
  assert.deepEqual(disciplineFor(ctx, 0.0, 0.9, 0.9), { card: 'red', reason: 'seriousFoulPlay' });
  assert.deepEqual(disciplineFor(ctx, 0.9, 0.9, 0.9), { card: null });
  assert.deepEqual(disciplineFor(ctx, 0.9, 0.0, 0.9), { card: 'yellow', reason: 'reckless' });
  const run = setup(4, { x: 70, y: 20 }, 6);
  run.s.players.find((p) => p.side === 'away' && !p.isGoalkeeper && p.playerId !== run.foulBy.playerId)!.pos = { x: 76, y: 22 }; // cobertura: não é DOGSO
  const c2 = foulContext(run.s, run.victim, run.foulBy, run.victim.pos, 1);
  assert.equal(isDogso(c2), false);
  assert.deepEqual(disciplineFor(c2, 0.9, 0.9, 0.9), { card: 'yellow', reason: 'promisingAttack' });
});

test('2º amarelo = vermelho com motivo secondYellow', () => {
  let found = false;
  for (let seed = 1; seed <= 400 && !found; seed++) {
    const { s, victim, foulBy } = setup(5, { x: 60, y: 30 }, 0);
    s.cards = { [foulBy.playerId]: { yellow: 1, red: false } };
    s.rngState = seed * 15485863;
    resolveFoul(s, victim, foulBy);
    const red = s.events.find((e) => e.type === 'redCard');
    if (red && red.reason === 'secondYellow') {
      found = true;
      assert.ok(s.events.some((e) => e.type === 'yellowCard'));
    }
  }
  assert.ok(found);
});

test('barreira (Regra 13): falta perto do gol cria barreira de ≥3 defensores a 9,15 m, sobre a linha bola→gol', () => {
  const { s, victim, foulBy } = setup(6, { x: 80, y: 30 }, 0);
  resolveFoul(s, victim, foulBy);
  const fk = s.ball.freeKick!;
  assert.equal(fk.side, 'home');
  assert.ok(fk.wall && fk.wall.length >= 3 && fk.wall.length <= 5);
  assert.equal(s.ball.carrierId, undefined);
  assert.deepEqual(s.ball.vel, { x: 0, y: 0 }); // bola parada até a cobrança
  for (const id of fk.wall!) {
    const p = s.players.find((q) => q.playerId === id)!;
    assert.equal(p.side, 'away');
    assert.ok(!p.isGoalkeeper);
  }
});

test('barreira: tiro livre longe do gol não tem barreira, mas adversários seguem a ≥ 9,15 m', () => {
  const { s, victim, foulBy } = setup(7, { x: 40, y: 30 }, 0);
  const near = s.players.find((p) => p.side === 'away' && !p.isGoalkeeper && p.playerId !== foulBy.playerId)!;
  near.pos = { x: 43, y: 30 };
  resolveFoul(s, victim, foulBy);
  assert.equal(s.ball.freeKick!.wall, undefined);
  for (const p of s.players) if (p.side === 'away' && !p.isGoalkeeper) assert.ok(Math.hypot(p.pos.x - s.ball.pos.x, p.pos.y - s.ball.pos.y) >= FOUL_PARAMS.wallDistance - 1e-6);
});

test('barreira: durante o passo da simulação adversários nunca entram em 9,15 m e atacantes ficam a ≥ 1 m da barreira', () => {
  let { s, victim, foulBy } = setup(8, { x: 80, y: 30 }, 0);
  resolveFoul(s, victim, foulBy);
  const spot = { ...s.ball.pos };
  for (let i = 0; i < 20 && s.ball.freeKick; i++) {
    s = step(s, 0.25);
    const fk = s.ball.freeKick;
    if (!fk) break;
    for (const p of s.players) {
      if (p.side !== fk.side && !p.isGoalkeeper) assert.ok(Math.hypot(p.pos.x - spot.x, p.pos.y - spot.y) >= FOUL_PARAMS.wallDistance - 1e-6, 'adversário dentro de 9,15 m');
      if (p.side === fk.side)
        for (const id of (fk.wall ?? []) as string[]) {
          const w: { pos: { x: number; y: number } } | undefined = s.players.find((q) => q.playerId === id);
          if (w) assert.ok(Math.hypot(p.pos.x - w.pos.x, p.pos.y - w.pos.y) >= FOUL_PARAMS.wallAttackerGap - 1e-6, 'atacante a menos de 1 m da barreira');
        }
    }
  }
});

test('geometria da barreira: slots a 9,15 m (+0,1) da bola na linha para o centro do gol; tamanho cresce quanto mais perto', () => {
  const ball = { x: 85, y: 20 };
  const slots = wallSlots(ball, { x: PITCH_LENGTH, y: PITCH_WIDTH / 2 }, 4);
  assert.equal(slots.length, 4);
  for (const sl of slots) assert.ok(Math.hypot(sl.x - ball.x, sl.y - ball.y) >= FOUL_PARAMS.wallDistance);
  assert.ok(wallSizeFor(18) > wallSizeFor(30));
  assert.ok(wallSizeFor(32) >= 3);
});

test('enforceFreeKickDistances empurra adversário que está dentro de 9,15 m para fora', () => {
  const { s, victim, foulBy } = setup(9, { x: 40, y: 30 }, 0);
  resolveFoul(s, victim, foulBy);
  const opp = s.players.find((p) => p.side === 'away' && !p.isGoalkeeper)!;
  opp.pos = { x: s.ball.pos.x + 2, y: s.ball.pos.y };
  enforceFreeKickDistances(s);
  assert.ok(Math.hypot(opp.pos.x - s.ball.pos.x, opp.pos.y - s.ball.pos.y) >= FOUL_PARAMS.wallDistance - 1e-6);
});

test('calibração (2 jogos completos): faltas ~23, vermelhos diretos raros, todo cartão com motivo, determinístico', () => {
  let fouls = 0, yellows = 0, direct = 0, games = 0;
  for (const seed of [31, 32]) {
    let s = createMatch(H!, A!, { seed, autoPlay: true });
    while (!s.finished) s = step(s, 1);
    games++;
    fouls += s.stats!.home.fouls + s.stats!.away.fouls;
    yellows += s.stats!.home.yellowCards + s.stats!.away.yellowCards;
    for (const e of s.events) {
      if (e.type === 'yellowCard' || e.type === 'redCard') assert.ok(e.reason, `${e.type} sem motivo`);
      if (e.type === 'redCard' && e.reason !== 'secondYellow') direct++;
    }
    assert.equal(s.stats!.home.redCards + s.stats!.away.redCards, s.events.filter((e) => e.type === 'redCard').length);
  }
  assert.ok(fouls / games >= 10 && fouls / games <= 45, `faltas ${fouls / games}`);
  assert.ok(yellows / games <= 9, `amarelos ${yellows / games}`);
  assert.ok(direct <= 2, `vermelhos diretos ${direct}`);
});

test('tiro livre (28/12, Ricardo): bola parada ~3 s com a barreira visível; só depois o time da vítima cobra', () => {
  let { s, victim, foulBy } = setup(9, { x: 80, y: 30 }, 0);
  resolveFoul(s, victim, foulBy);
  const t0 = s.timeSeconds;
  const spot = { ...s.ball.pos };
  assert.equal(s.ball.freeKick!.readyAt, t0 + FOUL_PARAMS.freeKickWaitSeconds);
  const wall = [...s.ball.freeKick!.wall!];
  while (s.timeSeconds < t0 + 2.8) {
    s = step(s, 0.1);
    assert.ok(s.ball.freeKick, 'o tiro livre não pode sumir antes de 3 s');
    assert.equal(s.ball.carrierId, undefined);
    assert.deepEqual(s.ball.pos, spot);
    assert.deepEqual(s.ball.freeKick!.wall, wall);
  }
  let cobrou = false;
  for (let i = 0; i < 150 && !cobrou; i++) {
    s = step(s, 0.1);
    if (!s.ball.freeKick) cobrou = true;
  }
  assert.ok(cobrou, 'depois da espera alguém do time da vítima cobra');
});
