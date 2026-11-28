import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoTeamSetup, createDemoClubs, createMatch, setPossession, step, withFormationWithoutBall, type MatchState, type Side } from '../../src/game-engine/index';

/** Comportamento coletivo (Doc. Mestre 6.1): o time mantém forma coerente durante e após transições. */
function linesMeanX(s: MatchState, side: Side) {
  const mean = (prefix: string) => {
    const xs = s.players.filter((p) => p.side === side && p.slotLabel.startsWith(prefix)).map((p) => p.pos.x);
    return xs.reduce((a, b) => a + b, 0) / xs.length;
  };
  return { gk: mean('GOL'), df: mean('DEF'), mf: mean('MEI'), fw: mean('ATA') };
}

test('forma coletiva: linhas em ordem (GOL < DEF < MEI < ATA) e sem sobreposição após cada transição', () => {
  const [home, away] = createDemoClubs();
  let s = createMatch(home, away, {
    seed: 11,
    homeSetup: withFormationWithoutBall(autoTeamSetup(home, '4-3-3'), '5-4-1'),
    awaySetup: withFormationWithoutBall(autoTeamSetup(away, '3-5-2'), '5-3-2'),
  });
  for (let i = 0; i < 8; i++) {
    s = setPossession(s, i % 2 ? 'home' : 'away');
    s = step(s, 15);
    const h = linesMeanX(s, 'home');
    assert.ok(h.gk < h.df && h.df < h.mf && h.mf < h.fw, `casa em ordem: ${JSON.stringify(h)}`);
    const a = linesMeanX(s, 'away');
    assert.ok(a.gk > a.df && a.df > a.mf && a.mf > a.fw, `visitante em ordem (ataca para −x): ${JSON.stringify(a)}`);
    for (const side of ['home', 'away'] as const) {
      const team = s.players.filter((p) => p.side === side);
      for (let x = 0; x < team.length; x++)
        for (let y = x + 1; y < team.length; y++)
          assert.ok(Math.hypot(team[x]!.pos.x - team[y]!.pos.x, team[x]!.pos.y - team[y]!.pos.y) > 3, 'companheiros não se sobrepõem');
    }
  }
});

test('plausibilidade física: velocidades de pico entre 5 e 10 m/s; ninguém teleporta', () => {
  const [home, away] = createDemoClubs();
  let s = createMatch(home, away, { seed: 4, homeSetup: withFormationWithoutBall(autoTeamSetup(home, '4-3-3'), '5-4-1') });
  s = setPossession(s, 'away');
  let peak = 0;
  for (let i = 0; i < 150; i++) {
    const prev = s.players.map((p) => ({ ...p.pos }));
    s = step(s, 0.1);
    s.players.forEach((p, k) => {
      const d = Math.hypot(p.pos.x - prev[k]!.x, p.pos.y - prev[k]!.y);
      assert.ok(d <= 1.0, 'no máximo 1 m em 0,1 s');
      peak = Math.max(peak, Math.hypot(p.vel.x, p.vel.y));
    });
  }
  assert.ok(peak > 5 && peak < 10, `pico ${peak.toFixed(2)} m/s`);
});
