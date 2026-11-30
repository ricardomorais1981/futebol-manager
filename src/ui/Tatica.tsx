// Fase 4 (itens 121–122, 125) e Fase 10 (item 145): tela tática com as instruções coletivas
// com e sem posse (Doc. Mestre 5.3–5.4), intensidade 0–10. Aplicar durante a partida chama
// setCollectiveInstructions do motor (alteração tática). Validação: validateCollectiveInstructions.
// Rótulos em português: INSTRUCTION_LABELS_PT (do motor).
import { useState } from 'react';
import { INSTRUCTION_LABELS_PT, WITH_BALL_INSTRUCTION_KEYS, WITHOUT_BALL_INSTRUCTION_KEYS } from '../game-engine/index';
import type { CollectiveInstructions } from '../game-engine/types';
import type { FontePartida } from './fonte';
import { t } from './i18n';
import type { ChaveTexto } from './i18n';
import { InstrucoesIndividuais } from './InstrucoesIndividuais';

type Tat = NonNullable<FontePartida['taticas']>;

// Grupos (Ataque / Meio-campo / Defesa) na ordem do Documento Mestre: itens 25–33, 34–42, 43–51 e 52–55, 56–59, 60–63.
const GRUPOS_COM: [ChaveTexto, number, number][] = [['ataque', 0, 9], ['meioCampo', 9, 18], ['defesa', 18, 27]];
const GRUPOS_SEM: [ChaveTexto, number, number][] = [['ataque', 0, 4], ['meioCampo', 4, 8], ['defesa', 8, 12]];

function Coluna({ titulo, chaves, grupos, valores, mudar, prefixo }: {
  titulo: string; chaves: readonly string[]; grupos: [ChaveTexto, number, number][];
  valores: Record<string, number>; mudar: (k: string, v: number) => void; prefixo: string;
}) {
  return (
    <section>
      <h3>{titulo}</h3>
      {grupos.map(([g, a, b]) => (
        <div key={g} className="tat-grupo">
          <h4>{t(g)}</h4>
          {chaves.slice(a, b).map((k) => (
            <label key={k} className="tat-linha">
              <span className="rot">{(INSTRUCTION_LABELS_PT as Record<string, string>)[k] ?? k}
                {k === 'pressDirection' && <small className="dica-escala">{t('escalaDirecao')}</small>}</span>
              <input type="range" min={0} max={10} step={1} value={valores[k]} data-testid={`${prefixo}-${k}`}
                onChange={(e: { target: { value: string } }) => mudar(k, Number(e.target.value))} />
              <span className="val">{valores[k]}</span>
            </label>
          ))}
        </div>
      ))}
    </section>
  );
}

export function Tatica({ tat, nomes, aoAplicar, esc, ind, aoAlterarEmJogo }: { tat: Tat; nomes: [string, string]; aoAplicar: () => void; esc?: NonNullable<FontePartida['escalacao']>; ind?: NonNullable<FontePartida['individuais']>; aoAlterarEmJogo?: () => void }) {
  const [lado, setLado] = useState<0 | 1>(0);
  const [rascunhos, setRascunhos] = useState<[CollectiveInstructions, CollectiveInstructions]>(() => [tat.ler(0), tat.ler(1)]);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const ins = rascunhos[lado];
  const mudar = (grupo: 'withBall' | 'withoutBall') => (k: string, v: number) => {
    const r: [CollectiveInstructions, CollectiveInstructions] = [...rascunhos] as [CollectiveInstructions, CollectiveInstructions];
    r[lado] = { ...ins, [grupo]: { ...ins[grupo], [k]: v } } as CollectiveInstructions;
    setRascunhos(r);
    setMsg(null);
  };
  const aplicar = () => {
    const erros = tat.aplicar(lado, ins);
    setMsg(erros.length ? { ok: false, texto: erros.join('; ') } : { ok: true, texto: t('taticaAplicada') });
    if (!erros.length) aoAplicar();
  };
  return (
    <div className="tatica" data-testid="tela-tatica">
      <div className="esc-topo">
        {[0, 1].map((l) => (
          <button key={l} className={l === lado ? 'ativo' : ''} data-testid={`tat-lado-${l}`} onClick={() => { setLado(l as 0 | 1); setMsg(null); }}>{nomes[l]}</button>
        ))}
        <button className="aplicar" data-testid="tat-aplicar" onClick={aplicar}>{t('aplicarTatica')}</button>
        {msg && <span className={msg.ok ? 'ok' : 'erro'} data-testid={msg.ok ? 'tat-ok' : 'tat-erros'}>{msg.texto}</span>}
      </div>
      <div className="tat-colunas">
        <Coluna titulo={t('comPosse')} chaves={WITH_BALL_INSTRUCTION_KEYS} grupos={GRUPOS_COM} valores={ins.withBall} mudar={mudar('withBall')} prefixo="tat-com" />
        <Coluna titulo={t('semPosse')} chaves={WITHOUT_BALL_INSTRUCTION_KEYS} grupos={GRUPOS_SEM} valores={ins.withoutBall} mudar={mudar('withoutBall')} prefixo="tat-sem" />
      </div>
      <p className="nota">{t('notaTatica')}</p>
      {esc && <div key={lado}><InstrucoesIndividuais esc={esc} ind={ind} lado={lado} aoAplicar={aoAplicar} aoAlterarEmJogo={aoAlterarEmJogo} /></div>}
    </div>
  );
}
