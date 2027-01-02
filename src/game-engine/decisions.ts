/**
 * Fase 6: decisões automáticas simples (para a partida "jogar sozinha" com `autoPlay`).
 *
 *  - Bola livre: quem vai buscar. PROVISÓRIO (pergunta 5 ao Ricardo ainda aberta):
 *    1 jogador de linha por time — o que chega primeiro ao ponto previsto da bola;
 *    se houver destinatário de passe, ele é o de seu time.
 *  - Portador: depois de um tempo de decisão (Tomada de decisão), escolhe um passe
 *    curto (≤ 30 m) avaliando linha de passe livre, companheiro desmarcado e progressão;
 *    a percepção tem ruído que diminui com Visão de jogo. Sem boa opção, conduz para a frente.
 *
 * O Documento Mestre cita os atributos (2.1 Visão de jogo, 2.3 Tomada de decisão) mas não
 * define fórmulas: TODOS os números em DECISION_PARAMS são PROVISÓRIOS.
 * Ainda não usam as instruções coletivas (circulação, verticalidade…) — TODO.
 */
import { BALL_PARAMS, PASS_PARAMS, RESTART_PARAMS, applyLongBall, applyShortPass, attachBall, ballOutOfPlay, launchBall, launchTargetFor } from './ball';
import { wideShareOf, gkPositioningZOffset, SHOOTING_PARAMS, SHOT_TRAJECTORY_PARAMS, shotTargetPoint, shotBlocker, reboundVelocity, goalkeeperParryChance, typicalXg, goalkeeperReachOf, chanceQuality, goalkeeperCoverage, finisherRating, geometricInputs, goalProbability, goalkeeperRating } from './shooting';
import { maxSpeedOf } from './movement';
import { inDefendedBox, nearDefendedBox, foulChance, resolveFoul, addStoppage } from './fouls';
import { TACTICS_PARAMS } from './tactics';
import { createRng, nextFloat, nextGaussian } from './rng';
import { PITCH_LENGTH, PITCH_WIDTH, type TeamSetup, type IndividualInstructions, type IndividualWithBallKey, type IndividualWithoutBallKey, type MatchState, type Player, type PlayerMatchState, type ShotOutcome, type Side, type Vec2, type WithBallInstructionKey, type WithoutBallInstructionKey } from './types';

/**
 * Item 25 (formações, 26/12, PROVISÓRIO): multiplicador do valor de decisão do chute por formação (com bola), medido
 * no espelho (IA x IA, 3 jogos) para aproximar todas as formações da meta ~20–25 chutes/jogo. Não é regra do Ricardo;
 * é só calibração (1 = neutro). Revisar com mais amostra.
 */
export const SHOT_FORMATION_BIAS: Partial<Record<string, number>> = {
  '4-3-3': 1.0, '4-4-2': 0.95, '4-2-3-1': 0.82, '4-1-4-1': 0.9, '4-3-1-2': 0.85, '4-5-1': 0.72,
  '3-5-2': 1.1, '3-4-3': 1.25, '5-3-2': 1.15, '5-4-1': 1.0,
};

export const DECISION_PARAMS = {
  /** Pé fraco (resp. 26/12, PROVISÓRIO): ângulo mínimo (graus) da condução, medido do eixo de ataque, rumo ao lado do pé fraco */
  weakFootMinAngleDeg: 30,
  /** Pé fraco: velocidade mínima (m/s) para contar como condução */
  weakFootMinSpeed: 1.0,
  /** Pé fraco: com adversário mais perto que isto (m) não há espaço/tempo para ajustar o corpo */
  weakFootNoSpaceMeters: 4.5,
  /** desvio parcial (7.4): fração dos chutes que resvalam num defensor (resp. 24/12, PROVISÓRIO) */
  partialDeflectShare: 0.1,
  /** tempo (s) com a bola antes de decidir, para Tomada de decisão 1 e 100 */
  holdSecondsMax: 2.5,
  /** 20 (24/12): Tomada de decisão só acelera a decisão com adversário a ≤ esta distância (m); com espaço, segue conduzindo (holdSecondsMax) */
  pressedDistance: 3.5,
  holdSecondsMin: 0.8,
  /** sem boa opção, reavalia depois deste intervalo (s) */
  recheckSeconds: 0.5,
  /** distância mínima do passe (m) */
  minPassDistance: 5,
  /** linha de passe: adversário a menos disto (m) do trajeto conta como bloqueio parcial */
  laneMargin: 3,
  /** pesos da avaliação de cada opção de passe */
  weightProgress: 1.0, // por metro ganho rumo ao gol adversário (÷10)
  weightOpenness: 1.0, // espaço livre do destinatário (m até o adversário mais próximo, ÷5, teto 2)
  weightLane: 1.5, // linha de passe livre (0–1)
  /** nota mínima para passar (abaixo disso, segue conduzindo) */
  minScore: 1.2,
  /** desvio-padrão do ruído de percepção na nota, para Visão de jogo 1 e 100 */
  perceptionSdMax: 0.8,
  perceptionSdMin: 0.1,
  /** segurando a bola há mais que isto (s), passa para a melhor opção percebida mesmo abaixo de minScore */
  forcePassAfterSeconds: 4,
  /** portador SEM nenhuma opção de passe: depois deste tempo lança o companheiro mais próximo. PROVISÓRIO */
  noOptionForcePassSeconds: 30,
  /** pressão: o adversário pressionador fica a esta distância (m) à frente do portador, entre ele e o gol */
  pressStandOffMeters: 1.0,
  /** interceptação: tempo (s) que o adversário leva para "ler" o passe e ir à bola, para Antecipação 1 e 100 */
  passReadSecondsMax: 0.9,
  passReadSecondsMin: 0.2,
  /** pressão: só pressiona se o adversário mais rápido estiver a até esta distância (m) do portador */
  pressMaxDistance: 15,
  /**
   * Cansaço e pressão (resp. 7, 30/11): o corte "energia < 35 não pressiona" foi REMOVIDO.
   * O pressionador cansado fica mais lento (já pela energia em maxSpeedOf) e tem menos chance
   * de desarme: chance × (k + (1 − k)·energia/100). k PROVISÓRIO.
   */
  tackleFatigueMinFactor: 0.5,
  /** desarme: alcance (m) */
  tackleRange: 1.6,
  /** desarme: tentativas por segundo quando em alcance */
  tackleAttemptsPerSecond: 0.8,
  /** desarme: chance de sucesso base (atributos iguais) e efeito da diferença (por ponto de atributo) */
  tackleBaseChance: 0.35,
  tackleChancePerPoint: 0.006,
  tackleChanceMin: 0.05,
  tackleChanceMax: 0.85,
  /** após um desarme, a bola sai solta nesta velocidade (m/s) */
  tackleLooseSpeed: 3,
  /**
   * finalização (Fase 7, PROVISÓRIO): só considera chutar até esta distância (m) do centro do gol.
   * 01/12: 25 → 30 m (a âncora de chute longo do Ricardo, xG ≈ 0,03) para a conversão ficar perto
   * do real (~10%): permite os chutes de fora da área com xG baixo, como no futebol real.
   */
  shootMaxDistance: 30,
  /**
   * Decisão de chutar (resp. 9 + B + C, 30/11): capacidade técnica = Finalização até esta
   * distância (m) e Chute de longa distância acima dela. Limite PROVISÓRIO.
   */
  longShotDistance: 18,
  /** limite da decisão no nível 5 de Frequência de finalizações (DEFINIDO: 50%) */
  shotDecisionThresholdNeutral: 0.5,
  /** pressão sobre o finalizador (PR): ≤ isto (m) = pressão direta (2); ≤ shootNearDistance = próximo (1); ≤ tackleRange = tentativa de desarme (3, 7.3) */
  shootDirectPressure: 2,
  shootNearDistance: 5,
  /** condução: ponto-alvo à frente do portador (m) */
  carryAheadMeters: 8,
  /** condução: o portador não avança além desta distância (m) da linha de fundo adversária */
  carryStopFromGoalLine: 12,
} as const;

/**
 * Efeito PROVISÓRIO das instruções coletivas nas decisões (5 = neutro, sem efeito).
 * O Documento Mestre lista as instruções (5.3/5.4) mas não define o efeito numérico.
 */
export const DECISION_INSTRUCTION_PARAMS = {
  /** Velocidade de circulação (28/39/47 conforme o terço do portador): tempo de decisão × (1 − k·(nível−5)) */
  circulationPerLevel: 0.06,
  /** Verticalidade do ataque (29): peso da progressão × (1 + k·(nível−5)) */
  verticalityPerLevel: 0.12,
  /** Frequência de finalizações (33): limite da decisão − k·(nível−5). DEFINIDO (resp. C): 10% por ponto (0 → 1, 10 → 0) */
  shotFrequencyPerLevel: 0.1,
  /**
   * Intensidade da pressão (53/57/61 conforme o terço) → nº máximo de pressionadores
   * (resp. 5, 30/11): 0 → 0 (escolha do MOTOR para "nenhum ou 1"), 1–3 → 1, 4–7 → até 2, 8–10 → até 3.
   * Limites das faixas calibráveis.
   */
  pressersByLevel: [0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3] as readonly number[],
  /** Pressão (53 no terço defensivo do portador, 57 no meio, 61 no terço ofensivo dele): alcance × (1 + k·(nível−5)) */
  pressPerLevel: 0.12,
} as const;

/**
 * Instruções cujo efeito o documento/respostas descrevem. Todos os números PROVISÓRIOS; no valor
 * neutro (coletiva 5) ou desativada (individual) não há efeito.
 */
export const DESCRIBED_INSTRUCTION_PARAMS = {
  /** 36/46 e 67: nota mínima para passar + k·(nível−5) (0 = prioriza passe; 10 = prioriza conduzir) */
  progressionMinScorePerLevel: 0.25,
  /** 36/46 e 67: tempo máximo segurando a bola × (1 + k·(nível−5)) */
  progressionHoldPerLevel: 0.1,
  /** 23 (instrução 46): metros conduzidos no terço defensivo antes de passar, por ponto acima de 5 (nível 10 = 10 m) */
  progressionCarryMetersPerLevel: 2,
  /** 23: limite de tempo (s) dessa condução, para o portador não ficar preso */
  progressionCarryMaxSeconds: 5,
  /** 55: pressionador se desloca de lado (m por ponto) para fechar o lado oposto ao desejado */
  pressDirectionMetersPerLevel: 0.3,
  /** 55: bônus na nota do passe para o lado desejado, por ponto, com o portador pressionado na saída */
  pressDirectionScorePerLevel: 0.12,
  /** 51: sob pressão (adversário a até `clearanceRadius` m) no próprio terço, chance de chutão = k·(nível−5) */
  clearanceChancePerLevel: 0.12,
  clearanceRadius: 3,
  clearanceDistance: 45,
  /** 85: peso da progressão × (1 + k·intensidade) */
  preferForwardPerLevel: 0.1,
  /** 86: tempo "percebido" para chegar × (1 − k·intensidade) */
  pressCarrierPerLevel: 0.05,
  /** 99: tentativas de desarme × (1 + k·(intensidade−5)) */
  duelIntensityPerLevel: 0.15,
  /** risco na nota: passe longo (por 10 m acima de 30 m) e lançamento; teto do ganho de campo do lançamento (÷10 m) */
  longPassPenalty: 1.5,
  launchPenalty: 0.2,
  longProgressCap: 2,
  /** 75 Proteger a bola (intensidade 0–10): a chance de o desarme dar certo × (1 − k·intensidade do portador) */
  shieldBallPerLevel: 0.03,
  /** 79 Arriscar passes (0–10): peso da segurança (linha de passe livre e receptor livre) × (1 − k·intensidade) e da progressão × (1 + k·intensidade) */
  riskyPassesSafetyPerLevel: 0.05,
  riskyPassesProgressPerLevel: 0.08,
  /** 74 Jogar de primeira (0–10): tempo para decidir após dominar × (1 − k·intensidade), mínimo `oneTouchMinFactor` */
  oneTouchHoldPerLevel: 0.05,
  oneTouchMinFactor: 0.5,
  /** 90 Dar combate para recuperar a bola (0–10): tentativas de desarme × (1 + k·intensidade) */
  tackleToWinPerLevel: 0.08,
  /** 91 Fechar linhas de passe (0–10): tempo para "ler" o passe adversário e partir para cortar × (1 − k·intensidade) */
  closePassingLanesPerLevel: 0.05,
  /** 97 Bloquear finalizações (0–10): distância máx. à linha do chute para bloquear (`blockMargin`) × (1 + k·intensidade) */
  blockShotsPerLevel: 0.04,
  /** 89 Antecipar a jogada (0–10): ao perder a posse, tempo de reação da transição × (1 − k·intensidade) */
  anticipatePerLevel: 0.04,
  /** 92 Manter a posição (0–10): tempo "percebido" para pressionar o portador ou cortar passe adversário × (1 + k·intensidade); alcance da pressão ÷ (1 + k·intensidade) */
  holdPositionPerLevel: 0.08,
  /** 68 Dribles e jogadas individuais (0–10): com adversário a até `dribbleMarkRadius` m, nota mínima para passar + k·intensidade e tempo máx. segurando × (1 + k·intensidade) */
  dribblingMinScorePerLevel: 0.1,
  dribblingHoldPerLevel: 0.05,
  dribbleMarkRadius: 3,
  /** 70 Recuar para ajudar na construção (0–10): com a bola no próprio campo, recua até k m por ponto, sem passar de `buildUpGap` m à frente da bola */
  dropToBuildUpMetersPerLevel: 1.5,
  buildUpGap: 8,
  /** 80 Aproximar-se da área para finalizar (0–10): com a bola no campo adversário, avança k m por ponto (até a linha da área) e fecha para o meio k por ponto */
  intoBoxMetersPerLevel: 1.5,
  intoBoxCentralPerLevel: 0.05,
  /** 93 Cobrir o companheiro (0–10): quando um companheiro pressiona, vai (k·intensidade do caminho) para `coverDepth` m atrás da bola, se estiver a até `coverRadius` m desse ponto */
  coverPerLevel: 0.1,
  coverDepth: 5,
  coverRadius: 20,
  /** 66 Aproximação para receber (0–10): com a posse, vai k m por ponto na direção da bola, sem chegar a menos de `comeShortGap` m dela */
  comeShortMetersPerLevel: 1.2,
  comeShortGap: 10,
  /** 78 Apoiar quem conduz (0–10): com um companheiro com a bola nos pés, vai (k·intensidade do caminho) para o lado dele (`supportBehind` m atrás, `supportSide` m ao lado), se estiver a até `supportRadius` m desse ponto */
  supportPerLevel: 0.1,
  supportBehind: 3,
  supportSide: 9,
  supportRadius: 15,
  /** 82 Criar espaço (0–10): com a posse e marcador a até `spaceMarkRadius` m, afasta-se dele k m por ponto */
  createSpaceMetersPerLevel: 0.6,
  spaceMarkRadius: 6,
  /** 83 Segundas bolas (0–10): na sobra (bola livre sem passe), também vai buscar quem chega à bola a até k m por ponto */
  secondBallRadiusPerLevel: 2,
  /** 84 Dar opção de passe em profundidade (0–10): com a posse, avança k m por ponto, sem passar da linha do penúltimo adversário */
  offerDepthMetersPerLevel: 1.5,
  /** 65 Participação no ataque (0–10): com a bola no campo adversário, quem está atrás sobe k m por ponto, sem passar de `joinAttackAhead` m à frente da bola */
  joinAttackMetersPerLevel: 2,
  joinAttackAhead: 5,
  /** 96 Acompanhar a movimentação dos adversários sem a bola (0–10): vai (k·intensidade do caminho) até o adversário sem a bola mais próximo da sua posição, se ele estiver a até `trackRunsRadius` m dela */
  trackRunsPerLevel: 0.06,
  trackRunsRadius: 15,
} as const;

/** Lista das instruções que HOJE têm algum efeito no motor (para a interface marcar as demais). */
export const COLLECTIVE_INSTRUCTIONS_WITH_EFFECT: readonly (WithBallInstructionKey | WithoutBallInstructionKey)[] = [
  'attackWidth', 'attackDepth', 'attackCirculationSpeed', 'attackVerticality', 'shotFrequency',
  'midOffensiveSupport', 'midCompactness', 'midBallProgression', 'midCirculationSpeed',
  'defOffensiveSupport', 'defWidth', 'defBallProgression', 'defCirculationSpeed', 'defLongClearance',
  'pressOnDefenders', 'blockHeight', 'pressDirection', 'compactness', 'midPressIntensity', 'midfieldHeight',
  'defensiveLineHeight', 'defPressIntensity', 'lineWidth',
];
export const INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT: readonly (IndividualWithBallKey | IndividualWithoutBallKey)[] = [
  'ballCarrying', 'shotFrequency', 'stayForward', 'preferForwardPass', 'shieldBall', 'riskyPasses', 'pressCarrier', 'dropToDefend', 'duelIntensity',
  'oneTouchPlay', 'tackleToWin', 'closePassingLanes', 'blockShots',
  'anticipate', 'holdPosition', 'dribbling',
  'dropToBuildUp', 'getIntoBox', 'coverTeammate', 'leaveDefensiveLine',
  'comeShortToReceive', 'supportCarrier', 'createSpace', 'secondBalls', 'offerDepth',
  'attackParticipation', 'trackRunsOffBall',
];

function individualOf(s: MatchState, ps: PlayerMatchState): IndividualInstructions | undefined {
  return (ps.side === 'home' ? s.homeSetup : s.awaySetup).individualInstructions?.[ps.playerId];
}

/**
 * Posição-alvo de quem está sem a bola nos pés, com as instruções individuais 65, 66, 70, 78, 80,
 * 82, 84, 93 e 96 (dependem de onde estão a bola e os outros jogadores). O Documento Mestre só dá o nome delas: efeitos e números
 * PROVISÓRIOS. Sem instrução ativada (ou com 0), devolve o próprio `target`.
 */
export function individualOffBallTarget(s: MatchState, ps: PlayerMatchState, target: Vec2): Vec2 {
  const ins = individualOf(s, ps);
  if (!ins || s.ball.restart || s.ball.freeKick || s.ball.kickoff) return target;
  const K = DESCRIBED_INSTRUCTION_PARAMS;
  if (s.possession === ps.side) {
    const build = ins.withBall?.dropToBuildUp ?? 0;
    const box = ins.withBall?.getIntoBox ?? 0;
    const dir = attackDirection(ps.side, s.period);
    const forward = (x: number) => (dir > 0 ? x : PITCH_LENGTH - x); // metros a partir do próprio gol (e a volta)
    const ballX = forward(s.ball.pos.x);
    let x = forward(target.x);
    let y = target.y;
    if (build > 0 && ballX < PITCH_LENGTH / 2) {
      x -= Math.min(K.dropToBuildUpMetersPerLevel * build, Math.max(0, x - (ballX + K.buildUpGap)));
    } else if (box > 0 && ballX >= PITCH_LENGTH / 2) {
      x += Math.min(K.intoBoxMetersPerLevel * box, Math.max(0, PITCH_LENGTH - PENALTY_AREA_DEPTH - x));
      y += (PITCH_WIDTH / 2 - y) * Math.min(1, K.intoBoxCentralPerLevel * box);
    }
    // 65 Participação no ataque: quem está atrás acompanha a jogada (quem já está à frente da bola não muda)
    const join = ins.withBall?.attackParticipation ?? 0;
    if (join > 0 && ballX >= PITCH_LENGTH / 2) {
      x += Math.min(K.joinAttackMetersPerLevel * join, Math.max(0, Math.min(TACTICS_PARAMS.maxX, ballX + K.joinAttackAhead) - x));
    }
    let pos = { x: forward(x), y };
    let changed = x !== forward(target.x) || y !== target.y;
    const moveTo = (p: Vec2) => {
      pos = p;
      changed = true;
    };

    // 82: afasta-se do marcador mais próximo
    const space = ins.withBall?.createSpace ?? 0;
    if (space > 0) {
      let marker: PlayerMatchState | undefined;
      for (const o of s.players) {
        if (o.side === ps.side || o.isGoalkeeper) continue;
        if (!marker || dist(o.pos, ps.pos) < dist(marker.pos, ps.pos)) marker = o;
      }
      const d = marker ? dist(marker.pos, ps.pos) : Infinity;
      if (marker && d > 0 && d <= K.spaceMarkRadius) {
        const m = K.createSpaceMetersPerLevel * space;
        moveTo(onPitch({ x: pos.x + ((ps.pos.x - marker.pos.x) / d) * m, y: pos.y + ((ps.pos.y - marker.pos.y) / d) * m }));
      }
    }

    // 66: vem para perto da bola
    const short = ins.withBall?.comeShortToReceive ?? 0;
    if (short > 0) {
      const d = dist(pos, s.ball.pos);
      const m = Math.min(K.comeShortMetersPerLevel * short, d - K.comeShortGap);
      if (m > 0) moveTo({ x: pos.x + ((s.ball.pos.x - pos.x) / d) * m, y: pos.y + ((s.ball.pos.y - pos.y) / d) * m });
    }

    // 78: encosta ao lado do companheiro que conduz
    const support = ins.withBall?.supportCarrier ?? 0;
    if (support > 0) {
      const carrier = s.players.find((p) => p.playerId === s.ball.carrierId);
      if (carrier && carrier.side === ps.side && !carrier.isGoalkeeper && carrier.playerId !== ps.playerId) {
        const side = pos.y >= carrier.pos.y ? 1 : -1;
        const pt = onPitch({ x: carrier.pos.x - dir * K.supportBehind, y: carrier.pos.y + side * K.supportSide });
        if (dist(ps.pos, pt) <= K.supportRadius) {
          const w = Math.min(1, K.supportPerLevel * support);
          moveTo({ x: pos.x + (pt.x - pos.x) * w, y: pos.y + (pt.y - pos.y) * w });
        }
      }
    }

    // 84: avança para receber nas costas da defesa (o motor não simula impedimento; o limite evita ficar além dele)
    const depth = ins.withBall?.offerDepth ?? 0;
    if (depth > 0) {
      const opp = s.players.filter((p) => p.side !== ps.side).map((p) => forward(p.pos.x)).sort((a, b) => b - a);
      const line = Math.max(opp[1] ?? PITCH_LENGTH / 2, ballX, PITCH_LENGTH / 2);
      const fx = forward(pos.x);
      const m = Math.min(K.offerDepthMetersPerLevel * depth, line - fx);
      if (m > 0) moveTo({ x: forward(fx + m), y: pos.y });
    }
    return changed ? pos : target;
  }
  let out = target;
  const cover = ins.withoutBall?.coverTeammate ?? 0;
  const carrier = s.players.find((p) => p.playerId === s.ball.carrierId);
  if (cover > 0 && s.ball.presserId && !s.ball.presserIds?.includes(ps.playerId) && carrier && carrier.side !== ps.side) {
    // atrás do companheiro que pressiona: entre a bola e o próprio gol (o gol que o portador ataca)
    const dir = attackDirection(carrier.side, s.period);
    const pt = { x: Math.max(0, Math.min(PITCH_LENGTH, carrier.pos.x + dir * K.coverDepth)), y: carrier.pos.y + (PITCH_WIDTH / 2 - carrier.pos.y) * 0.2 };
    if (dist(ps.pos, pt) <= K.coverRadius) {
      const w = Math.min(1, K.coverPerLevel * cover);
      out = { x: target.x + (pt.x - target.x) * w, y: target.y + (pt.y - target.y) * w };
    }
  }
  // 96 Acompanhar a movimentação dos adversários sem a bola: aproxima-se do adversário (sem a bola) mais próximo da sua posição-alvo
  const track = ins.withoutBall?.trackRunsOffBall ?? 0;
  if (track > 0) {
    let foe: PlayerMatchState | undefined;
    for (const o of s.players) {
      if (o.side === ps.side || o.isGoalkeeper || o.playerId === s.ball.carrierId) continue;
      if (!foe || dist(o.pos, out) < dist(foe.pos, out)) foe = o;
    }
    if (foe && dist(foe.pos, out) <= K.trackRunsRadius) {
      const w = Math.min(1, K.trackRunsPerLevel * track);
      out = { x: out.x + (foe.pos.x - out.x) * w, y: out.y + (foe.pos.y - out.y) * w };
    }
  }
  return out;
}

const onPitch = (p: Vec2): Vec2 => ({ x: Math.max(0, Math.min(PITCH_LENGTH, p.x)), y: Math.max(0, Math.min(PITCH_WIDTH, p.y)) });

/** Profundidade da grande área (m), medida oficial. */
const PENALTY_AREA_DEPTH = 16.5;

/** Terço do campo em que o portador está, do ponto de vista do time dele: 0 defensivo, 1 meio, 2 ofensivo. */
export function thirdOf(s: MatchState, ps: PlayerMatchState): 0 | 1 | 2 {
  const dir = attackDirection(ps.side, s.period);
  const x = dir > 0 ? ps.pos.x : PITCH_LENGTH - ps.pos.x;
  return x < PITCH_LENGTH / 3 ? 0 : x < (2 * PITCH_LENGTH) / 3 ? 1 : 2;
}

function withBallLevel(s: MatchState, side: Side, key: WithBallInstructionKey): number {
  return ((side === 'home' ? s.homeSetup : s.awaySetup).instructions?.withBall[key] ?? 5) - 5;
}
function withoutBallLevel(s: MatchState, side: Side, key: WithoutBallInstructionKey): number {
  return ((side === 'home' ? s.homeSetup : s.awaySetup).instructions?.withoutBall[key] ?? 5) - 5;
}

const lerp = (a: number, b: number, attr: number) => a + (b - a) * ((attr - 1) / 99);
const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

export function attackDirection(side: Side, period: 1 | 2): 1 | -1 {
  return (side === 'home') === (period === 1) ? 1 : -1;
}

function nearestOpponentDistance(s: MatchState, ps: PlayerMatchState): number {
  let d = Infinity;
  for (const q of s.players) if (q.side !== ps.side && !q.isGoalkeeper) d = Math.min(d, dist(q.pos, ps.pos));
  return d;
}

/** Tempo (s) que o portador leva para decidir (Tomada de decisão). PROVISÓRIO. */
export function decisionHoldSecondsOf(p: Player): number {
  return lerp(DECISION_PARAMS.holdSecondsMax, DECISION_PARAMS.holdSecondsMin, p.attributes.mental.decisionMaking);
}

/** Distância do ponto `p` ao segmento a–b. */
function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const L2 = vx * vx + vy * vy;
  const t = L2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / L2)) : 0;
  return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
}

/**
 * 01/01/2027 (resp. Ricardo): IA mais realista — GANHANDO, a IA mantém a posse e passa com cuidado; só arrisca
 * passe, drible (segurar a bola sob marcação), cruzamento ou chute com chance de acerto acima de `minSuccess` (70%).
 * Vale só para lados marcados em `state.aiSides` (o time do gestor humano não é afetado). "Chance de acerto":
 * passe = estimativa geométrica (`passSuccessEstimate`); chute = chance de ir no alvo (1 − parcela para fora);
 * cruzamento = chance de a bola chegar à área. Estimativas e fatores PROVISÓRIOS.
 */
export const PROTECT_LEAD_PARAMS = {
  minSuccess: 0.7,
  /** peso do progresso (verticalidade) do passe enquanto protege a vantagem */
  progressWeight: 0.35,
  /** nota mínima e tempo máximo segurando a bola × este fator (passa antes, sem driblar) */
  minScoreFactor: 0.6,
  holdFactor: 0.6,
  baseShort: 0.97,
  baseLong: 0.86,
  baseLaunch: 0.62,
} as const;

export function protectingLead(s: MatchState, side: Side): boolean {
  return !!s.aiSides?.[side] && s.score[side] > s.score[side === 'home' ? 'away' : 'home'];
}

/** Estimativa (0–1) de o passe chegar ao companheiro: tipo, linha de passe, marcação do receptor e técnica do passador. */
export function passSuccessEstimate(kind: 'short' | 'long' | 'launch', laneMin: number, open: number, passer: Player): number {
  const K = PROTECT_LEAD_PARAMS;
  const base = kind === 'short' ? K.baseShort : kind === 'long' ? K.baseLong : K.baseLaunch;
  const lane = kind === 'launch' ? 1 : Math.min(1, 0.35 + 0.65 * (laneMin / DECISION_PARAMS.laneMargin));
  const receiver = Math.min(1, 0.8 + 0.2 * (open / 4));
  const tech = kind === 'launch' ? passer.attributes.technical.launching : kind === 'long' ? passer.attributes.technical.longPassing ?? passer.attributes.technical.shortPassing : passer.attributes.technical.shortPassing;
  return Math.max(0, Math.min(1, base * lane * receiver * (0.85 + 0.15 * (tech / 100))));
}

export interface PassOption {
  /** 01/01/2027: estimativa de acerto do passe (0–1) */
  success?: number;
  receiverId: string;
  score: number; // nota "real" (sem ruído)
  /** resp. 6: curto (≤ 20 m), longo (20–40 m, no pé) ou lançamento (> 30 m, pelo alto, no espaço) */
  kind: 'short' | 'long' | 'launch';
}

/** Avalia as opções de passe (curto, longo, lançamento) do portador (sem ruído). Exportada para testes/calibração. */
export function evaluatePassOptions(s: MatchState, carrier: PlayerMatchState): PassOption[] {
  const dir = attackDirection(carrier.side, s.period);
  const opponents = s.players.filter((p) => p.side !== carrier.side);
  const out: PassOption[] = [];
  const K = DESCRIBED_INSTRUCTION_PARAMS;
  const fwdLevel = individualOf(s, carrier)?.withBall?.preferForwardPass ?? 0;
  const riskLevel = individualOf(s, carrier)?.withBall?.riskyPasses ?? 0;
  const safety = Math.max(0, 1 - K.riskyPassesSafetyPerLevel * riskLevel);
  const vert = Math.max(0, 1 + DECISION_INSTRUCTION_PARAMS.verticalityPerLevel * withBallLevel(s, carrier.side, 'attackVerticality')) * (1 + K.preferForwardPerLevel * fwdLevel) * (1 + K.riskyPassesProgressPerLevel * riskLevel);
  const protect = protectingLead(s, carrier.side);
  const passerPl = s.roster[carrier.playerId]!;
  const pd = pressDirectionOf(s, carrier.side === 'home' ? 'away' : 'home');
  const sideBias = s.ball.presserId && thirdOf(s, carrier) < 2 ? K.pressDirectionScorePerLevel * pd.delta * pd.rightY : 0;
  for (const mate of s.players) {
    if (mate.side !== carrier.side || mate.playerId === carrier.playerId) continue;
    const d = dist(mate.pos, s.ball.pos);
    if (d < DECISION_PARAMS.minPassDistance || d > PASS_PARAMS.launchMaxDistance) continue;
    const forward = (mate.pos.x - carrier.pos.x) * dir;
    const kinds: PassOption['kind'][] = [];
    if (d <= PASS_PARAMS.shortMaxDistance) kinds.push('short');
    else if (d <= PASS_PARAMS.longMaxDistance) kinds.push('long');
    if (d > PASS_PARAMS.launchMinDistance && forward > 0 && !mate.isGoalkeeper) kinds.push('launch');
    for (const kind of kinds) {
      const target = kind === 'launch' ? launchTargetFor(s, mate) : mate.pos;
      let laneMin = Infinity;
      let open = Infinity;
      for (const o of opponents) {
        laneMin = Math.min(laneMin, distToSegment(o.pos, s.ball.pos, target));
        open = Math.min(open, dist(o.pos, target));
      }
      // lançamento vai por cima: a linha de passe não conta
      const lane = kind === 'launch' ? 0 : Math.min(1, laneMin / DECISION_PARAMS.laneMargin);
      let progress = ((target.x - carrier.pos.x) * dir) / 10;
      if (kind === 'launch') progress = Math.min(progress, K.longProgressCap);
      const openness = Math.min(2, open / 5);
      // 20–30 m no pé pesa como antes; o risco do passe longo cresce só acima de 30 m
      const risk = kind === 'long' ? (K.longPassPenalty * Math.max(0, d - PASS_PARAMS.launchMinDistance)) / 10 : kind === 'launch' ? K.launchPenalty : 0;
      if (protect) progress = Math.max(0, progress) * PROTECT_LEAD_PARAMS.progressWeight;
      let score = DECISION_PARAMS.weightProgress * vert * progress + (DECISION_PARAMS.weightOpenness * openness + DECISION_PARAMS.weightLane * lane) * safety - risk;
      // 28/12 (resp. Ricardo: mais jogadas pela ponta; PROVISÓRIO): no ataque, passe para quem está na ala vale mais
      if (Math.abs(target.y - PITCH_WIDTH / 2) >= CROSS_PARAMS.minWideness && thirdOf(s, mate) >= 1 && !mate.isGoalkeeper) score += CROSS_PARAMS.wingPassBonus;
      // 55: pressionado na saída, o lado que o adversário deixa aberto fica mais atraente
      if (sideBias !== 0) score += sideBias * Math.sign(target.y - carrier.pos.y);
      out.push({ receiverId: mate.playerId, score, kind, success: passSuccessEstimate(kind, laneMin, open, passerPl) });
    }
  }
  return out;
}

/**
 * 55 Direcionamento da pressão do time `defSide`: nível − 5 (negativo = para a esquerda, positivo =
 * direita) e o sinal do eixo y correspondente à DIREITA do time que pressiona (PROVISÓRIO: o
 * documento não diz de quem é a esquerda/direita).
 */
function pressDirectionOf(s: MatchState, defSide: Side): { delta: number; rightY: 1 | -1 } {
  return { delta: withoutBallLevel(s, defSide, 'pressDirection'), rightY: attackDirection(defSide, s.period) > 0 ? -1 : 1 };
}

/**
 * Cruzamentos e cabeceios (resp. 24/12: SIM; dão efeito às instruções 31, 71 e 72). Tudo PROVISÓRIO.
 * Um portador no corredor lateral do terço de ataque, com companheiro(s) na área, pode cruzar
 * (chance por decisão = `baseChance` × (1 + `perLevel`·(nível − 5)); a individual 71 vale no lugar da coletiva 31 para ele).
 * Entrega: com probabilidade `lerp(deliveryMin, deliveryMax, Cruzamento)` a bola chega ao alvo; senão sai um lançamento
 * com erro (bola livre/intercepta­ção natural). Alvo = companheiro com melhor (Cabeceio ofensivo, Impulsão, individual 72).
 * Chegando: duelo aéreo contra o defensor mais próximo (Cabeceio ofensivo/Impulsão × Cabeceio defensivo/Impulsão, bônus da 95);
 * se o atacante vence, cabeceia (finalização com H = 1 da 7.5); se perde, o defensor afasta (30% escanteio, senão ele fica com a bola).
 * SIMPLIFICAÇÃO: o cruzamento que chega é resolvido na hora (a bola não voa visivelmente até o alvo).
 */
export const CROSS_PARAMS = {
  baseChance: 0.8,
  perLevel: 0.2,
  /** corredor lateral: distância mínima do eixo central do campo (m) */
  minWideness: 11,
  /** o portador deve estar a até esta distância (m) da linha de fundo adversária */
  maxFromGoalLine: 38,
  /** alvos: dentro desta distância (m) do centro do gol */
  targetRadius: 20,
  deliveryMin: 0.3,
  deliveryMax: 0.8,
  /** duelo aéreo: P(atacante vence) = clamp(0,5 + (A − D)/duelScale, 0,1–0,9) */
  duelScale: 120,
  aerialDuelsPerLevel: 0.03,
  positionForCrossesPerLevel: 0.03,
  defenderCornerChance: 0.3,
  /** corridas para a área: quantos companheiros atacam a área, profundidade (m da linha de fundo) e abertura em y (m do centro) */
  runners: 3,
  runDepthMeters: 9,
  runSpreadMeters: 5,
  /** raio (m) do ponto de queda em que o duelo aéreo acontece */
  arrivalRadius: 4.5,
  /** ponta: a partir de quantos metros do eixo (no campo de ataque) a condução tende à linha lateral, e quanto (m) por alvo */
  wingDriftFrom: 11,
  wingDriftMeters: 3,
  /** espera (s) do ponta com a bola pelos companheiros na área, e passo de nova decisão */
  waitForRunnersMaxSeconds: 4,
  waitStepSeconds: 0.4,
  /** bônus na nota de passe para companheiro na ala (>= minWideness do eixo) a partir do meio-campo */
  wingPassBonus: 0,
} as const;

/**
 * Corridas para a área (27/12, PROVISÓRIO): quando o portador está no corredor lateral do terço de ataque
 * (condição de cruzamento), os `runners` companheiros de linha mais adiantados atacam a área: o primeiro o
 * primeiro poste, o segundo o segundo poste. Sem isso ninguém estaria na área para receber o cruzamento
 * (o bloco fica em linhas da formação). Devolve o alvo original se a jogada não se aplica.
 */
export function crossRunTarget(s: MatchState, ps: PlayerMatchState, target: Vec2): Vec2 {
  const K = CROSS_PARAMS;
  const b = s.ball;
  // bola de cruzamento no ar: o alvo corre ao ponto de queda
  if (b.cross && b.flight && b.cross.targetId === ps.playerId) return { ...b.flight.to };
  if (!b.carrierId || b.restart || b.freeKick || b.kickoff || ps.isGoalkeeper || ps.playerId === b.carrierId) return target;
  const carrier = s.players.find((p) => p.playerId === b.carrierId);
  if (!carrier || carrier.side !== ps.side || carrier.isGoalkeeper) return target;
  const dir = attackDirection(ps.side, s.period);
  const goalX = dir > 0 ? PITCH_LENGTH : 0;
  if (Math.abs(goalX - carrier.pos.x) > K.maxFromGoalLine || Math.abs(carrier.pos.y - PITCH_WIDTH / 2) < K.minWideness) return target;
  const fwd = (p: PlayerMatchState) => (dir > 0 ? p.pos.x : PITCH_LENGTH - p.pos.x);
  const runners = s.players
    .filter((p) => p.side === ps.side && !p.isGoalkeeper && p.playerId !== carrier.playerId)
    .sort((a, c) => fwd(c) - fwd(a))
    .slice(0, K.runners);
  const i = runners.findIndex((p) => p.playerId === ps.playerId);
  if (i < 0) return target;
  if (i === 2) return { x: goalX - dir * (K.runDepthMeters + 6), y: PITCH_WIDTH / 2 }; // 3º: na meia-lua
  const side = carrier.pos.y < PITCH_WIDTH / 2 ? 1 : -1; // lado do cruzamento (+1 = y baixo)
  const y = PITCH_WIDTH / 2 + (i === 0 ? -side : side) * K.runSpreadMeters; // 1º: poste mais longe do cruzador; 2º: perto
  return { x: goalX - dir * K.runDepthMeters, y };
}

export function tryCross(s: MatchState, carrier: PlayerMatchState): boolean {
  const K = CROSS_PARAMS;
  if (carrier.isGoalkeeper || thirdOf(s, carrier) !== 2) return false;
  if (Math.abs(carrier.pos.y - PITCH_WIDTH / 2) < K.minWideness) return false;
  const dir = attackDirection(carrier.side, s.period);
  const goalX = dir > 0 ? PITCH_LENGTH : 0;
  if (Math.abs(goalX - carrier.pos.x) > K.maxFromGoalLine) return false;
  const goal = { x: goalX, y: PITCH_WIDTH / 2 };
  const mates = s.players.filter((p) => p.side === carrier.side && !p.isGoalkeeper && p.playerId !== carrier.playerId && dist(p.pos, goal) <= K.targetRadius);
  // Frequência de finalizações 0 (individual 69 ou coletiva 33): o time não procura finalizar, então não cruza
  if ((individualOf(s, carrier)?.withBall?.shotFrequency ?? withBallLevel(s, carrier.side, 'shotFrequency') + 5) <= 0) return false;
  if (mates.length === 0) {
    // 28/12: ainda não há ninguém na área: com espaço, o ponta segue conduzindo um pouco enquanto os companheiros chegam (corridas à área)
    const heldFor = s.timeSeconds - (s.ball.carrierSince ?? s.timeSeconds);
    if (heldFor < K.waitForRunnersMaxSeconds && nearestOpponentDistance(s, carrier) > DECISION_PARAMS.pressedDistance) {
      s.ball.nextDecisionAt = s.timeSeconds + K.waitStepSeconds;
      return true;
    }
    return false;
  }
  const own = individualOf(s, carrier)?.withBall?.crossBall;
  const level = own !== undefined ? own : withBallLevel(s, carrier.side, 'crossFrequency') + 5;
  const chance = Math.max(0, Math.min(0.9, K.baseChance * (1 + K.perLevel * (level - 5))));
  const rng = createRng(s.rngState);
  const draw = nextFloat(rng);
  const delivDraw = nextFloat(rng);
  const duelDraw = nextFloat(rng);
  const cornerDraw = nextFloat(rng);
  s.rngState = rng.state;
  if (draw >= chance) return false;
  const crosser = s.roster[carrier.playerId]!;
  // ganhando (IA): só cruza se a chance de a bola chegar à área for > 70%
  if (protectingLead(s, carrier.side) && 1 - lerp(K.deliveryMin, K.deliveryMax, crosser.attributes.technical.crossing / 100) < PROTECT_LEAD_PARAMS.minSuccess) return false;
  const score = (p: PlayerMatchState) => {
    const pl = s.roster[p.playerId]!;
    return pl.attributes.technical.offensiveHeading * 0.6 + pl.attributes.physical.jumping * 0.4 +
      K.positionForCrossesPerLevel * 100 * ((individualOf(s, p)?.withBall?.positionForCrosses ?? 5) - 5) / 5;
  };
  const target = mates.reduce((a, b) => (score(b) > score(a) ? b : a));
  const targetPl = s.roster[target.playerId]!;
  const st = s.stats?.[carrier.side];
  if (st) st.crosses = (st.crosses ?? 0) + 1;
  s.events.push({ t: s.timeSeconds, type: 'cross', side: carrier.side, text: `Cruzamento: ${crosser.name} → ${targetPl.name}` });
  if (delivDraw >= lerp(K.deliveryMin, K.deliveryMax, crosser.attributes.technical.crossing / 100)) {
    // cruzamento ruim: sai pelo alto com erro e a bola fica livre
    launchBall(s, carrier, { ...target.pos }, 1, undefined);
    s.ball.carrierId = undefined;
    return true;
  }
  // 28/12 (resp. Ricardo): a bola VOA (altura z, `ball.flight`) até a área; o duelo aéreo acontece na chegada (`resolveCrossArrival`)
  launchBall(s, carrier, { ...target.pos }, crosser.attributes.technical.crossing / 100, undefined);
  s.ball.cross = { side: carrier.side, targetId: target.playerId, crosserId: carrier.playerId, duelDraw, cornerDraw };
  return true;
}

/** Pontuação aérea de ataque (Cabeceio ofensivo/Impulsão + 72) e de defesa (Cabeceio defensivo/Impulsão + 95). */
function aerialAttackScore(s: MatchState, p: PlayerMatchState): number {
  const pl = s.roster[p.playerId]!;
  return pl.attributes.technical.offensiveHeading * 0.6 + pl.attributes.physical.jumping * 0.4 +
    CROSS_PARAMS.positionForCrossesPerLevel * 100 * ((individualOf(s, p)?.withBall?.positionForCrosses ?? 5) - 5) / 5;
}

/**
 * Chegada do cruzamento (a bola terminou o voo): duelo aéreo entre o melhor atacante e o defensor mais próximo do ponto de queda
 * (até `arrivalRadius` m). Atacante vence -> cabeceio (finalização H = 1); defensor vence -> corta (30% escanteio, senão fica com a bola);
 * ninguém por perto -> a bola fica livre (rola). Devolve o lado que ficou com a bola (para a posse) ou undefined.
 */
export function resolveCrossArrival(s: MatchState): Side | undefined {
  const K = CROSS_PARAMS;
  const c = s.ball.cross;
  if (!c) return undefined;
  const crossing = s.ball.pos;
  s.ball.cross = undefined;
  const atk = s.players.filter((p) => p.side === c.side && !p.isGoalkeeper && p.playerId !== c.crosserId && dist(p.pos, crossing) <= K.arrivalRadius);
  const defs = s.players.filter((p) => p.side !== c.side && !p.isGoalkeeper && dist(p.pos, crossing) <= K.arrivalRadius);
  const defender = defs.length ? defs.reduce((a, b) => (dist(b.pos, crossing) < dist(a.pos, crossing) ? b : a)) : undefined;
  const attacker = atk.length ? atk.reduce((a, b) => (aerialAttackScore(s, b) > aerialAttackScore(s, a) ? b : a)) : undefined;
  const st = s.stats?.[c.side];
  const dir = attackDirection(c.side, s.period);
  const goalX = dir > 0 ? PITCH_LENGTH : 0;
  const defendWin = (d: PlayerMatchState) => {
    const dst = s.stats?.[d.side];
    if (dst) dst.interceptions++;
    s.events.push({ t: s.timeSeconds, type: 'interception', side: d.side, text: `Cortou o cruzamento: ${s.roster[d.playerId]!.name}` });
    if (c.cornerDraw < K.defenderCornerChance) ballOutOfPlay(s, { x: goalX, y: crossing.y < PITCH_WIDTH / 2 ? 0 : PITCH_WIDTH }, d.side, 'block');
    else attachBall(s, d);
    return d.side;
  };
  if (!attacker) return defender ? defendWin(defender) : undefined;
  let D = 40;
  if (defender) {
    const dp = s.roster[defender.playerId]!;
    D = dp.attributes.technical.defensiveHeading * 0.6 + dp.attributes.physical.jumping * 0.4 +
      K.aerialDuelsPerLevel * 100 * (individualOf(s, defender)?.withoutBall?.aerialDuels ?? 0) / 10;
  }
  const pAtk = Math.max(0.1, Math.min(0.9, 0.5 + (aerialAttackScore(s, attacker) - D) / K.duelScale));
  if (c.duelDraw < pAtk) {
    if (st) st.headers = (st.headers ?? 0) + 1;
    attachBall(s, attacker);
    s.events.push({ t: s.timeSeconds, type: 'cross', side: c.side, text: `Cabeceio: ${s.roster[attacker.playerId]!.name}` });
    tryShot(s, attacker, { header: true });
    return c.side;
  }
  return defender ? defendWin(defender) : undefined;
}

/**
 * Decisão do portador (altera `s`). Chamada a cada passo com bola dominada e autoPlay.
 * Devolve o id do destinatário se passou.
 */
export function carrierDecision(s: MatchState, carrier: PlayerMatchState): string | undefined {
  const b = s.ball;
  const pl = s.roster[carrier.playerId]!;
  if (b.nextDecisionAt === undefined) {
    const third = thirdOf(s, carrier);
    const key = (['defCirculationSpeed', 'midCirculationSpeed', 'attackCirculationSpeed'] as const)[third];
    const f = Math.max(0.2, 1 - DECISION_INSTRUCTION_PARAMS.circulationPerLevel * withBallLevel(s, carrier.side, key));
    // 74 Jogar de primeira: decide mais rápido depois de dominar
    const K = DESCRIBED_INSTRUCTION_PARAMS;
    const oneTouch = Math.max(K.oneTouchMinFactor, 1 - K.oneTouchHoldPerLevel * (individualOf(s, carrier)?.withBall?.oneTouchPlay ?? 0));
    // 20: com espaço livre o jogador segue conduzindo (tempo máximo) independente da Tomada de decisão
    const free = nearestOpponentDistance(s, carrier) > DECISION_PARAMS.pressedDistance;
    b.nextDecisionAt = s.timeSeconds + (free ? DECISION_PARAMS.holdSecondsMax : decisionHoldSecondsOf(pl)) * f * oneTouch;
  } else if (b.nextDecisionAt > s.timeSeconds && nearestOpponentDistance(s, carrier) <= DECISION_PARAMS.pressedDistance) {
    // 20: ao ser pressionado decide no seu tempo de decisão (contado desde que dominou a bola)
    b.nextDecisionAt = Math.min(b.nextDecisionAt, (b.carrierSince ?? s.timeSeconds) + decisionHoldSecondsOf(pl));
  }
  if (s.timeSeconds + 1e-9 < b.nextDecisionAt) return undefined;
  if (tryShot(s, carrier)) return undefined;
  if (tryClearance(s, carrier)) return undefined;
  if (tryCross(s, carrier)) return undefined;
  // 23 (instrução 46, resp. 24/12; PROVISÓRIO): no terço defensivo, com nível de progressão alto e sem adversário
  // por perto, o defensor conduz a bola alguns metros (`progressionCarryMetersPerLevel` m por ponto acima de 5) antes de passar.
  {
    const lvl = progressionDeltaOf(s, carrier);
    if (lvl > 0 && thirdOf(s, carrier) === 0 && b.carrierFrom && nearestOpponentDistance(s, carrier) > DECISION_PARAMS.pressedDistance) {
      if (s.timeSeconds - (b.carrierSince ?? s.timeSeconds) < DESCRIBED_INSTRUCTION_PARAMS.progressionCarryMaxSeconds &&
        dist(b.carrierFrom, carrier.pos) < DESCRIBED_INSTRUCTION_PARAMS.progressionCarryMetersPerLevel * lvl) {
        b.nextDecisionAt = s.timeSeconds + DECISION_PARAMS.recheckSeconds;
        return undefined;
      }
    }
  }
  const allOptions = evaluatePassOptions(s, carrier);
  // ganhando (IA): só passes com chance de acerto > 70% (se não houver, segura até o tempo máximo e então passa no mais seguro)
  const safeOptions = protectingLead(s, carrier.side) ? allOptions.filter((o) => (o.success ?? 1) >= PROTECT_LEAD_PARAMS.minSuccess) : allOptions;
  const options = safeOptions;
  const rng = createRng(s.rngState);
  const sd = lerp(DECISION_PARAMS.perceptionSdMax, DECISION_PARAMS.perceptionSdMin, pl.attributes.technical.vision);
  let best: PassOption | undefined;
  let bestPerceived = -Infinity;
  for (const o of options) {
    const perceived = o.score + nextGaussian(rng) * sd;
    if (perceived > bestPerceived) {
      bestPerceived = perceived;
      best = o;
    }
  }
  s.rngState = rng.state;
  const held = s.timeSeconds - (b.carrierSince ?? s.timeSeconds);
  const prog = progressionDeltaOf(s, carrier);
  const protect = protectingLead(s, carrier.side);
  const drib = protect ? 0 : dribblingLevelOf(s, carrier);
  const minScore = (protect ? PROTECT_LEAD_PARAMS.minScoreFactor : 1) * DECISION_PARAMS.minScore + DESCRIBED_INSTRUCTION_PARAMS.progressionMinScorePerLevel * prog +
    DESCRIBED_INSTRUCTION_PARAMS.dribblingMinScorePerLevel * drib;
  const maxHold = DECISION_PARAMS.forcePassAfterSeconds * (1 + DESCRIBED_INSTRUCTION_PARAMS.progressionHoldPerLevel * prog) *
    (1 + DESCRIBED_INSTRUCTION_PARAMS.dribblingHoldPerLevel * drib) * (protect ? PROTECT_LEAD_PARAMS.holdFactor : 1);
  // Sem nenhuma opção de passe (todos longe demais) e sem ninguém pressionando, o portador ficava parado
  // na linha de condução por muitos minutos: depois de um tempo longo, lança o companheiro mais próximo.
  if (!best && held >= DECISION_PARAMS.noOptionForcePassSeconds) {
    let mate: PlayerMatchState | undefined;
    for (const p of s.players) {
      if (p.side !== carrier.side || p.playerId === carrier.playerId) continue;
      if (!mate || dist(p.pos, carrier.pos) < dist(mate.pos, carrier.pos)) mate = p;
    }
    if (mate) {
      applyLongBall(s, carrier.playerId, mate.playerId, 'launch');
      return mate.playerId;
    }
  }
  if (!best && protect && allOptions.length > 0 && held >= maxHold) {
    // nada acima de 70%: depois do tempo máximo, passa no mais seguro em vez de perder a bola segurando
    best = allOptions.reduce((a, b) => ((b.success ?? 0) > (a.success ?? 0) ? b : a));
    bestPerceived = Infinity;
  }
  if (best && (bestPerceived >= minScore || held >= maxHold)) {
    if (best.kind === 'short') applyShortPass(s, carrier.playerId, best.receiverId);
    else applyLongBall(s, carrier.playerId, best.receiverId, best.kind);
    return best.receiverId;
  }
  b.nextDecisionAt = s.timeSeconds + DECISION_PARAMS.recheckSeconds;
  return undefined;
}

/** 68 Dribles: intensidade do portador, só quando há adversário de linha a até `dribbleMarkRadius` m (0 = sem efeito). */
export function dribblingLevelOf(s: MatchState, carrier: PlayerMatchState): number {
  const n = individualOf(s, carrier)?.withBall?.dribbling ?? 0;
  if (n <= 0 || carrier.isGoalkeeper) return 0;
  const r = DESCRIBED_INSTRUCTION_PARAMS.dribbleMarkRadius;
  return s.players.some((p) => p.side !== carrier.side && !p.isGoalkeeper && dist(p.pos, carrier.pos) <= r) ? n : 0;
}

/** 89 Antecipar a jogada: fator sobre o tempo de reação da transição de quem fica SEM a bola (1 = sem instrução). */
export function anticipateReactionFactor(s: MatchState, ps: PlayerMatchState, newPossession: Side | null): number {
  if (ps.side === newPossession) return 1;
  return Math.max(0, 1 - DESCRIBED_INSTRUCTION_PARAMS.anticipatePerLevel * (individualOf(s, ps)?.withoutBall?.anticipate ?? 0));
}

/** 92 Manter a posição: fator sobre o tempo "percebido" para sair da posição (pressionar/cortar passe); 1 = sem instrução. */
function holdPositionFactor(s: MatchState, ps: PlayerMatchState): number {
  return 1 + DESCRIBED_INSTRUCTION_PARAMS.holdPositionPerLevel * (individualOf(s, ps)?.withoutBall?.holdPosition ?? 0);
}

/** 36/46 (progressão do terço do portador) ou 67 individual (tem prioridade): nível − 5. O goleiro não conduz. */
export function progressionDeltaOf(s: MatchState, carrier: PlayerMatchState): number {
  if (carrier.isGoalkeeper) return 0;
  const own = individualOf(s, carrier)?.withBall?.ballCarrying;
  if (own !== undefined) return own - 5;
  const third = thirdOf(s, carrier);
  return third === 2 ? 0 : withBallLevel(s, carrier.side, third === 0 ? 'defBallProgression' : 'midBallProgression');
}

/**
 * 51 Chutão para frente: preferência por afastar a bola sob pressão (no próprio terço). PROVISÓRIO:
 * como o neutro (5) mantém o jogo como antes, só níveis 6–10 produzem chutões.
 */
export function tryClearance(s: MatchState, carrier: PlayerMatchState): boolean {
  const K = DESCRIBED_INSTRUCTION_PARAMS;
  const delta = withBallLevel(s, carrier.side, 'defLongClearance');
  if (delta <= 0 || thirdOf(s, carrier) !== 0) return false;
  if (!s.players.some((p) => p.side !== carrier.side && dist(p.pos, carrier.pos) <= K.clearanceRadius)) return false;
  const rng = createRng(s.rngState);
  const draw = nextFloat(rng);
  s.rngState = rng.state;
  if (draw >= K.clearanceChancePerLevel * delta) return false;
  const dir = attackDirection(carrier.side, s.period);
  const target = { x: Math.max(3, Math.min(PITCH_LENGTH - 3, carrier.pos.x + dir * K.clearanceDistance)), y: carrier.pos.y };
  const pl = s.roster[carrier.playerId]!;
  launchBall(s, carrier, target, pl.attributes.technical.launching);
  s.events.push({ t: s.timeSeconds, type: 'pass', side: carrier.side, text: `Chutão: ${pl.name}` });
  return true;
}

/** Ponto-alvo do portador que conduz: à frente, rumo ao gol adversário, sem passar do limite. PROVISÓRIO. */
export function carryTarget(s: MatchState, carrier: PlayerMatchState): Vec2 {
  const dir = attackDirection(carrier.side, s.period);
  const limit = dir > 0 ? PITCH_LENGTH - DECISION_PARAMS.carryStopFromGoalLine : DECISION_PARAMS.carryStopFromGoalLine;
  const x = carrier.pos.x + dir * DECISION_PARAMS.carryAheadMeters;
  // 28/12 (resp. Ricardo: mais jogadas pela ponta; PROVISÓRIO): quem já está aberto no campo de ataque tende a ir para a linha lateral
  const off = carrier.pos.y - PITCH_WIDTH / 2;
  const attackHalf = (carrier.pos.x - PITCH_LENGTH / 2) * dir > 0;
  const drift = attackHalf && Math.abs(off) >= CROSS_PARAMS.wingDriftFrom && !carrier.isGoalkeeper ? Math.sign(off) * CROSS_PARAMS.wingDriftMeters : 0;
  return { x: dir > 0 ? Math.min(limit, x) : Math.max(limit, x), y: Math.max(2, Math.min(PITCH_WIDTH - 2, carrier.pos.y + drift)) };
}

/** Posição prevista da bola livre daqui a `t` s (rolando com desaceleração). */
export function predictBall(s: MatchState, t: number): Vec2 {
  const b = s.ball;
  // bola no ar: o ponto de encontro é onde ela cai (ninguém a alcança antes)
  if (b.flight) return { x: Math.max(0, Math.min(PITCH_LENGTH, b.flight.to.x)), y: Math.max(0, Math.min(PITCH_WIDTH, b.flight.to.y)) };
  const sp = Math.hypot(b.vel.x, b.vel.y);
  if (sp <= 0) return { ...b.pos };
  const tt = Math.min(t, sp / BALL_PARAMS.rollingDecel);
  const d = sp * tt - 0.5 * BALL_PARAMS.rollingDecel * tt * tt;
  return {
    x: Math.max(0, Math.min(PITCH_LENGTH, b.pos.x + (b.vel.x / sp) * d)),
    y: Math.max(0, Math.min(PITCH_WIDTH, b.pos.y + (b.vel.y / sp) * d)),
  };
}

/** Ponto de encontro aproximado de um jogador com a bola livre (iteração simples). */
export function interceptPoint(s: MatchState, ps: PlayerMatchState): { point: Vec2; time: number } {
  const v = Math.max(1, maxSpeedOf(s.roster[ps.playerId]!, ps.energy));
  let t = dist(ps.pos, s.ball.pos) / v;
  let point = predictBall(s, t);
  for (let i = 0; i < 3; i++) {
    t = dist(ps.pos, point) / v;
    point = predictBall(s, t);
  }
  return { point, time: t };
}

/**
 * Bola livre: escolhe quem vai buscar (1 por time, jogadores de linha; PROVISÓRIO) e
 * devolve o alvo de cada um. O destinatário de passe é o "buscador" do time dele.
 */
/** Tempo para ler um passe adversário e partir para interceptar (Antecipação, Doc. Mestre 2.3 / módulo Defending). PROVISÓRIO. */
export function passReadSecondsOf(p: Player): number {
  return lerp(DECISION_PARAMS.passReadSecondsMax, DECISION_PARAMS.passReadSecondsMin, p.attributes.mental.anticipation);
}

/** Valor padrão da instrução "Bola livre" (resp. 5): 1 jogador. PROVISÓRIO. */
export const LOOSE_BALL_CHASERS_DEFAULT = 1;
export const LOOSE_BALL_CHASERS_MAX = 10;
export const LOOSE_BALL_CHASERS_LABEL_PT = 'Bola livre';
export function looseBallChasersOf(setup: TeamSetup): number {
  const v = setup.looseBallChasers;
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 ? Math.min(LOOSE_BALL_CHASERS_MAX, v) : LOOSE_BALL_CHASERS_DEFAULT;
}

/** 91 Fechar linhas de passe: fator sobre o tempo de leitura do passe adversário (1 = sem instrução). */
function closeLanesFactor(s: MatchState, ps: PlayerMatchState): number {
  return Math.max(0, 1 - DESCRIBED_INSTRUCTION_PARAMS.closePassingLanesPerLevel * (individualOf(s, ps)?.withoutBall?.closePassingLanes ?? 0));
}

export function looseBallChasers(s: MatchState): Map<string, Vec2> {
  const res = new Map<string, Vec2>();
  const b = s.ball;
  const passerSide = b.intendedReceiverId && b.passerId ? s.players.find((p) => p.playerId === b.passerId)?.side : undefined;
  const sincePass = s.timeSeconds - (b.passTime ?? -Infinity);
  for (const side of ['home', 'away'] as const) {
    // resp. 5 (30/11): "Bola livre" — os N mais próximos (em tempo) vão buscar; destinatário do passe sempre vai
    const n = looseBallChasersOf(side === 'home' ? s.homeSetup : s.awaySetup);
    const cands: { id: string; prio: number; pt: Vec2 }[] = [];
    for (const ps of s.players) {
      if (ps.side !== side || ps.isGoalkeeper) continue;
      if (b.restart && b.restart.side !== side) continue;
      if (b.freeKick && b.freeKick.side !== side) continue; // tiro livre (Fase 9) // Fase 9: bola parada, só o time que cobra busca
      if (ps.playerId === b.passerId && s.timeSeconds - (b.passTime ?? -Infinity) < BALL_PARAMS.passerIgnoreSeconds) continue;
      // passe adversário em curso: só parte para interceptar depois de "ler" o passe (Antecipação)
      if (passerSide && ps.side !== passerSide && sincePass < passReadSecondsOf(s.roster[ps.playerId]!) * closeLanesFactor(s, ps)) continue;
      const { point, time } = interceptPoint(s, ps);
      const prio = ps.playerId === b.intendedReceiverId ? -1 : passerSide && ps.side !== passerSide ? time * holdPositionFactor(s, ps) : time;
      cands.push({ id: ps.playerId, prio, pt: point });
    }
    cands.sort((x, y) => x.prio - y.prio);
    for (const c of cands.slice(0, n)) res.set(c.id, c.pt);
    // 83 Segundas bolas: na sobra, vai também quem tem a instrução e está perto de onde a bola vai estar
    if (b.intendedReceiverId || b.restart || b.freeKick || b.kickoff) continue;
    for (const c of cands.slice(n)) {
      const ps = s.players.find((p) => p.playerId === c.id)!;
      const level = individualOf(s, ps)?.withBall?.secondBalls ?? 0;
      if (level > 0 && dist(ps.pos, c.pt) <= DESCRIBED_INSTRUCTION_PARAMS.secondBallRadiusPerLevel * level) res.set(c.id, c.pt);
    }
  }
  return res;
}

/**
 * Pressão (autoPlay, PROVISÓRIO — pergunta 5): o adversário de linha que chega primeiro ao
 * portador vai pressioná-lo, posicionando-se entre ele e o próprio gol. TODO: instruções
 * de pressão (52–63), cobertura, mais de um pressionador.
 */
export function choosePresser(s: MatchState, carrier: PlayerMatchState): { id: string; target: Vec2 } | undefined {
  const all = choosePressers(s, carrier);
  return all[0];
}

/** Nº máximo de pressionadores pela intensidade da pressão (resp. 5): 0 → 0, 1–3 → 1, 4–7 → 2, 8–10 → 3. */
export function maxPressersForLevel(level: number): number {
  const t = DECISION_INSTRUCTION_PARAMS.pressersByLevel;
  return t[Math.max(0, Math.min(10, Math.round(level)))] ?? 1;
}

/**
 * Pressionadores do portador (resp. 5 e 7, 30/11): até N adversários de linha, sempre os que
 * chegam primeiro (mais próximos em tempo), N pela Intensidade da pressão do terço do portador
 * (53/57/61). Todos dentro do alcance da pressão. Cansados também pressionam (mais lentos).
 * O primeiro fica entre o portador e o gol; os demais fecham sobre o portador.
 */
export function choosePressers(s: MatchState, carrier: PlayerMatchState): { id: string; target: Vec2 }[] {
  const defSide: Side = carrier.side === 'home' ? 'away' : 'home';
  const pkey = (['pressOnDefenders', 'midPressIntensity', 'defPressIntensity'] as const)[thirdOf(s, carrier)];
  const delta = withoutBallLevel(s, defSide, pkey); // nível − 5
  // 26 Pressão pós-perda (24/12): logo depois de perder a bola, mais jogadores pressionam quem a recuperou (PROVISÓRIO)
  const cp = (defSide === 'home' ? s.homeSetup : s.awaySetup).instructions?.withoutBall.counterPress ?? 5;
  const lost = s.lostBall;
  const extra = lost && lost.side === defSide && s.timeSeconds - lost.t < 3 + 0.4 * cp ? Math.min(3, Math.max(0, Math.round((cp - 3) / 2))) : 0;
  const n = maxPressersForLevel(delta + 5) + extra;
  const own = (ps: PlayerMatchState) => individualOf(s, ps)?.withoutBall?.pressCarrier ?? 0;
  const forced = s.players.some((p) => p.side === defSide && !p.isGoalkeeper && own(p) > 0);
  if (n <= 0 && !forced) return [];
  const reach = DECISION_PARAMS.pressMaxDistance * Math.max(0, 1 + DECISION_INSTRUCTION_PARAMS.pressPerLevel * delta);
  const cands: { ps: PlayerMatchState; t: number }[] = [];
  for (const ps of s.players) {
    if (ps.side === carrier.side || ps.isGoalkeeper) continue;
    if (dist(ps.pos, carrier.pos) > reach / holdPositionFactor(s, ps)) continue; // 92: alcance menor para quem mantém a posição
    if (n <= 0 && own(ps) <= 0) continue; // time não pressiona: só quem tem a instrução individual 86
    const t = dist(ps.pos, carrier.pos) / Math.max(1, maxSpeedOf(s.roster[ps.playerId]!, ps.energy));
    cands.push({ ps, t: t * (1 - DESCRIBED_INSTRUCTION_PARAMS.pressCarrierPerLevel * own(ps)) * holdPositionFactor(s, ps) });
  }
  cands.sort((a, b) => a.t - b.t);
  const dir = attackDirection(carrier.side, s.period);
  // 55: o 1º pressionador fecha o lado oposto ao que o time quer que o adversário use (saída: terços 0 e 1)
  const pd = pressDirectionOf(s, defSide);
  const offY = thirdOf(s, carrier) < 2 ? -DESCRIBED_INSTRUCTION_PARAMS.pressDirectionMetersPerLevel * pd.delta * pd.rightY : 0;
  // o alvo do 1º pressionador nunca sai do campo (portador junto à linha)
  const onPitch = (x: number, y: number) => ({ x: Math.max(0, Math.min(PITCH_LENGTH, x)), y: Math.max(0, Math.min(PITCH_WIDTH, y)) });
  return cands.slice(0, Math.max(1, n)).map((c, i) => ({
    id: c.ps.playerId,
    target: i === 0 ? onPitch(carrier.pos.x + dir * DECISION_PARAMS.pressStandOffMeters, carrier.pos.y + offY) : { ...carrier.pos },
  }));
}

/** Fator de cansaço no desarme (resp. 7): k + (1 − k)·energia/100. */
export function tackleFatigueFactor(energy: number): number {
  const k = DECISION_PARAMS.tackleFatigueMinFactor;
  return k + (1 - k) * Math.max(0, Math.min(100, energy)) / 100;
}

/** Chance de um desarme dar certo: Desarme do defensor × Drible do portador. PROVISÓRIO. */
export function tackleChance(defender: Player, carrier: Player): number {
  const diff = defender.attributes.technical.tackling - carrier.attributes.technical.dribbling;
  const c = DECISION_PARAMS.tackleBaseChance + diff * DECISION_PARAMS.tackleChancePerPoint;
  return Math.max(DECISION_PARAMS.tackleChanceMin, Math.min(DECISION_PARAMS.tackleChanceMax, c));
}

/**
 * Tentativa de desarme (altera `s`): se o pressionador está a ≤ tackleRange do portador,
 * tenta com frequência tackleAttemptsPerSecond. Sucesso → a bola sai solta (direção aleatória
 * para o lado do defensor) e ninguém a domina de imediato. Devolve true se desarmou.
 */
export function tryTackle(s: MatchState, carrier: PlayerMatchState, presser: PlayerMatchState, dt: number): boolean {
  if (dist(carrier.pos, presser.pos) > DECISION_PARAMS.tackleRange) return false;
  const rng = createRng(s.rngState);
  const duel = individualOf(s, presser)?.withoutBall?.duelIntensity;
  const intensity =
    (duel === undefined ? 1 : Math.max(0, 1 + DESCRIBED_INSTRUCTION_PARAMS.duelIntensityPerLevel * (duel - 5))) *
    (1 + DESCRIBED_INSTRUCTION_PARAMS.tackleToWinPerLevel * (individualOf(s, presser)?.withoutBall?.tackleToWin ?? 0));
  const attempt = nextFloat(rng) < DECISION_PARAMS.tackleAttemptsPerSecond * intensity * dt;
  let ok = false;
  const shield = Math.max(0, 1 - DESCRIBED_INSTRUCTION_PARAMS.shieldBallPerLevel * (individualOf(s, carrier)?.withBall?.shieldBall ?? 0));
  if (attempt) ok = nextFloat(rng) < tackleChance(s.roster[presser.playerId]!, s.roster[carrier.playerId]!) * tackleFatigueFactor(presser.energy) * shield;
  // Fase 9 (24/12): desarme que falha pode virar falta (mais chance com Intensidade da pressão e Agressividade)
  let foul = false;
  if (attempt && !ok) {
    const pkey = (['pressOnDefenders', 'midPressIntensity', 'defPressIntensity'] as const)[thirdOf(s, carrier)];
    foul = nextFloat(rng) < foulChance(s.roster[presser.playerId]!.attributes.mental.competitiveAggression, withoutBallLevel(s, presser.side, pkey), inDefendedBox(carrier.pos, attackDirection(carrier.side, s.period)), nearDefendedBox(carrier.pos, attackDirection(carrier.side, s.period)));
  }
  s.rngState = rng.state;
  if (foul) {
    resolveFoul(s, carrier, presser);
    return true;
  }
  if (!ok) return false;
  if (s.stats) s.stats[presser.side].tackles++;
  const ang = Math.atan2(presser.pos.y - carrier.pos.y, presser.pos.x - carrier.pos.x);
  const v = DECISION_PARAMS.tackleLooseSpeed;
  s.ball = {
    pos: { ...s.ball.pos },
    vel: { x: Math.cos(ang) * v, y: Math.sin(ang) * v },
    z: 0,
    passerId: carrier.playerId,
    passTime: s.timeSeconds,
  };
  s.events.push({
    t: s.timeSeconds,
    type: 'tackle',
    side: presser.side,
    text: `Desarme: ${s.roster[presser.playerId]!.name} em ${s.roster[carrier.playerId]!.name}`,
  });
  return true;
}

/** Variáveis da oportunidade (7.3/7.5) do portador agora. GC/DIR/ALT: PROVISÓRIOS (padrões). */
export function shotInputsFor(s: MatchState, carrier: PlayerMatchState) {
  const dir = attackDirection(carrier.side, s.period);
  const gk = s.players.find((p) => p.side !== carrier.side && p.isGoalkeeper);
  const defenders = s.players.filter((p) => p.side !== carrier.side && !p.isGoalkeeper).map((p) => p.pos);
  const geo = geometricInputs(carrier.pos, dir, gk?.pos, defenders);
  const pressure: 0 | 1 | 2 | 3 = geo.nearestDefender <= DECISION_PARAMS.tackleRange ? 3 : geo.nearestDefender <= DECISION_PARAMS.shootDirectPressure ? 2 : geo.nearestDefender <= DECISION_PARAMS.shootNearDistance ? 1 : 0;
  const gkCoverage = gk ? goalkeeperCoverage(carrier.pos, gk.pos, dir, goalkeeperReachOf(s.roster[gk.playerId]!)) : SHOOTING_PARAMS.defaultGkCoverage;
  return { ...geo, header: false, gkCoverage, pressure, gk, zOffset: gkPositioningZOffset() };
}

/**
 * Fase 7 (início, PROVISÓRIO): decide e resolve a finalização na hora (sem trajetória do chute).
 * Gol → placar + evento 'goal'; senão → evento 'save' e a bola fica com o goleiro adversário
 * (TODO: chute para fora, bloqueio/desvio 7.4, rebote, escanteio — Fase 7/9). Altera `s`.
 * Devolve 'goal' | 'saved' se chutou.
 */
/**
 * Valor da decisão de chutar (resp. 9 + B, 30/11): média normalizada (0–1) de
 * [Finalização (≤ longShotDistance) ou Chute de longa distância (acima), Compostura,
 * Disciplina tática, energia/100] × min(1, xG da jogada ÷ xG típico da distância) — resp. do
 * Ricardo de 01/12 (alternativa b). O valor máximo é 1. xG típico: `typicalXg` (shooting.ts, PROVISÓRIO).
 * A chance de gol usada é a P_oportunidade da 7.5 (calibrada como xG real), e não a P_gol da 7.1:
 * o xG real descreve a situação (posição, ângulo, goleiro, marcação), não quem chuta nem quem
 * defende; a P_gol soma M_finalizador − M_goleiro + I (sorteio) — usá-la contaria o finalizador
 * duas vezes (ele já está na média) e poria o goleiro/sorteio dentro de uma decisão do atacante.
 */
export function shotDecisionValue(shooter: Player, energy: number, distance: number, pOpportunityPct: number): number {
  const t = shooter.attributes.technical;
  const m = shooter.attributes.mental;
  const tech = distance <= DECISION_PARAMS.longShotDistance ? t.finishing : t.longShots;
  const mean = (tech / 100 + m.composure / 100 + m.tacticalDiscipline / 100 + Math.max(0, Math.min(100, energy)) / 100) / 4;
  const typical = typicalXg(distance);
  return mean * (typical > 0 ? Math.max(0, Math.min(1, pOpportunityPct / 100 / typical)) : 0);
}

/** Limite da decisão de chutar (resp. C): 0,5 − 0,1·(Frequência de finalizações − 5), limitado a 0–1. */
export function shotDecisionThreshold(shotFrequencyLevel: number): number {
  const v = DECISION_INSTRUCTION_PARAMS.shotFrequencyPerLevel;
  return Math.max(0, Math.min(1, DECISION_PARAMS.shotDecisionThresholdNeutral - v * (shotFrequencyLevel - 5)));
}

/**
 * Pé do chute (resp. 26/12, limiares PROVISÓRIOS): se o portador conduz CRUZANDO para o lado do pé
 * fraco (ângulo ≥ `weakFootMinAngleDeg` do eixo de ataque rumo a esse lado) e há adversário a menos de
 * `weakFootNoSpaceMeters` (sem espaço/tempo para ajustar o corpo), o chute sai com o pé fraco. Destro
 * conduzindo da direita para a esquerda chuta de canhota; canhoto conduzindo para a direita, de destro.
 * Com espaço, ou conduzindo para o lado do pé dominante / em frente, chuta com o dominante. Ambidestro e
 * jogador sem dado (ausente): nunca pé fraco. A esquerda do time é o sentido +y no ataque para +x
 * (a direita é y menor; ver pressDirectionOf).
 */
export function shootsWithWeakFoot(s: MatchState, carrier: PlayerMatchState): boolean {
  const foot = s.roster[carrier.playerId]?.dominantFoot;
  if (foot === undefined || foot === 'both') return false;
  const speed = Math.hypot(carrier.vel.x, carrier.vel.y);
  if (speed < DECISION_PARAMS.weakFootMinSpeed) return false;
  const leftComponent = (carrier.vel.y * attackDirection(carrier.side, s.period)) / speed; // + = para a esquerda do time
  const towardWeak = foot === 'right' ? leftComponent : -leftComponent;
  if (towardWeak < Math.sin((DECISION_PARAMS.weakFootMinAngleDeg * Math.PI) / 180)) return false;
  return nearestOpponentDistance(s, carrier) < DECISION_PARAMS.weakFootNoSpaceMeters;
}

export function tryShot(s: MatchState, carrier: PlayerMatchState, opts: { header?: boolean } = {}): ShotOutcome | undefined {
  const inp = { ...shotInputsFor(s, carrier), header: !!opts.header };
  if (inp.distance > DECISION_PARAMS.shootMaxDistance || !inp.gk) return undefined;
  const shooter = s.roster[carrier.playerId]!;
  // O zOffset (recalibração do Posicionamento) vale só para a P_gol: a decisão de chutar usa o xG sem ele,
  // comparado ao xG típico (também sem ele), para que a frequência de chutes e a conversão se calibrem separadas.
  const pOpDecision = chanceQuality({ ...inp, zOffset: 0 });
  const pOp = chanceQuality(inp);
  // oportunidade criada (resp. 10): o portador tinha chance de chute direto avaliada (1 por posse do portador)
  const st = s.stats?.[carrier.side];
  const key = `${carrier.playerId}@${s.ball.carrierSince ?? -1}`;
  if (st && s.ball.opportunityKey !== key) {
    s.ball.opportunityKey = key;
    st.chancesCreated++;
  }
  const value = shotDecisionValue(shooter, carrier.energy, inp.distance, pOpDecision);
  // 5.5: a instrução individual 69, se ativada, vale no lugar da coletiva 33 para este jogador
  const level = individualOf(s, carrier)?.withBall?.shotFrequency ?? withBallLevel(s, carrier.side, 'shotFrequency') + 5;
  const formationBias = SHOT_FORMATION_BIAS[(carrier.side === 'home' ? s.homeSetup : s.awaySetup).formationWithBall] ?? 1;
  // cabeceio de cruzamento (27/12): já decidido pela jogada do cruzamento, não passa pelo limite de decisão do chute
  // Frequência de finalizações 0 = nunca finaliza (resp. 01/12): vale também para o cabeceio da chegada do cruzamento
  if (opts.header && level <= 0) return undefined;
  if (!opts.header && !((value * formationBias) > shotDecisionThreshold(level))) return undefined;
  // ganhando (IA): só chuta com chance de acerto (ir no alvo) acima de 70%
  if (!opts.header && protectingLead(s, carrier.side) && 1 - wideShareOf(shooter, inp.distance) < PROTECT_LEAD_PARAMS.minSuccess) return undefined;
  // Pé dominante (resp. 26/12): o ângulo da condução e o espaço/tempo decidem o pé do chute (sem sorteio).
  const weakFoot = !opts.header && shootsWithWeakFoot(s, carrier);
  const A = finisherRating(shooter, { header: !!opts.header, distance: inp.distance, weakFoot });
  const G = goalkeeperRating(s.roster[inp.gk.playerId]!);
  const rng = createRng(s.rngState);
  let p = goalProbability(pOp, A, G, nextFloat(rng));
  // Desvio parcial (7.4, resp. 24/12; PROVISÓRIO): 10% dos chutes resvalam num defensor; metade fica mais difícil
  // para o goleiro (chance ×1,5), metade mais fácil (×0,5). Sorteio em gerador derivado (não altera a sequência principal).
  const dRng = createRng((s.rngState ^ 0x9e3779b1) >>> 0);
  if (nextFloat(dRng) < DECISION_PARAMS.partialDeflectShare) p = nextFloat(dRng) < 0.5 ? Math.min(99, p * 1.5) : p * 0.5;
  const goal = nextFloat(rng) * 100 < p;
  // Fase 7 (trajetória, PROVISÓRIO): gol → ponto dentro do gol; senão: para fora ou no gol (defesa),
  // e um defensor que fecha a linha do chute bloqueia (7.4) — ver SHOT_TRAJECTORY_PARAMS.
  const dir = attackDirection(carrier.side, s.period);
  const onTarget = goal || nextFloat(rng) >= wideShareOf(shooter, inp.distance);
  const from = { ...carrier.pos };
  const target = shotTargetPoint(dir, onTarget, nextFloat(rng), nextFloat(rng));
  const blocker = goal
    ? undefined
    : shotBlocker(
        from,
        target,
        s.players.filter((q) => q.side !== carrier.side && !q.isGoalkeeper),
        // 97 Bloquear finalizações: o defensor alcança a linha do chute de mais longe
        (q) => 1 + DESCRIBED_INSTRUCTION_PARAMS.blockShotsPerLevel * (individualOf(s, q)?.withoutBall?.blockShots ?? 0),
      );
  const outcome: ShotOutcome = goal ? 'goal' : blocker ? 'blocked' : onTarget ? 'saved' : 'wide';
  const rb1 = nextFloat(rng);
  const rb2 = nextFloat(rng);
  const cornerDraw = nextFloat(rng); // escanteio após defesa/bloqueio (RESTART_PARAMS, PROVISÓRIO)
  const cornerSideDraw = nextFloat(rng); // de que lado do gol a bola sai
  const wideDeflectDraw = nextFloat(rng); // origem 3: chute para fora desviado por defensor (RESTART_PARAMS, PROVISÓRIO)
  s.rngState = rng.state;
  const endX = dir > 0 ? PITCH_LENGTH : 0; // linha de fundo defendida pelo adversário de quem chutou
  const cornerExit = { x: endX, y: cornerSideDraw < 0.5 ? 0 : PITCH_WIDTH };
  if (st) {
    st.shots++;
    if (outcome === 'goal' || outcome === 'saved') st.shotsOnTarget++;
    if (outcome === 'blocked') st.shotsBlocked = (st.shotsBlocked ?? 0) + 1;
    if (outcome === 'wide') st.shotsOffTarget = (st.shotsOffTarget ?? 0) + 1;
  }
  s.lastShot = {
    t: s.timeSeconds,
    side: carrier.side,
    shooterId: carrier.playerId,
    from,
    to: blocker ? { ...blocker.pos } : target,
    outcome,
    ...(blocker ? { blockerId: blocker.playerId } : {}),
  };
  s.events.push({
    t: s.timeSeconds,
    type: 'shot',
    side: carrier.side,
    text: `Finalização: ${shooter.name} (${inp.distance.toFixed(0)} m, ${p.toFixed(0)}%)`,
  });
  if (outcome === 'goal') {
    s.score[carrier.side]++;
    if (opts.header && st) st.headerGoals = (st.headerGoals ?? 0) + 1;
    addStoppage(s);
    s.events.push({ t: s.timeSeconds, type: 'goal', side: carrier.side, text: `GOL! ${shooter.name}` });
    return 'goal';
  }
  if (blocker && cornerDraw < RESTART_PARAMS.cornerAfterBlock) {
    // resp. 04/12: parte dos bloqueios/cortes desvia a bola pela linha de fundo → escanteio do atacante (Fase 9)
    s.events.push({ t: s.timeSeconds, type: 'shotBlocked', side: blocker.side, text: `Bloqueio: ${s.roster[blocker.playerId]!.name}` });
    ballOutOfPlay(s, cornerExit, blocker.side, 'block');
    return 'blocked';
  }
  if (blocker) {
    // 7.4: bloqueio — a bola rebate no defensor e segue em jogo (bola livre).
    // TODO Fase 9: se sair pela linha de fundo depois de tocar no defensor → escanteio.
    s.ball = { pos: { ...blocker.pos }, vel: reboundVelocity(from, blocker.pos, rb1, rb2), z: 0, lastTouchSide: blocker.side };
    s.events.push({ t: s.timeSeconds, type: 'shotBlocked', side: blocker.side, text: `Bloqueio: ${s.roster[blocker.playerId]!.name}` });
    return 'blocked';
  }
  const gkPlayer = s.roster[inp.gk.playerId]!;
  if (outcome === 'saved' && rb1 < goalkeeperParryChance(gkPlayer, { shooter, distance: inp.distance })) {
    // Fase 7 (PROVISÓRIO): o goleiro defende mas solta a bola (rebote, Segurança) — bola livre à frente do gol.
    const u = (rb1 / goalkeeperParryChance(gkPlayer, { shooter, distance: inp.distance })); // reaproveita o sorteio (0–1)
    s.ball = { pos: { ...inp.gk.pos }, vel: reboundVelocity(from, inp.gk.pos, u, rb2), z: 0, lastTouchSide: inp.gk.side };
    s.events.push({ t: s.timeSeconds, type: 'save', side: inp.gk.side, text: `Defesa: ${gkPlayer.name} (rebote)` });
    return 'saved';
  }
  if (outcome === 'saved' && cornerDraw < RESTART_PARAMS.cornerAfterSave) {
    // resp. 04/12: parte das defesas manda a bola pela linha de fundo → escanteio do atacante (Fase 9)
    s.events.push({ t: s.timeSeconds, type: 'save', side: inp.gk.side, text: `Defesa: ${gkPlayer.name} (escanteio)` });
    ballOutOfPlay(s, cornerExit, inp.gk.side, 'save');
    return 'saved';
  }
  if (outcome === 'wide' && wideDeflectDraw < RESTART_PARAMS.cornerWideDeflect) {
    // origem 3: um defensor toca no chute que ia para fora e a bola sai pela linha de fundo → escanteio (Fase 9)
    s.events.push({ t: s.timeSeconds, type: 'shotOffTarget', side: carrier.side, text: `Para fora: ${shooter.name} (desviou no defensor)` });
    ballOutOfPlay(s, cornerExit, inp.gk.side, 'wideDeflect');
    return 'wide';
  }
  attachBall(s, inp.gk);
  if (outcome === 'wide') {
    // Fase 9: tiro de meta — o goleiro repõe a bola na borda da pequena área (instantâneo, PROVISÓRIO).
    s.events.push({ t: s.timeSeconds, type: 'shotOffTarget', side: carrier.side, text: `Para fora: ${shooter.name}` });
    inp.gk.pos = { x: Math.abs(inp.gk.pos.x - 0) < PITCH_LENGTH / 2 ? RESTART_PARAMS.goalKickDistance : PITCH_LENGTH - RESTART_PARAMS.goalKickDistance, y: PITCH_WIDTH / 2 };
    inp.gk.vel = { x: 0, y: 0 };
    attachBall(s, inp.gk);
    s.events.push({ t: s.timeSeconds, type: 'goalKick', side: inp.gk.side, text: `Tiro de meta: ${gkPlayer.name}` });
    return 'wide';
  }
  s.events.push({ t: s.timeSeconds, type: 'save', side: inp.gk.side, text: `Defesa: ${s.roster[inp.gk.playerId]!.name}` });
  return 'saved';
}
