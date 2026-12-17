// Fase 4 (itens 121–122, 125) e Fase 10 (item 145): tela tática com as instruções coletivas
// com e sem posse (Doc. Mestre 5.3–5.4), intensidade 0–10. Aplicar durante a partida chama
// setCollectiveInstructions do motor (alteração tática). Validação: validateCollectiveInstructions.
// Rótulos em português: INSTRUCTION_LABELS_PT (do motor).
import { useState } from 'react';
import { COLLECTIVE_INSTRUCTIONS_WITH_EFFECT, LOOSE_BALL_CHASERS_LABEL_PT, LOOSE_BALL_CHASERS_MAX, INSTRUCTION_LABELS_PT, WITH_BALL_INSTRUCTION_KEYS, WITHOUT_BALL_INSTRUCTION_KEYS } from '../game-engine/index';
import type { CollectiveInstructions } from '../game-engine/types';
import type { FontePartida } from './fonte';
import { t } from './i18n';
import type { ChaveTexto } from './i18n';
import { InstrucoesIndividuais } from './InstrucoesIndividuais';
import { useRascunho } from './rascunho';
import type { LojaRascunhos } from './rascunho';

type Tat = NonNullable<FontePartida['taticas']>;

// Grupos (Ataque / Meio-campo / Defesa) na ordem do Documento Mestre: itens 25–33, 34–42, 43–51 e 52–55, 56–59, 60–63.
const GRUPOS_COM: [ChaveTexto, number, number][] = [['ataque', 0, 9], ['meioCampo', 9, 18], ['defesa', 18, 27]];
const GRUPOS_SEM: [ChaveTexto, number, number][] = [['ataque', 0, 4], ['meioCampo', 4, 8], ['defesa', 8, 12]];

function Coluna({ titulo, chaves, grupos, valores, mudar, prefixo, inicial }: {
  titulo: string; chaves: readonly string[]; grupos: [ChaveTexto, number, number][];
  valores: Record<string, number>; mudar: (k: string, v: number) => void; prefixo: string;
  /** valores do início da partida: o que for diferente é destacado (painel da IA) */
  inicial?: Record<string, number>;
}) {
  return (
    <section>
      <h3>{titulo}</h3>
      {grupos.map(([g, a, b]) => (
        <div key={g} className="tat-grupo">
          <h4>{t(g)}</h4>
          {chaves.slice(a, b).map((k) => (
            <label key={k} className={`tat-linha${inicial && inicial[k] !== valores[k] ? ' mudou' : ''}`} data-mudou={inicial && inicial[k] !== valores[k] ? '1' : undefined}>
              <span className="rot">{(INSTRUCTION_LABELS_PT as Record<string, string>)[k] ?? k}
                {!(COLLECTIVE_INSTRUCTIONS_WITH_EFFECT as readonly string[]).includes(k) && <small className="sem-efeito" data-testid="sem-efeito">{t('semEfeito')}</small>}
                {k === 'pressDirection' && <small className="dica-escala">{t('escalaDirecao')}</small>}</span>
              <input type="range" min={0} max={10} step={1} value={valores[k]} data-testid={`${prefixo}-${k}`}
                onChange={(e: { target: { value: string } }) => mudar(k, Number(e.target.value))} />
              <span className="val">{valores[k]}{inicial && inicial[k] !== valores[k] && <small className="era" data-testid={`${prefixo}-${k}-era`}> ({inicial[k]})</small>}</span>
            </label>
          ))}
        </div>
      ))}
    </section>
  );
}

export function Tatica({ tat, nomes, aoAplicar, esc, ind, aoAlterarEmJogo, bloqueado, loja }: {
  loja: LojaRascunhos;
  tat: Tat; nomes: [string, string]; aoAplicar: () => void; esc?: NonNullable<FontePartida['escalacao']>; ind?: NonNullable<FontePartida['individuais']>; aoAlterarEmJogo?: () => void;
  /** lado só leitura (resp. 14: adversário bloqueado quando a IA da Fase 8 existir) */
  bloqueado?: (lado: 0 | 1) => boolean;
}) {
  const [lado, setLado] = useState<0 | 1>(0);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ins, setIns, pendenteTat] = useRascunho<CollectiveInstructions>(loja, `tat-${lado}`, tat.ler(lado));
  const [bolaLivre, setBolaLivre, pendenteBola] = useRascunho<number>(loja, `bola-${lado}`, tat.bolaLivre?.ler(lado) ?? 1);
  const soLeitura = bloqueado?.(lado) ?? false;
  // painel da IA: no lado bloqueado compara a tática atual com a do início da partida
  const inicial = soLeitura ? tat.inicial?.(lado) : undefined;
  const nMudou = inicial
    ? (['withBall', 'withoutBall'] as const).reduce((n, g) => n + Object.keys(ins[g]).filter((k) => (ins[g] as Record<string, number>)[k] !== (inicial[g] as Record<string, number>)[k]).length, 0)
    : 0;
  const mudar = (grupo: 'withBall' | 'withoutBall') => (k: string, v: number) => {
    setIns({ ...ins, [grupo]: { ...ins[grupo], [k]: v } } as CollectiveInstructions);
    setMsg(null);
  };
  const aplicar = () => {
    const erros = [...tat.aplicar(lado, ins), ...(tat.bolaLivre?.aplicar(lado, bolaLivre) ?? [])];
    setMsg(erros.length ? { ok: false, texto: erros.join('; ') } : { ok: true, texto: t('taticaAplicada') });
    if (!erros.length) aoAplicar();
  };
  return (
    <div className="tatica" data-testid="tela-tatica">
      <div className="esc-topo">
        {[0, 1].map((l) => (
          <button key={l} className={l === lado ? 'ativo' : ''} data-testid={`tat-lado-${l}`} onClick={() => { setLado(l as 0 | 1); setMsg(null); }}>{nomes[l]}</button>
        ))}
        <span className="aviso-pausa" data-testid="aviso-pausa">{t('avisoPausado')}</span>
        {soLeitura && <span className="aviso-bloqueado" data-testid="tat-bloqueado">{t('somenteLeitura')}</span>}
        <button className="aplicar" data-testid="tat-aplicar" onClick={aplicar} disabled={soLeitura}>{t('aplicarTatica')}</button>
        {msg && <span className={msg.ok ? 'ok' : 'erro'} data-testid={msg.ok ? 'tat-ok' : 'tat-erros'}>{msg.texto}</span>}
        {!soLeitura && (pendenteTat || pendenteBola) && <span className="pendente" data-testid="tat-pendente" role="status">{t('naoAplicado')}</span>}
      </div>
      {inicial && (
        <p className={`ia-resumo${nMudou ? ' mudou' : ''}`} data-testid="ia-resumo" role="status">
          <b>{t('iaTaticaAtual')}.</b> {nMudou ? t('iaMudou').replace('{n}', String(nMudou)) : t('iaSemMudancas')}
        </p>
      )}
      <fieldset className="tat-bloco" disabled={soLeitura}>
      {tat.bolaLivre && (
        <label className="tat-linha bola-livre">
          <span className="rot">{LOOSE_BALL_CHASERS_LABEL_PT}<small className="dica-escala">{t('dicaBolaLivre')}</small></span>
          <input type="range" min={1} max={LOOSE_BALL_CHASERS_MAX} step={1} value={bolaLivre} data-testid="tat-bola-livre"
            onChange={(e: { target: { value: string } }) => { setBolaLivre(Number(e.target.value)); setMsg(null); }} />
          <span className="val">{bolaLivre}</span>
        </label>
      )}
      <div className="tat-colunas">
        <Coluna titulo={t('comPosse')} chaves={WITH_BALL_INSTRUCTION_KEYS} grupos={GRUPOS_COM} valores={ins.withBall} mudar={mudar('withBall')} prefixo="tat-com" inicial={inicial?.withBall} />
        <Coluna titulo={t('semPosse')} chaves={WITHOUT_BALL_INSTRUCTION_KEYS} grupos={GRUPOS_SEM} valores={ins.withoutBall} mudar={mudar('withoutBall')} prefixo="tat-sem" inicial={inicial?.withoutBall} />
      </div>
      <p className="nota">{t('notaTatica')}</p>
      </fieldset>
      {/* celular: a lista é longa; com alteração pendente, o "Aplicar" acompanha o rodapé da tela */}
      {!soLeitura && (pendenteTat || pendenteBola) && (
        <div className="barra-aplicar" data-testid="tat-barra-aplicar">
          <span>{t('naoAplicado')}</span>
          <button data-testid="tat-aplicar-rodape" onClick={aplicar}>{t('aplicarTatica')}</button>
        </div>
      )}
      {/* fora do fieldset: no lado somente leitura ainda dá para escolher o jogador e ver as individuais dele */}
      {esc && <div key={lado}><InstrucoesIndividuais loja={loja} esc={esc} ind={ind} lado={lado} aoAplicar={aoAplicar} aoAlterarEmJogo={aoAlterarEmJogo} soLeitura={soLeitura} /></div>}
    </div>
  );
}
