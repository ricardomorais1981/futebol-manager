// Fase 4, itens 123–124: instruções individuais com e sem posse (Doc. Mestre 5.5).
// Chave presente = instrução ativada (intensidade 0–10); ausente = não ativada.
// Só jogadores de linha dos 11 (instruções do goleiro pendentes no documento).
// Alteração em jogo (item 145): "Aplicar na partida" muda os jogadores alterados com
// setPlayerIndividualInstructions (tempo de reação do motor), sem reiniciar.
import { useState } from 'react';
import { INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT, INDIVIDUAL_INSTRUCTION_LABELS_PT, INDIVIDUAL_WITH_BALL_KEYS, INDIVIDUAL_WITHOUT_BALL_KEYS, FORMATIONS } from '../game-engine/index';
import type { IndividualInstructions, TeamSetup } from '../game-engine/types';
import type { FontePartida } from './fonte';
import { t } from './i18n';
import { useRascunho } from './rascunho';
import type { LojaRascunhos } from './rascunho';

type Esc = NonNullable<FontePartida['escalacao']>;
type Grupo = 'withBall' | 'withoutBall';

/** ativa/desativa (valor null) ou ajusta uma instrução individual de um jogador */
export function definirIndividual(s: TeamSetup, playerId: string, grupo: Grupo, chave: string, valor: number | null): TeamSetup {
  const todas = { ...(s.individualInstructions ?? {}) } as Record<string, IndividualInstructions>;
  const atual: IndividualInstructions = { ...(todas[playerId] ?? {}) };
  const g = { ...((atual[grupo] ?? {}) as Record<string, number>) };
  if (valor === null) delete g[chave];
  else g[chave] = valor;
  (atual as Record<string, unknown>)[grupo] = g;
  todas[playerId] = atual;
  return { ...s, individualInstructions: todas };
}

/** sem nenhuma instrução ativada → undefined (o motor remove o jogador do mapa); grupos vazios saem */
export function normalizarIndividual(ins: IndividualInstructions | undefined): IndividualInstructions | undefined {
  if (!ins) return undefined;
  const out: IndividualInstructions = {};
  if (Object.keys(ins.withBall ?? {}).length) out.withBall = ins.withBall;
  if (Object.keys(ins.withoutBall ?? {}).length) out.withoutBall = ins.withoutBall;
  return out.withBall || out.withoutBall ? out : undefined;
}

export function InstrucoesIndividuais({ esc, ind, lado, aoAplicar, aoAlterarEmJogo, loja, soLeitura = false }: { soLeitura?: boolean; loja: LojaRascunhos; esc: Esc; ind?: NonNullable<FontePartida['individuais']>; lado: 0 | 1; aoAplicar: () => void; aoAlterarEmJogo?: () => void }) {
  const clube = esc.clubes()[lado];
  // escalação ATUAL da partida (com as substituições): quem entrou pode receber instrução, quem saiu não
  const atual = (): TeamSetup => (ind && esc.setupsPartida ? esc.setupsPartida() : esc.setups())[lado];
  // rascunho: só as instruções individuais; a base inclui a escalação (substituição descarta o rascunho)
  const agora = atual();
  const [rasc, setRasc, pendente] = useRascunho(loja, `ind-${lado}`, { formacao: agora.formationWithBall, slots: agora.slotsWithBall, individuais: agora.individualInstructions ?? {} });
  const setup: TeamSetup = { ...agora, individualInstructions: rasc.individuais };
  const setSetup = (n: TeamSetup) => setRasc({ ...rasc, individuais: n.individualInstructions ?? {} });
  const linha = FORMATIONS[setup.formationWithBall].slots.filter((sl) => sl.role !== 'GK').map((sl) => ({ id: setup.slotsWithBall[sl.index]!, label: sl.label }));
  const [jogadorId, setJogadorId] = useState<string>(linha[0]?.id ?? '');
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const ins = (setup.individualInstructions ?? {})[jogadorId] ?? {};
  const mudar = (grupo: Grupo, k: string, v: number | null) => { setSetup(definirIndividual(setup, jogadorId, grupo, k, v)); setMsg(null); };
  const aplicar = () => {
    // parte do setup atual (pode ter instruções coletivas aplicadas depois de abrir esta tela)
    const erros = esc.aplicar(lado, { ...esc.setups()[lado], individualInstructions: setup.individualInstructions ?? {} });
    setMsg(erros.length ? { ok: false, texto: erros.join('; ') } : { ok: true, texto: t('escalacaoAplicada') });
    if (!erros.length) aoAplicar();
  };
  const aplicarEmJogo = () => {
    if (!ind) return;
    // aplica todos os jogadores cujo rascunho difere do que está na partida (não só o selecionado)
    const naPartida = atual().individualInstructions ?? {};
    const erros: string[] = [];
    let n = 0;
    for (const { id } of linha) {
      const rasc = normalizarIndividual((setup.individualInstructions ?? {})[id]);
      if (JSON.stringify(rasc ?? null) === JSON.stringify(normalizarIndividual(naPartida[id]) ?? null)) continue;
      erros.push(...ind.aplicar(lado, id, rasc));
      n++;
    }
    setMsg(erros.length ? { ok: false, texto: erros.join('; ') } : { ok: true, texto: `${t('individualAplicada')} (${n})` });
    if (!erros.length) aoAlterarEmJogo?.();
  };
  const nome = (id: string) => clube.squad.find((p) => p.id === id);
  const bloco = (grupo: Grupo, chaves: readonly string[], titulo: string) => {
    const vals = (ins[grupo] ?? {}) as Record<string, number>;
    return (
      <section>
        <h4>{titulo}</h4>
        {chaves.map((k) => {
          const ativa = typeof vals[k] === 'number';
          return (
            <label key={k} className={`tat-linha ind ${ativa ? '' : 'desativada'}`}>
              <input type="checkbox" checked={ativa} disabled={soLeitura} data-testid={`ind-${grupo}-${k}-ativa`}
                onChange={() => mudar(grupo, k, ativa ? null : 5)} />
              <span className="rot">{(INDIVIDUAL_INSTRUCTION_LABELS_PT as Record<string, string>)[k] ?? k}
                {!(INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT as readonly string[]).includes(k) && <small className="sem-efeito" data-testid="sem-efeito-ind">{t('semEfeito')}</small>}</span>
              <input type="range" min={0} max={10} step={1} value={ativa ? vals[k] : 5} disabled={!ativa || soLeitura} aria-label={`${(INDIVIDUAL_INSTRUCTION_LABELS_PT as Record<string, string>)[k] ?? k} (0–10)`} data-testid={`ind-${grupo}-${k}`}
                onChange={(e: { target: { value: string } }) => mudar(grupo, k, Number(e.target.value))} />
              <span className="val">{ativa ? vals[k] : '—'}</span>
            </label>
          );
        })}
      </section>
    );
  };
  return (
    <div className={`individuais${soLeitura ? ' so-leitura' : ''}`} data-testid="tela-individuais">
      <div className="esc-topo">
        <span className="rotulo">{t('instrucoesIndividuais')}:</span>
        <select data-testid="ind-jogador" aria-label={t('instrucoesIndividuais')} value={jogadorId} onChange={(e: { target: { value: string } }) => setJogadorId(e.target.value)}>
          {linha.map((l) => <option key={l.id} value={l.id}>{l.label} · {nome(l.id)?.shirtNumber} {nome(l.id)?.name}{normalizarIndividual((setup.individualInstructions ?? {})[l.id]) ? ' ★' : ''}</option>)}
        </select>
        {ind
          ? <button className="aplicar" data-testid="ind-aplicar-jogo" disabled={soLeitura} onClick={aplicarEmJogo}>{t('aplicarIndividualJogo')}</button>
          : <button className="aplicar" data-testid="ind-aplicar" disabled={soLeitura} onClick={aplicar}>{t('aplicarEscalacao')}</button>}
        {msg && <span className={msg.ok ? 'ok' : 'erro'} data-testid={msg.ok ? 'ind-ok' : 'ind-erros'}>{msg.texto}</span>}
        {pendente && <span className="pendente" data-testid="ind-pendente" role="status">{t('naoAplicado')}</span>}
      </div>
      <div className="tat-colunas">
        {bloco('withBall', INDIVIDUAL_WITH_BALL_KEYS, t('comPosseInd'))}
        {bloco('withoutBall', INDIVIDUAL_WITHOUT_BALL_KEYS, t('semPosseInd'))}
      </div>
      <p className="nota">{t(ind ? 'notaIndividuaisJogo' : 'notaIndividuais')}</p>
    </div>
  );
}
