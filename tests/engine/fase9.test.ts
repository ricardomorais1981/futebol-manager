/** Fase 9 (24/12/2026): faltas, cartões, pênaltis e acréscimos. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoClubs, createMatch, step, substitute, resolveFoul, periodEndOf, FOUL_PARAMS, foulChance, inDefendedBox } from '../../src/game-engine/index';
import { PITCH_LENGTH, PITCH_WIDTH, type MatchState } from '../../src/game-engine/types';

const [H, A] = createDemoClubs();

function fieldMatch(seed: number): MatchState {
  return step(createMatch(H!, A!, { seed, autoPlay: true }), 5);
}
/** casa ataca para +x no 1º tempo: portador da casa, falta de um visitante */
function setup(seed: number, victimPos: { x: number; y: number }) {
  const s = structuredClone(fieldMatch(seed));
  const victim = s.players.find((p) => p.side === 'home' && !p.isGoalkeeper)!;
  const foulBy = s.players.find((p) => p.side === 'away' && !p.isGoalkeeper)!;
  victim.pos = { ...victimPos };
  return { s: Object.assign(s, { roster: fieldMatch(seed).roster }), victim, foulBy };
}

test('falta fora da área: tiro livre para quem sofreu; estatística e evento', () => {
  const { s, victim, foulBy } = setup(1, { x: 60, y: 30 });
  resolveFoul(s, victim, foulBy);
  assert.equal(s.stats!.away.fouls, 1);
  assert.ok(s.events.some((e) => e.type === 'foul' && e.side === 'away'));
  assert.equal(s.ball.freeKick?.side, 'home');
  assert.equal(s.ball.carrierId, undefined);
});

test('falta na área = pênalti (cobrado na hora): gol (placar + saída do adversário) ou goleiro fica com a bola', () => {
  let goals = 0, kept = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { s, victim, foulBy } = setup(seed, { x: PITCH_LENGTH - 8, y: PITCH_WIDTH / 2 });
    s.rngState = seed * 7919;
    resolveFoul(s, victim, foulBy);
    assert.ok(s.events.some((e) => e.type === 'penalty' && e.side === 'home'));
    assert.equal(s.stats!.home.shots, 1);
    if (s.score.home === 1) {
      goals++;
      assert.equal(s.kickoffPending, 'away');
      assert.ok(s.events.some((e) => e.type === 'goal'));
    } else {
      kept++;
      const gk = s.players.find((p) => p.side === 'away' && p.isGoalkeeper)!;
      assert.equal(s.ball.carrierId, gk.playerId);
    }
  }
  assert.ok(goals / 40 > 0.55 && goals / 40 < 0.95, `conversão de pênalti ${goals / 40}`);
  assert.ok(kept > 0);
});

test('dois amarelos = expulsão: o jogador sai de campo e não volta', () => {
  let found = false;
  for (let seed = 1; seed <= 300 && !found; seed++) {
    const { s, victim, foulBy } = setup(3, { x: 60, y: 30 });
    s.cards = { [foulBy.playerId]: { yellow: 1, red: false } };
    s.rngState = seed * 104729;
    resolveFoul(s, victim, foulBy);
    if (s.cards[foulBy.playerId]!.red) {
      found = true;
      assert.equal(s.players.filter((p) => p.side === 'away').length, 10);
      assert.ok(s.sentOff!.includes(foulBy.playerId));
      assert.ok(s.events.some((e) => e.type === 'redCard'));
      assert.equal(s.stats!.away.redCards, 1);
      assert.equal(s.stats!.away.yellowCards, 1);
      const s2 = step(s, 20); // o jogo segue com 10
      assert.equal(s2.players.filter((p) => p.side === 'away').length, 10);
    }
  }
  assert.ok(found);
});

test('um amarelo não expulsa', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const { s, victim, foulBy } = setup(3, { x: 60, y: 30 });
    s.rngState = seed * 104729;
    resolveFoul(s, victim, foulBy);
    assert.equal(s.players.length, 22);
  }
});

test('chance de falta: mais com Intensidade e Agressividade; bem menor na própria área', () => {
  assert.ok(foulChance(50, 5) > foulChance(50, 0));
  assert.ok(foulChance(50, 0) > foulChance(50, -5));
  assert.ok(foulChance(90, 0) > foulChance(10, 0));
  assert.ok(foulChance(50, 0, true) < foulChance(50, 0) * 0.2);
  assert.ok(inDefendedBox({ x: PITCH_LENGTH - 5, y: 34 }, 1));
  assert.ok(!inDefendedBox({ x: PITCH_LENGTH - 25, y: 34 }, 1));
  assert.ok(inDefendedBox({ x: 5, y: 34 }, -1));
  assert.ok(FOUL_PARAMS.yellowShare > 0.1 && FOUL_PARAMS.yellowShare < 0.25);
});

test('jogo completo: faltas na ordem da meta (~25), amarelos ≤ faltas, estatística = eventos, determinístico', () => {
  const run = () => {
    let s = createMatch(H!, A!, { seed: 21, autoPlay: true });
    while (!s.finished) s = step(s, 1);
    return s;
  };
  const s = run();
  const f = s.stats!.home.fouls + s.stats!.away.fouls;
  assert.ok(f >= 8 && f <= 60, `faltas ${f}`);
  assert.ok(s.stats!.home.yellowCards + s.stats!.away.yellowCards <= f);
  assert.equal(s.events.filter((e) => e.type === 'foul').length, f);
  const r = run();
  assert.deepEqual(r.score, s.score);
  assert.equal(r.events.length, s.events.length);
});

test('acréscimos: 1 min no 1º tempo e 3 min no 2º; +30 s por substituição; stoppage:false desliga', () => {
  const m = createMatch(H!, A!, { seed: 2, halfLengthSeconds: 2700 });
  assert.equal(periodEndOf(m), 2700 + 60);
  let s = step(m, 2700 + 59);
  assert.equal(s.period, 1);
  s = step(s, 2);
  assert.equal(s.period, 2);
  assert.equal(periodEndOf(s), 2760 + 2700 + 180);
  const bench = H!.squad.find((p) => !s.homeSetup.slotsWithBall.includes(p.id))!;
  const out = s.homeSetup.slotsWithBall[5]!;
  const s2 = substitute(s, 'home', out, bench);
  assert.equal(periodEndOf(s2), periodEndOf(s) + 30);
  const off = createMatch(H!, A!, { seed: 2, stoppage: false });
  assert.equal(periodEndOf(off), 2700);
});

// ---- respostas de 24/12 (itens 1, 20, 21, 24, 26) ----
import { targetFor, choosePressers, DECISION_PARAMS, BALL_PARAMS, MOVEMENT_PARAMS } from '../../src/game-engine/index';
import { BLOCK_FOLLOW } from '../../src/game-engine/match';

test('1: o bloco acompanha a bola (jogador de linha desliza em direção à bola; goleiro não)', () => {
  assert.ok(BLOCK_FOLLOW.enabled && BLOCK_FOLLOW.lengthShare > 0 && BLOCK_FOLLOW.widthShare > 0);
  const s0 = createMatch(H!, A!, { seed: 4, autoPlay: true });
  const s1 = structuredClone(s0);
  s1.ball.pos = { x: 90, y: 60 };
  const field = s0.players.find((p) => p.side === 'home' && !p.isGoalkeeper)!;
  const gk = s0.players.find((p) => p.side === 'home' && p.isGoalkeeper)!;
  const a = targetFor(s0, field), b = targetFor(s1, field);
  assert.ok(b.x > a.x + 5 && b.y > a.y + 2, `${a.x},${a.y} → ${b.x},${b.y}`);
  assert.deepEqual(targetFor(s1, gk), targetFor(s0, gk));
});

test('21: passe curto — bom passador erra bem menos (parâmetros de passe mal batido)', () => {
  assert.ok(BALL_PARAMS.shortPassMishitMax >= 3 * BALL_PARAMS.shortPassMishitMin);
});

test('24: peso da Velocidade máxima reduzido', () => {
  assert.ok(MOVEMENT_PARAMS.topSpeedMax / MOVEMENT_PARAMS.topSpeedMin < 9.5 / 5.5);
});

test('20: com espaço o portador segue conduzindo (hold máximo) mesmo com Tomada de decisão alta; pressionado decide no tempo do atributo', async () => {
  const { carrierDecision } = await import('../../src/game-engine/decisions');
  const mk = (pressed: boolean) => {
    let s = createMatch(H!, A!, { seed: 6, autoPlay: true });
    s = step(s, 3);
    const c = structuredClone(s);
    const carrier = c.players.find((p) => p.side === 'home' && !p.isGoalkeeper)!;
    c.roster = structuredClone(c.roster);
    c.roster[carrier.playerId]!.attributes.mental.decisionMaking = 100;
    carrier.pos = { x: 40, y: 34 };
    c.ball = { pos: { ...carrier.pos }, vel: { x: 0, y: 0 }, z: 0, carrierId: carrier.playerId, carrierSince: c.timeSeconds, lastTouchSide: 'home' };
    c.possession = 'home';
    for (const p of c.players) if (p.side === 'away') p.pos = pressed && p.playerId === c.players.find((q) => q.side === 'away' && !q.isGoalkeeper)!.playerId ? { x: 41.5, y: 34 } : { x: 80, y: 10 };
    carrierDecision(c, carrier);
    return c.ball.nextDecisionAt! - c.timeSeconds;
  };
  assert.ok(mk(false) > DECISION_PARAMS.holdSecondsMax * 0.5, `livre ${mk(false)}`);
  assert.ok(mk(true) < mk(false), `pressionado ${mk(true)} < livre ${mk(false)}`);
});

test('26: logo após perder a bola, mais jogadores pressionam; passada a janela, volta ao normal', () => {
  const s0 = step(createMatch(H!, A!, { seed: 8, autoPlay: true }), 3);
  const s = structuredClone(s0);
  const carrier = s.players.find((p) => p.side === 'home' && !p.isGoalkeeper)!;
  carrier.pos = { x: 50, y: 34 };
  s.ball.pos = { ...carrier.pos };
  for (const p of s.players) if (p.side === 'away' && !p.isGoalkeeper) p.pos = { x: 51 + Math.random() * 0, y: 34 };
  const base = choosePressers(s, carrier).length;
  s.lostBall = { side: 'away', t: s.timeSeconds - 0.5 };
  const after = choosePressers(s, carrier).length;
  s.lostBall = { side: 'away', t: s.timeSeconds - 60 };
  const later = choosePressers(s, carrier).length;
  assert.ok(after >= base && after <= base + 3);
  assert.equal(later, base);
});
