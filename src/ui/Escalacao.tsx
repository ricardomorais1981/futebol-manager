// Fases 2–3 (itens 117–120): elenco, seleção dos 11 titulares e formações com/sem posse.
// Regras do Doc. Mestre 5.1: 10 formações; qualquer jogador em qualquer posição;
// os MESMOS 11 nas duas formações; o treinador pode trocar jogadores entre posições.
// A validação é sempre a do motor (validateTeamSetup); a interface não cria regras.
import { useState } from 'react';
import { DETAILED_POSITION_LABELS_PT, FORMATIONS, FORMATION_IDS, computeRoleSuitability, detailedPositionsOf, withFormationWithoutBall } from '../game-engine/index';
import type { DetailedPosition } from '../game-engine/index';
import type { Club, FormationId, Player, SlotRole, TeamSetup } from '../game-engine/types';
import type { FontePartida } from './fonte';
import { t } from './i18n';
import { FichaJogador } from './FichaJogador';
import { Substituicoes } from './Substituicoes';
import { useRascunho } from './rascunho';
import type { LojaRascunhos } from './rascunho';

type Esc = NonNullable<FontePartida['escalacao']>;

/** troca/insere um jogador numa posição da formação com posse, mantendo os mesmos 11 na formação sem posse */
export function escolherTitular(s: TeamSetup, slot: number, novoId: string): TeamSetup {
  const antigo = s.slotsWithBall[slot];
  if (antigo === novoId) return s;
  const comBola = [...s.slotsWithBall];
  const semBola = [...s.slotsWithoutBall];
  const outro = comBola.indexOf(novoId);
  if (outro >= 0) {
    // já é titular: troca de posição só na formação com posse
    comBola[outro] = antigo;
    comBola[slot] = novoId;
  } else {
    // reserva entra no lugar do titular nas duas formações
    comBola[slot] = novoId;
    const k = semBola.indexOf(antigo);
    if (k >= 0) semBola[k] = novoId;
  }
  return { ...s, slotsWithBall: comBola, slotsWithoutBall: semBola };
}

/** o motor só aceita instrução individual de jogador de linha entre os 11: quem foi para o banco
 *  (ou para o gol) perde as suas, como já acontece na substituição em jogo */
export function limparIndividuais(s: TeamSetup): TeamSetup {
  if (!s.individualInstructions) return s;
  const linha = new Set(s.slotsWithBall.slice(1));
  return { ...s, individualInstructions: Object.fromEntries(Object.entries(s.individualInstructions).filter(([id]) => linha.has(id))) };
}

/** troca dois titulares de posição na formação sem posse */
export function trocarSemPosse(s: TeamSetup, slot: number, novoId: string): TeamSetup {
  const semBola = [...s.slotsWithoutBall];
  const outro = semBola.indexOf(novoId);
  if (outro < 0) return s;
  semBola[outro] = semBola[slot];
  semBola[slot] = novoId;
  return { ...s, slotsWithoutBall: semBola };
}

function MiniCampo({ formacao, slots, clube }: { formacao: FormationId; slots: string[]; clube: Club }) {
  const num = (id: string) => clube.squad.find((p) => p.id === id)?.shirtNumber ?? '?';
  const nomeDe = (id: string) => clube.squad.find((p) => p.id === id)?.name ?? '';
  const pos = posicoesDetalhadas(formacao);
  return (
    <svg className="mini-campo" viewBox="-2 -2 109 72" role="img" aria-label={formacao}>
      <rect x="-2" y="-2" width="109" height="72" fill="#2e7d32" />
      <g fill="none" stroke="#ffffffcc" strokeWidth="0.5">
        <rect x="0" y="0" width="105" height="68" />
        <line x1="52.5" y1="0" x2="52.5" y2="68" />
        <circle cx="52.5" cy="34" r="9.15" />
        <rect x="0" y="13.84" width="16.5" height="40.32" />
        <rect x="88.5" y="13.84" width="16.5" height="40.32" />
      </g>
      {FORMATIONS[formacao].slots.map((sl) => (
        <g key={sl.index} transform={`translate(${sl.x} ${68 - sl.y})`}>
          <title>{`${pos[sl.index] ? DETAILED_POSITION_LABELS_PT[pos[sl.index]!] : sl.label} — ${num(slots[sl.index]!)} ${nomeDe(slots[sl.index]!)}`}</title>
          <circle r="3.2" fill={sl.role === 'GK' ? '#f2c230' : clube.colors.primary} stroke="#fff" strokeWidth="0.5" />
          <text y="1.3" textAnchor="middle" fontSize="3.6" fontWeight="700" fill={sl.role === 'GK' ? '#111' : '#fff'}>{num(slots[sl.index])}</text>
        </g>
      ))}
    </svg>
  );
}

/** Posições detalhadas (lista enxuta de 10, resp. 4/A) de cada slot; mapeamento slot→posição é PROPOSTA do MOTOR. */
export function posicoesDetalhadas(formacao: FormationId): (DetailedPosition | undefined)[] {
  try { return detailedPositionsOf(formacao); } catch { return []; }
}

/** Rótulo da posição detalhada (ex.: "Lateral direito") + sigla do slot da formação. */
function Posicao({ sigla, pos }: { sigla: string; pos?: DetailedPosition }) {
  return (
    <span className="pos" data-testid="esc-posicao" title={pos ? DETAILED_POSITION_LABELS_PT[pos] : sigla}>
      <b>{sigla}</b>{pos && <small data-testid="esc-pos-detalhada">{DETAILED_POSITION_LABELS_PT[pos]}</small>}
    </span>
  );
}

/** Adequação à Função (Doc. Mestre 2.5; cálculo do motor, pesos provisórios), 1–100.
 *  Com a posição detalhada, a experiência usada é a da posição (resp. 4 do Ricardo). */
function Adequacao({ jogador, papel, contexto, pos }: { jogador?: Player; papel: SlotRole; contexto: 'withBall' | 'withoutBall'; pos?: DetailedPosition }) {
  if (!jogador) return <span className="adeq" />;
  const v = Math.round(computeRoleSuitability(jogador, papel, contexto, pos));
  return <span className={`adeq ${v >= 70 ? 'alta' : v >= 50 ? 'media' : 'baixa'}`} title={t('adequacao')} data-testid="esc-adequacao">{v}</span>;
}

export function Escalacao({ esc, aoAplicar, subs, emCampo, energiaDe, emAndamento = false, bloqueado, aoSubstituir, loja }: {
  esc: Esc; aoAplicar: () => void;
  loja: LojaRascunhos;
  /** substituições em jogo (resp. 11) e ids em campo de cada lado */
  subs?: NonNullable<FontePartida['substituicoes']>; emCampo?: (lado: 0 | 1) => string[];
  energiaDe?: (lado: 0 | 1, id: string) => number | undefined;
  /** partida já começou (relógio > 0 e não terminou): mostra as substituições */
  emAndamento?: boolean;
  /** lado só leitura (resp. 14: adversário bloqueado quando a IA da Fase 8 existir) */
  bloqueado?: (lado: 0 | 1) => boolean;
  aoSubstituir?: () => void;
}) {
  const [lado, setLado] = useState<0 | 1>(0);
  // com a partida em andamento mostra a escalação atual da partida (com as substituições feitas)
  const atuais = (): [TeamSetup, TeamSetup] => (emAndamento && esc.setupsPartida ? esc.setupsPartida() : esc.setups());
  const [erros, setErros] = useState<string[]>([]);
  const [aplicado, setAplicado] = useState(false);
  const [fichaId, setFichaId] = useState<string | null>(null);
  const clube = esc.clubes()[lado];
  const soLeitura = bloqueado?.(lado) ?? false;
  // rascunho: só formações e jogadores; tática e instruções vêm sempre da partida
  const agora = atuais()[lado];
  const [quadro, setQuadro, pendente] = useRascunho(loja, `esc-${lado}`, {
    formationWithBall: agora.formationWithBall, formationWithoutBall: agora.formationWithoutBall,
    slotsWithBall: agora.slotsWithBall, slotsWithoutBall: agora.slotsWithoutBall,
  });
  const s: TeamSetup = { ...agora, ...quadro };
  const atualizar = (n: TeamSetup) => {
    setQuadro({ formationWithBall: n.formationWithBall, formationWithoutBall: n.formationWithoutBall, slotsWithBall: n.slotsWithBall, slotsWithoutBall: n.slotsWithoutBall });
    setAplicado(false);
    setErros([]);
  };
  const jogador = (id: string) => clube.squad.find((p) => p.id === id);
  const titulares = new Set(s.slotsWithBall);
  const posCom = posicoesDetalhadas(s.formationWithBall);
  const posSem = posicoesDetalhadas(s.formationWithoutBall);
  const reservas = clube.squad.filter((p) => !titulares.has(p.id));
  // posição que cada jogador ocupa AGORA na partida (não o rascunho ainda não aplicado)
  const naPartida = atuais()[lado];
  const slotAtual = (id: string) => {
    const i = naPartida.slotsWithBall.indexOf(id);
    if (i < 0) return undefined;
    return { papel: FORMATIONS[naPartida.formationWithBall].slots[i]!.role, pos: posicoesDetalhadas(naPartida.formationWithBall)[i] };
  };
  const aplicar = () => {
    const e = esc.aplicar(lado, limparIndividuais(s));
    setErros(e);
    if (e.length === 0) { setAplicado(true); aoAplicar(); }
  };

  return (
    <div className="escalacao" data-testid="tela-escalacao">
      <div className="esc-topo">
        {[0, 1].map((l) => (
          <button key={l} className={l === lado ? 'ativo' : ''} data-testid={`esc-lado-${l}`} onClick={() => { setLado(l as 0 | 1); setErros([]); setAplicado(false); }}>
            {esc.clubes()[l].name}
          </button>
        ))}
        <span className="aviso-pausa" data-testid="aviso-pausa">{t('avisoPausado')}</span>
        {soLeitura && <span className="aviso-bloqueado" data-testid="esc-bloqueado">{t('somenteLeitura')}</span>}
        <button className="aplicar" data-testid="esc-aplicar" onClick={aplicar} disabled={soLeitura}>{t('aplicarEscalacao')}</button>
        {aplicado && <span className="ok" data-testid="esc-ok">{t('escalacaoAplicada')}</span>}
        {erros.length > 0 && <span className="erro" data-testid="esc-erros">{erros.join('; ')}</span>}
        {!soLeitura && pendente && <span className="pendente" data-testid="esc-pendente" role="status">{t('naoAplicado')}</span>}
      </div>
      {emAndamento && subs && emCampo && !soLeitura && (
        <div key={lado}><Substituicoes subs={subs} clube={clube} lado={lado} emCampo={emCampo(lado)}
          posicaoDe={(id) => { const pos = slotAtual(id)?.pos; return pos ? DETAILED_POSITION_LABELS_PT[pos] : undefined; }}
          energiaDe={(id) => energiaDe?.(lado, id)}
          adequacaoDe={(saiId, entraId) => { const sl = slotAtual(saiId); const p = jogador(entraId); return sl && p ? Math.round(computeRoleSuitability(p, sl.papel, 'withBall', sl.pos)) : undefined; }}
          aoSubstituir={() => { aoSubstituir?.(); setErros([]); setAplicado(false); }} /></div>
      )}
      {/* somente leitura: só os campos de edição ficam desativados; as fichas continuam abrindo (resp. 14: "o usuário só vê") */}
      <div className={`esc-colunas${soLeitura ? ' so-leitura' : ''}`}>
        <section>
          <h3>{t('formacaoComPosse')}
            <select disabled={soLeitura} data-testid="esc-form-com" aria-label={t('formacaoComPosse')} value={s.formationWithBall}
              onChange={(e: { target: { value: string } }) => atualizar(withFormationWithoutBall({ ...s, formationWithBall: e.target.value as FormationId }, s.formationWithoutBall))}>
              {FORMATION_IDS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </h3>
          <MiniCampo formacao={s.formationWithBall} slots={s.slotsWithBall} clube={clube} />
          <ol className="esc-slots">
            {FORMATIONS[s.formationWithBall].slots.map((sl) => (
              <li key={sl.index}>
                <Posicao sigla={sl.label} pos={posCom[sl.index]} />
                <button className="info" title={t('verFicha')} aria-label={`${t('verFicha')}: ${jogador(s.slotsWithBall[sl.index]!)?.name ?? sl.label}`} data-testid={`esc-ficha-${sl.index}`} onClick={() => setFichaId(s.slotsWithBall[sl.index]!)}>i</button>
                <Adequacao jogador={jogador(s.slotsWithBall[sl.index]!)} papel={sl.role} contexto="withBall" pos={posCom[sl.index]} />
                <select disabled={soLeitura} data-testid={`esc-com-${sl.index}`} aria-label={`${t('formacaoComPosse')}: ${sl.label}`} value={s.slotsWithBall[sl.index]} onChange={(e: { target: { value: string } }) => atualizar(escolherTitular(s, sl.index, e.target.value))}>
                  {clube.squad.map((p) => (
                    <option key={p.id} value={p.id}>{p.shirtNumber} · {p.name}{titulares.has(p.id) ? '' : ` (${t('reserva')})`}</option>
                  ))}
                </select>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h3>{t('formacaoSemPosse')}
            <select disabled={soLeitura} data-testid="esc-form-sem" aria-label={t('formacaoSemPosse')} value={s.formationWithoutBall} onChange={(e: { target: { value: string } }) => atualizar(withFormationWithoutBall(s, e.target.value as FormationId))}>
              {FORMATION_IDS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </h3>
          <MiniCampo formacao={s.formationWithoutBall} slots={s.slotsWithoutBall} clube={clube} />
          <ol className="esc-slots">
            {FORMATIONS[s.formationWithoutBall].slots.map((sl) => (
              <li key={sl.index}>
                <Posicao sigla={sl.label} pos={posSem[sl.index]} />
                <Adequacao jogador={jogador(s.slotsWithoutBall[sl.index]!)} papel={sl.role} contexto="withoutBall" pos={posSem[sl.index]} />
                <select disabled={soLeitura} data-testid={`esc-sem-${sl.index}`} aria-label={`${t('formacaoSemPosse')}: ${sl.label}`} value={s.slotsWithoutBall[sl.index]} onChange={(e: { target: { value: string } }) => atualizar(trocarSemPosse(s, sl.index, e.target.value))}>
                  {s.slotsWithBall.map((id) => (
                    <option key={id} value={id}>{jogador(id)?.shirtNumber} · {jogador(id)?.name}</option>
                  ))}
                </select>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h3>{t('reservas')} ({reservas.length})</h3>
          <ul className="esc-reservas" data-testid="esc-reservas">
            {reservas.map((p) => (
              <li key={p.id}><button type="button" className="clicavel" title={t('verFicha')} onClick={() => setFichaId(p.id)}><span className="num">{p.shirtNumber}</span> {p.name} <span className="idade">{p.age} {t('anos')}</span>
                {emAndamento && subs?.situacao(lado).sairam.includes(p.id) && <span className="saiu" data-testid="esc-saiu"> ({t('substituido')})</span>}
                {emAndamento && subs?.situacao(lado).expulsos?.includes(p.id) && <span className="saiu" data-testid="esc-expulso"> ({t('expulso')})</span>}</button></li>
            ))}
          </ul>
          <p className="nota">{t('notaEscalacao')}</p>
          {fichaId && jogador(fichaId) && <FichaJogador jogador={jogador(fichaId)!} aoFechar={() => setFichaId(null)} />}
        </section>
      </div>
    </div>
  );
}
