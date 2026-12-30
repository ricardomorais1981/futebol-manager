import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DECISION_PARAMS,
  PITCH_LENGTH,
  PITCH_WIDTH,
  createDemoClubs,
  createMatch,
  decisionHoldSecondsOf,
  evaluatePassOptions,
  giveBall,
  looseBallChasers,
  setAutoPlay,
  step,
  type MatchState,
  type Player,
} from '../../src/game-engine/index';
import { carrierDecision, tackleChance } from '../../src/game-engine/decisions';
import { passReadSecondsOf } from '../../src/game-engine/index';
import { CHANCE_COEFFS as _C, tryShot, shotInputsFor } from '../../src/game-engine/index';
import { choosePresser, thirdOf, withInstructions } from '../../src/game-engine/index';
import { CENTER_CIRCLE_RADIUS } from '../../src/game-engine/index';

function setup(seed = 1, autoPlay = true): MatchState {
  const [home, away] = createDemoClubs();
  return createMatch(home, away, { seed, autoPlay });
}
const out = (s: MatchState, side: 'home' | 'away') => s.players.filter((p) => p.side === side && !p.isGoalkeeper);
const withAttr = (p: Player, group: 'technical' | 'mental', key: string, v: number): Player =>
  ({ ...p, attributes: { ...p.attributes, [group]: { ...p.attributes[group], [key]: v } } }) as Player;

test('autoPlay desligado (padrão): comportamento antigo — ninguém passa nem busca a bola', () => {
  let s = setup(1, false);
  assert.equal(s.ball.carrierId, undefined);
  s = step(s, 60);
  assert.equal(s.events.filter((e) => e.type === 'pass' || e.type === 'tackle').length, 0);
  assert.equal(s.ball.chaserIds, undefined);
});

test('autoPlay: saída entrega a bola ao time da casa; a partida joga sozinha (passes, posse dos dois lados)', () => {
  let s = setup(3);
  assert.ok(s.ball.carrierId, 'há portador na saída');
  assert.equal(s.players.find((p) => p.playerId === s.ball.carrierId)!.side, 'home');
  assert.equal(s.possession, 'home');
  const seen = new Set<string>();
  for (let i = 0; i < 600; i++) {
    s = step(s, 1);
    if (s.possession) seen.add(s.possession);
    // invariante: havendo portador, a posse é do time dele
    if (s.ball.carrierId) assert.equal(s.players.find((p) => p.playerId === s.ball.carrierId)!.side, s.possession);
  }
  const passes = s.events.filter((e) => e.type === 'pass');
  assert.ok(passes.length >= 30, `passes em 10 min: ${passes.length}`);
  assert.ok(seen.has('home') && seen.has('away'), 'os dois times tiveram a posse');
  assert.ok(passes.every((e) => /^(Passe curto|Passe longo|Lançamento): /.test(e.text)));
});

test('autoPlay: determinístico com a mesma semente', () => {
  const run = () => {
    let s = setup(11);
    s = step(s, 300);
    return JSON.stringify({ b: s.ball, p: s.players, e: s.events.length, r: s.rngState });
  };
  assert.equal(run(), run());
});

test('autoPlay: 90 min sem NaN, bola no campo, energia 0–100, segundo tempo com saída do visitante, em tempo razoável', () => {
  const t0 = Date.now();
  let s = setup(5);
  let secondKick = false;
  while (!s.finished) {
    s = step(s, 1);
    if (!secondKick && s.period === 2) {
      secondKick = true;
      // logo após o intervalo: saída do visitante (ou a bola já mudou de dono neste mesmo segundo)
      assert.ok(s.events.some((e) => e.type === 'kickoff' && e.side === 'away'));
    }
    assert.ok(Number.isFinite(s.ball.pos.x) && Number.isFinite(s.ball.pos.y));
    assert.ok(s.ball.pos.x >= 0 && s.ball.pos.x <= PITCH_LENGTH && s.ball.pos.y >= 0 && s.ball.pos.y <= PITCH_WIDTH);
  }
  for (const p of s.players) {
    assert.ok(Number.isFinite(p.pos.x) && Number.isFinite(p.pos.y) && Number.isFinite(p.energy));
    assert.ok(p.energy >= 0 && p.energy <= 100);
  }
  const ms = Date.now() - t0;
  assert.ok(ms < 20000, `90 min levaram ${ms} ms`);
  assert.ok(s.events.filter((e) => e.type === 'pass').length > 300);
  assert.ok(s.events.filter((e) => e.type === 'tackle').length > 10);
});

test('Tomada de decisão: quem decide melhor segura a bola menos tempo', () => {
  const s = setup();
  const p = s.roster[out(s, 'home')[0]!.playerId]!;
  assert.ok(decisionHoldSecondsOf(withAttr(p, 'mental', 'decisionMaking', 100)) < decisionHoldSecondsOf(withAttr(p, 'mental', 'decisionMaking', 1)));
  assert.equal(decisionHoldSecondsOf(withAttr(p, 'mental', 'decisionMaking', 100)), DECISION_PARAMS.holdSecondsMin);
});

test('avaliação do passe: linha de passe bloqueada e companheiro marcado valem menos', () => {
  let s = setup(1, false);
  const [a, b, c] = out(s, 'home');
  s = structuredClone({ ...s, roster: {} }) as MatchState;
  s.roster = setup(1, false).roster;
  const pa = s.players.find((p) => p.playerId === a!.playerId)!;
  const pb = s.players.find((p) => p.playerId === b!.playerId)!;
  const pc = s.players.find((p) => p.playerId === c!.playerId)!;
  // afasta todos; monta a cena: portador em (40,34), B e C a 15 m (mesma progressão)
  for (const p of s.players) p.pos = { x: 5, y: p.side === 'home' ? 2 : 66 };
  pa.pos = { x: 40, y: 34 };
  pb.pos = { x: 50, y: 23 };
  pc.pos = { x: 50, y: 45 };
  s.ball = { pos: { ...pa.pos }, vel: { x: 0, y: 0 }, z: 0, carrierId: pa.playerId };
  const opp = s.players.find((p) => p.side === 'away' && !p.isGoalkeeper)!;
  opp.pos = { x: 45, y: 28.5 }; // no meio da linha de passe para B
  const sc = Object.fromEntries(evaluatePassOptions(s, pa).map((o) => [o.receiverId, o.score]));
  assert.ok(sc[pb.playerId]! < sc[pc.playerId]!, `bloqueado ${sc[pb.playerId]} < livre ${sc[pc.playerId]}`);
  // marcado de perto (fora da linha de passe) também vale menos que livre
  opp.pos = { x: 51.5, y: 21.5 };
  const sc2 = Object.fromEntries(evaluatePassOptions(s, pa).map((o) => [o.receiverId, o.score]));
  assert.ok(sc2[pb.playerId]! < sc2[pc.playerId]!);
});

test('Visão de jogo: quem vê melhor perde menos nota escolhendo o passe (menor "arrependimento" médio)', () => {
  const base = setup(1, false);
  const carrierId = out(base, 'home')[5]!.playerId; // meio-campista
  const rate = (vision: number) => {
    let regret = 0;
    const N = 300;
    for (let i = 0; i < N; i++) {
      const s = structuredClone({ ...giveBall(base, carrierId), roster: {} }) as MatchState;
      s.roster = { ...base.roster, [carrierId]: withAttr(base.roster[carrierId]!, 'technical', 'vision', vision) };
      s.rngState = 1000 + i * 7919;
      s.ball.carrierSince = -100; // segurando há muito tempo: passa para a melhor opção percebida
      s.ball.nextDecisionAt = 0;
      const carrier = s.players.find((p) => p.playerId === carrierId)!;
      const opts = evaluatePassOptions(s, carrier);
      const bestReal = Math.max(...opts.map((o) => o.score));
      const chosen = carrierDecision(s, carrier);
      assert.ok(chosen, 'passou (segurava a bola havia muito tempo)');
      regret += bestReal - opts.find((o) => o.receiverId === chosen)!.score;
    }
    return regret / N;
  };
  const low = rate(1);
  const high = rate(100);
  assert.ok(high < low * 0.5, `arrependimento visão 100: ${high.toFixed(3)} × visão 1: ${low.toFixed(3)}`);
});

test('bola livre: um jogador de linha por time vai buscar; o destinatário do passe é o do time dele', () => {
  let s = setup(1, false);
  s = { ...s, ball: { pos: { x: 52.5, y: 10 }, vel: { x: 0, y: 0 }, z: 0 } };
  const ch = looseBallChasers(s);
  assert.equal(ch.size, 2);
  const ids = [...ch.keys()].map((id) => s.players.find((p) => p.playerId === id)!);
  assert.deepEqual(ids.map((p) => p.side).sort(), ['away', 'home']);
  assert.ok(ids.every((p) => !p.isGoalkeeper));
  // o mais próximo do time da casa
  const nearestHome = out(s, 'home').reduce((a, b) => (Math.hypot(b.pos.x - 52.5, b.pos.y - 10) < Math.hypot(a.pos.x - 52.5, a.pos.y - 10) ? b : a));
  assert.ok(ch.has(nearestHome.playerId) || ids.some((p) => p.side === 'home'));
  const far = out(s, 'home').find((p) => p.playerId !== nearestHome.playerId)!;
  s = { ...s, ball: { ...s.ball, intendedReceiverId: far.playerId } };
  assert.ok(looseBallChasers(s).has(far.playerId));
  // com autoPlay ligado em jogo, alguém busca e domina a bola parada
  let t = setAutoPlay(s, true);
  assert.equal(t.autoPlay, true);
  t = { ...t, ball: { pos: { x: 52.5, y: 10 }, vel: { x: 0, y: 0 }, z: 0 } };
  t = step(t, 0.1);
  assert.equal(t.ball.chaserIds?.length, 2);
  t = step(t, 15);
  assert.ok(t.events.some((e) => e.type === 'reception'), 'alguém dominou a bola livre');
});

test('desarme: chance cresce com Desarme do defensor, cai com Drible do portador, fica nos limites', () => {
  const s = setup();
  const d = s.roster[out(s, 'away')[0]!.playerId]!;
  const c = s.roster[out(s, 'home')[0]!.playerId]!;
  const ch = (t: number, dr: number) => tackleChance(withAttr(d, 'technical', 'tackling', t), withAttr(c, 'technical', 'dribbling', dr));
  assert.ok(ch(90, 50) > ch(30, 50));
  assert.ok(ch(50, 90) < ch(50, 30));
  assert.ok(ch(100, 1) <= DECISION_PARAMS.tackleChanceMax && ch(1, 100) >= DECISION_PARAMS.tackleChanceMin);
});

test('pressão: o adversário pressiona o portador e pode desarmar (evento em PT, bola solta)', () => {
  let s = setup(2);
  let tackled = false;
  let pressed = false;
  for (let i = 0; i < 600 && !tackled; i++) {
    s = step(s, 0.5);
    if (s.ball.presserId) pressed = true;
    tackled = s.events.some((e) => e.type === 'tackle');
  }
  assert.ok(pressed, 'houve pressionador');
  assert.ok(tackled, 'houve desarme em até 5 min');
  assert.ok(s.events.find((e) => e.type === 'tackle')!.text.startsWith('Desarme: '));
});


test('Antecipação: quem antecipa melhor lê o passe adversário antes; antes disso não vai à bola', () => {
  const base = setup(1, false);
  const opp = out(base, 'away')[4]!;
  const p = base.roster[opp.playerId]!;
  assert.ok(passReadSecondsOf(withAttr(p, 'mental', 'anticipation', 100)) < passReadSecondsOf(withAttr(p, 'mental', 'anticipation', 1)));
  // passe da casa recém-saído: nenhum adversário é "buscador" antes do tempo de leitura
  const [a, b] = out(base, 'home');
  const s: MatchState = {
    ...base,
    timeSeconds: 10,
    ball: { pos: { ...a!.pos }, vel: { x: 5, y: 0 }, z: 0, intendedReceiverId: b!.playerId, passerId: a!.playerId, passTime: 10 },
  };
  const ch = looseBallChasers(s);
  assert.ok([...ch.keys()].every((id) => s.players.find((q) => q.playerId === id)!.side === 'home'));
  assert.ok(ch.has(b!.playerId));
  const later = looseBallChasers({ ...s, timeSeconds: 10 + DECISION_PARAMS.passReadSecondsMax + 0.01 });
  assert.equal(later.size, 2, 'depois da leitura, um adversário vai à bola');
});


test('Fase 7 (início): finalização perto do gol — gol muda o placar e há nova saída; defesa deixa a bola com o goleiro', () => {
  let goals = 0;
  let saves = 0;
  for (let seed = 1; seed <= 40; seed++) {
    let s = setup(seed, false);
    s = structuredClone({ ...s, roster: {} }) as MatchState;
    s.roster = setup(seed, false).roster;
    // Frequência 10 (limite 0): chuta sempre que tiver chance (garante o chute neste teste)
    s.homeSetup = withInstructions(s.homeSetup, { withBall: { shotFrequency: 10 } });
    const fw = out(s, 'home')[9]!;
    fw.pos = { x: 95, y: 34 }; // casa ataca para x = 105 no 1º tempo
    for (const p of s.players) if (p.side === 'away' && !p.isGoalkeeper) p.pos = { x: 60, y: p.pos.y };
    s.ball = { pos: { ...fw.pos }, vel: { x: 0, y: 0 }, z: 0, carrierId: fw.playerId };
    const inp = shotInputsFor(s, fw);
    assert.ok(Math.abs(inp.distance - 10) < 1e-9 && inp.pressure === 0);
    const r = tryShot(s, fw);
    assert.ok(r === 'goal' || r === 'saved' || r === 'wide' || r === 'blocked');
    assert.ok(s.events.some((e) => e.type === 'shot' && e.text.startsWith('Finalização: ')));
    if (r === 'goal') {
      goals++;
      assert.equal(s.score.home, 1);
    } else {
      saves++;
      // goleiro segura (ou, na defesa com rebote — Segurança, Fase 7 — a bola fica livre); bloqueio = bola livre
      if (s.ball.carrierId) assert.ok(s.players.find((p) => p.playerId === s.ball.carrierId)!.isGoalkeeper);
      else assert.ok(r === 'blocked' || s.ball.restart?.type === 'corner' || s.events.some((e) => e.type === 'save' && e.text.endsWith('(rebote)')));
    }
  }
  assert.ok(goals > 0 && saves > 0, `gols ${goals}, defesas ${saves}`);
  // longe demais: não chuta
  const s = setup(1, false);
  const fw = out(s, 'home')[9]!;
  const far: MatchState = { ...s, events: [...s.events], ball: { pos: { ...fw.pos }, vel: { x: 0, y: 0 }, z: 0, carrierId: fw.playerId } };
  assert.ok(shotInputsFor(far, fw).distance > 25);
  assert.equal(tryShot(far, fw), undefined);
  assert.equal(far.events.length, s.events.length);
  assert.ok(_C.distance < 0);
});

test('Fase 7 em jogo (autoPlay): 90 min com finalizações e placar coerente com os gols', () => {
  let s = setup(3);
  // Frequência 8 (mais chutes) — o padrão 5 é medido em xg-calibration/STATUS
  s.homeSetup = withInstructions(s.homeSetup, { withBall: { shotFrequency: 8 } });
  s.awaySetup = withInstructions(s.awaySetup, { withBall: { shotFrequency: 8 } });
  while (!s.finished) s = step(s, 1);
  const shots = s.events.filter((e) => e.type === 'shot').length;
  const goals = s.events.filter((e) => e.type === 'goal');
  assert.ok(shots > 0, `finalizações: ${shots}`);
  assert.equal(goals.filter((e) => e.side === 'home').length, s.score.home);
  assert.equal(goals.filter((e) => e.side === 'away').length, s.score.away);
  // goleiro com a bola não sai conduzindo para o ataque
  // (fim do 2º tempo: casa defende o gol de x = 105)
  for (const p of s.players) if (p.isGoalkeeper) assert.ok(p.side === 'away' ? p.pos.x < 105 / 2 : p.pos.x > 105 / 2, `${p.side} x=${p.pos.x}`);
});

test('resp. 01/12: Frequência 0 — mesmo sem nenhum chute o jogo não trava (o portador continua passando)', () => {
  let s = setup(1);
  s.homeSetup = withInstructions(s.homeSetup, { withBall: { shotFrequency: 0 } });
  s.awaySetup = withInstructions(s.awaySetup, { withBall: { shotFrequency: 0 } });
  while (!s.finished) s = step(s, 1);
  assert.equal(s.events.filter((e) => e.type === 'shot').length, 0);
  assert.ok(s.events.filter((e) => e.type === 'pass').length > 500);
  assert.ok((s.stats?.home.chancesCreated ?? 0) + (s.stats?.away.chancesCreated ?? 0) > 0);
});

/** estado de teste editável (roster compartilhado, resto copiado) */
function editable(s: MatchState): MatchState {
  const { roster, ...rest } = s;
  return { ...structuredClone(rest), roster };
}

test('instruções (PROVISÓRIO): Intensidade/Pressão alta pressiona de mais longe; baixa não', () => {
  const base = editable(setup(1, false));
  const carrier = out(base, 'home')[5]!;
  const run = (lvl: number) => {
    const s = editable(base);
    s.awaySetup = withInstructions(s.awaySetup, { withoutBall: { pressOnDefenders: lvl, midPressIntensity: lvl, defPressIntensity: lvl } });
    const c = s.players.find((p) => p.playerId === carrier.playerId)!;
    c.pos = { x: 52, y: 34 };
    for (const p of s.players) if (p.side === 'away' && !p.isGoalkeeper) p.pos = { x: 52 + 12, y: 34 + (p.shirtNumber % 5) * 6 - 12 };
    s.ball = { pos: { ...c.pos }, vel: { x: 0, y: 0 }, z: 0, carrierId: c.playerId };
    assert.equal(thirdOf(s, c), 1);
    return choosePresser(s, c);
  };
  assert.equal(run(0), undefined, 'pressão 0: não sai a 12 m');
  assert.ok(run(5), 'neutro (15 m): pressiona');
  assert.ok(run(10));
});

test('instruções (PROVISÓRIO): Verticalidade valoriza o passe para a frente; Circulação rápida decide antes', () => {
  const base = editable(setup(1, false));
  const c = out(base, 'home')[5]!;
  const mk = (ins: Parameters<typeof withInstructions>[1]) => {
    const s = editable(giveBall(base, c.playerId));
    s.homeSetup = withInstructions(s.homeSetup, ins);
    return s;
  };
  const fwdScore = (s: MatchState) => {
    const cc = s.players.find((p) => p.playerId === c.playerId)!;
    const opts = evaluatePassOptions(s, cc).map((o) => ({ o, dx: s.players.find((p) => p.playerId === o.receiverId)!.pos.x - cc.pos.x }));
    const fwd = opts.filter((x) => x.dx > 5);
    return fwd.reduce((acc, x) => acc + x.o.score, 0) / Math.max(1, fwd.length);
  };
  assert.ok(fwdScore(mk({ withBall: { attackVerticality: 10 } })) > fwdScore(mk({ withBall: { attackVerticality: 0 } })));
  const firstDecision = (lvl: number) => {
    const s = mk({ withBall: { attackCirculationSpeed: lvl, midCirculationSpeed: lvl, defCirculationSpeed: lvl } });
    const cc = s.players.find((p) => p.playerId === c.playerId)!;
    carrierDecision(s, cc);
    return s.ball.nextDecisionAt!;
  };
  assert.ok(firstDecision(10) < firstDecision(5) && firstDecision(5) < firstDecision(0));
});

test('instruções (PROVISÓRIO): Frequência de finalizações alta chuta de mais posições', () => {
  const count = (lvl: number) => {
    let n = 0;
    for (let x = 75; x <= 100; x += 2.5)
      for (let y = 14; y <= 54; y += 5) {
        const s = editable(setup(1, false));
        s.homeSetup = withInstructions(s.homeSetup, { withBall: { shotFrequency: lvl } });
        const fw = s.players.find((p) => p.side === 'home' && !p.isGoalkeeper)!;
        fw.pos = { x, y };
        for (const p of s.players) if (p.side === 'away' && !p.isGoalkeeper) p.pos = { x: 50, y: p.pos.y };
        s.ball = { pos: { x, y }, vel: { x: 0, y: 0 }, z: 0, carrierId: fw.playerId };
        if (tryShot(s, fw)) n++;
      }
    return n;
  };
  const lo = count(0), mid = count(5), hi = count(10);
  assert.ok(lo < mid && mid < hi, `posições com chute: ${lo} < ${mid} < ${hi}`);
});


test('saída de bola (autoPlay): adversários fora do círculo central e sem pressão até o primeiro passe', () => {
  let s = setup(9);
  assert.equal(s.ball.kickoff, true);
  const c = { x: 52.5, y: 34 };
  while (s.ball.kickoff && s.timeSeconds < 10) {
    for (const p of s.players) if (p.side === 'away') assert.ok(Math.hypot(p.pos.x - c.x, p.pos.y - c.y) >= CENTER_CIRCLE_RADIUS - 1e-9);
    assert.equal(s.ball.presserId, undefined);
    s = step(s, 0.1);
  }
  assert.ok(!s.ball.kickoff, 'a bola rolou (passe de saída) em até 10 s');
  assert.ok(s.events.some((e) => e.type === 'pass'));
});

test('30/12: Frequência 0 também zera o cabeceio na chegada do cruzamento; gols de cabeça <= cabeceios', () => {
  let s = setup(2);
  s.homeSetup = withInstructions(s.homeSetup, { withBall: { shotFrequency: 0 } });
  s.awaySetup = withInstructions(s.awaySetup, { withBall: { shotFrequency: 0 } });
  while (!s.finished) s = step(s, 1);
  assert.equal(s.events.filter((e) => e.type === 'shot').length, 0);
  let t = setup(4);
  while (!t.finished) t = step(t, 1);
  for (const k of ['home', 'away'] as const) assert.ok((t.stats![k].headerGoals ?? 0) <= (t.stats![k].headers ?? 0));
});
