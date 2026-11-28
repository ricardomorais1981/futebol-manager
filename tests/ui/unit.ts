// Testes de unidade da camada visual (sem navegador). Uso: npx tsx tests/ui/unit.ts
import assert from 'node:assert/strict';
import { formatarRelogio, corContraste } from '../../src/ui/viewModel';
import { calcularEscala, PROPORCAO, distanciaCor } from '../../src/ui/pitch';
import { interpolar, paraView } from '../../src/ui/engineAdapter';
import { criarPartidaDemo } from '../../src/ui/demoState';
import { createDemoClubs, createMatch } from '../../src/game-engine/index';

assert.equal(formatarRelogio(0), '00:00');
assert.equal(formatarRelogio(61.9), '01:01');
assert.equal(formatarRelogio(90 * 60), '90:00');
assert.equal(corContraste('#ffffff'), '#111111');
assert.equal(corContraste('#0a2a6a'), '#ffffff');
assert.ok(distanciaCor('#2e7d32', '#2e7d32') === 0);

// escala: campo inteiro cabe e fica centralizado
const e = calcularEscala(1130, 760);
assert.ok(Math.abs(e.px - 10) < 1e-9);
assert.ok(Math.abs(e.ox - 40) < 1e-9 && Math.abs(e.oy - 40) < 1e-9);
assert.ok(Math.abs(PROPORCAO - 113 / 76) < 1e-12);

// interpolação
const a = criarPartidaDemo();
const b = { ...a, jogadores: a.jogadores.map((j) => ({ ...j, x: j.x + 2 })) };
const m = interpolar(a, b, 0.5);
assert.ok(Math.abs(m.jogadores[3]!.x - (a.jogadores[3]!.x + 1)) < 1e-9);
assert.equal(interpolar(a, { ...b, periodo: 'segundo' }, 0.5).jogadores[3]!.x, b.jogadores[3]!.x);

// adaptador: inversão do eixo y (motor: origem embaixo; tela: origem em cima)
const [casa, fora] = createDemoClubs(2026);
const s = createMatch(casa, fora, { seed: 1 });
const v = paraView(s, casa, fora);
assert.equal(v.jogadores.length, 22);
s.players.forEach((p, i) => assert.ok(Math.abs(v.jogadores[i]!.y - (68 - p.pos.y)) < 1e-9));
assert.equal(v.jogadores.filter((j) => j.goleiro).length, 2);
console.log('unit UI OK');
