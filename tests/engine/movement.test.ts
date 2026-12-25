import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoTeamSetup, createDemoClubs, createMatch, maxSpeedOf, setPossession, step, targetFor, withFormationWithoutBall, type MatchState } from '../../src/game-engine/index';

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

function newMatch(seed = 1): MatchState {
  const [home, away] = createDemoClubs();
  return createMatch(home, away, { seed });
}

test('createMatch: 22 jogadores dentro do campo, cada time no seu lado, bola no centro', () => {
  const s = newMatch();
  assert.equal(s.players.length, 22);
  assert.equal(s.players.filter((p) => p.side === 'home').length, 11);
  for (const p of s.players) {
    assert.ok(p.pos.x >= 0 && p.pos.x <= 105 && p.pos.y >= 0 && p.pos.y <= 68);
    if (p.side === 'home') assert.ok(p.pos.x < 52.5); else assert.ok(p.pos.x > 52.5);
    assert.equal(p.energy, 100);
  }
  assert.deepEqual(s.ball.pos, { x: 52.5, y: 34 });
  assert.deepEqual(s.score, { home: 0, away: 0 });
});

test('step é puro e determinístico', () => {
  const a = newMatch(42);
  const snapshot = structuredClone(a);
  const b1 = step(setPossession(a, 'away'), 30);
  const b2 = step(setPossession(newMatch(42), 'away'), 30);
  assert.deepEqual(a, snapshot, 'step não altera o estado de entrada');
  assert.deepEqual(b1, b2);
  // passo único grande = vários passos pequenos (mesma subdivisão interna de 0,1 s)
  let c = setPossession(newMatch(42), 'away');
  for (let i = 0; i < 300; i++) c = step(c, 0.1);
  assert.ok(Math.abs(c.timeSeconds - 30) < 1e-6);
  for (let i = 0; i < 22; i++) assert.ok(dist(c.players[i]!.pos, b1.players[i]!.pos) < 1e-6);
});

test('transição de posse: jogadores reagem, correm e chegam às novas posições-alvo', () => {
  // casa com posse no 4-4-2, sem posse num 5-4-1: a mudança gera deslocamento real
  const [home, away] = createDemoClubs();
  const base = autoTeamSetup(home, '4-4-2');
  const homeSetup = withFormationWithoutBall(base, '5-4-1');
  let s = createMatch(home, away, { seed: 3, homeSetup });
  s = setPossession(s, 'away');
  const before = structuredClone(s.players);
  // durante o tempo de reação ainda não se mexem
  const early = step(s, 0.1);
  for (let i = 0; i < 11; i++) assert.ok(dist(early.players[i]!.pos, before[i]!.pos) < 1e-9);
  s = step(s, 20);
  let moved = 0;
  for (let i = 0; i < 11; i++) {
    const p = s.players[i]!;
    if (dist(before[i]!.pos, p.pos) > 1) moved++;
    assert.ok(dist(p.pos, targetFor(s, p)) < 0.5, `jogador ${p.shirtNumber} chegou ao alvo`);
  }
  const shouldMove = before.slice(0, 11).filter((b, i) => dist(b.pos, targetFor(s, s.players[i]!)) > 1).length;
  assert.ok(shouldMove >= 3, `a transição 4-4-2 → 5-4-1 exige deslocamentos (${shouldMove})`);
  assert.equal(moved, shouldMove);
});

test('velocidade nunca passa da máxima do atributo', () => {
  const [home, away] = createDemoClubs();
  let s = createMatch(home, away, { seed: 9 });
  // força um alvo distante para dois jogadores e compara
  const all = [...home.squad, ...away.squad];
  const byId = new Map(all.map((p) => [p.id, p]));
  s = setPossession(s, 'away'); // casa recua/reajusta
  let maxRatio = 0;
  for (let t = 0; t < 100; t++) {
    s = step(s, 0.1);
    for (const ps of s.players) {
      const v = Math.hypot(ps.vel.x, ps.vel.y);
      maxRatio = Math.max(maxRatio, v / maxSpeedOf(byId.get(ps.playerId)!, ps.energy));
    }
  }
  assert.ok(maxRatio <= 1.0001, `razão velocidade/máxima = ${maxRatio}`);
});

test('energia: parado fora do lance não gasta; correndo gasta; nunca sai de 0–100', () => {
  let s = newMatch(5);
  s = step(s, 600); // 10 min parados na posição (fora do lance → recupera, já está cheio)
  const idle = s.players.map((p) => p.energy);
  for (const e of idle) assert.equal(e, 100);
  for (const p of s.players) assert.equal(p.involved, false);
  // alterna a posse a cada 10 s com formações diferentes → corridas
  const [home, away] = createDemoClubs();
  const hs = withFormationWithoutBall(autoTeamSetup(home, '4-3-3'), '5-4-1');
  let r = createMatch(home, away, { seed: 5, homeSetup: hs });
  for (let i = 0; i < 60; i++) {
    r = setPossession(r, i % 2 ? 'home' : 'away');
    r = step(r, 10);
  }
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const runEnergy = avg(r.players.slice(0, 11).map((p) => p.energy));
  assert.ok(runEnergy < avg(idle.slice(0, 11)), `quem corre gasta mais (${runEnergy.toFixed(2)})`);
  for (const p of r.players) assert.ok(p.energy >= 0 && p.energy <= 100);
});

test('relógio: intervalo aos 45 min, troca de lado, fim aos 90 min', () => {
  let s = newMatch(1);
  s = step(s, 45 * 60 + 61); // 1º tempo + 1 min de acréscimo (24/12)
  assert.equal(s.period, 2);
  assert.ok(s.events.some((e) => e.type === 'halfTime'));
  const home = s.players.filter((p) => p.side === 'home');
  for (const p of home) assert.ok(p.pos.x > 52.5, 'casa defende o outro lado no 2º tempo');
  s = step(s, 50 * 60);
  assert.equal(s.finished, true);
  assert.equal(s.timeSeconds, 90 * 60 + 60 + 180); // acréscimos: 1 min no 1º tempo e 3 min no 2º (sem gols/trocas)
  assert.ok(s.events.some((e) => e.type === 'fullTime'));
});

test('atributos: maior Velocidade máxima/Aceleração chega antes ao mesmo alvo; Velocidade de reação reduz atraso', async () => {
  const { movePlayer, reactionTimeOf } = await import('../../src/game-engine/movement');
  const base = createDemoClubs()[0].squad[5]!;
  const slow = structuredClone(base);
  const fast = structuredClone(base);
  slow.attributes.physical.topSpeed = 30; slow.attributes.physical.acceleration = 30;
  fast.attributes.physical.topSpeed = 90; fast.attributes.physical.acceleration = 90;
  const timeToArrive = (p: typeof base) => {
    const ps = { playerId: p.id, side: 'home' as const, shirtNumber: 1, isGoalkeeper: false, slotLabel: '', pos: { x: 10, y: 34 }, vel: { x: 0, y: 0 }, target: { x: 50, y: 34 }, energy: 100, reactionTimer: 0 };
    let t = 0;
    while (Math.hypot(ps.target.x - ps.pos.x, ps.target.y - ps.pos.y) > 0.5 && t < 60) { movePlayer(ps, p, 0.05); t += 0.05; }
    return t;
  };
  const tf = timeToArrive(fast);
  const ts = timeToArrive(slow);
  assert.ok(tf < ts, `rápido ${tf.toFixed(2)} s < lento ${ts.toFixed(2)} s`);
  assert.ok(tf > 4 && ts < 12, '40 m entre 4 e 12 s (plausível)');
  const r1 = structuredClone(base); r1.attributes.physical.reactionSpeed = 90;
  const r2 = structuredClone(base); r2.attributes.physical.reactionSpeed = 20;
  assert.ok(reactionTimeOf(r1) < reactionTimeOf(r2));
});

test('Mudança de direção e antropometria (2.4) influenciam o deslocamento', async () => {
  const { movePlayer, turnAccelFactor, maxSpeedOf: vmax, accelerationOf } = await import('../../src/game-engine/movement');
  const base = createDemoClubs()[0].squad[6]!;
  const agile = structuredClone(base); agile.attributes.physical.changeOfDirection = 95;
  const stiff = structuredClone(base); stiff.attributes.physical.changeOfDirection = 10;
  assert.ok(turnAccelFactor(agile, -1) > turnAccelFactor(stiff, -1));
  assert.equal(turnAccelFactor(stiff, 1), 1); // seguir reto não perde aceleração
  // correndo a 7 m/s para +x, alvo atrás: quem tem boa Mudança de direção inverte mais rápido
  const reverseTime = (p: typeof base) => {
    const ps = { playerId: p.id, side: 'home' as const, shirtNumber: 1, isGoalkeeper: false, slotLabel: '', pos: { x: 50, y: 34 }, vel: { x: 7, y: 0 }, target: { x: 30, y: 34 }, energy: 100, reactionTimer: 0 };
    let t = 0;
    while (ps.vel.x > 0 && t < 10) { movePlayer(ps, p, 0.05); t += 0.05; }
    return t;
  };
  assert.ok(reverseTime(agile) < reverseTime(stiff));
  const lean = structuredClone(base); lean.anthropometrics.bodyFatPercent = 8;
  const fat = structuredClone(base); fat.anthropometrics.bodyFatPercent = 18;
  assert.ok(vmax(lean, 100) > vmax(fat, 100));
  const heavy = structuredClone(base); heavy.anthropometrics.weightKg = base.anthropometrics.weightKg + 20;
  assert.ok(accelerationOf(heavy) < accelerationOf(base));
});

test('estado expõe goleiro e rótulo da posição vigente', () => {
  const [home, away] = createDemoClubs();
  let s = createMatch(home, away, { seed: 2, homeSetup: withFormationWithoutBall(autoTeamSetup(home, '4-3-3'), '5-4-1') });
  assert.equal(s.players.filter((p) => p.isGoalkeeper).length, 2);
  assert.equal(s.players.find((p) => p.isGoalkeeper && p.side === 'home')!.slotLabel, 'GOL');
  const before = s.players.slice(0, 11).map((p) => p.slotLabel).join();
  s = step(setPossession(s, 'away'), 5);
  assert.notEqual(s.players.slice(0, 11).map((p) => p.slotLabel).join(), before);
});
