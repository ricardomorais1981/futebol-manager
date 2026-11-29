// Testes de unidade da camada visual (sem navegador). Uso: npx tsx tests/ui/unit.ts
import assert from 'node:assert/strict';
import { formatarRelogio, corContraste } from '../../src/ui/viewModel';
import { calcularEscala, PROPORCAO, distanciaCor, posicaoBolaDesenho } from '../../src/ui/pitch';
import { interpolar, paraView } from '../../src/ui/engineAdapter';
import { criarPartidaDemo } from '../../src/ui/demoState';
import { createDemoClubs, createMatch, autoTeamSetup, validateTeamSetup, withFormationWithoutBall } from '../../src/game-engine/index';
import { escolherTitular, trocarSemPosse } from '../../src/ui/Escalacao';
import { definirIndividual } from '../../src/ui/InstrucoesIndividuais';
import { percentualPosse, faixaEnergia } from '../../src/ui/viewModel';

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
// painel (Fase 10, item 144)
assert.equal(percentualPosse(undefined), null);
assert.equal(percentualPosse([0, 0]), null);
assert.deepEqual(percentualPosse([30, 10]), [75, 25]);
assert.equal(faixaEnergia(100), 'alta');
assert.equal(faixaEnergia(50), 'media');
assert.equal(faixaEnergia(10), 'baixa');
// escalação (Fases 2–3): as edições da tela sempre produzem escalação válida para o motor
let es = withFormationWithoutBall(autoTeamSetup(casa, '4-3-3'), '5-4-1');
assert.deepEqual(validateTeamSetup(casa, es), []);
const reserva = casa.squad.find((p) => !es.slotsWithBall.includes(p.id))!;
const saiu = es.slotsWithBall[5]!;
es = escolherTitular(es, 5, reserva.id); // reserva entra
assert.deepEqual(validateTeamSetup(casa, es), []);
assert.ok(es.slotsWithBall[5] === reserva.id && es.slotsWithoutBall.includes(reserva.id) && !es.slotsWithoutBall.includes(saiu));
const t1 = es.slotsWithBall[1]!, t2 = es.slotsWithBall[2]!;
es = escolherTitular(es, 1, t2); // troca entre titulares
assert.ok(es.slotsWithBall[1] === t2 && es.slotsWithBall[2] === t1);
assert.deepEqual(validateTeamSetup(casa, es), []);
const x = es.slotsWithoutBall[3]!, y = es.slotsWithoutBall[7]!;
es = trocarSemPosse(es, 3, y);
assert.ok(es.slotsWithoutBall[3] === y && es.slotsWithoutBall[7] === x);
assert.deepEqual(validateTeamSetup(casa, es), []);
assert.equal(trocarSemPosse(es, 3, 'inexistente'), es); // não titular: sem efeito
// bola dominada desenhada encostada no portador (só visual)
{
  const pv = criarPartidaDemo();
  const j = pv.jogadores[5]!;
  const comPortador = { ...pv, portadorId: j.id, bola: { x: j.x + 0.5, y: j.y } };
  const pb = posicaoBolaDesenho(comPortador, 2);
  assert.ok(Math.abs(pb.x - (j.x + 2)) < 1e-9 && Math.abs(pb.y - j.y) < 1e-9);
  assert.deepEqual(posicaoBolaDesenho(pv, 2), pv.bola); // livre: posição do motor
}
// instruções individuais: ativar, ajustar, desativar (sempre válido para o motor)
{
  let si = autoTeamSetup(casa, '4-4-2');
  const pid = si.slotsWithBall[9]!;
  si = definirIndividual(si, pid, 'withBall', 'stayForward', 8);
  assert.equal(si.individualInstructions?.[pid]?.withBall?.stayForward, 8);
  assert.deepEqual(validateTeamSetup(casa, si), []);
  si = definirIndividual(si, pid, 'withBall', 'stayForward', null);
  assert.equal(si.individualInstructions?.[pid]?.withBall?.stayForward, undefined);
  assert.deepEqual(validateTeamSetup(casa, si), []);
}
console.log('unit UI OK');
