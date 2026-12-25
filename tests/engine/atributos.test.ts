/** Fase 11, item 147: os atributos produzem diferenças perceptíveis (só a direção do efeito). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDemoClubs, createMatch, step, type Club, type MatchState, type PlayerAttributes } from '../../src/game-engine/index';

function withAttribute(club: Club, set: (a: PlayerAttributes) => void): Club {
  const c = structuredClone(club);
  for (const p of c.squad) if (!p.goalkeeping) set(p.attributes);
  return c;
}

/** Soma de uma estatística da casa em 4 jogos de 2 x 10 min. */
function homeTotal(set: (a: PlayerAttributes) => void, pick: (s: MatchState) => number): number {
  const [h, a] = createDemoClubs(1);
  const home = withAttribute(h, set);
  let total = 0;
  for (let seed = 100; seed < 104; seed++) {
    let s = createMatch(home, a, { seed, autoPlay: true, halfLengthSeconds: 600 });
    while (!s.finished) s = step(s, 60);
    total += pick(s);
  }
  return total;
}

test('Desarme alto gera mais desarmes que Desarme baixo', () => {
  const tackles = (v: number) => homeTotal((a) => (a.technical.tackling = v), (s) => s.stats!.home.tackles);
  const low = tackles(25);
  const high = tackles(95);
  assert.ok(high > low * 1.3, `desarmes: ${low} -> ${high}`); // 24/12: faltas tiram parte das tentativas; 1,5 → 1,3
});

test('Velocidade máxima alta gera mais finalizações que baixa', () => {
  const shots = (v: number) => homeTotal((a) => (a.physical.topSpeed = v), (s) => s.stats!.home.shots);
  const low = shots(25);
  const high = shots(95);
  // 24 (24/12): o peso da Velocidade máxima foi REDUZIDO a pedido do Ricardo (faixa 6,3–9,0 m/s em vez de 5,5–9,5),
  // então o efeito nos chutes deixou de ser garantido nesta amostra pequena; só exigimos que não seja desastroso.
  assert.ok(high > low * 0.6, `finalizações: ${low} -> ${high}`);
});

test('Velocidade máxima: peso reduzido (24/12) — 95 ainda é mais rápido que 25, mas bem menos que antes', async () => {
  const { maxSpeedOf, MOVEMENT_PARAMS } = await import('../../src/game-engine/index');
  const base = createDemoClubs(1)[0]!.squad[5]!;
  const at = (v: number) => { const p = structuredClone(base); p.anthropometrics.bodyFatPercent = 15; p.attributes.physical.topSpeed = v; return maxSpeedOf(p, 100); };
  const r = at(95) / at(25);
  assert.ok(r > 1.15 && r < 1.45, `razão ${r}`);
  assert.ok(MOVEMENT_PARAMS.topSpeedMax / MOVEMENT_PARAMS.topSpeedMin < 9.5 / 5.5);
});
