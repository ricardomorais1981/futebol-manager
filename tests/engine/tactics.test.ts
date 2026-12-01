import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCollectiveInstructions,
  autoTeamSetup,
  createDemoClubs,
  createMatch,
  defaultCollectiveInstructions,
  FORMATION_IDS,
  FORMATIONS,
  setCollectiveInstructions,
  setPossession,
  step,
  validateCollectiveInstructions,
  validateTeamSetup,
  WITH_BALL_INSTRUCTION_KEYS,
  WITHOUT_BALL_INSTRUCTION_KEYS,
  withInstructions,
  INSTRUCTION_LABELS_PT,
  type CollectiveInstructions,
  type Vec2,
} from '../../src/game-engine/index';

const ins = (changes: { withBall?: Partial<CollectiveInstructions['withBall']>; withoutBall?: Partial<CollectiveInstructions['withoutBall']> }) =>
  withInstructions(autoTeamSetup(createDemoClubs()[0]), changes).instructions!;
const meanX = (pts: Vec2[], idx: number[]) => idx.reduce((a, i) => a + pts[i]!.x, 0) / idx.length;
const roleIdx = (fid: (typeof FORMATION_IDS)[number], role: string) => FORMATIONS[fid].slots.filter((s) => s.role === role).map((s) => s.index);
const spanY = (pts: Vec2[], idx: number[]) => Math.max(...idx.map((i) => pts[i]!.y)) - Math.min(...idx.map((i) => pts[i]!.y));

test('5.3/5.4: 27 instruções com posse (25–51) e 12 sem posse (52–63), com rótulos PT; padrão válido', () => {
  assert.equal(WITH_BALL_INSTRUCTION_KEYS.length, 27);
  assert.equal(WITHOUT_BALL_INSTRUCTION_KEYS.length, 12);
  for (const k of [...WITH_BALL_INSTRUCTION_KEYS, ...WITHOUT_BALL_INSTRUCTION_KEYS]) assert.ok(INSTRUCTION_LABELS_PT[k]);
  assert.deepEqual(validateCollectiveInstructions(defaultCollectiveInstructions()), []);
  const bad = defaultCollectiveInstructions();
  bad.withoutBall.blockHeight = 11;
  bad.withBall.attackWidth = 2.5;
  assert.equal(validateCollectiveInstructions(bad).length, 2);
  const [home] = createDemoClubs();
  assert.ok(validateTeamSetup(home, { ...autoTeamSetup(home), instructions: bad }).length > 0);
});

test('intensidade neutra (5) = desenho estrutural da formação', () => {
  for (const fid of FORMATION_IDS) {
    for (const wb of [true, false]) {
      const pts = applyCollectiveInstructions(FORMATIONS[fid], defaultCollectiveInstructions(), wb);
      FORMATIONS[fid].slots.forEach((s, i) => {
        assert.ok(Math.abs(pts[i]!.x - s.x) < 1e-9 && Math.abs(pts[i]!.y - s.y) < 1e-9, `${fid} slot ${i}`);
      });
    }
  }
});

test('sem posse: Altura do bloco, da linha defensiva e do meio-campo sobem/descem as linhas', () => {
  for (const fid of FORMATION_IDS) {
    const f = FORMATIONS[fid];
    const df = roleIdx(fid, 'DF'), mf = roleIdx(fid, 'MF'), fw = roleIdx(fid, 'FW');
    const low = applyCollectiveInstructions(f, ins({ withoutBall: { blockHeight: 0 } }), false);
    const high = applyCollectiveInstructions(f, ins({ withoutBall: { blockHeight: 10 } }), false);
    for (const idx of [df, mf, fw]) assert.ok(meanX(high, idx) > meanX(low, idx) + 10, `${fid}: bloco alto mais adiantado`);
    const lineHigh = applyCollectiveInstructions(f, ins({ withoutBall: { defensiveLineHeight: 10 } }), false);
    assert.ok(meanX(lineHigh, df) > meanX(low, df));
    assert.ok(meanX(lineHigh, df) > f.slots[df[0]!]!.x, `${fid}: linha defensiva alta`);
    const midLow = applyCollectiveInstructions(f, ins({ withoutBall: { midfieldHeight: 0 } }), false);
    assert.ok(meanX(midLow, mf) < meanX(f.slots.map((s) => ({ x: s.x, y: s.y })), mf));
    // goleiro não muda
    assert.deepEqual(high[0], { x: f.slots[0]!.x, y: f.slots[0]!.y });
  }
});

test('sem posse: Compactação aproxima as linhas; Amplitude da linha abre/fecha os defensores', () => {
  const f = FORMATIONS['4-4-2'];
  const df = roleIdx('4-4-2', 'DF'), fw = roleIdx('4-4-2', 'FW');
  const loose = applyCollectiveInstructions(f, ins({ withoutBall: { compactness: 0 } }), false);
  const tight = applyCollectiveInstructions(f, ins({ withoutBall: { compactness: 10 } }), false);
  assert.ok(meanX(tight, fw) - meanX(tight, df) < meanX(loose, fw) - meanX(loose, df), 'distância defesa–ataque menor');
  assert.ok(spanY(tight, [...df, ...fw]) < spanY(loose, [...df, ...fw]));
  const narrow = applyCollectiveInstructions(f, ins({ withoutBall: { lineWidth: 0 } }), false);
  const wide = applyCollectiveInstructions(f, ins({ withoutBall: { lineWidth: 10 } }), false);
  assert.ok(spanY(wide, df) > spanY(narrow, df) + 10);
});

test('com posse: Profundidade e Amplitude do ataque, Apoio ofensivo, Amplitude da defesa, Compactação do meio', () => {
  const f = FORMATIONS['4-3-3'];
  const df = roleIdx('4-3-3', 'DF'), mf = roleIdx('4-3-3', 'MF'), fw = roleIdx('4-3-3', 'FW');
  const deep = applyCollectiveInstructions(f, ins({ withBall: { attackDepth: 10 } }), true);
  const shallow = applyCollectiveInstructions(f, ins({ withBall: { attackDepth: 0 } }), true);
  assert.ok(meanX(deep, fw) > 52.5, 'com profundidade máxima o ataque passa do meio-campo');
  assert.ok(meanX(deep, fw) > meanX(shallow, fw) + 15);
  const wide = applyCollectiveInstructions(f, ins({ withBall: { attackWidth: 10 } }), true);
  const narrow = applyCollectiveInstructions(f, ins({ withBall: { attackWidth: 0 } }), true);
  assert.ok(spanY(wide, fw) > spanY(narrow, fw));
  const sup = applyCollectiveInstructions(f, ins({ withBall: { midOffensiveSupport: 10, defOffensiveSupport: 10 } }), true);
  const base = applyCollectiveInstructions(f, undefined, true);
  assert.ok(meanX(sup, mf) > meanX(base, mf) && meanX(sup, df) > meanX(base, df));
  const dw = applyCollectiveInstructions(f, ins({ withBall: { defWidth: 10 } }), true);
  assert.ok(spanY(dw, df) > spanY(base, df));
  const mc = applyCollectiveInstructions(f, ins({ withBall: { midCompactness: 10 } }), true);
  assert.ok(spanY(mc, mf) < spanY(base, mf));
  // instruções sem posse não mexem na forma com posse
  const noEffect = applyCollectiveInstructions(f, ins({ withoutBall: { blockHeight: 10 } }), true);
  assert.deepEqual(noEffect, base);
});

test('plausibilidade: em todas as formações e combinações extremas, linhas em ordem e dentro do campo', () => {
  const extremes = [0, 10];
  for (const fid of FORMATION_IDS) {
    const f = FORMATIONS[fid];
    const df = roleIdx(fid, 'DF'), mf = roleIdx(fid, 'MF'), fw = roleIdx(fid, 'FW');
    for (const a of extremes) for (const b of extremes) for (const c of extremes) {
      const cases: [CollectiveInstructions, boolean][] = [
        [ins({ withBall: { attackDepth: a, midOffensiveSupport: b, defOffensiveSupport: c, attackWidth: a, defWidth: b, midCompactness: c } }), true],
        [ins({ withoutBall: { blockHeight: a, midfieldHeight: b, defensiveLineHeight: c, compactness: a, lineWidth: b } }), false],
      ];
      for (const [I, wb] of cases) {
        const pts = applyCollectiveInstructions(f, I, wb);
        for (const p of pts) assert.ok(p.x >= 0 && p.x <= 105 && p.y >= 0 && p.y <= 68 && Number.isFinite(p.x + p.y));
        const maxDf = Math.max(...df.map((i) => pts[i]!.x));
        const minMf = Math.min(...mf.map((i) => pts[i]!.x));
        const maxMf = Math.max(...mf.map((i) => pts[i]!.x));
        const minFw = Math.min(...fw.map((i) => pts[i]!.x));
        assert.ok(maxDf < minMf, `${fid} wb=${wb} ${a}${b}${c}: defesa atrás do meio`);
        assert.ok(maxMf < minFw, `${fid} wb=${wb} ${a}${b}${c}: meio atrás do ataque`);
        assert.ok(pts[0]!.x < maxDf, 'goleiro atrás da defesa');
      }
    }
  }
});

test('partida: bloco alto sem posse deixa o time mais adiantado; troca de instruções em jogo com reação', () => {
  const [home, away] = createDemoClubs();
  const run = (block: number) => {
    const hs = withInstructions(autoTeamSetup(home), { withoutBall: { blockHeight: block } });
    let s = createMatch(home, away, { seed: 3, homeSetup: hs });
    s = setPossession(s, 'away');
    s = step(s, 20);
    const homeOut = s.players.filter((p) => p.side === 'home' && !p.isGoalkeeper);
    return homeOut.reduce((a, p) => a + p.pos.x, 0) / homeOut.length;
  };
  assert.ok(run(10) > run(0) + 15, 'bloco alto mais adiantado (casa ataca para +x)');

  let s = createMatch(home, away, { seed: 3 });
  const before = s.players.map((p) => ({ ...p.pos }));
  const I = ins({ withBall: { attackDepth: 10 } });
  s = setCollectiveInstructions(s, 'home', I);
  assert.ok(s.players.filter((p) => p.side === 'home').every((p) => p.reactionTimer > 0), 'reagem antes de mudar o alvo');
  s = step(s, 15);
  const fwMoved = s.players.filter((p, i) => p.side === 'home' && p.slotLabel.startsWith('ATA') && p.pos.x > before[i]!.x + 10);
  assert.ok(fwMoved.length >= 1, 'atacantes avançaram');
  assert.ok(s.players.filter((p) => p.side === 'away').every((p, i) => Math.hypot(p.pos.x - before[i + 11]!.x, p.pos.y - before[i + 11]!.y) < 1e-6), 'visitante não muda');
  assert.throws(() => setCollectiveInstructions(s, 'home', { ...I, withBall: { ...I.withBall, attackDepth: 12 } }));
});

import { INDIVIDUAL_INSTRUCTION_LABELS_PT, INDIVIDUAL_WITH_BALL_KEYS, INDIVIDUAL_WITHOUT_BALL_KEYS, validateIndividualInstructions } from '../../src/game-engine/index';

test('5.5: 22 instruções individuais com posse (64–85) e 15 sem posse (86–100), com rótulos PT', () => {
  assert.equal(INDIVIDUAL_WITH_BALL_KEYS.length, 22);
  assert.equal(INDIVIDUAL_WITHOUT_BALL_KEYS.length, 15);
  for (const k of [...INDIVIDUAL_WITH_BALL_KEYS, ...INDIVIDUAL_WITHOUT_BALL_KEYS]) assert.ok(INDIVIDUAL_INSTRUCTION_LABELS_PT[k]);
});

test('instruções individuais: validação (só jogadores de linha dos 11, chaves conhecidas, 0–10)', () => {
  const [home] = createDemoClubs();
  const st = autoTeamSetup(home);
  const fw = st.slotsWithBall[10]!;
  assert.deepEqual(validateIndividualInstructions({ ...st, individualInstructions: { [fw]: { withBall: { stayForward: 8 }, withoutBall: { pressCarrier: 0 } } } }), []);
  assert.ok(validateIndividualInstructions({ ...st, individualInstructions: { [st.slotsWithBall[0]!]: { withBall: { stayForward: 3 } } } }).length > 0, 'goleiro');
  assert.ok(validateIndividualInstructions({ ...st, individualInstructions: { [fw]: { withBall: { stayForward: 11 } } } }).length > 0);
  assert.ok(validateIndividualInstructions({ ...st, individualInstructions: { [fw]: { withBall: { inventada: 3 } as never } } }).length > 0);
  const reserve = home.squad.find((p) => !st.slotsWithBall.includes(p.id))!.id;
  assert.ok(validateIndividualInstructions({ ...st, individualInstructions: { [reserve]: {} } }).length > 0);
  assert.ok(validateTeamSetup(home, { ...st, individualInstructions: { [fw]: { withBall: { stayForward: 11 } } } }).length > 0);
});

test('instruções individuais: Permanecer mais avançado (com posse) e Recuar para ajudar na defesa (sem posse) mudam o alvo', () => {
  const [home, away] = createDemoClubs();
  const st = autoTeamSetup(home);
  const mfId = st.slotsWithBall[6]!;
  const base = createMatch(home, away, { seed: 1, homeSetup: st });
  const fwd = createMatch(home, away, { seed: 1, homeSetup: { ...st, individualInstructions: { [mfId]: { withBall: { stayForward: 10 }, withoutBall: { dropToDefend: 10 } } } } });
  const x = (s: typeof base) => s.players.find((p) => p.playerId === mfId)!.target.x;
  assert.ok(x(fwd) > x(base) + 10, 'com posse: mais avançado');
  const others = (s: typeof base) => s.players.filter((p) => p.playerId !== mfId).map((p) => p.target);
  assert.deepEqual(others(fwd), others(base), 'os outros não mudam');
  const sb = step(setPossession(base, 'away'), 10);
  const sf = step(setPossession(fwd, 'away'), 10);
  assert.ok(x(sf) < x(sb) - 10, 'sem posse: recua');
});

import { setIndividualInstructions } from '../../src/game-engine/index';

test('setIndividualInstructions: troca em jogo, valida e só afeta o jogador instruído', () => {
  const [home, away] = createDemoClubs();
  let s = createMatch(home, away, { seed: 9 });
  const fw = s.homeSetup.slotsWithBall[10]!;
  const before = s.players.find((p) => p.playerId === fw)!.pos.x;
  s = setIndividualInstructions(s, 'home', { [fw]: { withBall: { stayForward: 10 } } });
  s = step(s, 10);
  assert.ok(s.players.find((p) => p.playerId === fw)!.pos.x > before + 8);
  assert.throws(() => setIndividualInstructions(s, 'home', { [s.homeSetup.slotsWithBall[0]!]: { withBall: { stayForward: 1 } } }));
});

import { setPlayerIndividualInstructions } from '../../src/game-engine/index';

test('setPlayerIndividualInstructions: altera um jogador e preserva os demais; undefined remove', () => {
  const [home, away] = createDemoClubs();
  let s = createMatch(home, away, { seed: 9 });
  const [a, b] = [s.homeSetup.slotsWithBall[9]!, s.homeSetup.slotsWithBall[10]!];
  s = setPlayerIndividualInstructions(s, 'home', a, { withBall: { stayForward: 4 } });
  s = setPlayerIndividualInstructions(s, 'home', b, { withoutBall: { dropToDefend: 6 } });
  assert.deepEqual(Object.keys(s.homeSetup.individualInstructions!).sort(), [a, b].sort());
  s = setPlayerIndividualInstructions(s, 'home', a, undefined);
  assert.deepEqual(Object.keys(s.homeSetup.individualInstructions!), [b]);
});

test('resp. 2 (30/11): alturas deslocam 10% do comprimento (≈10,5 m) por ponto; compactação 10% da distância por ponto', () => {
  const f = FORMATIONS['4-4-2'];
  const df = roleIdx('4-4-2', 'DF');
  const mf = roleIdx('4-4-2', 'MF');
  const base = applyCollectiveInstructions(f, defaultCollectiveInstructions(), false);
  const up1 = applyCollectiveInstructions(f, ins({ withoutBall: { defensiveLineHeight: 6 } }), false);
  assert.ok(Math.abs(meanX(up1, df) - meanX(base, df) - 10.5) < 1e-6, 'linha defensiva +1 ponto = +10,5 m');
  const mid1 = applyCollectiveInstructions(f, ins({ withoutBall: { midfieldHeight: 4 } }), false);
  assert.ok(Math.abs(meanX(mid1, mf) - meanX(base, mf) + 10.5) < 1e-6, 'meio-campo −1 ponto = −10,5 m');
  // compactação 6: distância entre linhas (DF→MF) cai 10%
  const c6 = applyCollectiveInstructions(f, ins({ withoutBall: { compactness: 6 } }), false);
  const gap = (p: Vec2[]) => meanX(p, mf) - meanX(p, df);
  assert.ok(Math.abs(gap(c6) / gap(base) - 0.9) < 1e-6, `compactação 6 = 90% da distância (${gap(c6) / gap(base)})`);
  const c4 = applyCollectiveInstructions(f, ins({ withoutBall: { compactness: 4 } }), false);
  assert.ok(Math.abs(gap(c4) / gap(base) - 1.1) < 1e-6, 'compactação 4 = 110% da distância');
  // extremos: dentro do campo e linhas em ordem
  for (const v of [0, 10]) {
    const p = applyCollectiveInstructions(f, ins({ withoutBall: { blockHeight: v, defensiveLineHeight: v, midfieldHeight: v, compactness: 10 - v } }), false);
    for (const q of p) assert.ok(q.x >= 0 && q.x <= 105 && q.y >= 0 && q.y <= 68);
    assert.ok(Math.max(...df.map((i) => p[i]!.x)) < Math.min(...mf.map((i) => p[i]!.x)));
  }
});
