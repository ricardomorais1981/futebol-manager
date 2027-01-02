/**
 * Fase 8 — IA durante a partida (resp. do Ricardo, 04/12): a IA parte da formação de maior encaixe
 * (ai.ts) e, quando está PERDENDO ou o PLANO NÃO ESTÁ FUNCIONANDO, muda a tática (instruções coletivas)
 * e faz trocas. Os critérios NÃO foram definidos pelo Ricardo: tudo abaixo é PROVISÓRIO e parametrizado
 * em `AI_MANAGER_PARAMS`.
 *
 * Funcionamento (puro e determinístico — nenhum sorteio; mesma entrada, mesma saída):
 * - A IA "revisa" o jogo em instantes fixos (1ª revisão aos 15 min, depois a cada 5 min de jogo).
 * - "Plano": ter pelo menos a sua parte justa do jogo. Nota do plano na janela desde a última mudança
 *   = 50% parte da posse + 50% parte das finalizações (0,5 se houve poucos chutes). Plano falhando =
 *   nota < `planFailScore` com janela >= `minWindowSeconds`.
 * - Reação TÁTICA: perdendo → postura ofensiva (+níveis em verticalidade, profundidade, finalizações,
 *   mobilidade, bloco/linha mais altos, pressão pós-perda); plano falhando e não perdendo:
 *   posse baixa → postura reativa (compacta, contra-ataque); posse ok mas sem chutes → mais vertical.
 *   Ganhando e plano ok → nada. Deslocamento total limitado a `maxShift` níveis acima/abaixo do padrão
 *   inicial do time (evita "esticar" a cada revisão).
 * - Reação em TROCAS: titulares de linha com energia < `tiredEnergy` (`tiredEnergyUrgent` se perdendo
 *   no fim) saem, no máximo `maxSubsPerStop` por parada, <= 3 paradas e 5 trocas no total; entra o
 *   reserva de maior Adequação para o setor do slot, desde que não seja pior que o titular por mais
 *   de `subSuitabilityTolerance`. O intervalo não é tratado (TODO).
 * TODO (pergunta ao Ricardo em STATUS.md): critérios, valores e o treino IA × IA (ver `simulateAiVsAi`).
 */
import { FORMATIONS } from './formations';
import { aiTeamSetup } from './ai';
import { createMatch, setCollectiveInstructions, step, substitute } from './match';
import { computeRoleSuitability } from './suitability';
import { defaultCollectiveInstructions } from './tactics';
import type { Club, CollectiveInstructions, MatchState, Player, Side, TeamMatchStats } from './types';

/** Parâmetros PROVISÓRIOS da IA durante a partida. */
export const AI_MANAGER_PARAMS = {
  firstReviewSeconds: 15 * 60,
  reviewIntervalSeconds: 5 * 60,
  /** observação mínima desde a última mudança para julgar o plano */
  minWindowSeconds: 8 * 60,
  /** nota do plano abaixo disso = plano falhando */
  planFailScore: 0.4,
  /** abaixo disso a posse é considerada baixa (postura reativa) */
  lowPossessionShare: 0.4,
  /** mínimo de finalizações (dos dois times) na janela para usar a parte de chutes */
  minShotsForShare: 3,
  /** a partir daqui "fim de jogo" (fator de urgência) */
  lateSeconds: 60 * 60,
  /** níveis mudados por reação tática */
  stepLevels: 2,
  /** deslocamento máximo acumulado (em níveis) de cada instrução em relação ao início */
  maxShift: 2,
  maxStops: 3,
  maxSubs: 5,
  maxSubsPerStop: 2,
  tiredEnergy: 45,
  tiredEnergyUrgent: 65,
  subSuitabilityTolerance: 10,
  /** quem entrou numa troca só pode sair (pela IA) depois de tanto tempo em campo (evita "entra e sai logo") */
  minOnPitchSeconds: 20 * 60,
} as const;

/** Fator de escala dos tempos da IA para partidas com tempos diferentes de 45 min (padrão = 1). */
function timeScale(state: MatchState): number {
  return (state.halfLengthSeconds * 2) / 5400;
}

export type AiManagerReason = 'losing' | 'protectingLead' | 'planFailingLowPossession' | 'planFailingFewShots';

export interface AiManagerAction {
  t: number;
  kind: 'tactic' | 'substitution';
  reason: AiManagerReason | 'tired';
  text: string;
}

/** Memória da IA de um time durante UMA partida (serializável). */
export interface AiManagerMemory {
  nextReviewT: number;
  lastChangeT: number;
  /** estatísticas dos dois times na última mudança (início da janela) */
  base: { own: { possession: number; shots: number }; opp: { possession: number; shots: number } };
  /** instruções do início (referência do deslocamento máximo) */
  initial: CollectiveInstructions;
  stops: number;
  subs: number;
  /** instante em que cada reserva entrou por troca da IA (opcional; memórias antigas não têm) */
  enteredAt?: Record<string, number>;
  log: AiManagerAction[];
}

const snap = (s?: TeamMatchStats) => ({ possession: s?.possessionSeconds ?? 0, shots: s?.shots ?? 0 });

export function aiManagerInit(state: MatchState, side: Side): AiManagerMemory {
  const setup = side === 'home' ? state.homeSetup : state.awaySetup;
  const opp = side === 'home' ? 'away' : 'home';
  return {
    nextReviewT: AI_MANAGER_PARAMS.firstReviewSeconds * timeScale(state),
    lastChangeT: 0,
    base: { own: snap(state.stats?.[side]), opp: snap(state.stats?.[opp]) },
    initial: structuredClone(setup.instructions ?? defaultCollectiveInstructions()),
    stops: 0,
    subs: 0,
    log: [],
  };
}

/** Nota do plano (0–1) na janela desde a última mudança, e os componentes. */
export function aiPlanScore(state: MatchState, side: Side, mem: AiManagerMemory): { score: number; possessionShare: number; shotShare: number; windowSeconds: number } {
  const opp = side === 'home' ? 'away' : 'home';
  const own = snap(state.stats?.[side]);
  const adv = snap(state.stats?.[opp]);
  const dOwnP = own.possession - mem.base.own.possession;
  const dOppP = adv.possession - mem.base.opp.possession;
  const dOwnS = own.shots - mem.base.own.shots;
  const dOppS = adv.shots - mem.base.opp.shots;
  const possessionShare = dOwnP + dOppP > 0 ? dOwnP / (dOwnP + dOppP) : 0.5;
  const shotShare = dOwnS + dOppS >= AI_MANAGER_PARAMS.minShotsForShare ? dOwnS / (dOwnS + dOppS) : 0.5;
  return { score: 0.5 * possessionShare + 0.5 * shotShare, possessionShare, shotShare, windowSeconds: state.timeSeconds - mem.lastChangeT };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

type Delta = { withBall?: Partial<Record<keyof CollectiveInstructions['withBall'], number>>; withoutBall?: Partial<Record<keyof CollectiveInstructions['withoutBall'], number>> };

/** Postura ofensiva (perdendo): em níveis, multiplicados por `stepLevels`/2. */
const DELTA_ATTACK: Delta = {
  // Calibração (06/12): shotFrequency e mobilidade FORA — a Frequência de finalizações (10%/ponto no limite
  // de decisão) dobrava os chutes e, com as duas IAs reagindo, a partida passava de 15 gols. Ver STATUS.md.
  // Calibração (20/12): blockHeight FORA — o bloco alto (10,5 m por nível) abre o jogo para os DOIS times;
  // medido IA x IA só com reações táticas (12 jogos): 5,3 gols/58 chutes → 3,7 gols/44 chutes sem ele.
  withBall: { attackVerticality: 1, attackDepth: 1 },
  withoutBall: { counterPress: 1 },
};
/** Ganhando: manter a posse, jogo paciente (a proteção de passes/dribles/chutes < 70% está em decisions.ts). */
const DELTA_PROTECT: Delta = {
  withBall: { attackVerticality: -1, shotFrequency: -1, attackDepth: -0.5, counterAttackSpeed: -0.5 },
  withoutBall: {},
};
/** Postura reativa (posse baixa e plano falhando). */
const DELTA_REACTIVE: Delta = {
  withBall: { counterAttackSpeed: 1, attackVerticality: 0.5 },
  withoutBall: { compactness: 1, blockHeight: -1, defensiveLineHeight: -1 },
};
/** Mais vertical (posse ok, mas sem finalizações). */
const DELTA_VERTICAL: Delta = {
  withBall: { attackVerticality: 1, shotFrequency: 1, attackDepth: 0.5 },
  withoutBall: {},
};

function applyDelta(cur: CollectiveInstructions, initial: CollectiveInstructions, d: Delta): CollectiveInstructions {
  const out = structuredClone(cur);
  const scale = AI_MANAGER_PARAMS.stepLevels / 2;
  for (const grp of ['withBall', 'withoutBall'] as const) {
    const dd = (d[grp] ?? {}) as Record<string, number>;
    const o = out[grp] as Record<string, number>;
    const ini = initial[grp] as Record<string, number>;
    for (const k of Object.keys(dd)) {
      if (!(k in o) || !dd[k]) continue;
      const v = Math.round(o[k]! + dd[k]! * scale);
      o[k] = clamp(v, Math.max(0, ini[k]! - AI_MANAGER_PARAMS.maxShift), Math.min(10, ini[k]! + AI_MANAGER_PARAMS.maxShift));
    }
  }
  return out;
}

/** Decide (sem aplicar) a reação tática da IA; null = nada a fazer. */
export function aiTacticReaction(state: MatchState, side: Side, mem: AiManagerMemory): AiManagerReason | null {
  const diff = state.score[side] - state.score[side === 'home' ? 'away' : 'home'];
  if (diff < 0) return 'losing';
  // 01/01/2027 (resp. Ricardo): ganhando, a IA muda para postura de posse (menos vertical, menos chutes)
  if (diff > 0) return 'protectingLead';
  const plan = aiPlanScore(state, side, mem);
  if (plan.windowSeconds < AI_MANAGER_PARAMS.minWindowSeconds * timeScale(state) || plan.score >= AI_MANAGER_PARAMS.planFailScore) return null;
  return plan.possessionShare < AI_MANAGER_PARAMS.lowPossessionShare ? 'planFailingLowPossession' : 'planFailingFewShots';
}

/** Escolhe trocas: titulares cansados → melhor reserva do setor. Devolve pares [sai, entra]. */
export function aiChooseSubstitutions(state: MatchState, side: Side, club: Club, urgent: boolean, maxCount: number, enteredAt: Record<string, number> = {}): Array<[string, Player]> {
  const P = AI_MANAGER_PARAMS;
  const setup = side === 'home' ? state.homeSetup : state.awaySetup;
  const slots = FORMATIONS[setup.formationWithBall].slots;
  const limit = urgent ? P.tiredEnergyUrgent : P.tiredEnergy;
  const used = new Set<string>(state.players.map((p) => p.playerId));
  for (const id of state.substitutedOut ?? []) used.add(id);
  const bench = club.squad.filter((p) => !used.has(p.id));
  const tired = state.players
    .filter((ps) => ps.side === side && ps.energy < limit)
    .map((ps) => ({ ps, idx: setup.slotsWithBall.indexOf(ps.playerId) }))
    .filter((x) => x.idx >= 0 && slots[x.idx]!.role !== 'GK')
    // quem acabou de entrar não sai de novo logo depois
    .filter((x) => enteredAt[x.ps.playerId] === undefined || state.timeSeconds - enteredAt[x.ps.playerId]! >= P.minOnPitchSeconds * timeScale(state))
    .sort((a, b) => a.ps.energy - b.ps.energy || (a.ps.playerId < b.ps.playerId ? -1 : 1));
  const result: Array<[string, Player]> = [];
  for (const { ps, idx } of tired) {
    if (result.length >= maxCount) break;
    const role = slots[idx]!.role;
    const cur = computeRoleSuitability(state.roster[ps.playerId]!, role);
    let best: Player | undefined;
    let bestV = -1;
    for (const b of bench) {
      const v = computeRoleSuitability(b, role);
      if (v > bestV + 1e-9 || (Math.abs(v - bestV) <= 1e-9 && best && b.id < best.id)) {
        best = b;
        bestV = v;
      }
    }
    if (!best || bestV < cur - P.subSuitabilityTolerance) continue;
    result.push([ps.playerId, best]);
    bench.splice(bench.indexOf(best), 1);
  }
  return result;
}

/**
 * Revisão da IA: chame a cada passo (ou a cada poucos segundos) com o estado atual; só age nos instantes
 * de revisão. Puro: devolve novo estado, nova memória e as ações tomadas (também viram eventos
 * 'tacticChange' / 'substitution' no estado). Não age com a partida encerrada.
 */
export function aiManagerReview(state: MatchState, side: Side, club: Club, memory: AiManagerMemory): { state: MatchState; memory: AiManagerMemory; actions: AiManagerAction[] } {
  const P = AI_MANAGER_PARAMS;
  // marca o lado como controlado pela IA (ativa a proteção da vantagem nas decisões dos jogadores)
  if (!state.aiSides?.[side]) state = { ...state, aiSides: { ...(state.aiSides ?? {}), [side]: true } };
  if (state.finished || state.timeSeconds < memory.nextReviewT) return { state, memory, actions: [] };
  const mem: AiManagerMemory = structuredClone(memory);
  const sc = timeScale(state);
  const first = P.firstReviewSeconds * sc;
  const interval = P.reviewIntervalSeconds * sc;
  mem.nextReviewT = (Math.floor((state.timeSeconds - first) / interval) + 1) * interval + first;
  let s = state;
  const actions: AiManagerAction[] = [];
  const t = state.timeSeconds;
  const diff = state.score[side] - state.score[side === 'home' ? 'away' : 'home'];

  const reason = aiTacticReaction(s, side, mem);
  if (reason) {
    const setup = side === 'home' ? s.homeSetup : s.awaySetup;
    const cur = setup.instructions ?? defaultCollectiveInstructions();
    const delta = reason === 'protectingLead' ? DELTA_PROTECT : reason === 'losing' ? DELTA_ATTACK : reason === 'planFailingLowPossession' ? DELTA_REACTIVE : DELTA_VERTICAL;
    const next = applyDelta(cur, mem.initial, delta);
    if (JSON.stringify(next) !== JSON.stringify(cur)) {
      s = setCollectiveInstructions(s, side, next);
      const label = { losing: 'perdendo: postura ofensiva', protectingLead: 'ganhando: manter a posse', planFailingLowPossession: 'plano falhando (pouca posse): postura reativa', planFailingFewShots: 'plano falhando (poucos chutes): jogo mais vertical' }[reason];
      const text = `Mudança tática (${side === 'home' ? 'casa' : 'visitante'}): ${label}`;
      s = { ...s, events: [...s.events, { t, type: 'tacticChange', side, text }] };
      actions.push({ t, kind: 'tactic', reason, text });
    }
    // nova janela de observação a partir daqui
    mem.lastChangeT = t;
    mem.base = { own: snap(s.stats?.[side]), opp: snap(s.stats?.[side === 'home' ? 'away' : 'home']) };
  }

  const subsMade = s.substitutions?.[side] ?? 0;
  if (mem.stops < P.maxStops && subsMade < P.maxSubs) {
    const urgent = diff < 0 && t >= P.lateSeconds * sc;
    const pairs = aiChooseSubstitutions(s, side, club, urgent, Math.min(P.maxSubsPerStop, P.maxSubs - subsMade), mem.enteredAt);
    if (pairs.length) {
      for (const [outId, inP] of pairs) {
        const text = `Substituição da IA (${side === 'home' ? 'casa' : 'visitante'}): ${s.roster[outId]?.name ?? outId} → ${inP.name} (cansaço)`;
        s = substitute(s, side, outId, inP);
        mem.enteredAt = { ...(mem.enteredAt ?? {}), [inP.id]: t };
        actions.push({ t, kind: 'substitution', reason: 'tired', text });
      }
      mem.stops += 1;
      mem.subs += pairs.length;
    }
  }
  mem.log = [...mem.log, ...actions];
  return { state: s, memory: mem, actions };
}

/**
 * Simulação IA × IA (base do treino pedido pelo Ricardo; versão simples): joga uma partida inteira com as
 * duas IAs revisando a cada passo de `dt`. Determinística pela semente. Devolve placar, estatísticas e
 * as ações de cada lado. Treino com aprendizado (ajustar `AI_MANAGER_PARAMS` por resultados) = próximo passo.
 */
export function simulateAiVsAi(
  home: Club,
  away: Club,
  seed: number,
  opts: { halfLengthSeconds?: number; dt?: number; homeManager?: boolean; awayManager?: boolean } = {},
): { state: MatchState; home: AiManagerMemory; away: AiManagerMemory } {
  const dt = opts.dt ?? 5;
  let s = createMatch(home, away, { seed, halfLengthSeconds: opts.halfLengthSeconds, autoPlay: true, homeSetup: aiTeamSetup(home), awaySetup: aiTeamSetup(away) });
  let mh = aiManagerInit(s, 'home');
  let ma = aiManagerInit(s, 'away');
  while (!s.finished) {
    s = step(s, dt);
    if (opts.homeManager !== false) {
      const r = aiManagerReview(s, 'home', home, mh);
      s = r.state;
      mh = r.memory;
    }
    if (opts.awayManager !== false) {
      const r = aiManagerReview(s, 'away', away, ma);
      s = r.state;
      ma = r.memory;
    }
  }
  return { state: s, home: mh, away: ma };
}
