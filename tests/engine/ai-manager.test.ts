import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_MANAGER_PARAMS,
  aiChooseSubstitutions,
  aiManagerInit,
  aiManagerReview,
  aiPlanScore,
  aiTacticReaction,
  aiTeamSetup,
  createDemoClubs,
  createMatch,
  defaultCollectiveInstructions,
  simulateAiVsAi,
  step,
  validateCollectiveInstructions,
} from '../../src/game-engine/index';

function setupMatch(seed = 7) {
  const [h, a] = createDemoClubs(2026);
  const s = createMatch(h, a, { seed, autoPlay: true, homeSetup: aiTeamSetup(h), awaySetup: aiTeamSetup(a) });
  return { h, a, s };
}

test('Fase 8 (IA em jogo): parâmetros PROVISÓRIOS nomeados e sem ação antes da 1ª revisão', () => {
  assert.equal(AI_MANAGER_PARAMS.firstReviewSeconds, 900);
  const { h, s } = setupMatch();
  const mem = aiManagerInit(s, 'home');
  const r = aiManagerReview(step(s, 300), 'home', h, mem);
  assert.equal(r.actions.length, 0);
  assert.equal(r.memory, mem);
});

test('Fase 8 (IA em jogo): perdendo → postura ofensiva, evento tacticChange, instruções válidas e limitadas', () => {
  const { h, s } = setupMatch();
  let st = step(s, 1000);
  st = { ...st, score: { home: 0, away: 1 } };
  let mem = aiManagerInit(st, 'home');
  assert.equal(aiTacticReaction(st, 'home', mem), 'losing');
  const before = structuredClone(st.homeSetup.instructions ?? defaultCollectiveInstructions());
  const r = aiManagerReview(st, 'home', h, mem);
  assert.ok(r.actions.some((a) => a.kind === 'tactic' && a.reason === 'losing'));
  const ins = r.state.homeSetup.instructions!;
  assert.deepEqual(validateCollectiveInstructions(ins), []);
  assert.ok(ins.withBall.attackVerticality > before.withBall.attackVerticality);
  assert.ok(ins.withBall.attackDepth > before.withBall.attackDepth);
  assert.equal(ins.withoutBall.blockHeight, before.withoutBall.blockHeight); // calibração 20/12: bloco alto fora da postura ofensiva
  assert.ok(r.state.events.some((e) => e.type === 'tacticChange' && e.side === 'home'));
  assert.ok(r.memory.nextReviewT > st.timeSeconds);
  // não altera o estado de entrada (puro) nem o adversário
  assert.equal(st.homeSetup.instructions, s.homeSetup.instructions);
  assert.deepEqual(r.state.awaySetup, st.awaySetup);
  // revisões repetidas não passam de maxShift
  let cur = r.state;
  mem = r.memory;
  for (let i = 0; i < 10; i++) {
    cur = { ...cur, timeSeconds: cur.timeSeconds + 300 };
    const rr = aiManagerReview(cur, 'home', h, mem);
    cur = rr.state;
    mem = rr.memory;
  }
  const fin = cur.homeSetup.instructions!;
  for (const k of Object.keys(fin.withBall) as Array<keyof typeof fin.withBall>) assert.ok(Math.abs(fin.withBall[k] - mem.initial.withBall[k]) <= AI_MANAGER_PARAMS.maxShift);
  for (const k of Object.keys(fin.withoutBall) as Array<keyof typeof fin.withoutBall>) assert.ok(Math.abs(fin.withoutBall[k] - mem.initial.withoutBall[k]) <= AI_MANAGER_PARAMS.maxShift);
});

test('Fase 8 (IA em jogo): ganhando → manter a posse (01/01: antes não mudava nada); plano falhando (empate, pouca posse) → reativa', () => {
  const { s } = setupMatch();
  let st = step(s, 1000);
  const mem = aiManagerInit(st, 'home');
  st = { ...st, score: { home: 1, away: 0 } };
  assert.equal(aiTacticReaction(st, 'home', mem), 'protectingLead');
  // empate, janela longa, adversário com toda a posse e todos os chutes
  const stats = structuredClone(st.stats!);
  stats.away.possessionSeconds += 500;
  stats.away.shots += 6;
  st = { ...st, score: { home: 0, away: 0 }, timeSeconds: 1500, stats };
  const plan = aiPlanScore(st, 'home', mem);
  assert.ok(plan.score < AI_MANAGER_PARAMS.planFailScore && plan.windowSeconds >= AI_MANAGER_PARAMS.minWindowSeconds);
  assert.equal(aiTacticReaction(st, 'home', mem), 'planFailingLowPossession');
  // janela curta: não julga
  assert.equal(aiTacticReaction({ ...st, timeSeconds: 100 }, 'home', mem), null);
});

test('Fase 8 (IA em jogo): trocas por cansaço respeitam limites, goleiro e quem saiu não volta', () => {
  const { h, s } = setupMatch();
  let st = step(s, 1000);
  st = { ...st, players: st.players.map((p) => (p.side === 'home' ? { ...p, energy: 20 } : p)) };
  const pairs = aiChooseSubstitutions(st, 'home', h, false, 2);
  assert.equal(pairs.length, 2);
  const gk = st.homeSetup.slotsWithBall[0]!;
  for (const [out, inP] of pairs) {
    assert.notEqual(out, gk);
    assert.ok(!st.players.some((p) => p.playerId === inP.id));
  }
  let mem = aiManagerInit(st, 'home');
  mem = { ...mem, nextReviewT: 0 };
  let cur = st;
  for (let i = 0; i < 6; i++) {
    cur = { ...cur, timeSeconds: 1000 + i * 300, players: cur.players.map((p) => (p.side === 'home' ? { ...p, energy: 20 } : p)) };
    const r = aiManagerReview(cur, 'home', h, { ...mem, nextReviewT: 0 });
    cur = r.state;
    mem = r.memory;
  }
  assert.ok(cur.substitutions!.home <= AI_MANAGER_PARAMS.maxSubs);
  assert.ok(mem.stops <= AI_MANAGER_PARAMS.maxStops);
  assert.ok(cur.substitutions!.home > 0);
  assert.equal(new Set(cur.substitutedOut).size, cur.substitutedOut!.length);
});

test('Fase 8 (IA em jogo): determinística e IA × IA de 90 min roda; ações dentro dos limites', () => {
  const [h, a] = createDemoClubs(2026);
  const r1 = simulateAiVsAi(h, a, 11, { dt: 10 });
  const r2 = simulateAiVsAi(h, a, 11, { dt: 10 });
  assert.deepEqual(r1.state.score, r2.state.score);
  assert.deepEqual(r1.home.log, r2.home.log);
  assert.ok(r1.state.finished);
  for (const m of [r1.home, r1.away]) {
    assert.ok(m.subs <= AI_MANAGER_PARAMS.maxSubs && m.stops <= AI_MANAGER_PARAMS.maxStops);
  }
  assert.ok(r1.state.substitutions!.home <= 5 && r1.state.substitutions!.away <= 5);
});

test('Fase 8 (IA em jogo, 06/12): quem acabou de entrar não sai de novo antes de minOnPitchSeconds', () => {
  const { h, s } = setupMatch();
  let st = step(s, 1000);
  st = { ...st, players: st.players.map((p) => (p.side === 'home' ? { ...p, energy: 20 } : p)) };
  const todos = aiChooseSubstitutions(st, 'home', h, false, 10);
  assert.ok(todos.length >= 2);
  const recem: Record<string, number> = {};
  for (const p of st.players) recem[p.playerId] = st.timeSeconds - 60; // todos "entraram" há 1 min
  assert.equal(aiChooseSubstitutions(st, 'home', h, false, 10, recem).length, 0);
  const antigo: Record<string, number> = {};
  for (const p of st.players) antigo[p.playerId] = st.timeSeconds - AI_MANAGER_PARAMS.minOnPitchSeconds;
  assert.equal(aiChooseSubstitutions(st, 'home', h, false, 10, antigo).length, todos.length);
  // pela revisão: o instante da entrada fica na memória
  const r = aiManagerReview(st, 'home', h, { ...aiManagerInit(st, 'home'), nextReviewT: 0 });
  assert.ok(r.actions.some((a) => a.kind === 'substitution'));
  assert.equal(Object.keys(r.memory.enteredAt ?? {}).length, r.actions.filter((a) => a.kind === 'substitution').length);
});

test('Fase 8 (IA em jogo, 06/12): tempos de revisão acompanham a duração da partida (tempos curtos)', () => {
  const [h, a] = createDemoClubs(2026);
  const curto = createMatch(h, a, { seed: 3, autoPlay: true, halfLengthSeconds: 450, homeSetup: aiTeamSetup(h), awaySetup: aiTeamSetup(a) });
  const m = aiManagerInit(curto, 'away');
  // 1ª revisão = 15 min de 90 = 1/6 do jogo (150 s numa partida de 2 x 450 s)
  assert.equal(m.nextReviewT, AI_MANAGER_PARAMS.firstReviewSeconds * (900 / 5400));
  const normal = createMatch(h, a, { seed: 3, autoPlay: true, homeSetup: aiTeamSetup(h), awaySetup: aiTeamSetup(a) });
  assert.equal(aiManagerInit(normal, 'away').nextReviewT, AI_MANAGER_PARAMS.firstReviewSeconds);
  // perdendo no tempo curto: reage na 1ª revisão, sem esperar 15 min absolutos
  const antes = step(curto, 151);
  assert.ok(antes.timeSeconds >= m.nextReviewT, `t=${antes.timeSeconds} rev=${m.nextReviewT}`);
  const perdendo = { ...antes, score: { home: 3, away: 0 } };
  const r = aiManagerReview(perdendo, 'away', a, m);
  assert.ok(r.actions.some((x) => x.kind === 'tactic'));
});
