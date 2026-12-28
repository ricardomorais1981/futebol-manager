// Testes de unidade da camada visual (sem navegador). Uso: npx tsx tests/ui/unit.ts
import assert from 'node:assert/strict';
import { formatarRelogio, corContraste, tempoExibido } from '../../src/ui/viewModel';
import { calcularEscala, PROPORCAO, distanciaCor, posicaoBolaDesenho, trajetoriaPasse } from '../../src/ui/pitch';
import { escolherEstado, uniformePara } from '../../src/ui/sprites';
import { interpolar, paraView, criarFonteMotor, estatisticasView } from '../../src/ui/engineAdapter';
import { criarPartidaDemo } from '../../src/ui/demoState';
import { aiTeamSetup, createDemoClubs, createMatch, autoTeamSetup, validateTeamSetup, withFormationWithoutBall } from '../../src/game-engine/index';
import { escolherTitular, trocarSemPosse } from '../../src/ui/Escalacao';
import { definirIndividual, normalizarIndividual } from '../../src/ui/InstrucoesIndividuais';
import { origemEscanteio, motivoCartao } from '../../src/ui/i18n';
import { canonico, gravarRascunho, lerRascunho } from '../../src/ui/rascunho';
import type { LojaRascunhos } from '../../src/ui/rascunho';
import { percentualPosse, faixaEnergia, eventoRecente, golRecente, opacidadeChute, DESTAQUE_CHUTE_S } from '../../src/ui/viewModel';

assert.equal(formatarRelogio(0), '00:00');
assert.equal(formatarRelogio(61.9), '01:01');
assert.equal(formatarRelogio(90 * 60), '90:00');
// Fase 9: acréscimos (1º tempo acabou em 46:00 → o 2º recomeça exibindo 45:00)
{
  const p = { duracaoTempo: 2700, fimPrimeiroTempo: 2760 };
  assert.equal(tempoExibido(100, { duracaoTempo: 2700 }), '01:40');
  assert.equal(tempoExibido(2730, { duracaoTempo: 2700 }), '45:00 +00:30');
  assert.equal(tempoExibido(2760, p), '45:00');
  assert.equal(tempoExibido(2760 + 600, p), '55:00');
  assert.equal(tempoExibido(2760 + 2700 + 90, p), '90:00 +01:30');
  assert.equal(tempoExibido(125, {}), '02:05'); // sem acréscimos: relógio cru
}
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
// trajetória do passe: só com bola livre e destinatário conhecido
{
  const pv = criarPartidaDemo();
  const j = pv.jogadores[5]!;
  assert.equal(trajetoriaPasse(pv), null);
  assert.deepEqual(trajetoriaPasse({ ...pv, destinatarioId: j.id }), { x: j.x, y: j.y });
  assert.equal(trajetoriaPasse({ ...pv, destinatarioId: j.id, portadorId: j.id }), null);
  assert.equal(trajetoriaPasse({ ...pv, destinatarioId: 'inexistente' }), null);
}
// destaque de evento recente (3 s de jogo)
assert.ok(eventoRecente(10, 10) && eventoRecente(10, 12.9));
assert.ok(!eventoRecente(10, 13) && !eventoRecente(10, 9));
// adaptador: passe curto preenche destinatarioId enquanto a bola está livre
{
  // 21 (24/12): passe "mal batido" não tem destinatário; procura uma semente com passe normal
  let v!: ReturnType<ReturnType<typeof criarFonteMotor>['ler']>;
  for (let sem = 3; sem < 20; sem++) {
    const f = criarFonteMotor(sem);
    f.passeCurto!();
    v = f.ler();
    if (v.destinatarioId) break;
  }
  assert.ok(v.destinatarioId && !v.portadorId, 'destinatário do passe na view');
  assert.ok(v.eventos!.some((e) => e.tipo === 'pass' && e.lado !== undefined), 'evento de passe com tipo e lado');
}
// instruções individuais em jogo (setPlayerIndividualInstructions): não reinicia e tem efeito
{
  const a = criarFonteMotor(5), b = criarFonteMotor(5);
  for (const f of [a, b]) { if (f.ler().posse !== 0) f.trocarPosse!(); f.avancar(3); assert.equal(f.ler().posse, 0); }
  const pid = a.escalacao!.setups()[0].slotsWithBall[2]!; // um defensor da casa
  assert.deepEqual(a.individuais!.aplicar(0, pid, { withBall: { stayForward: 10 } }), []);
  assert.ok(a.ler().segundos >= 2.9, 'relógio não reinicia');
  assert.equal(a.escalacao!.setups()[0].individualInstructions?.[pid]?.withBall?.stayForward, 10, 'vale no reinício');
  for (const f of [a, b]) f.avancar(15);
  const xa = a.ler().jogadores.find((j) => j.id === pid)!.x, xb = b.ler().jogadores.find((j) => j.id === pid)!.x;
  assert.ok(xa > xb + 3, `jogador avança com Permanecer mais avançado (${xb.toFixed(1)} → ${xa.toFixed(1)})`);
  assert.ok(a.individuais!.aplicar(0, pid, { withBall: { stayForward: 99 } }).length > 0, 'valor inválido devolve erro');
  assert.deepEqual(a.individuais!.aplicar(0, pid, undefined), []);
  assert.equal(a.escalacao!.setups()[0].individualInstructions?.[pid], undefined, 'remover limpa o setup');
}
// partida inteira com o jogo automático (autoPlay) pela interface: view sempre válida
{
  const f = criarFonteMotor(11, undefined, true);
  assert.equal(f.ler().automatico, true);
  let passos = 0, comReinicio = 0, comPortador = 0, comPressao = 0, comTrajetoria = 0, gols = 0;
  const resultadosChute = new Map<string, number>();
  let chuteAnterior: number | undefined;
  const t0 = Date.now();
  while (!f.terminou()) {
    f.avancar(1);
    const v = f.ler();
    passos++;
    if (v.portadorId) comPortador++;
    if (v.reinicio) { comReinicio++; assert.ok(['throwIn', 'goalKick', 'corner', 'freeKick'].includes(v.reinicio.tipo) && (v.reinicio.lado === 0 || v.reinicio.lado === 1), 'reinício válido'); }
    if (v.pressionadorId) comPressao++;
    if (trajetoriaPasse(v)) comTrajetoria++;
    // gol novo neste quadro (contagem; não depende do arredondamento dos passos de 0,1 s)
    const golsAgora = v.eventos!.filter((e) => e.tipo === 'goal');
    if (golsAgora.length > gols) {
      assert.equal(golRecente(v), golsAgora[golsAgora.length - 1]!.lado, `gol recente destacado no placar (${v.segundos.toFixed(1)} s)`);
      gols = golsAgora.length;
    }
    // Fase 7: trajetória do chute coerente com o último evento 'shot' (quando o motor publica lastShot)
    if (v.ultimoChute && v.ultimoChute.segundos !== chuteAnterior) {
      chuteAnterior = v.ultimoChute.segundos;
      const c = v.ultimoChute;
      resultadosChute.set(c.resultado, (resultadosChute.get(c.resultado) ?? 0) + 1);
      assert.ok([c.de.x, c.de.y, c.para.x, c.para.y].every(Number.isFinite), 'trajetória sem NaN');
      assert.ok(v.eventos!.some((e) => (e.tipo === 'shot' || e.tipo === 'penalty') && e.segundos === c.segundos), 'trajetória tem evento shot (ou penalty) no mesmo instante');
    }
    if (passos % 60 === 0) for (const j of v.jogadores) {
      assert.ok(Number.isFinite(j.x) && Number.isFinite(j.y) && j.energia! >= 0 && j.energia! <= 100, `jogador válido aos ${v.segundos}s`);
    }
    assert.ok(Number.isFinite(v.bola.x) && Number.isFinite(v.bola.y), 'bola sem NaN');
    if (v.pressionadorId) assert.ok(v.portadorId && v.jogadores.find((j) => j.id === v.pressionadorId)!.lado !== v.jogadores.find((j) => j.id === v.portadorId)!.lado, 'pressionador é adversário do portador');
  }
  const v = f.ler();
  const n = (tp: string) => v.eventos!.filter((e) => e.tipo === tp).length;
  const pp = percentualPosse(v.posseSegundos)!;
  const en = v.jogadores.map((j) => j.energia!);
  console.log(`  90 min automático (semente 11, ${((Date.now() - t0) / 1000).toFixed(1)} s): ${n('pass')} passes, ${n('reception')} domínios, ${n('tackle')} desarmes, posse ${pp[0]}/${pp[1]}%, ` +
    `quadros com portador ${Math.round(100 * comPortador / passos)}%, com pressão ${Math.round(100 * comPressao / passos)}%, com trajetória ${Math.round(100 * comTrajetoria / passos)}%, energia mín ${Math.min(...en).toFixed(1)} média ${(en.reduce((a, b) => a + b, 0) / en.length).toFixed(1)}`);
  if (resultadosChute.size) console.log(`  trajetórias de chute vistas (1 por quadro de 1 s): ${[...resultadosChute].map(([k, q]) => `${k} ${q}`).join(', ')}; eventos: ${n('shot')} chutes, ${n('shotOffTarget')} fora, ${n('shotBlocked')} bloqueados`);
  console.log(`  reinícios (Fase 9, eventos do motor): lateral ${n('throwIn')}, tiro de meta ${n('goalKick')}, escanteio ${n('corner')}; quadros de 1 s com bola parada (ball.restart): ${comReinicio}`);
  assert.equal(v.periodo, 'fim');
  assert.equal(n('goal'), v.placar[0] + v.placar[1], 'eventos de gol = placar');
  assert.equal(gols, n('goal'), 'todo gol foi destacado');
  console.log(`  placar ${v.placar[0]}–${v.placar[1]}, ${n('shot')} finalizações, ${n('save')} defesas`);
  assert.ok(n('pass') > 100 && comTrajetoria > 0 && comPressao > 0);
}
// Fase 9 (25/12): faltas, cartões, expulsão e acréscimos pela interface (partidas completas, jogo automático)
{
  let faltas = 0, amarelos = 0, vermelhos = 0, expulsosVistos = 0, penaltis = 0, comAcrescimo = 0, comAmarelo = 0;
  for (const semente of [3, 5, 8]) {
    const f = criarFonteMotor(semente, undefined, true);
    const sub = f.substituicoes!;
    let max1 = '', ultimo = '';
    while (!f.terminou()) {
      f.avancar(2);
      const v = f.ler();
      ultimo = tempoExibido(v.segundos, v);
      if (v.periodo === 'primeiro' && ultimo.includes('+')) max1 = ultimo;
      if (v.jogadores.some((j) => (j.amarelos ?? 0) > 0)) comAmarelo++;
      for (const lado of [0, 1] as const) {
        const ex = sub.situacao(lado).expulsos ?? [];
        if (ex.length) { expulsosVistos++; assert.ok(v.jogadores.filter((j) => j.lado === lado).length === 11 - ex.length, 'expulso sai de campo (time com menos)'); assert.ok(v.jogadores.every((j) => !ex.includes(j.id))); }
      }
    }
    const v = f.ler();
    const est = v.estatisticas!;
    faltas += (est.faltas[0] ?? 0) + (est.faltas[1] ?? 0);
    amarelos += (est.cartoesAmarelos[0] ?? 0) + (est.cartoesAmarelos[1] ?? 0);
    vermelhos += (est.cartoesVermelhos[0] ?? 0) + (est.cartoesVermelhos[1] ?? 0);
    penaltis += v.eventos!.filter((e) => e.tipo === 'penalty').length;
    assert.ok(v.acrescimo !== undefined && v.fimPrimeiroTempo !== undefined && v.fimPrimeiroTempo > v.duracaoTempo!, 'acréscimo do 1º tempo publicado');
    assert.ok(/^90:00 \+\d\d:\d\d$/.test(ultimo) || ultimo === '90:00', `relógio no fim em acréscimo: ${ultimo}`);
    if (max1) comAcrescimo++;
    assert.ok(/^45:00 \+/.test(max1), `relógio do 1º tempo em acréscimo: "${max1}"`);
  }
  console.log(`  Fase 9: 3 jogos, faltas ${faltas}, amarelos ${amarelos}, vermelhos ${vermelhos}, pênaltis ${penaltis}, expulsões vistas ${expulsosVistos}, quadros com amarelo ${comAmarelo}, 1º tempo com acréscimo em ${comAcrescimo}/3`);
  assert.ok(faltas > 15 && comAcrescimo === 3);
}
// alternar o jogo automático em jogo (setAutoPlay) e manter no reinício
{
  const f = criarFonteMotor(2);
  assert.equal(f.automatico!.ligado(), false);
  f.avancar(2);
  f.automatico!.definir(true);
  assert.ok(f.ler().automatico && f.ler().segundos >= 1.9);
  f.reiniciar();
  assert.equal(f.automatico!.ligado(), true);
}
assert.equal(normalizarIndividual(undefined), undefined);
assert.equal(normalizarIndividual({ withBall: {}, withoutBall: {} }), undefined);
assert.deepEqual(normalizarIndividual({ withBall: {}, withoutBall: { dropBack: 3 } as never }), { withoutBall: { dropBack: 3 } });
// golRecente: só por DESTAQUE_GOL_S segundos
{
  const pv = criarPartidaDemo();
  const comGol = { ...pv, segundos: 100, eventos: [{ segundos: 97, texto: 'GOL! X', tipo: 'goal', lado: 1 as const }] };
  assert.equal(golRecente(comGol), 1);
  assert.equal(golRecente({ ...comGol, segundos: 105 }), null);
  assert.equal(golRecente({ ...comGol, eventos: [] }), null);
}
// sessão 30/11 noite: Bola livre, substituições (5 trocas / 3 paradas + intervalo), estatísticas
{
  const f = criarFonteMotor(11, 30, true);
  assert.equal(f.taticas!.bolaLivre!.ler(0), 1, 'Bola livre padrão 1');
  assert.deepEqual(f.taticas!.bolaLivre!.aplicar(0, 3), []);
  assert.equal(f.taticas!.bolaLivre!.ler(0), 3);
  assert.ok(f.taticas!.bolaLivre!.aplicar(0, 0).length > 0, 'Bola livre 0 inválido');
  f.avancar(5);
  assert.ok(f.ler().jogadores.every((j) => Number.isFinite(j.x)));
  const sub = f.substituicoes!;
  assert.ok(sub.disponivel());
  const [casa] = f.escalacao!.clubes();
  const emCampo = () => f.ler().jogadores.filter((j) => j.lado === 0).map((j) => j.id);
  const reservas = () => casa.squad.filter((p) => !emCampo().includes(p.id) && !sub.situacao(0).sairam.includes(p.id)).map((p) => p.id);
  const trocar = () => sub.substituir(0, emCampo()[5]!, reservas()[0]!);
  assert.deepEqual(trocar(), []); assert.deepEqual(trocar(), []); // parada 1 (2 trocas)
  f.avancar(1); assert.deepEqual(trocar(), []);                    // parada 2
  f.avancar(1); assert.deepEqual(trocar(), []);                    // parada 3
  f.avancar(1); assert.ok(trocar().length > 0, '4ª parada recusada');
  assert.deepEqual([sub.situacao(0).trocas, sub.situacao(0).paradas], [4, 3]);
  // intervalo não conta como parada (tempo de 30 s: halfTime em 30 s)
  while (f.ler().periodo !== 'segundo') f.avancar(0.1);
  assert.ok(sub.situacao(0).noIntervalo, 'logo após o halfTime = intervalo');
  assert.deepEqual(trocar(), [], '5ª troca no intervalo');
  assert.deepEqual([sub.situacao(0).trocas, sub.situacao(0).paradas], [5, 3]);
  f.avancar(2); assert.ok(trocar().length > 0, '6ª troca recusada');
  const est = f.ler().estatisticas!;
  assert.equal(est.origem, 'motor');
  assert.equal(typeof est.escanteios[0], 'number', 'escanteios reais do motor (stats.corners)');
  assert.equal(typeof est.faltas[0], 'number', 'faltas reais do motor (Fase 9, stats.fouls)');
  assert.equal(typeof est.cartoesAmarelos[1], 'number');
  assert.equal(typeof est.cartoesVermelhos[0], 'number');
  f.reiniciar();
  assert.equal(sub.situacao(0).trocas, 0, 'reiniciar zera as trocas');
}

// Fase 7: trajetória do último chute (opacidade some em DESTAQUE_CHUTE_S; posições na tela com y invertido)
{
  const base = criarPartidaDemo();
  assert.equal(opacidadeChute(base), 0, 'sem chute: nada a desenhar');
  const comChute = { ...base, segundos: 10, ultimoChute: { segundos: 9, lado: 0 as const, de: { x: 90, y: 30 }, para: { x: 105, y: 34 }, resultado: 'goal' as const } };
  assert.ok(opacidadeChute(comChute) > 0.3 && opacidadeChute(comChute) <= 1);
  assert.equal(opacidadeChute({ ...comChute, segundos: 9 + DESTAQUE_CHUTE_S }), 0);
  // adaptador: lastShot do motor → ultimoChute (y da tela = 68 − y do motor)
  const [c1, c2] = createDemoClubs(3);
  const st = createMatch(c1, c2, { seed: 3, homeSetup: autoTeamSetup(c1, '4-4-2'), awaySetup: autoTeamSetup(c2, '4-4-2') });
  (st as { lastShot?: unknown }).lastShot = { t: 0, side: 'away', shooterId: 'x', from: { x: 20, y: 10 }, to: { x: 0, y: 35 }, outcome: 'wide' };
  const v = paraView(st, c1, c2);
  assert.deepEqual(v.ultimoChute, { segundos: 0, lado: 1, de: { x: 20, y: 58 }, para: { x: 0, y: 33 }, resultado: 'wide' });
  // Fase 9: ball.restart → reinicio (só leitura)
  assert.equal(v.reinicio, undefined);
  (st.ball as { restart?: unknown }).restart = { type: 'corner', side: 'away' };
  assert.deepEqual(paraView(st, c1, c2).reinicio, { tipo: 'corner', lado: 1 });
  { // origem do escanteio (MatchEvent.origin) chega à view e ao rótulo
    st.events.push({ t: 5, type: 'corner', side: 'home', text: 'Escanteio: casa', origin: 'save' } as (typeof st.events)[number]);
    const ev = paraView(st, c1, c2).eventos!.at(-1)!;
    assert.equal(ev.origem, 'save');
    assert.equal(origemEscanteio('save'), 'após defesa');
    assert.equal(origemEscanteio(undefined), '');
  }
}
// ficha: experiência por posição só aparece quando o motor preenche positionExperience
void (async () => {
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { createElement } = await import('react');
  const { FichaJogador } = await import('../../src/ui/FichaJogador');
  const { ResumoFinal } = await import('../../src/ui/PainelPartida');
  const [c1] = createDemoClubs(5);
  const base = c1.squad.find((p) => !p.goalkeeping)!;
  const sem = renderToStaticMarkup(createElement(FichaJogador, { jogador: { ...base, positionExperience: undefined }, aoFechar: () => {} }));
  assert.ok(!sem.includes('ficha-experiencia'));
  const com = renderToStaticMarkup(createElement(FichaJogador, { jogador: { ...base, positionExperience: { CB: 80, ST: 35 } }, aoFechar: () => {} }));
  assert.ok(com.includes('ficha-experiencia') && (com.match(/ficha-exp-posicao/g) ?? []).length === 10 && com.includes('Zagueiro') && com.includes('>80<'));
  // resumo de fim de jogo: placar final e gols
  const pv = { ...criarPartidaDemo(), periodo: 'fim' as const, placar: [2, 1] as [number, number],
    eventos: [{ segundos: 61, texto: 'GOL! Fulano', tipo: 'goal', lado: 0 as const }, { segundos: 90, texto: 'Falta', tipo: 'foul' }] };
  const html = renderToStaticMarkup(createElement(ResumoFinal, { partida: pv }));
  assert.ok(html.includes('2 – 1') && html.includes('GOL! Fulano') && !html.includes('Falta'));
  { // Fase 8: IA adaptativa do visitante gera eventos 'tacticChange'/'substitution' só com o adversário bloqueado
    const run = (ia: boolean) => { const f = criarFonteMotor(11, undefined, true, ia); for (let k = 0; k < 5400 && !f.terminou(); k++) f.avancar(1); return f.ler().eventos ?? []; };
    const comIA = run(true), semIA = run(false);
    const ia = comIA.filter((e) => e.tipo === 'tacticChange' || e.tipo === 'substitution');
    assert.ok(semIA.every((e) => e.tipo !== 'tacticChange' && e.tipo !== 'substitution'), 'sem IA, sem mudança tática nem troca');
    assert.ok(ia.every((e) => e.lado === 1), 'IA só age no visitante');
    assert.ok(ia.every((e) => e.ia === true), 'eventos da IA vêm marcados (ia) com o adversário bloqueado');
    assert.ok(semIA.every((e) => !e.ia), 'sem IA, nenhum evento marcado');
    { // painel da tática da IA: `inicial` é a do começo; ler() reflete as mudanças em jogo
      const f = criarFonteMotor(11, undefined, true, true);
      assert.deepEqual(f.taticas!.inicial!(1), f.taticas!.ler(1), 'no início, tática atual = inicial');
      const ini = f.taticas!.inicial!(1);
      for (let k = 0; k < 5400 && !f.terminou(); k++) f.avancar(1);
      assert.deepEqual(f.taticas!.inicial!(1), ini, 'inicial não muda durante a partida');
    }
    console.log(`  IA adaptativa (semente 11, 90 min): ${ia.length} ações (${ia.map((e) => e.texto).slice(0, 3).join(' | ')})`);
    assert.ok(ia.length > 0, 'a IA fez ao menos uma mudança/troca em 90 min');
  }
  // ===== sessão 08/12: rótulo de intervalo =====
{
  const f = criarFonteMotor(3, 6, true);
  assert.equal(f.ler().noIntervalo, undefined);
  f.avancar(10); // para sozinho no instante do intervalo
  assert.equal(f.ler().noIntervalo, true, 'parado no intervalo');
  f.avancar(2);
  assert.equal(f.ler().noIntervalo, undefined, 'o 2º tempo começou');
}

console.log('unit UI OK');
})();

// ===== sessão 03/12: resp. 5 (pausa no intervalo), 8 (chutes para fora/bloqueados), 14 (adversário pela IA) =====
{
  // intervalo: a fonte para no instante do intervalo e avisa UMA vez; o relógio não passa do intervalo
  const f = criarFonteMotor(5, 6, true);
  f.avancar(100);
  assert.equal(f.consumirIntervalo?.(), true, 'avisa o intervalo');
  assert.equal(f.consumirIntervalo?.(), false, 'só avisa uma vez');
  const vi = f.ler();
  assert.equal(vi.periodo, 'segundo');
  assert.ok(vi.segundos >= 6 && vi.segundos < 6.5, `parou no intervalo (${vi.segundos})`);
  f.avancar(100); // continuar: vai até o fim
  assert.equal(f.terminou(), true);
  assert.equal(f.consumirIntervalo?.(), false);
  // adversário pela IA (resp. 14): titulares do visitante = aiTeamSetup
  const g = criarFonteMotor(7, undefined, true, true);
  const [, foraC] = createDemoClubs(7);
  const esperado = aiTeamSetup(foraC);
  const real = g.escalacao!.setups()[1];
  assert.equal(real.formationWithBall, esperado.formationWithBall);
  assert.deepEqual(real.slotsWithBall, esperado.slotsWithBall);
  // estatísticas: linhas novas existem no fallback por eventos
  const st = estatisticasView({ ...createMatch(...createDemoClubs(1), { seed: 1 }), stats: undefined, events: [
    { t: 1, type: 'shotOffTarget', side: 'home', text: 'x' }, { t: 2, type: 'shotBlocked', side: 'away', text: 'y' }] } as any);
  assert.deepEqual(st.finalizacoesParaFora, [1, 0]);
  assert.deepEqual(st.finalizacoesBloqueadas, [1, 0]); // bloqueio do visitante = chute da casa bloqueado
  console.log('unit 03/12 OK');
}

// rascunhos da Escalação/Tática (14/12)
{
  assert.equal(canonico({ b: 1, a: { x: {} } }), canonico({ b: 1 }), 'ordem das chaves e objetos vazios não contam');
  const loja: LojaRascunhos = new Map();
  const partida = { altura: 5 };
  assert.deepEqual(lerRascunho(loja, 'tat-0', partida), { valor: partida, pendente: false });
  gravarRascunho(loja, 'tat-0', partida, { altura: 9 });
  assert.deepEqual(lerRascunho(loja, 'tat-0', { altura: 5 }), { valor: { altura: 9 }, pendente: true });
  // voltou ao valor da partida: deixa de ser rascunho
  gravarRascunho(loja, 'tat-0', partida, { altura: 5 });
  assert.equal(loja.size, 0);
  // a partida mudou por baixo (IA, substituição): o rascunho antigo é descartado
  gravarRascunho(loja, 'tat-0', partida, { altura: 9 });
  assert.deepEqual(lerRascunho(loja, 'tat-0', { altura: 2 }), { valor: { altura: 2 }, pendente: false });
  assert.equal(loja.size, 0);
  console.log('unit 14/12 OK');
}

// 26/12: motivo do cartão e barreira (ligações do adaptador)
{
  const [c, f] = createDemoClubs(1);
  const s: any = createMatch(c, f, { seed: 1 });
  const lados = s.players.filter((p: any) => p.side === 'away' && !p.isGoalkeeper).slice(0, 4).map((p: any) => p.playerId);
  s.ball = { ...s.ball, freeKick: { side: 'home', wall: lados } };
  s.events = [{ t: 5, type: 'yellowCard', side: 'home', text: 'Amarelo: X', reason: 'reckless' }, { t: 9, type: 'redCard', side: 'away', text: 'Expulsão: Y', reason: 'seriousFoulPlay' }];
  const v = paraView(s, c, f);
  assert.deepEqual(v.barreiraIds, lados);
  assert.equal(v.reinicio?.tipo, 'freeKick');
  assert.equal(v.eventos?.[0].motivo, 'reckless');
  assert.equal(v.eventos?.[1].motivo, 'seriousFoulPlay');
  assert.equal(origemEscanteio('x'), '');
  assert.equal(motivoCartao('reckless'), 'jogo imprudente');
  assert.equal(motivoCartao('zzz'), '');
  delete s.ball.freeKick;
  assert.equal(paraView(s, c, f).barreiraIds, undefined);
  console.log('unit 26/12 OK');
}

// 28/12: sprites dos jogadores (estado e direção pelo movimento)
{
  assert.equal(escolherEstado(0, 0, 1, 1, 0).banda, 'parado_frente');
  assert.equal(escolherEstado(0, 0, 1, -1, 0).banda, 'parado_costas');
  assert.equal(escolherEstado(0, -6, 0, -1, 3).banda, 'corrida_b'); // sobe correndo (para a bola): sem recuo
  assert.equal(escolherEstado(0, 6, 0, 1, 3).banda, 'corrida_a');
  assert.equal(escolherEstado(-6, 0, -1, 0, 3).espelhar, true);
  assert.equal(escolherEstado(0, -2, 0, 1, 3).banda, 'costas_andando'); // recua de costas olhando a bola
  assert.equal(escolherEstado(2, 0, 0, 1, 3).banda, 'lateral'); // desloca de lado
  assert.equal(escolherEstado(1.5, 0, 1, 0, 3).banda, 'caminhada_a');
  assert.equal(uniformePara('#f2c230', distanciaCor), 'amarelo');
  assert.equal(uniformePara('#d8d8d8', distanciaCor), 'branco');
  console.log('unit 28/12 (sprites) OK');
}
