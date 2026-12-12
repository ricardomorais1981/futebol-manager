/**
 * Fase 4 (itens 121–122, 125): instruções coletivas com e sem posse e o efeito
 * delas sobre as posições-alvo (módulo Positioning/Tactics do Doc. Mestre 6.2).
 *
 * Doc. Mestre 5.2: cada instrução tem intensidade 0–10 (0 = ausência da ação,
 * 10 = intensidade máxima). O documento diz que altura do bloco/linha e
 * compactação "têm efeitos próprios conforme as definições aprovadas", mas não
 * traz números. Por isso:
 * - o efeito é proporcional à distância do valor de referência
 *   (NEUTRAL_LEVEL = 5): no 5 a formação fica como no desenho estrutural;
 * - todas as escalas (metros por ponto) estão em TACTICS_PARAMS e são PROVISÓRIAS.
 *
 * Instruções que afetam POSIÇÃO (implementadas aqui):
 *   com posse: 25 Amplitude do ataque, 26 Profundidade do ataque,
 *              34 Apoio ofensivo (meio), 35 Compactação do meio-campo,
 *              43 Apoio ofensivo (defesa), 44 Amplitude da defesa.
 *   sem posse: 54 Altura do bloco, 56 Compactação, 58 Altura do meio-campo,
 *              60 Altura da linha defensiva, 62 Amplitude da linha.
 * As demais (pressão, circulação, passes, cruzamentos, marcação, impedimento…)
 * dependem das ações com bola e da marcação — TODO Fases 6–7.
 */
import {
  PITCH_LENGTH,
  PITCH_WIDTH,
  WITH_BALL_INSTRUCTION_KEYS,
  WITHOUT_BALL_INSTRUCTION_KEYS,
  type CollectiveInstructions,
  type Formation,
  type FormationSlot,
  type TeamSetup,
  type IndividualInstructions,
  type IndividualWithBallKey,
  type IndividualWithoutBallKey,
  INDIVIDUAL_WITH_BALL_KEYS,
  INDIVIDUAL_WITHOUT_BALL_KEYS,
  type Vec2,
} from './types';

/** Intensidade em que a formação fica como no desenho estrutural (sem deslocamento). PROVISÓRIO. */
export const NEUTRAL_LEVEL = 5;
/**
 * Intensidade padrão de uma instrução não configurada.
 * TODO (pergunta ao Ricardo): o Doc. Mestre não define o valor padrão; usamos o neutro (5).
 */
export const DEFAULT_INSTRUCTION_LEVEL = NEUTRAL_LEVEL;

export const TACTICS_PARAMS = {
  /** 26 Profundidade do ataque: metros que os atacantes avançam por ponto acima de 5 */
  attackDepthPerPoint: 3,
  /** 34 / 43 Apoio ofensivo (meio / defesa): metros que a linha avança por ponto acima de 5 */
  midOffensiveSupportPerPoint: 2,
  defOffensiveSupportPerPoint: 1.5,
  /**
   * 54 Altura do bloco: metros que todo o bloco sobe por ponto acima de 5 (desce abaixo de 5).
   * DEFINIDO (Ricardo, 30/11, resp. 2): 10% do comprimento do campo por ponto (≈ 10,5 m);
   * em 0 ou 10 = 50% (metade do campo). Limitado pelos clamps abaixo.
   */
  blockHeightPerPoint: 0.1 * PITCH_LENGTH,
  /** 58 / 60 Altura do meio-campo / da linha defensiva: DEFINIDO (resp. 2) — 10% do comprimento por ponto */
  midfieldHeightPerPoint: 0.1 * PITCH_LENGTH,
  defensiveLineHeightPerPoint: 0.1 * PITCH_LENGTH,
  /** Amplitude (25, 44, 62): fração da largura da linha por ponto acima de 5 */
  widthFactorPerPoint: 0.08,
  /**
   * 35 / 56 Compactação: fração de redução das distâncias por ponto acima de 5 (abaixo de 5 afasta).
   * DEFINIDO (Ricardo, 30/11, resp. 2): 10% da distância desenhada pela formação por ponto.
   * Sem posse (56): aproxima as LINHAS (eixo x) e também a largura (y) — aplicar também em y
   * é PROVISÓRIO (pergunta aberta). Com posse (35): só a largura dos meio-campistas (PROVISÓRIO).
   */
  compactnessPerPoint: 0.1,
  /** Sem posse: efeito na LARGURA (y) = metade do das linhas, 5% por ponto. DEFINIDO (Ricardo, 01/12) */
  compactnessWidthPerPoint: 0.05,
  /** limites das posições-alvo dos jogadores de linha (m, referencial de quem ataca para +x) */
  minX: 8,
  maxX: PITCH_LENGTH - 8,
  minY: 3,
  maxY: PITCH_WIDTH - 3,
  /** distância mínima entre linhas (defesa → meio → ataque) após as instruções */
  minLineGap: 4,
} as const;

export function defaultCollectiveInstructions(): CollectiveInstructions {
  return {
    withBall: Object.fromEntries(WITH_BALL_INSTRUCTION_KEYS.map((k) => [k, DEFAULT_INSTRUCTION_LEVEL])) as CollectiveInstructions['withBall'],
    withoutBall: Object.fromEntries(WITHOUT_BALL_INSTRUCTION_KEYS.map((k) => [k, DEFAULT_INSTRUCTION_LEVEL])) as CollectiveInstructions['withoutBall'],
  };
}

/** Rótulos em português (nomes do Documento Mestre 5.3–5.4). */
export const INSTRUCTION_LABELS_PT: Record<keyof CollectiveInstructions['withBall'] | keyof CollectiveInstructions['withoutBall'], string> = {
  attackWidth: 'Amplitude do ataque',
  attackDepth: 'Profundidade do ataque',
  attackMobility: 'Mobilidade ofensiva',
  attackCirculationSpeed: 'Velocidade de circulação da bola',
  attackVerticality: 'Verticalidade do ataque',
  creativeFreedom: 'Liberdade criativa',
  crossFrequency: 'Frequência de cruzamentos',
  counterAttackSpeed: 'Velocidade de contra-ataque',
  shotFrequency: 'Frequência de finalizações',
  midOffensiveSupport: 'Apoio ofensivo',
  midCompactness: 'Compactação do meio-campo',
  midBallProgression: 'Progressão com a bola',
  midBuildUpSupport: 'Apoio à saída de bola',
  midBoxInfiltration: 'Infiltração na área',
  midCirculationSpeed: 'Velocidade de circulação da bola',
  midPossessionProtection: 'Proteção da posse de bola',
  midSwitchPlay: 'Troca de corredor',
  midDefensiveSupport: 'Apoio defensivo',
  defOffensiveSupport: 'Apoio ofensivo',
  defWidth: 'Amplitude da defesa',
  defBuildUpSupport: 'Apoio à saída de bola',
  defBallProgression: 'Progressão com a bola',
  defCirculationSpeed: 'Velocidade de circulação da bola',
  defMidfieldSupport: 'Apoio ao meio-campo',
  defSwitchPlay: 'Troca de corredor',
  defSetPieceBoxParticipation: 'Participação na área adversária em bolas paradas',
  defLongClearance: 'Chutão para frente',
  counterPress: 'Pressão pós-perda',
  pressOnDefenders: 'Pressão sobre defensores adversários',
  blockHeight: 'Altura do bloco',
  pressDirection: 'Direcionamento da pressão',
  compactness: 'Compactação',
  midPressIntensity: 'Intensidade da pressão no meio',
  midfieldHeight: 'Altura do meio-campo',
  manMarking: 'Marcação individual',
  defensiveLineHeight: 'Altura da linha defensiva',
  defPressIntensity: 'Intensidade da pressão na defesa',
  lineWidth: 'Amplitude da linha',
  offsideTrap: 'Armadilha impedimento',
};

/** Valida intensidades: inteiros de 0 a 10, todas as chaves presentes. */
export function validateCollectiveInstructions(ins: CollectiveInstructions): string[] {
  const errors: string[] = [];
  const check = (group: Record<string, number>, keys: readonly string[], name: string) => {
    for (const k of keys) {
      const v = group[k];
      if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 10) errors.push(`${name}.${k}: intensidade deve ser inteiro de 0 a 10`);
    }
  };
  check(ins.withBall, WITH_BALL_INSTRUCTION_KEYS, 'withBall');
  check(ins.withoutBall, WITHOUT_BALL_INSTRUCTION_KEYS, 'withoutBall');
  return errors;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/**
 * Posições-alvo dos 11 slots de uma formação após aplicar as instruções coletivas
 * do contexto (com ou sem posse). Referencial de quem ataca para +x (como FormationSlot).
 * O goleiro não é afetado (instruções de goleiro pendentes no Doc. Mestre 5.5).
 */
export function applyCollectiveInstructions(formation: Formation, ins: CollectiveInstructions | undefined, withBall: boolean): Vec2[] {
  const P = TACTICS_PARAMS;
  const I = ins ?? defaultCollectiveInstructions();
  const d = (v: number) => v - NEUTRAL_LEVEL;
  const pts: Vec2[] = formation.slots.map((s) => ({ x: s.x, y: s.y }));
  const outfield = formation.slots.filter((s) => s.role !== 'GK');
  const cy = PITCH_WIDTH / 2;

  // largura por setor (fator multiplicando a distância ao centro)
  const widthFactor: Record<FormationSlot['role'], number> = { GK: 1, DF: 1, MF: 1, FW: 1 };
  const shiftX: Record<FormationSlot['role'], number> = { GK: 0, DF: 0, MF: 0, FW: 0 };
  let compact = 0; // fração de aproximação ao centro do bloco
  let compactMidOnly = false;
  if (withBall) {
    const w = I.withBall;
    shiftX.FW += d(w.attackDepth) * P.attackDepthPerPoint;
    shiftX.MF += d(w.midOffensiveSupport) * P.midOffensiveSupportPerPoint;
    shiftX.DF += d(w.defOffensiveSupport) * P.defOffensiveSupportPerPoint;
    widthFactor.FW = 1 + d(w.attackWidth) * P.widthFactorPerPoint;
    widthFactor.DF = 1 + d(w.defWidth) * P.widthFactorPerPoint;
    compact = d(w.midCompactness) * P.compactnessPerPoint;
    compactMidOnly = true;
  } else {
    const w = I.withoutBall;
    const block = d(w.blockHeight) * P.blockHeightPerPoint;
    shiftX.DF += block + d(w.defensiveLineHeight) * P.defensiveLineHeightPerPoint;
    shiftX.MF += block + d(w.midfieldHeight) * P.midfieldHeightPerPoint;
    shiftX.FW += block;
    widthFactor.DF = 1 + d(w.lineWidth) * P.widthFactorPerPoint;
    compact = d(w.compactness) * P.compactnessPerPoint;
  }

  for (const s of outfield) {
    const p = pts[s.index]!;
    p.x += shiftX[s.role];
    p.y = cy + (p.y - cy) * widthFactor[s.role];
  }

  // Compactação: aproxima os jogadores do centro do bloco (sem posse: em x e y;
  // com posse, 35 Compactação do meio-campo: só a largura dos meio-campistas).
  if (compact !== 0) {
    const group = compactMidOnly ? outfield.filter((s) => s.role === 'MF') : outfield;
    if (group.length) {
      const mx = group.reduce((a, s) => a + pts[s.index]!.x, 0) / group.length;
      const my = group.reduce((a, s) => a + pts[s.index]!.y, 0) / group.length;
      for (const s of group) {
        const p = pts[s.index]!;
        if (!compactMidOnly) p.x = mx + (p.x - mx) * (1 - compact);
        p.y = my + (p.y - my) * (1 - (compactMidOnly ? compact : (compact / P.compactnessPerPoint) * P.compactnessWidthPerPoint));
      }
    }
  }

  // Limites do campo e ordem das linhas (defesa atrás do meio, meio atrás do ataque).
  for (const s of outfield) {
    const p = pts[s.index]!;
    p.x = clamp(p.x, P.minX, P.maxX);
    p.y = clamp(p.y, P.minY, P.maxY);
  }
  const maxXOf = (role: FormationSlot['role']) => Math.max(...outfield.filter((s) => s.role === role).map((s) => pts[s.index]!.x));
  const minXOf = (role: FormationSlot['role']) => Math.min(...outfield.filter((s) => s.role === role).map((s) => pts[s.index]!.x));
  // empurra a linha de trás para não ultrapassar a da frente (o ataque manda na profundidade)
  const mfMin = minXOf('MF');
  for (const s of outfield) if (s.role === 'DF') pts[s.index]!.x = Math.min(pts[s.index]!.x, mfMin - P.minLineGap);
  const fwMin = minXOf('FW');
  const mfMaxAllowed = fwMin - P.minLineGap;
  if (maxXOf('MF') > mfMaxAllowed) {
    for (const s of outfield) if (s.role === 'MF') pts[s.index]!.x = Math.min(pts[s.index]!.x, mfMaxAllowed);
    const mfMin2 = minXOf('MF');
    for (const s of outfield) if (s.role === 'DF') pts[s.index]!.x = Math.min(pts[s.index]!.x, mfMin2 - P.minLineGap);
  }
  // perto do próprio gol pode faltar espaço: garante o mínimo e empurra as linhas da frente
  for (const s of outfield) if (s.role === 'DF') pts[s.index]!.x = Math.max(pts[s.index]!.x, P.minX);
  const dfMax = maxXOf('DF');
  for (const s of outfield) if (s.role === 'MF') pts[s.index]!.x = Math.max(pts[s.index]!.x, dfMax + P.minLineGap);
  const mfMax = maxXOf('MF');
  for (const s of outfield) if (s.role === 'FW') pts[s.index]!.x = Math.max(pts[s.index]!.x, mfMax + P.minLineGap);
  return pts;
}

/**
 * Devolve uma cópia do TeamSetup com algumas instruções alteradas (as demais
 * mantêm o valor atual ou o padrão). Ex.: withInstructions(setup, { withoutBall: { blockHeight: 9 } }).
 */
export function withInstructions(
  setup: TeamSetup,
  changes: { withBall?: Partial<CollectiveInstructions['withBall']>; withoutBall?: Partial<CollectiveInstructions['withoutBall']> },
): TeamSetup {
  const base = setup.instructions ?? defaultCollectiveInstructions();
  return {
    ...setup,
    instructions: {
      withBall: { ...base.withBall, ...changes.withBall },
      withoutBall: { ...base.withoutBall, ...changes.withoutBall },
    },
  };
}

// ---------------------------------------------------------------- instruções individuais (5.5)

/** Rótulos em português (Doc. Mestre 5.5, itens 64–100). */
export const INDIVIDUAL_INSTRUCTION_LABELS_PT: Record<IndividualWithBallKey | IndividualWithoutBallKey, string> = {
  freedomOfMovement: 'Liberdade de movimentação',
  attackParticipation: 'Participação no ataque',
  comeShortToReceive: 'Aproximação para receber a bola',
  ballCarrying: 'Condução de bola',
  dribbling: 'Dribles e jogadas individuais',
  shotFrequency: 'Frequência de finalizações',
  dropToBuildUp: 'Recuar para ajudar na construção',
  crossBall: 'Cruzar a bola',
  positionForCrosses: 'Posicionamento para receber cruzamentos',
  lookForThroughPasses: 'Procurar passes em profundidade',
  oneTouchPlay: 'Jogar de primeira',
  shieldBall: 'Proteger a bola',
  stayForward: 'Permanecer mais avançado',
  swapPositions: 'Trocar de posição com um companheiro',
  supportCarrier: 'Apoiar o jogador que conduz a bola',
  riskyPasses: 'Arriscar passes',
  getIntoBox: 'Aproximar-se da área para finalizar',
  drawFouls: 'Procurar faltas',
  createSpace: 'Movimentar-se para criar espaço',
  secondBalls: 'Participar da disputa por segundas bolas',
  offerDepth: 'Dar opção de passe em profundidade',
  preferForwardPass: 'Priorizar o passe para frente',
  pressCarrier: 'Pressionar o portador da bola',
  trackOpponent: 'Acompanhar um adversário',
  dropToDefend: 'Recuar para ajudar na defesa',
  anticipate: 'Antecipar a jogada',
  tackleToWin: 'Dar combate para recuperar a bola',
  closePassingLanes: 'Fechar linhas de passe',
  holdPosition: 'Manter a posição',
  coverTeammate: 'Cobrir o companheiro',
  leaveDefensiveLine: 'Afastar-se da linha defensiva',
  aerialDuels: 'Disputar bolas aéreas',
  trackRunsOffBall: 'Acompanhar a movimentação dos adversários sem a bola',
  blockShots: 'Bloquear finalizações',
  trackToRegion: 'Acompanhar o adversário até determinada região',
  duelIntensity: 'Intensidade na disputa de bola',
  tacticalFouls: 'Fazer faltas táticas',
};

/** Escalas PROVISÓRIAS das instruções individuais que mexem na posição-alvo. */
export const INDIVIDUAL_PARAMS = {
  /** 76 Permanecer mais avançado (com posse): metros à frente por ponto de intensidade */
  stayForwardPerPoint: 1.2,
  /** 88 Recuar para ajudar na defesa (sem posse): metros para trás por ponto de intensidade */
  dropToDefendPerPoint: 1.2,
  /** 94 Afastar-se da linha defensiva (sem posse): metros para a frente por ponto de intensidade */
  leaveDefensiveLinePerPoint: 0.8,
} as const;

/**
 * Valida as instruções individuais de um time: chaves conhecidas, intensidade inteira 0–10,
 * jogador entre os 11 e não goleiro (instruções de goleiro pendentes, 5.5).
 */
export function validateIndividualInstructions(setup: TeamSetup): string[] {
  const errors: string[] = [];
  const all = setup.individualInstructions ?? {};
  const gk = setup.slotsWithBall[0];
  const wb = new Set<string>(INDIVIDUAL_WITH_BALL_KEYS);
  const wob = new Set<string>(INDIVIDUAL_WITHOUT_BALL_KEYS);
  for (const [pid, ins] of Object.entries(all)) {
    if (!setup.slotsWithBall.includes(pid)) errors.push(`instrução individual para jogador fora dos 11: ${pid}`);
    if (pid === gk || setup.slotsWithoutBall[0] === pid) errors.push(`instruções individuais de goleiro ainda não definidas (5.5): ${pid}`);
    for (const [group, keys] of [[ins.withBall ?? {}, wb], [ins.withoutBall ?? {}, wob]] as const) {
      for (const [k, v] of Object.entries(group)) {
        if (!keys.has(k)) errors.push(`${pid}: instrução individual desconhecida "${k}"`);
        if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 10) errors.push(`${pid}.${k}: intensidade deve ser inteiro de 0 a 10`);
      }
    }
  }
  return errors;
}

/**
 * Deslocamento (em x, referencial de quem ataca para +x) da posição-alvo de um jogador
 * pelas instruções individuais ativadas: 76, 88 e 94 (as que não dependem da bola).
 * As que dependem da bola (70, 80, 93) ficam em decisions.ts (individualOffBallTarget).
 */
export function individualShiftX(ins: IndividualInstructions | undefined, withBall: boolean): number {
  if (!ins) return 0;
  if (withBall) return (ins.withBall?.stayForward ?? 0) * INDIVIDUAL_PARAMS.stayForwardPerPoint;
  // 88 recua; 94 (PROVISÓRIO) afasta o jogador da linha defensiva, para a frente
  return (ins.withoutBall?.leaveDefensiveLine ?? 0) * INDIVIDUAL_PARAMS.leaveDefensiveLinePerPoint -
    (ins.withoutBall?.dropToDefend ?? 0) * INDIVIDUAL_PARAMS.dropToDefendPerPoint;
}
