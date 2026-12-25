/** Respostas do Ricardo de 30/11/2026 aplicadas no motor (itens 2, 3, 5, 7, 9/B/C, 10). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDemoClubs,
  createMatch,
  step,
  autoTeamSetup,
  validateTeamSetup,
  withInstructions,
  shotDecisionValue,
  typicalXg,
  shotDecisionThreshold,
  maxPressersForLevel,
  choosePressers,
  tackleFatigueFactor,
  looseBallChasers,
  looseBallChasersOf,
  halfTimeRecoveryOf,
  SUITABILITY_PARAMS,
  DECISION_PARAMS,
  type MatchState,
  type Player,
} from '../../src/game-engine/index';

const editable = (s: MatchState): MatchState => ({ ...structuredClone({ ...s, roster: {}, events: [] }), roster: s.roster, events: [...s.events] });

test('resp. 3: Adequação à Função com pesos técnico 20% / físico 40% / mental 40%', () => {
  assert.equal(SUITABILITY_PARAMS.technicalWeight, 0.2);
  assert.equal(SUITABILITY_PARAMS.physicalWeight, 0.4);
  assert.equal(SUITABILITY_PARAMS.mentalWeight, 0.4);
});

test('resp. 9/B/C: valor da decisão = média(Finalização|Longa distância, Compostura, Disciplina tática, energia) × P_op; limite pela Frequência', () => {
  const [club] = createDemoClubs();
  const p = club.squad[5]!;
  const mk = (fin: number, ls: number): Player =>
    ({ ...p, attributes: { ...p.attributes, technical: { ...p.attributes.technical, finishing: fin, longShots: ls }, mental: { ...p.attributes.mental, composure: 60, tacticalDiscipline: 40 } } }) as Player;
  // resp. 01/12 (b): fator = min(1, xG ÷ xG típico da distância) → xG = metade do típico dá 0,5
  const half = (d: number) => 50 * typicalXg(d);
  // perto (≤ longShotDistance): usa Finalização
  const near = shotDecisionValue(mk(80, 20), 100, DECISION_PARAMS.longShotDistance - 1, half(DECISION_PARAMS.longShotDistance - 1));
  assert.ok(Math.abs(near - ((0.8 + 0.6 + 0.4 + 1) / 4) * 0.5) < 1e-9);
  // longe: usa Chute de longa distância
  const far = shotDecisionValue(mk(80, 20), 50, DECISION_PARAMS.longShotDistance + 1, half(DECISION_PARAMS.longShotDistance + 1));
  assert.ok(Math.abs(far - ((0.2 + 0.6 + 0.4 + 0.5) / 4) * 0.5) < 1e-9);
  // fôlego: menos energia → menor valor
  assert.ok(shotDecisionValue(mk(80, 20), 20, DECISION_PARAMS.longShotDistance - 1, half(DECISION_PARAMS.longShotDistance - 1)) < near);
  // limite: 5 → 0,5; 10 → 0; 0 → 1; 7 → 0,3
  assert.equal(shotDecisionThreshold(5), 0.5);
  assert.equal(shotDecisionThreshold(10), 0);
  assert.equal(shotDecisionThreshold(0), 1);
  assert.ok(Math.abs(shotDecisionThreshold(7) - 0.3) < 1e-9);
});

test('resp. 5: nº de pressionadores pela Intensidade da pressão (0→0, 1–3→1, 4–7→2, 8–10→3), sempre os mais próximos', () => {
  assert.deepEqual([0, 1, 3, 4, 7, 8, 10].map(maxPressersForLevel), [0, 1, 1, 2, 2, 3, 3]);
  const [h, a] = createDemoClubs();
  for (const [lvl, n] of [[0, 0], [2, 1], [5, 2], [9, 3]] as const) {
    const as = withInstructions(autoTeamSetup(a), { withoutBall: { pressOnDefenders: lvl, midPressIntensity: lvl, defPressIntensity: lvl } });
    const s = editable(createMatch(h, a, { seed: 1, awaySetup: as }));
    const carrier = s.players.find((p) => p.side === 'home' && !p.isGoalkeeper)!;
    carrier.pos = { x: 52, y: 34 };
    const opp = s.players.filter((p) => p.side === 'away' && !p.isGoalkeeper);
    opp.forEach((p, i) => (p.pos = { x: 54 + i * 0.5, y: 34 + (i % 2 ? 1 : -1) * (1 + i * 0.3) }));
    const prs = choosePressers(s, carrier);
    assert.equal(prs.length, n, `nível ${lvl}`);
    // os mais próximos
    const sorted = [...opp].sort((x, y) => Math.hypot(x.pos.x - 52, x.pos.y - 34) - Math.hypot(y.pos.x - 52, y.pos.y - 34));
    if (n) assert.equal(prs[0]!.id, sorted[0]!.playerId);
  }
});

test('resp. 7: cansado continua pressionando (sem corte de 35), mas desarma pior', () => {
  const [h, a] = createDemoClubs();
  const s = editable(createMatch(h, a, { seed: 1 }));
  const carrier = s.players.find((p) => p.side === 'home' && !p.isGoalkeeper)!;
  carrier.pos = { x: 52, y: 34 };
  const opp = s.players.filter((p) => p.side === 'away' && !p.isGoalkeeper);
  opp.forEach((p, i) => (p.pos = { x: 70 + i, y: 10 + i * 4 }));
  opp[0]!.pos = { x: 55, y: 34 };
  opp[0]!.energy = 5;
  assert.equal(choosePressers(s, carrier)[0]?.id, opp[0]!.playerId);
  assert.ok(tackleFatigueFactor(5) < tackleFatigueFactor(50) && tackleFatigueFactor(50) < tackleFatigueFactor(100));
  assert.equal(tackleFatigueFactor(100), 1);
});

test('resp. 5: instrução "Bola livre" (1–10, padrão 1) — os N mais próximos de cada time vão à bola; validação', () => {
  const [h, a] = createDemoClubs();
  const hs = autoTeamSetup(h);
  assert.equal(looseBallChasersOf(hs), 1);
  assert.deepEqual(validateTeamSetup(h, { ...hs, looseBallChasers: 3 }), []);
  assert.ok(validateTeamSetup(h, { ...hs, looseBallChasers: 0 }).length > 0);
  assert.ok(validateTeamSetup(h, { ...hs, looseBallChasers: 2.5 }).length > 0);
  const s = editable(createMatch(h, a, { seed: 1, autoPlay: true, homeSetup: { ...hs, looseBallChasers: 3 } }));
  s.ball = { pos: { x: 50, y: 30 }, vel: { x: 0, y: 0 }, z: 0 };
  const ch = looseBallChasers(s);
  const bySide = (side: string) => [...ch.keys()].filter((id) => s.players.find((p) => p.playerId === id)!.side === side).length;
  assert.equal(bySide('home'), 3);
  assert.equal(bySide('away'), 1);
});

test('resp. 5: recuperação no intervalo de 10 a 30 pontos conforme Capacidade de recuperação', () => {
  const [h, a] = createDemoClubs();
  const p = h.squad[0]!;
  const withRec = (v: number) => ({ ...p, attributes: { ...p.attributes, physical: { ...p.attributes.physical, recoveryCapacity: v } } }) as Player;
  assert.equal(halfTimeRecoveryOf(withRec(1)), 10);
  assert.equal(halfTimeRecoveryOf(withRec(100)), 30);
  let s = createMatch(h, a, { seed: 2, autoPlay: true, halfLengthSeconds: 120, stoppage: false });
  s = step(s, 119.9);
  const before = new Map(s.players.map((ps) => [ps.playerId, ps.energy]));
  s = step(s, 0.2);
  assert.equal(s.period, 2);
  for (const ps of s.players) {
    const exp = Math.min(100, before.get(ps.playerId)! + halfTimeRecoveryOf(s.roster[ps.playerId]!));
    assert.ok(ps.energy >= exp - 1, `${ps.playerId}: ${ps.energy} ≥ ${exp}`);
  }
});

test('resp. 10: MatchState.stats coerente com os eventos em 90 min', () => {
  const [h, a] = createDemoClubs();
  let s = createMatch(h, a, { seed: 3, autoPlay: true });
  assert.equal(s.stats!.home.possessionPct, 50);
  while (!s.finished) s = step(s, 1);
  const st = s.stats!;
  const ev = (type: string, side: string) => s.events.filter((e) => e.type === type && e.side === side).length;
  for (const side of ['home', 'away'] as const) {
    const t = st[side];
    assert.equal(t.shots, ev('shot', side));
    assert.equal(t.tackles, ev('tackle', side));
    assert.equal(t.interceptions, ev('interception', side));
    assert.ok(t.shotsOnTarget <= t.shots);
    assert.ok(t.chancesCreated >= t.shots, 'toda finalização veio de uma oportunidade criada');
    assert.ok(t.passesCompleted > 0 && t.passesFailed > 0);
    assert.ok(t.passesCompleted + t.passesFailed <= ev('pass', side));
    assert.equal(t.corners, ev('corner', side)); // escanteios: após defesa/bloqueio (resp. 04/12) e bola livre pela linha de fundo
    assert.equal(t.fouls, ev('foul', side)); // Fase 9 (24/12)
    assert.equal(t.yellowCards, ev('yellowCard', side));
    assert.equal(t.redCards, ev('redCard', side));
  }
  assert.ok(Math.abs(st.home.possessionPct + st.away.possessionPct - 100) < 1e-9);
  assert.ok(st.home.possessionPct > 20 && st.home.possessionPct < 80);
});

test('resp. 11: substitute — reserva entra na mesma posição, sem reiniciar; erros nos casos inválidos', async () => {
  const { substitute } = await import('../../src/game-engine/index');
  const [h, a] = createDemoClubs();
  let s = createMatch(h, a, { seed: 4, autoPlay: true });
  s = step(s, 30);
  const hs = s.homeSetup;
  const outId = hs.slotsWithBall[5]!;
  const bench = h.squad.find((p) => !hs.slotsWithBall.includes(p.id))!;
  const before = s.players.find((p) => p.playerId === outId)!;
  const t = s.timeSeconds;
  const s2 = substitute(s, 'home', outId, bench);
  assert.equal(s2.timeSeconds, t);
  assert.equal(s2.homeSetup.slotsWithBall[5], bench.id);
  assert.equal(s2.homeSetup.slotsWithoutBall.indexOf(bench.id), hs.slotsWithoutBall.indexOf(outId));
  const inPs = s2.players.find((p) => p.playerId === bench.id)!;
  assert.deepEqual(inPs.pos, before.pos);
  assert.equal(inPs.energy, 100);
  assert.ok(!s2.players.some((p) => p.playerId === outId));
  assert.equal(s2.events.at(-1)!.type, 'substitution');
  assert.deepEqual(s2.substitutions, { home: 1, away: 0 });
  assert.ok(!s.players.some((p) => p.playerId === bench.id), 'estado anterior intacto');
  assert.throws(() => substitute(s2, 'home', bench.id, h.squad.find((p) => p.id === outId)!), /já saiu/);
  assert.throws(() => substitute(s2, 'away', bench.id, h.squad[20]!), /não é do time/);
  assert.throws(() => substitute(s2, 'home', 'xx', h.squad[20]!), /não está em campo/);
  let s3 = step(s2, 60);
  assert.ok(s3.players.every((p) => Number.isFinite(p.pos.x)));
});

test('resp. 4/A: lista enxuta de 10 posições; todo slot de toda formação mapeado; experiência por posição', async () => {
  const m = await import('../../src/game-engine/index');
  assert.equal(m.DETAILED_POSITIONS.length, 10);
  assert.equal(m.DETAILED_POSITION_LABELS_PT.LB, 'Lateral esquerdo');
  for (const f of m.FORMATION_IDS) {
    const ps = m.detailedPositionsOf(f);
    assert.equal(ps.length, 11);
    assert.equal(ps[0], 'GK');
    m.FORMATIONS[f].slots.forEach((sl, i) => assert.equal(m.SECTOR_OF_POSITION[ps[i]!] === sl.role || (sl.role === 'FW' && ps[i]!.endsWith('W')), true, `${f} ${sl.label}`));
  }
  assert.deepEqual(m.detailedPositionsOf('4-4-2').slice(1, 5), ['RB', 'CB', 'CB', 'LB']);
  const [club] = createDemoClubs();
  const p = { ...club.squad[3]!, roleExperience: { DF: 40 }, positionExperience: { LB: 90 } } as Player;
  assert.equal(m.positionExperienceOf(p, 'LB'), 90);
  assert.equal(m.positionExperienceOf(p, 'CB'), 40, 'sem dado da posição usa o setor');
  assert.ok(m.computeRoleSuitability(p, 'DF', undefined, 'LB') > m.computeRoleSuitability(p, 'DF', undefined, 'CB'));
});

test('resp. 8: goleiro com atributos próprios (8) e envergadura; G e alcance do GC usam esses atributos', async () => {
  const m = await import('../../src/game-engine/index');
  assert.equal(m.GOALKEEPER_KEYS.length, 8);
  assert.equal(m.GOALKEEPER_ATTRIBUTE_LABELS_PT.oneOnOnes, 'Saída do gol');
  const [club] = createDemoClubs();
  const gk = club.squad.find((p) => p.goalkeeping)!;
  assert.ok(gk && gk.wingspanCm! >= gk.anthropometrics.heightCm);
  const better = { ...gk, goalkeeping: { ...gk.goalkeeping!, reflexes: 95, gkPositioning: 95 } } as Player;
  const worse = { ...gk, goalkeeping: { ...gk.goalkeeping!, reflexes: 20, gkPositioning: 20 } } as Player;
  assert.ok(m.goalkeeperRating(better) > m.goalkeeperRating(worse));
  const elastic = { ...gk, goalkeeping: { ...gk.goalkeeping!, elasticity: 95 } } as Player;
  const stiff = { ...gk, goalkeeping: { ...gk.goalkeeping!, elasticity: 10 } } as Player;
  assert.ok(m.goalkeeperReachOf(elastic) > m.goalkeeperReachOf(stiff));
  assert.ok(m.goalkeeperReachOf({ ...gk, wingspanCm: 205 } as Player) > m.goalkeeperReachOf({ ...gk, wingspanCm: 180 } as Player));
});

test('resp. 5: setLooseBallChasers troca a Bola livre em jogo e valida', async () => {
  const { setLooseBallChasers } = await import('../../src/game-engine/index');
  const [h, a] = createDemoClubs();
  const s = createMatch(h, a, { seed: 1, autoPlay: true });
  const s2 = setLooseBallChasers(s, 'away', 2);
  assert.equal(s2.awaySetup.looseBallChasers, 2);
  assert.equal(s.awaySetup.looseBallChasers, undefined);
  assert.throws(() => setLooseBallChasers(s, 'home', 0));
});
