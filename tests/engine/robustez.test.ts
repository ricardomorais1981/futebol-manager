/** Robustez (03/12 tarde): determinismo e extremos táticos — sem NaN, jogadores no campo, energia 0–100. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDemoClubs,
  createMatch,
  step,
  setCollectiveInstructions,
  defaultCollectiveInstructions,
  giveBall,
  choosePressers,
  PITCH_LENGTH,
  PITCH_WIDTH,
  type MatchState,
  type Side,
} from '../../src/game-engine/index';

function checkInvariants(s: MatchState, tag: string): void {
  for (const p of s.players) {
    for (const v of [p.pos.x, p.pos.y, p.vel.x, p.vel.y, p.energy]) assert.ok(Number.isFinite(v), `${tag}: valor não finito`);
    assert.ok(p.pos.x >= -1 && p.pos.x <= PITCH_LENGTH + 1 && p.pos.y >= -1 && p.pos.y <= PITCH_WIDTH + 1, `${tag}: jogador fora do campo ${p.playerId}`);
    assert.ok(p.energy >= 0 && p.energy <= 100, `${tag}: energia ${p.energy}`);
  }
  assert.ok(Number.isFinite(s.ball.pos.x) && Number.isFinite(s.ball.pos.y), `${tag}: bola não finita`);
}

test('determinismo: mesma semente e mesmos clubes → mesmo placar, eventos e estado final', () => {
  const run = () => {
    const [h, a] = createDemoClubs(2026);
    let s = createMatch(h, a, { seed: 7, autoPlay: true, halfLengthSeconds: 600 });
    while (!s.finished) s = step(s, 1);
    return s;
  };
  const a = run(), b = run();
  assert.deepEqual(a.score, b.score);
  assert.equal(a.events.length, b.events.length);
  assert.equal(a.rngState, b.rngState);
  assert.deepEqual(a.players.map((p) => p.pos), b.players.map((p) => p.pos));
});

for (const level of [0, 10]) {
  test(`extremos táticos (todas as instruções coletivas em ${level}) por ambos os times: sem NaN, no campo, energia 0–100`, () => {
    const [h, a] = createDemoClubs(2026);
    let s = createMatch(h, a, { seed: 11, autoPlay: true, halfLengthSeconds: 600 });
    const ins = defaultCollectiveInstructions();
    for (const k of Object.keys(ins.withBall) as (keyof typeof ins.withBall)[]) ins.withBall[k] = level;
    for (const k of Object.keys(ins.withoutBall) as (keyof typeof ins.withoutBall)[]) ins.withoutBall[k] = level;
    for (const side of ['home', 'away'] as Side[]) s = setCollectiveInstructions(s, side, ins);
    let n = 0;
    while (!s.finished) {
      s = step(s, 1);
      if (++n % 30 === 0) checkInvariants(s, `nível ${level} t=${s.timeSeconds}`);
    }
    checkInvariants(s, `nível ${level} final`);
    assert.ok(s.stats!.home.shots + s.stats!.away.shots >= 0);
  });
}

test('passos de tamanhos diferentes (0,25 s e 2 s) não quebram invariantes', () => {
  for (const dt of [0.25, 2]) {
    const [h, a] = createDemoClubs(2026);
    let s = createMatch(h, a, { seed: 5, autoPlay: true, halfLengthSeconds: 300 });
    let n = 0;
    while (!s.finished) {
      s = step(s, dt);
      if (++n % 100 === 0) checkInvariants(s, `dt ${dt}`);
    }
    checkInvariants(s, `dt ${dt} final`);
  }
});

test('o alvo do pressionador nunca sai do campo, mesmo com o portador junto à linha', () => {
  const [h, a] = createDemoClubs(1);
  let s = createMatch(h, a, { seed: 3, autoPlay: true });
  const carrier = s.players.find((p) => p.side === 'home' && !p.isGoalkeeper)!;
  s = giveBall(s, carrier.playerId);
  const c = s.players.find((p) => p.playerId === carrier.playerId)!;
  for (const corner of [{ x: PITCH_LENGTH, y: PITCH_WIDTH }, { x: PITCH_LENGTH, y: 0 }]) {
    c.pos = { ...corner };
    for (const p of s.players) if (p.side === 'away' && !p.isGoalkeeper) p.pos = { x: corner.x - 4, y: Math.abs(corner.y - 4) };
    const prs = choosePressers(s, c);
    assert.ok(prs.length > 0);
    for (const pr of prs) {
      assert.ok(pr.target.x >= 0 && pr.target.x <= PITCH_LENGTH && pr.target.y >= 0 && pr.target.y <= PITCH_WIDTH, JSON.stringify(pr.target));
    }
  }
});

test('jogo não trava: lateral/escanteio são cobrados e ninguém segura a bola por minutos', () => {
  const [h, a] = createDemoClubs(1);
  const zero = defaultCollectiveInstructions();
  for (const g of [zero.withBall, zero.withoutBall]) for (const k of Object.keys(g)) (g as Record<string, number>)[k] = 0;
  // casos que travavam antes (17/12): 901 = lateral/escanteio alternados no canto; 900 com tudo em 0 = portador sem opção de passe
  for (const [seed, instructions] of [[901, undefined], [900, zero]] as const) {
    let s = createMatch(h, a, { seed, autoPlay: true });
    if (instructions) s = setCollectiveInstructions(s, 'home', instructions);
    let restart = 0;
    let held = 0;
    let carrier: string | undefined;
    while (!s.finished) {
      s = step(s, 1);
      restart = s.ball.restart ? restart + 1 : 0;
      held = s.ball.carrierId && s.ball.carrierId === carrier ? held + 1 : 0;
      carrier = s.ball.carrierId;
      assert.ok(restart < 60, `semente ${seed}: bola parada há ${restart} s (t=${s.timeSeconds})`);
      assert.ok(held < 60, `semente ${seed}: ${carrier} com a bola há ${held} s (t=${s.timeSeconds})`);
    }
  }
});
