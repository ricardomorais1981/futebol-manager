import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDemoClubs, createMatch, step, giveBall, aiTeamSetup, shootsWithWeakFoot, tryCross, crossRunTarget, carrierDecision,
  instructionLoadOf, instructionEnergyFactor, instructionErrorFactor, INSTRUCTION_COST_PARAMS, updateEnergy, MOVEMENT_PARAMS,
  CROSS_PARAMS, type MatchState, type PlayerMatchState,
} from '../../src/game-engine/index';

function novoJogo(seed = 5): MatchState {
  const [a, b] = createDemoClubs();
  return createMatch(a!, b!, { seed, autoPlay: true, homeSetup: aiTeamSetup(a!), awaySetup: aiTeamSetup(b!) });
}
function home(s: MatchState, i: number): PlayerMatchState {
  return s.players.filter((p) => p.side === 'home' && !p.isGoalkeeper)[i]!;
}
function afastaTodos(s: MatchState, exceto: PlayerMatchState[]): void {
  s.players.forEach((p, i) => {
    if (!exceto.includes(p)) p.pos = { x: 5 + (i % 11) * 3, y: p.side === 'home' ? 3 : 65 };
  });
}

// ---------------------------------------------------------------- pé fraco (resp. 26/12)
test('pé fraco: destro conduzindo para a esquerda do time, sem espaço, chuta de canhota; com espaço ou para a direita, de destro', () => {
  let s = novoJogo();
  const c = home(s, 4);
  s = giveBall(s, c.playerId);
  const car = s.players.find((p) => p.playerId === c.playerId)!;
  afastaTodos(s, [car]);
  s.roster[car.playerId]!.dominantFoot = 'right';
  car.pos = { x: 80, y: 34 };
  const opp = s.players.find((p) => p.side === 'away' && !p.isGoalkeeper)!;
  opp.pos = { x: 82, y: 34 }; // 2 m: sem espaço
  // time da casa ataca +x no 1º tempo: a esquerda dele é y crescente
  car.vel = { x: 3, y: 5 };
  assert.equal(shootsWithWeakFoot(s, car), true, 'para a esquerda, sem espaço');
  car.vel = { x: 3, y: -5 };
  assert.equal(shootsWithWeakFoot(s, car), false, 'para a direita: pé dominante');
  car.vel = { x: 6, y: 0.5 };
  assert.equal(shootsWithWeakFoot(s, car), false, 'em frente: ângulo pequeno');
  car.vel = { x: 3, y: 5 };
  opp.pos = { x: 95, y: 60 };
  assert.equal(shootsWithWeakFoot(s, car), false, 'com espaço ajusta o corpo');
  // canhoto: o contrário
  opp.pos = { x: 82, y: 34 };
  s.roster[car.playerId]!.dominantFoot = 'left';
  assert.equal(shootsWithWeakFoot(s, car), false);
  car.vel = { x: 3, y: -5 };
  assert.equal(shootsWithWeakFoot(s, car), true, 'canhoto conduzindo para a direita chuta de destro');
  s.roster[car.playerId]!.dominantFoot = 'both';
  assert.equal(shootsWithWeakFoot(s, car), false, 'ambidestro nunca');
});

// ---------------------------------------------------------------- 22 custo das instruções
test('22: carga de instruções cresce com instruções no extremo; custo em cansaço e erro; sem instrução, nenhum', () => {
  const s = novoJogo();
  const id = home(s, 3).playerId;
  assert.equal(instructionLoadOf(s, 'home', id), 0);
  s.homeSetup.individualInstructions = { [id]: { withBall: { shotFrequency: 10, crossBall: 5 }, withoutBall: { pressCarrier: 10, anticipate: 5 } } };
  assert.ok(Math.abs(instructionLoadOf(s, 'home', id) - (1 + 0 + 1 + 0.5)) < 1e-9);
  assert.equal(instructionEnergyFactor(0), 1);
  assert.ok(instructionEnergyFactor(2.5) > 1 && instructionErrorFactor(2.5) > 1);
  assert.ok(INSTRUCTION_COST_PARAMS.energyPerLoad > 0);
  // sem limite: 20 instruções no máximo continuam valendo (só custam mais)
  const muitas = Object.fromEntries(['pressCarrier', 'trackOpponent', 'dropToDefend', 'anticipate', 'tackleToWin'].map((k) => [k, 10]));
  s.homeSetup.individualInstructions = { [id]: { withoutBall: muitas } };
  assert.equal(instructionLoadOf(s, 'home', id), 5);
});

test('22: o fator de gasto de energia aumenta o desgaste de quem corre', () => {
  const pl = createDemoClubs()[0].squad[5]!;
  const mk = (): PlayerMatchState => ({ playerId: 'x', side: 'home', shirtNumber: 1, isGoalkeeper: false, slotLabel: '', pos: { x: 50, y: 34 }, vel: { x: 7, y: 0 }, target: { x: 50, y: 34 }, energy: 80, reactionTimer: 0 });
  const a = mk();
  const b = mk();
  updateEnergy(a, pl, 10);
  updateEnergy(b, pl, 10, false, instructionEnergyFactor(5));
  assert.ok(b.energy < a.energy);
});

// ---------------------------------------------------------------- energia suavizada
test('energia: o gasto diminui com a energia baixa (ninguém chega a 0 correndo o tempo todo tão cedo)', () => {
  const pl = createDemoClubs()[0].squad[5]!;
  const mk = (e: number): PlayerMatchState => ({ playerId: 'x', side: 'home', shirtNumber: 1, isGoalkeeper: false, slotLabel: '', pos: { x: 50, y: 34 }, vel: { x: 9, y: 0 }, target: { x: 50, y: 34 }, energy: e, reactionTimer: 0 });
  const cheio = mk(100);
  const baixo = mk(20);
  updateEnergy(cheio, pl, 10);
  updateEnergy(baixo, pl, 10);
  assert.ok(100 - cheio.energy > 20 - baixo.energy);
  assert.ok(MOVEMENT_PARAMS.drainTaperFloor > 0 && MOVEMENT_PARAMS.drainTaperFloor < 1);
});

// ---------------------------------------------------------------- 23 instrução 46
test('23: com Progressão da defesa alta e sem pressão, o defensor conduz alguns metros antes de passar', () => {
  let s = novoJogo();
  const c = home(s, 0); // zagueiro/lateral da casa
  s = giveBall(s, c.playerId);
  const car = s.players.find((p) => p.playerId === c.playerId)!;
  afastaTodos(s, [car]);
  car.pos = { x: 20, y: 34 };
  s.ball.pos = { ...car.pos };
  s.homeSetup.individualInstructions = { [car.playerId]: { withBall: { ballCarrying: 10 } } };
  s.ball.nextDecisionAt = 0;
  s.ball.carrierSince = s.timeSeconds;
  s.ball.carrierFrom = { ...car.pos };
  const r = carrierDecision(s, car);
  assert.equal(r, undefined);
  assert.equal(s.ball.carrierId, car.playerId, 'ainda com a bola');
  assert.ok(s.ball.nextDecisionAt! > s.timeSeconds, 'adiou a decisão para continuar conduzindo');
});

// ---------------------------------------------------------------- cruzamentos e cabeceios
test('cruzamento: corridas para a área só quando o portador está na ala ofensiva; goleiro e portador não mudam', () => {
  let s = novoJogo();
  const c = home(s, 6);
  s = giveBall(s, c.playerId);
  const car = s.players.find((p) => p.playerId === c.playerId)!;
  afastaTodos(s, [car]);
  car.pos = { x: 95, y: 6 };
  const mates = s.players.filter((p) => p.side === 'home' && !p.isGoalkeeper && p !== car);
  mates.forEach((m, i) => (m.pos = { x: 40 + i * 4, y: 30 }));
  const alvo = { x: 10, y: 10 };
  const corredores = mates.filter((m) => crossRunTarget(s, m, alvo).x !== alvo.x || crossRunTarget(s, m, alvo).y !== alvo.y);
  assert.equal(corredores.length, CROSS_PARAMS.runners);
  for (const m of corredores) assert.ok(crossRunTarget(s, m, alvo).x > 105 - 20);
  assert.deepEqual(crossRunTarget(s, car, alvo), alvo);
  car.pos = { x: 95, y: 34 }; // central: sem corrida
  assert.deepEqual(crossRunTarget(s, mates[0]!, alvo), alvo);
});

test('cruzamento: com instrução 71 no máximo o portador da ala cruza; conta cruzamento e há cabeceio/corte', () => {
  let cruzou = 0;
  let cabecou = 0;
  let cortou = 0;
  let voaram = 0;
  for (let seed = 1; seed <= 40; seed++) {
    let s = novoJogo(seed);
    const c = home(s, 6);
    s = giveBall(s, c.playerId);
    const car = s.players.find((p) => p.playerId === c.playerId)!;
    afastaTodos(s, [car]);
    car.pos = { x: 95, y: 6 };
    s.ball.pos = { ...car.pos };
    s.homeSetup.individualInstructions = { [car.playerId]: { withBall: { crossBall: 10 } } };
    const mates = s.players.filter((p) => p.side === 'home' && !p.isGoalkeeper && p !== car);
    mates.slice(0, 2).forEach((m, i) => (m.pos = { x: 96, y: 30 + i * 8 }));
    const opps = s.players.filter((p) => p.side === 'away' && !p.isGoalkeeper);
    opps.forEach((o, i) => (o.pos = { x: 97, y: 28 + i * 2 }));
    s.rngState = seed * 7919;
    if (tryCross(s, car)) {
      cruzou++;
      assert.equal(s.stats!.home.crosses, 1);
      assert.ok(s.events.some((e) => e.type === 'cross' && /Cruzamento:/.test(e.text)));
      // 28/12: a bola voa (z > 0) até a área; o duelo aéreo vem na chegada
      let voou = false;
      for (let i = 0; i < 60 && (s.ball.flight || i === 0); i++) {
        s = step(s, 0.1);
        if (s.ball.z > 1) voou = true;
      }
      const st = s.stats!.home;
      if ((st.headers ?? 0) > 0) cabecou++;
      if (s.events.some((e) => /Cortou o cruzamento/.test(e.text))) cortou++;
      if (voou) voaram++;
    }
  }
  assert.ok(voaram >= 20, `bola voou (z>1) em ${voaram}/${cruzou}`);
  assert.ok(cruzou >= 30, `cruzou ${cruzou}/40`);
  assert.ok(cabecou > 0 && cortou > 0, `cabeceios ${cabecou}, cortes ${cortou}`);
});

test('cruzamento: sem a instrução e com o neutro, a frequência é menor que com a coletiva 31 no máximo (efeito da 31)', () => {
  const conta = (nivel: number): number => {
    let n = 0;
    for (let seed = 1; seed <= 60; seed++) {
      let s = novoJogo(seed);
      const c = home(s, 6);
      s = giveBall(s, c.playerId);
      const car = s.players.find((p) => p.playerId === c.playerId)!;
      afastaTodos(s, [car]);
      car.pos = { x: 95, y: 6 };
      s.homeSetup.instructions = { ...(s.homeSetup.instructions ?? { withBall: {}, withoutBall: {} }) } as never;
      (s.homeSetup.instructions as never as { withBall: Record<string, number> }).withBall = { crossFrequency: nivel };
      s.players.filter((p) => p.side === 'home' && !p.isGoalkeeper && p !== car).slice(0, 2).forEach((m, i) => (m.pos = { x: 96, y: 30 + i * 8 }));
      s.rngState = seed * 104729;
      if (tryCross(s, car)) n++;
    }
    return n;
  };
  assert.ok(conta(10) > conta(0));
});

test('partida completa com cruzamentos: termina, sem NaN, e há cruzamentos', () => {
  let cruz = 0;
  for (const seed of [11, 12]) {
    let s = novoJogo(seed);
    while (!s.finished) s = step(s, 0.5);
    assert.ok(Number.isFinite(s.score.home + s.score.away));
    for (const p of s.players) assert.ok(Number.isFinite(p.energy) && p.energy >= 0 && p.energy <= 100);
    cruz += (s.stats!.home.crosses ?? 0) + (s.stats!.away.crosses ?? 0);
  }
  assert.ok(cruz > 0);
});
