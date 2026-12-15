import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT,
  SHOT_TRAJECTORY_PARAMS,
  createDemoClubs,
  createMatch,
  giveBall,
  individualShiftX,
  shotBlocker,
} from '../../src/game-engine';
import { carrierDecision, choosePressers, dribblingLevelOf, individualOffBallTarget, looseBallChasers, passReadSecondsOf, tryTackle } from '../../src/game-engine/decisions';

// Sessão 10/12: instruções individuais óbvias pelo nome (74, 90, 91, 97). Números PROVISÓRIOS
// em DESCRIBED_INSTRUCTION_PARAMS; intensidade 0 (ou desativada) = nada muda.

const [home, away] = createDemoClubs(2026);

function cena() {
  let s = createMatch(home, away, { seed: 7, autoPlay: false });
  const carrier = s.players[9]!;
  s = giveBall(s, carrier.playerId);
  for (const [i, p] of s.players.entries()) { p.pos = { x: p.side === 'home' ? 2 : 100, y: 2 + (i % 11) }; p.vel = { x: 0, y: 0 }; }
  const c = s.players.find((p) => p.playerId === carrier.playerId)!;
  c.pos = { x: 30, y: 34 };
  s.ball.pos = { ...c.pos };
  const foe = s.players.find((p) => p.side !== c.side && !p.isGoalkeeper)!;
  return { s, c, foe };
}

test('74 jogar de primeira: decide mais rápido depois de dominar; 0 não muda nada', () => {
  const espera = (nivel: number | undefined) => {
    const { s, c } = cena();
    if (nivel !== undefined) s.homeSetup.individualInstructions = { [c.playerId]: { withBall: { oneTouchPlay: nivel } } };
    s.ball.nextDecisionAt = undefined;
    carrierDecision(s, c);
    return s.ball.nextDecisionAt! - s.timeSeconds;
  };
  const base = espera(undefined);
  assert.ok(base > 0);
  assert.equal(espera(0), base);
  assert.ok(espera(10) < base * 0.6);
  assert.ok(espera(10) > 0);
});

test('90 dar combate: mais desarmes (mais tentativas) contra o portador; 0 não muda nada', () => {
  const contar = (nivel: number | undefined) => {
    let n = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const { s, c, foe } = cena();
      foe.pos = { x: c.pos.x + 1, y: c.pos.y };
      s.rngState = seed * 104729;
      if (nivel !== undefined) s.awaySetup.individualInstructions = { [foe.playerId]: { withoutBall: { tackleToWin: nivel } } };
      for (let i = 0; i < 4; i++) if (tryTackle(s, c, foe, 0.5)) { n++; break; }
    }
    return n;
  };
  const base = contar(undefined);
  assert.ok(base > 30);
  assert.equal(contar(0), base);
  assert.ok(contar(10) > base);
});

test('91 fechar linhas de passe: lê o passe adversário mais cedo e parte para cortar; 0 não muda nada', () => {
  const vaiCortar = (nivel: number | undefined) => {
    const { s, c, foe } = cena();
    const mate = s.players.find((p) => p.side === c.side && p.playerId !== c.playerId && !p.isGoalkeeper)!;
    mate.pos = { x: 50, y: 34 };
    foe.pos = { x: 40, y: 38 };
    if (nivel !== undefined) s.awaySetup.individualInstructions = { [foe.playerId]: { withoutBall: { closePassingLanes: nivel } } };
    const leitura = passReadSecondsOf(s.roster[foe.playerId]!);
    s.timeSeconds = 10;
    s.ball = { pos: { x: 33, y: 34 }, vel: { x: 12, y: 0 }, z: 0, passerId: c.playerId, intendedReceiverId: mate.playerId, passTime: 10 - leitura * 0.75 };
    return looseBallChasers(s).has(foe.playerId);
  };
  assert.equal(vaiCortar(undefined), false);
  assert.equal(vaiCortar(0), false);
  assert.equal(vaiCortar(10), true);
});

test('97 bloquear finalizações: alcança a linha do chute de mais longe; sem fator nada muda', () => {
  const m = SHOT_TRAJECTORY_PARAMS.blockMargin;
  const from = { x: 80, y: 34 };
  const to = { x: 105, y: 34 };
  const d = { pos: { x: 92, y: 34 + m + 0.3 }, nivel: 10 };
  assert.equal(shotBlocker(from, to, [d]), undefined);
  assert.equal(shotBlocker(from, to, [d], () => 1), undefined);
  assert.equal(shotBlocker(from, to, [d], (q) => 1 + 0.04 * q.nivel), d);
  assert.equal(shotBlocker(from, to, [{ ...d, nivel: 0 }], (q) => 1 + 0.04 * q.nivel), undefined);
});

test('74, 90, 91 e 97 estão na lista de instruções com efeito', () => {
  for (const k of ['oneTouchPlay', 'tackleToWin', 'closePassingLanes', 'blockShots'] as const) {
    assert.ok(INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT.includes(k), k);
  }
  assert.equal(INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT.length, 27);
});

// Sessão 11/12: 89, 92 e 68 (números PROVISÓRIOS; intensidade 0 ou desativada = nada muda).

test('89 antecipar a jogada: ao perder a bola reage mais rápido à transição; 0 não muda nada', () => {
  const reacao = (nivel: number | undefined) => {
    const { s, c, foe } = cena();
    const def = s.players.find((p) => p.side === c.side && p.playerId !== c.playerId && !p.isGoalkeeper)!;
    if (nivel !== undefined) s.homeSetup.individualInstructions = { [def.playerId]: { withoutBall: { anticipate: nivel } } };
    const t = giveBall(s, foe.playerId);
    return { def: t.players.find((p) => p.playerId === def.playerId)!.reactionTimer, foe: t.players.find((p) => p.playerId === foe.playerId)!.reactionTimer };
  };
  const base = reacao(undefined);
  assert.ok(base.def > 0);
  assert.deepEqual(reacao(0), base);
  const r10 = reacao(10);
  assert.ok(Math.abs(r10.def - base.def * 0.6) < 1e-9);
  assert.equal(r10.foe, base.foe);
});

test('89 só vale para quem fica sem a bola (quem ganha a posse não muda)', () => {
  const { s, c, foe } = cena();
  s.awaySetup.individualInstructions = { [foe.playerId]: { withoutBall: { anticipate: 10 } } };
  const semIns = giveBall(cena().s, foe.playerId).players.find((p) => p.playerId === foe.playerId)!.reactionTimer;
  const comIns = giveBall(s, foe.playerId).players.find((p) => p.playerId === foe.playerId)!.reactionTimer;
  assert.equal(comIns, semIns);
  assert.ok(c);
});

test('92 manter a posição: deixa outro companheiro pressionar/cortar o passe; 0 não muda nada', () => {
  const primeiro = (nivel: number | undefined) => {
    const { s, c, foe } = cena();
    const outro = s.players.find((p) => p.side === foe.side && !p.isGoalkeeper && p.playerId !== foe.playerId)!;
    foe.pos = { x: c.pos.x + 4, y: c.pos.y };
    outro.pos = { x: c.pos.x + 5, y: c.pos.y };
    if (nivel !== undefined) s.awaySetup.individualInstructions = { [foe.playerId]: { withoutBall: { holdPosition: nivel } } };
    return { pr: choosePressers(s, c)[0]!.id, foe: foe.playerId, outro: outro.playerId };
  };
  const b = primeiro(undefined);
  assert.equal(b.pr, b.foe);
  assert.equal(primeiro(0).pr, b.foe);
  assert.equal(primeiro(10).pr, b.outro);

  // alcance: sozinho a 12 m (alcance padrão 15 m), pressiona sem a instrução e não sai da posição com 10
  const pressiona = (nivel: number | undefined) => {
    const { s, c, foe } = cena();
    foe.pos = { x: c.pos.x + 12, y: c.pos.y };
    if (nivel !== undefined) s.awaySetup.individualInstructions = { [foe.playerId]: { withoutBall: { holdPosition: nivel } } };
    return choosePressers(s, c).some((p) => p.id === foe.playerId);
  };
  assert.equal(pressiona(undefined), true);
  assert.equal(pressiona(0), true);
  assert.equal(pressiona(10), false);

  const corta = (nivel: number | undefined) => {
    const { s, c, foe } = cena();
    const mate = s.players.find((p) => p.side === c.side && p.playerId !== c.playerId && !p.isGoalkeeper)!;
    const outro = s.players.find((p) => p.side === foe.side && !p.isGoalkeeper && p.playerId !== foe.playerId)!;
    mate.pos = { x: 50, y: 34 };
    foe.pos = { x: 40, y: 37 };
    outro.pos = { x: 40, y: 38.5 };
    if (nivel !== undefined) s.awaySetup.individualInstructions = { [foe.playerId]: { withoutBall: { holdPosition: nivel } } };
    s.timeSeconds = 10;
    s.ball = { pos: { x: 33, y: 34 }, vel: { x: 12, y: 0 }, z: 0, passerId: c.playerId, intendedReceiverId: mate.playerId, passTime: 5 };
    const m = looseBallChasers(s);
    return { foe: m.has(foe.playerId), outro: m.has(outro.playerId) };
  };
  assert.deepEqual(corta(undefined), { foe: true, outro: false });
  assert.deepEqual(corta(0), { foe: true, outro: false });
  assert.deepEqual(corta(10), { foe: false, outro: true });
});

test('68 dribles: só com adversário perto; com marcação passa menos (tenta a jogada individual); 0 não muda nada', () => {
  const { s, c, foe } = cena();
  s.homeSetup.individualInstructions = { [c.playerId]: { withBall: { dribbling: 10 } } };
  assert.equal(dribblingLevelOf(s, c), 0); // ninguém perto
  foe.pos = { x: c.pos.x + 2, y: c.pos.y };
  assert.equal(dribblingLevelOf(s, c), 10);

  const passes = (nivel: number | undefined) => {
    let n = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const { s, c, foe } = cena();
      foe.pos = { x: 32, y: 35 };
      const mates = s.players.filter((p) => p.side === c.side && p.playerId !== c.playerId && !p.isGoalkeeper);
      mates[0]!.pos = { x: 22, y: 20 };
      mates[1]!.pos = { x: 20, y: 48 };
      s.rngState = seed * 7919;
      if (nivel !== undefined) s.homeSetup.individualInstructions = { [c.playerId]: { withBall: { dribbling: nivel } } };
      s.ball.nextDecisionAt = s.timeSeconds;
      if (carrierDecision(s, c) !== undefined) n++;
    }
    return n;
  };
  const base = passes(undefined);
  assert.ok(base > 20, `base=${base}`);
  assert.equal(passes(0), base);
  assert.ok(passes(10) < base, `${passes(10)} vs ${base}`);
});

test('89, 92 e 68 estão na lista de instruções com efeito', () => {
  for (const k of ['anticipate', 'holdPosition', 'dribbling'] as const) assert.ok(INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT.includes(k), k);
});

// Sessão 12/12: 70, 80, 93 e 94 (números PROVISÓRIOS; intensidade 0 ou desativada = nada muda).

test('70 recuar na construção: com a bola no próprio campo, volta para perto dela; 0 não muda nada', () => {
  const { s, c } = cena(); // portador da casa em x=30
  const mate = s.players.find((p) => p.side === c.side && p.playerId !== c.playerId && !p.isGoalkeeper)!;
  const alvo = { x: 49, y: 20 };
  const com = (n: number) => {
    s.homeSetup.individualInstructions = { [mate.playerId]: { withBall: { dropToBuildUp: n } } };
    return individualOffBallTarget(s, mate, alvo);
  };
  assert.equal(individualOffBallTarget(s, mate, alvo), alvo);
  assert.deepEqual(com(0), alvo);
  assert.equal(com(4).x, 43);
  assert.equal(com(10).x, 38); // não passa de 8 m à frente da bola
  s.ball.pos = { x: 70, y: 34 };
  assert.deepEqual(com(10), alvo); // bola no campo adversário: não recua
});

test('80 aproximar-se da área: com a bola no campo adversário, avança até a área e fecha para o meio', () => {
  const { s, c } = cena();
  const mate = s.players.find((p) => p.side === c.side && p.playerId !== c.playerId && !p.isGoalkeeper)!;
  const alvo = { x: 80, y: 10 };
  s.homeSetup.individualInstructions = { [mate.playerId]: { withBall: { getIntoBox: 10 } } };
  assert.equal(individualOffBallTarget(s, mate, alvo), alvo); // bola no próprio campo
  s.ball.pos = { x: 70, y: 34 };
  assert.deepEqual(individualOffBallTarget(s, mate, alvo), { x: 88.5, y: 22 });
  s.homeSetup.individualInstructions = { [mate.playerId]: { withBall: { getIntoBox: 0 } } };
  assert.equal(individualOffBallTarget(s, mate, alvo), alvo);
});

test('93 cobrir o companheiro: vai para trás de quem pressiona; quem pressiona não muda', () => {
  const { s, c, foe } = cena(); // casa ataca para +x: a cobertura fica em x = 35
  const outro = s.players.find((p) => p.side === foe.side && !p.isGoalkeeper && p.playerId !== foe.playerId)!;
  outro.pos = { x: 45, y: 40 };
  s.ball.presserId = foe.playerId;
  s.ball.presserIds = [foe.playerId];
  const alvo = { x: 50, y: 50 };
  s.awaySetup.individualInstructions = { [outro.playerId]: { withoutBall: { coverTeammate: 10 } }, [foe.playerId]: { withoutBall: { coverTeammate: 10 } } };
  assert.deepEqual(individualOffBallTarget(s, outro, alvo), { x: 35, y: 34 });
  assert.equal(individualOffBallTarget(s, foe, alvo), alvo);
  s.ball.presserId = undefined;
  s.ball.presserIds = undefined;
  assert.equal(individualOffBallTarget(s, outro, alvo), alvo); // ninguém pressiona: nada a cobrir
});

test('94 afastar-se da linha defensiva: sem posse fica mais à frente; com posse não muda', () => {
  assert.equal(individualShiftX({ withoutBall: { leaveDefensiveLine: 10 } }, false), 8);
  assert.equal(individualShiftX({ withoutBall: { leaveDefensiveLine: 0 } }, false), 0);
  assert.equal(individualShiftX({ withoutBall: { leaveDefensiveLine: 10 } }, true), 0);
});

// Sessão 13/12: 66, 78, 82, 83 e 84 (números PROVISÓRIOS; intensidade 0 ou desativada = nada muda).

function companheiro() {
  const { s, c, foe } = cena(); // casa ataca para +x, portador em (30, 34)
  const mate = s.players.find((p) => p.side === c.side && p.playerId !== c.playerId && !p.isGoalkeeper)!;
  const com = (key: string, n: number, alvo: { x: number; y: number }) => {
    s.homeSetup.individualInstructions = { [mate.playerId]: { withBall: { [key]: n } } };
    return individualOffBallTarget(s, mate, alvo);
  };
  return { s, c, foe, mate, com };
}

test('66 aproximação para receber: vem na direção da bola sem colar nela', () => {
  const { com } = companheiro();
  const alvo = { x: 60, y: 34 };
  assert.equal(com('comeShortToReceive', 0, alvo), alvo);
  assert.deepEqual(com('comeShortToReceive', 5, alvo), { x: 54, y: 34 });
  assert.deepEqual(com('comeShortToReceive', 10, { x: 45, y: 34 }), { x: 40, y: 34 }); // para a 10 m
  const perto = { x: 35, y: 34 };
  assert.equal(com('comeShortToReceive', 10, perto), perto);
});

test('78 apoiar quem conduz: encosta ao lado do companheiro com a bola; sem portador não muda', () => {
  const { s, mate, com } = companheiro();
  mate.pos = { x: 40, y: 50 };
  const alvo = { x: 50, y: 60 };
  assert.equal(com('supportCarrier', 0, alvo), alvo);
  assert.deepEqual(com('supportCarrier', 10, alvo), { x: 27, y: 43 });
  s.ball.carrierId = undefined;
  assert.equal(com('supportCarrier', 10, alvo), alvo);
});

test('82 criar espaço: afasta-se do marcador próximo; marcador longe não muda', () => {
  const { foe, mate, com } = companheiro();
  mate.pos = { x: 60, y: 20 };
  const alvo = { x: 60, y: 20 };
  assert.equal(com('createSpace', 10, alvo), alvo);
  foe.pos = { x: 58, y: 20 };
  assert.equal(com('createSpace', 0, alvo), alvo);
  assert.deepEqual(com('createSpace', 10, alvo), { x: 66, y: 20 });
});

test('83 segundas bolas: na sobra vai também quem tem a instrução e está perto; em passe não', () => {
  const { s, c } = cena();
  s.ball.carrierId = undefined;
  s.ball.intendedReceiverId = undefined;
  s.ball.passerId = undefined;
  s.ball.vel = { x: 0, y: 0 };
  const casa = s.players.filter((p) => p.side === c.side && !p.isGoalkeeper);
  for (const p of casa) p.pos = { x: 33, y: 34 };
  const extra = casa[0]!;
  extra.pos = { x: 45, y: 34 }; // 15 m da bola: não é dos mais próximos
  assert.ok(!looseBallChasers(s).has(extra.playerId));
  const com = (n: number) => {
    s.homeSetup.individualInstructions = { [extra.playerId]: { withBall: { secondBalls: n } } };
    return looseBallChasers(s).has(extra.playerId);
  };
  assert.equal(com(0), false);
  assert.equal(com(5), false); // alcance de 10 m
  assert.equal(com(10), true);
  s.ball.intendedReceiverId = c.playerId;
  assert.equal(com(10), false);
});

test('84 opção em profundidade: avança até a linha do penúltimo adversário', () => {
  const { s, mate, com } = companheiro(); // adversários em x=100 (penúltimo também)
  const alvo = { x: 60, y: 20 };
  assert.equal(com('offerDepth', 0, alvo), alvo);
  assert.deepEqual(com('offerDepth', 10, alvo), { x: 75, y: 20 });
  for (const p of s.players) if (p.side !== mate.side && !p.isGoalkeeper) p.pos.x = 65;
  assert.deepEqual(com('offerDepth', 10, alvo), { x: 65, y: 20 });
  const alem = { x: 70, y: 20 };
  assert.equal(com('offerDepth', 10, alem), alem); // nunca puxa para trás
});

test('65 participação no ataque: quem está atrás sobe junto com a bola no campo adversário; 0 não muda nada', () => {
  const { s, com } = companheiro();
  const alvo = { x: 50, y: 20 };
  s.ball.pos = { x: 70, y: 34 };
  assert.equal(com('attackParticipation', 0, alvo), alvo);
  assert.deepEqual(com('attackParticipation', 4, alvo), { x: 58, y: 20 });
  assert.deepEqual(com('attackParticipation', 10, alvo), { x: 70, y: 20 }); // 2 m × 10 = 20 m, até 5 m à frente da bola (75)
  s.ball.pos = { x: 55, y: 34 };
  assert.deepEqual(com('attackParticipation', 10, alvo), { x: 60, y: 20 });
  const afrente = { x: 80, y: 20 };
  assert.equal(com('attackParticipation', 10, afrente), afrente); // quem já está à frente não volta
  s.ball.pos = { x: 40, y: 34 };
  assert.equal(com('attackParticipation', 10, alvo), alvo); // bola no próprio campo: sem efeito
  assert.ok(INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT.includes('attackParticipation'));
});

test('96 acompanhar a movimentação sem a bola: aproxima-se do adversário sem a bola mais perto; sem instrução nada muda', () => {
  const { s, c, foe } = cena();
  const mate = s.players.find((p) => p.side === foe.side && !p.isGoalkeeper && p.playerId !== foe.playerId)!;
  const alvo = { x: 50, y: 50 };
  const alvoOp = s.players.filter((p) => p.side === c.side && !p.isGoalkeeper && p.playerId !== c.playerId);
  alvoOp.forEach((p, i) => (p.pos = { x: 5, y: 5 + i }));
  alvoOp[0].pos = { x: 50, y: 40 }; // a 10 m do alvo
  s.ball.presserId = undefined;
  s.ball.presserIds = undefined;
  assert.equal(individualOffBallTarget(s, mate, alvo), alvo);
  s.awaySetup.individualInstructions = { [mate.playerId]: { withoutBall: { trackRunsOffBall: 10 } } };
  const r = individualOffBallTarget(s, mate, alvo);
  assert.ok(Math.abs(r.x - 50) < 1e-9 && Math.abs(r.y - 44) < 1e-9, JSON.stringify(r)); // 0,6 do caminho de 10 m
  alvoOp[0].pos = { x: 50, y: 20 }; // longe demais (30 m)
  assert.equal(individualOffBallTarget(s, mate, alvo), alvo);
  assert.ok(INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT.includes('trackRunsOffBall'));
});
