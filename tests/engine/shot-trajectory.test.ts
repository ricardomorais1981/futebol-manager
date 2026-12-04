import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PITCH_LENGTH,
  PITCH_WIDTH,
  SHOOTING_PARAMS,
  SHOT_TRAJECTORY_PARAMS,
  createDemoClubs,
  createMatch,
  reboundVelocity,
  shotBlocker,
  shotTargetPoint,
  step,
  tryShot,
  withInstructions,
  type MatchState,
} from '../../src/game-engine/index';

const half = SHOOTING_PARAMS.goalWidth / 2;
const cy = PITCH_WIDTH / 2;

function setup(seed: number): MatchState {
  const [home, away] = createDemoClubs();
  return createMatch(home, away, { seed, autoPlay: false });
}
const out = (s: MatchState, side: 'home' | 'away') => s.players.filter((p) => p.side === side && !p.isGoalkeeper);

test('Fase 7: ponto visado — no gol fica entre as traves; para fora passa além da trave', () => {
  for (let i = 0; i < 50; i++) {
    const u1 = i / 50;
    const u2 = ((i * 7) % 50) / 50;
    const on = shotTargetPoint(1, true, u1, u2);
    assert.equal(on.x, PITCH_LENGTH);
    assert.ok(Math.abs(on.y - cy) <= half - SHOT_TRAJECTORY_PARAMS.insidePostMargin + 1e-9);
    const off = shotTargetPoint(-1, false, u1, u2);
    assert.equal(off.x, 0);
    const beyond = Math.abs(off.y - cy) - half;
    assert.ok(beyond >= SHOT_TRAJECTORY_PARAMS.wideMinBeyondPost - 1e-9 && beyond <= SHOT_TRAJECTORY_PARAMS.wideMaxBeyondPost + 1e-9);
  }
});

test('Fase 7 (7.4): bloqueio — só o defensor na linha do chute, entre o finalizador e o gol; o mais próximo do finalizador', () => {
  const from = { x: 85, y: cy };
  const to = { x: 105, y: cy };
  const a = { id: 'a', pos: { x: 95, y: cy + 0.3 } }; // na linha
  const b = { id: 'b', pos: { x: 90, y: cy - 0.4 } }; // na linha, mais perto do finalizador
  const c = { id: 'c', pos: { x: 95, y: cy + 3 } }; // fora da linha (margem de bloqueio 2 m)
  const d = { id: 'd', pos: { x: 80, y: cy } }; // atrás do finalizador
  const e = { id: 'e', pos: { x: 85.5, y: cy } }; // colado no finalizador (não bloqueia)
  assert.equal(shotBlocker(from, to, [a, b, c, d, e])?.id, 'b');
  assert.equal(shotBlocker(from, to, [c, d, e]), undefined);
  // rebote volta para o lado do finalizador
  const v = reboundVelocity(from, { x: 95, y: cy }, 0.5, 0.5);
  assert.ok(v.x < 0);
  const sp = Math.hypot(v.x, v.y);
  assert.ok(sp >= SHOT_TRAJECTORY_PARAMS.reboundSpeedMin && sp <= SHOT_TRAJECTORY_PARAMS.reboundSpeedMax);
});

test('Fase 7: finalização com defensor colado na linha do gol → bloqueio (não é chute no gol) e bola livre', () => {
  let blocked = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = setup(seed);
    s.homeSetup = withInstructions(s.homeSetup, { withBall: { shotFrequency: 10 } });
    const fw = out(s, 'home')[9]!;
    fw.pos = { x: 95, y: cy };
    const defs = out(s, 'away');
    defs.forEach((p, i) => (p.pos = { x: 60, y: 5 + i * 5 }));
    // parede de 3 defensores entre o finalizador e o gol: fecha qualquer ponto visado
    defs[0]!.pos = { x: 97, y: cy };
    defs[1]!.pos = { x: 97, y: cy - 0.9 };
    defs[2]!.pos = { x: 97, y: cy + 0.9 };
    defs[3]!.pos = { x: 97, y: cy - 1.8 };
    defs[4]!.pos = { x: 97, y: cy + 1.8 };
    s.ball = { pos: { ...fw.pos }, vel: { x: 0, y: 0 }, z: 0, carrierId: fw.playerId };
    const r = tryShot(s, fw);
    if (r === undefined) continue; // não quis chutar
    const st = s.stats!.home;
    assert.equal(st.shots, 1);
    assert.ok(s.lastShot && s.lastShot.outcome === r && s.lastShot.shooterId === fw.playerId);
    if (r === 'blocked') {
      blocked++;
      assert.equal(st.shotsOnTarget, 0);
      assert.equal(st.shotsBlocked, 1);
      assert.equal(s.ball.carrierId, undefined);
      assert.ok(s.events.some((e) => e.type === 'shotBlocked' && e.side === 'away' && e.text.startsWith('Bloqueio: ')));
      assert.ok(s.lastShot!.blockerId && defs.some((d) => d.playerId === s.lastShot!.blockerId));
    }
  }
  assert.ok(blocked > 0, 'nenhum bloqueio');
});

test('Fase 7: 90 min — chutes = no gol + bloqueados + para fora; há chutes para fora e no gol; lastShot coerente', () => {
  const [h, a] = createDemoClubs(2026);
  let s = createMatch(h, a, { seed: 3, autoPlay: true });
  const wideEvents: number[] = [];
  while (!s.finished) {
    s = step(s, 0.1);
  }
  let tot = 0;
  for (const side of ['home', 'away'] as const) {
    const st = s.stats![side];
    assert.equal(st.shots, st.shotsOnTarget + (st.shotsBlocked ?? 0) + (st.shotsOffTarget ?? 0), side);
    assert.ok(st.shotsOnTarget >= s.score[side]);
    tot += st.shots;
    wideEvents.push(st.shotsOffTarget ?? 0);
  }
  assert.ok(tot > 5, `chutes ${tot}`);
  assert.ok(wideEvents[0]! + wideEvents[1]! > 0);
  assert.equal(s.events.filter((e) => e.type === 'shotOffTarget').length, wideEvents[0]! + wideEvents[1]!);
  assert.ok(s.lastShot);
  for (const v of [s.lastShot!.from, s.lastShot!.to]) {
    assert.ok(Number.isFinite(v.x) && Number.isFinite(v.y));
    assert.ok(v.x >= 0 && v.x <= PITCH_LENGTH && v.y >= 0 && v.y <= PITCH_WIDTH);
  }
});

test('Fase 7: Posicionamento do goleiro — com a bola perto, sai para a linha bola–gol; melhor Posicionamento chega mais perto do ideal', async () => {
  const { goalkeeperPositioningTarget, GK_POSITIONING_PARAMS, goalkeeperCoverage } = await import('../../src/game-engine/index');
  const base = { x: 1, y: cy };
  const ballLeft = { x: 16, y: cy - 12 }; // bola na diagonal, a ~19 m do gol (x = 0)
  assert.equal(goalkeeperPositioningTarget(base, { x: 60, y: cy }, 0, 80), undefined); // longe: fica na formação
  const good = goalkeeperPositioningTarget(base, ballLeft, 0, 100)!;
  const bad = goalkeeperPositioningTarget(base, ballLeft, 0, 1)!;
  // o goleiro bom vai até o ponto ideal (na linha centro do gol → bola, a idealDepth m)
  const d = Math.hypot(ballLeft.x, ballLeft.y - cy);
  const ideal = { x: (ballLeft.x / d) * GK_POSITIONING_PARAMS.idealDepth, y: cy + ((ballLeft.y - cy) / d) * GK_POSITIONING_PARAMS.idealDepth };
  assert.ok(Math.hypot(good.x - ideal.x, good.y - ideal.y) < 1e-9);
  assert.ok(bad.y > good.y && bad.y < cy); // o fraco anda menos para o lado da bola
  // tapa mais o gol (GC da 7.5) quem se posiciona melhor; time da direita (gol em x = 105) simétrico
  assert.ok(goalkeeperCoverage(ballLeft, good, -1, 1.5) > goalkeeperCoverage(ballLeft, bad, -1, 1.5));
  assert.ok(goalkeeperCoverage(ballLeft, bad, -1, 1.5) >= goalkeeperCoverage(ballLeft, base, -1, 1.5));
  const r = goalkeeperPositioningTarget({ x: 104, y: cy }, { x: PITCH_LENGTH - 16, y: cy + 12 }, PITCH_LENGTH, 100)!;
  assert.ok(r.x < PITCH_LENGTH && r.y > cy);
});

test('Fase 7: Posicionamento do goleiro ligado na partida — goleiro sai da linha quando a bola chega perto (sem NaN)', async () => {
  const { GK_POSITIONING_PARAMS } = await import('../../src/game-engine/index');
  const prev = GK_POSITIONING_PARAMS.enabled;
  const run = (on: boolean) => {
    GK_POSITIONING_PARAMS.enabled = on;
    const [h, a] = createDemoClubs(2026);
    let s = createMatch(h, a, { seed: 2, autoPlay: true });
    let maxOff = 0;
    for (let i = 0; i < 3000; i++) {
      s = step(s, 0.1);
      for (const p of s.players.filter((q) => q.isGoalkeeper)) {
        assert.ok(Number.isFinite(p.pos.x) && Number.isFinite(p.pos.y));
        maxOff = Math.max(maxOff, Math.abs(p.pos.y - cy));
      }
    }
    return maxOff;
  };
  try {
    const off = run(false);
    const on = run(true);
    assert.ok(on > off + 0.5, `goleiro não se mexeu mais para os lados (ligado ${on.toFixed(2)} m, desligado ${off.toFixed(2)} m)`);
  } finally {
    GK_POSITIONING_PARAMS.enabled = prev;
  }
});

test('Fase 7: rebote do goleiro — chance cai com a Segurança; na partida, defesa com rebote deixa a bola livre', async () => {
  const { goalkeeperParryChance } = await import('../../src/game-engine/index');
  const [h] = createDemoClubs(2026);
  const gk = h.squad.find((p) => p.goalkeeping)!;
  const withHandling = (v: number) => ({ ...gk, goalkeeping: { ...gk.goalkeeping!, handling: v } });
  assert.ok(goalkeeperParryChance(withHandling(90)) < goalkeeperParryChance(withHandling(30)));
  assert.equal(goalkeeperParryChance(withHandling(100)), 0);
  assert.ok(Math.abs(goalkeeperParryChance(withHandling(0)) - SHOT_TRAJECTORY_PARAMS.gkParryMax) < 1e-12);
  // 90 min: rebotes acontecem e a partida segue sem erro
  const [hh, aa] = createDemoClubs(2026);
  let saves: { text: string }[] = [];
  for (const seed of [4, 5, 6, 7]) {
    let s = createMatch(hh, aa, { seed, autoPlay: true });
    while (!s.finished) s = step(s, 0.1);
    saves = saves.concat(s.events.filter((e) => e.type === 'save'));
  }
  assert.ok(saves.length > 0);
  assert.ok(saves.some((e) => e.text.endsWith('(rebote)')) || saves.length < 5, 'nenhum rebote em muitas defesas');
});
