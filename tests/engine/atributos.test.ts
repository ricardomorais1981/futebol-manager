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
  assert.ok(high > low * 1.5, `desarmes: ${low} -> ${high}`);
});

test('Velocidade máxima alta gera mais finalizações que baixa', () => {
  const shots = (v: number) => homeTotal((a) => (a.physical.topSpeed = v), (s) => s.stats!.home.shots);
  const low = shots(25);
  const high = shots(95);
  assert.ok(high > low * 1.3, `finalizações: ${low} -> ${high}`);
});
