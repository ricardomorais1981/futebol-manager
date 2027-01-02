/**
 * Contrato de dados MOTOR ↔ VISUAL (dono: agente MOTOR).
 *
 * Convenções:
 * - Nomes dos atributos em camelCase INGLÊS. O rótulo em português (nome do
 *   Documento Mestre, seção 2) está em ATTRIBUTE_LABELS_PT (attributes.ts).
 * - Atributos na escala 1–100 (inteiros).
 * - Campo de 105 x 68 metros. Origem (0,0) no canto inferior esquerdo da tela:
 *   x de 0 a 105 (comprimento), y de 0 a 68 (largura).
 *   O time da casa ataca no sentido +x (gol adversário em x = 105) no 1º tempo.
 * - Tempo em segundos de jogo. Energia de 0 a 100.
 * - O motor é TypeScript puro (sem DOM/React) e determinístico: mesma semente
 *   + mesmas chamadas → mesmo resultado.
 */

// ---------------------------------------------------------------- atributos

/** 2.1 Atributos técnicos — 24 (na ordem do Documento Mestre). */
export const TECHNICAL_KEYS = [
  'shortPassing', // Passe curto
  'longPassing', // Passe longo
  'launching', // Lançamento
  'crossing', // Cruzamento
  'throughPassing', // Passe em profundidade
  'vision', // Visão de jogo
  'ballReception', // Domínio de bola
  'ballControl', // Controle de bola
  'ballCarrying', // Condução de bola
  'dribbling', // Drible
  'ballShielding', // Proteção de bola
  'finishing', // Finalização
  'longShots', // Chute de longa distância
  'offensiveHeading', // Cabeceio ofensivo
  'defensiveHeading', // Cabeceio defensivo
  'firstTouch', // Primeiro toque
  'freeKicks', // Bola parada – faltas
  'corners', // Bola parada – escanteios
  'penalties', // Bola parada – pênaltis
  'tackling', // Desarme
  'interception', // Interceptação
  'manMarking', // Marcação individual
  'oneTouchPlay', // Jogo de primeira
  'weakFoot', // Uso do pé não dominante
] as const;

/** 2.2 Atributos físicos — 16. */
export const PHYSICAL_KEYS = [
  'topSpeed', // Velocidade máxima
  'acceleration', // Aceleração
  'agility', // Agilidade
  'balance', // Equilíbrio
  'strength', // Força física
  'stamina', // Resistência física
  'muscularEndurance', // Resistência muscular
  'jumping', // Impulsão
  'muscularPower', // Potência muscular
  'reactionSpeed', // Velocidade de reação
  'coordination', // Coordenação motora
  'flexibility', // Flexibilidade
  'mobility', // Mobilidade
  'changeOfDirection', // Mudança de direção
  'recoveryCapacity', // Capacidade de recuperação
  'robustness', // Robustez física
] as const;

/** 2.3 Atributos mentais e cognitivos — 17. */
export const MENTAL_KEYS = [
  'tacticalIntelligence', // Inteligência tática
  'decisionMaking', // Tomada de decisão
  'concentration', // Concentração
  'anticipation', // Antecipação
  'positioning', // Posicionamento
  'gameReading', // Leitura de jogo
  'creativity', // Criatividade
  'composure', // Compostura
  'bravery', // Coragem
  'determination', // Determinação
  'tacticalDiscipline', // Disciplina tática
  'teamwork', // Trabalho em equipe
  'leadership', // Liderança
  'competitiveAggression', // Agressividade competitiva
  'consistency', // Consistência
  'adaptability', // Capacidade de adaptação
  'resilience', // Resiliência
] as const;

export type TechnicalKey = (typeof TECHNICAL_KEYS)[number];
export type PhysicalKey = (typeof PHYSICAL_KEYS)[number];
export type MentalKey = (typeof MENTAL_KEYS)[number];

/**
 * Atributos específicos do goleiro (resp. 8, 30/11/2026), 1–100. O goleiro mantém os físicos e
 * mentais gerais; os técnicos de linha são substituídos por estes. Altura = Player.anthropometrics.heightCm;
 * Envergadura = Player.wingspanCm.
 */
export const GOALKEEPER_KEYS = [
  'reflexes', // Reflexos
  'elasticity', // Elasticidade
  'gkPositioning', // Posicionamento (do goleiro)
  'oneOnOnes', // Saída do gol (fechar o ângulo / um contra um)
  'aerialReach', // Jogo aéreo (saída em cruzamentos)
  'handling', // Segurança (segurar sem dar rebote)
  'distribution', // Reposição (mãos / tiro de meta)
  'footwork', // Jogo com os pés
] as const;
export type GoalkeeperKey = (typeof GOALKEEPER_KEYS)[number];
export type GoalkeeperAttributes = Record<GoalkeeperKey, number>;

export type TechnicalAttributes = Record<TechnicalKey, number>;
export type PhysicalAttributes = Record<PhysicalKey, number>;
export type MentalAttributes = Record<MentalKey, number>;

/** Os 57 atributos, agrupados como no Documento Mestre. */
export interface PlayerAttributes {
  technical: TechnicalAttributes;
  physical: PhysicalAttributes;
  mental: MentalAttributes;
}

/** 2.4 Características antropométricas — 4. */
export interface Anthropometrics {
  heightCm: number; // Altura (cm)
  weightKg: number; // Peso (kg)
  bodyFatPercent: number; // Percentual de gordura corporal (%)
  muscleMassKg: number; // Massa muscular (kg)
}

// ---------------------------------------------------------------- jogador/clube

/** Pé dominante (resp. 24/12): 75% destros, 24% canhotos, 1% ambidestros. */
export type DominantFoot = 'right' | 'left' | 'both';

export interface Player {
  id: string; // único no jogo, ex.: "c1-p07"
  name: string; // fictício
  shirtNumber: number;
  age: number;
  attributes: PlayerAttributes;
  anthropometrics: Anthropometrics;
  /** Indicador calculado (2.5), 1–100. Informativo; não é 58º atributo. */
  professionalism: number;
  /**
   * Experiência por função (2.5), 0–100 por função (por ora a função = setor da
   * posição estrutural: GK/DF/MF/FW). Cresce quando o jogador atua na função
   * (TODO Fase 9: crescimento). Ausente = nenhuma experiência registrada.
   */
  roleExperience?: Partial<Record<SlotRole, number>>;
  /** Resp. 8 (30/11): atributos específicos de goleiro (só goleiros; opcional para compatibilidade). */
  goalkeeping?: GoalkeeperAttributes;
  /** Resp. 8: Envergadura (cm). Opcional; ausente = anthropometrics.heightCm (PROVISÓRIO). */
  wingspanCm?: number;
  /**
   * Resp. 4 (30/11): experiência (0–100) por posição detalhada da lista enxuta
   * ('GK','RB','LB','CB','DM','CM','AM','RW','LW','ST' — ver positions.ts). Opcional;
   * ausente = usa roleExperience do setor.
   */
  /** Pé dominante (26/12). Opcional (ausente = destro, sem penalidade). Chute com o pé não dominante é pior (usa o atributo weakFoot). */
  dominantFoot?: DominantFoot;
  positionExperience?: Partial<Record<'GK' | 'RB' | 'LB' | 'CB' | 'DM' | 'CM' | 'AM' | 'RW' | 'LW' | 'ST', number>>;
}

export interface ClubColors {
  primary: string; // CSS hex, ex.: "#0a7d32"
  secondary: string;
}

export interface Club {
  id: string;
  name: string; // fictício
  shortName: string; // 3 letras para o placar
  colors: ClubColors;
  squad: Player[];
}

// ---------------------------------------------------------------- formações

/** 5.1 Formações aprovadas (Documento Mestre). */
export type FormationId =
  | '4-3-3'
  | '4-4-2'
  | '4-2-3-1'
  | '4-1-4-1'
  | '4-3-1-2'
  | '3-5-2'
  | '3-4-3'
  | '5-3-2'
  | '4-5-1'
  | '5-4-1';

/** Rótulo de setor da posição estrutural (só para exibição/escolha automática). */
export type SlotRole = 'GK' | 'DF' | 'MF' | 'FW';

/** Posição estrutural de uma formação. */
export interface FormationSlot {
  index: number; // 0..10 (0 = goleiro)
  label: string; // ex.: "ZAG E", "MC D", "ATA"
  role: SlotRole;
  /**
   * Posição-alvo em metros, no referencial de quem ataca para +x
   * (o próprio gol em x = 0). O motor espelha para o time que ataca para −x.
   */
  x: number;
  y: number;
}

export interface Formation {
  id: FormationId;
  slots: FormationSlot[]; // sempre 11
}

/**
 * Escalação de um time na partida. Duas formações (com e sem posse, 5.1);
 * se `formationWithoutBall` não for definida, vale a mesma.
 * As duas usam exatamente os mesmos 11 jogadores.
 * slotsWithBall[i] / slotsWithoutBall[i] = playerId na posição estrutural i.
 */
export interface TeamSetup {
  /** Instruções coletivas (5.2–5.4). Ausente = todas na intensidade padrão (ver DEFAULT_INSTRUCTION_LEVEL em tactics.ts). */
  instructions?: CollectiveInstructions;
  /** Instruções individuais (5.5) por playerId; só jogadores de linha (goleiro: pendente no Doc. Mestre). */
  individualInstructions?: Record<string, IndividualInstructions>;
  formationWithBall: FormationId;
  formationWithoutBall: FormationId;
  slotsWithBall: string[]; // 11 playerIds
  slotsWithoutBall: string[]; // mesmos 11 playerIds, possivelmente em outra ordem
  /**
   * Instrução coletiva "Bola livre" (resp. 5, 30/11): quantos jogadores de linha vão buscar a
   * bola livre (os mais próximos); os demais mantêm posição/marcação. Inteiro 1–10.
   * Ausente = LOOSE_BALL_CHASERS_DEFAULT (1, PROVISÓRIO). Rótulo PT: LOOSE_BALL_CHASERS_LABEL_PT.
   */
  looseBallChasers?: number;
}

// ---------------------------------------------------------------- instruções coletivas (5.2–5.4)

/** Instruções coletivas COM POSSE (5.3), itens 25–51. Intensidade 0–10. */
export const WITH_BALL_INSTRUCTION_KEYS = [
  // Ataque
  'attackWidth', // 25 Amplitude do ataque
  'attackDepth', // 26 Profundidade do ataque
  'attackMobility', // 27 Mobilidade ofensiva
  'attackCirculationSpeed', // 28 Velocidade de circulação da bola
  'attackVerticality', // 29 Verticalidade do ataque
  'creativeFreedom', // 30 Liberdade criativa
  'crossFrequency', // 31 Frequência de cruzamentos
  'counterAttackSpeed', // 32 Velocidade de contra-ataque
  'shotFrequency', // 33 Frequência de finalizações
  // Meio-campo
  'midOffensiveSupport', // 34 Apoio ofensivo
  'midCompactness', // 35 Compactação do meio-campo
  'midBallProgression', // 36 Progressão com a bola
  'midBuildUpSupport', // 37 Apoio à saída de bola
  'midBoxInfiltration', // 38 Infiltração na área
  'midCirculationSpeed', // 39 Velocidade de circulação da bola
  'midPossessionProtection', // 40 Proteção da posse de bola
  'midSwitchPlay', // 41 Troca de corredor
  'midDefensiveSupport', // 42 Apoio defensivo
  // Defesa
  'defOffensiveSupport', // 43 Apoio ofensivo
  'defWidth', // 44 Amplitude da defesa
  'defBuildUpSupport', // 45 Apoio à saída de bola
  'defBallProgression', // 46 Progressão com a bola
  'defCirculationSpeed', // 47 Velocidade de circulação da bola
  'defMidfieldSupport', // 48 Apoio ao meio-campo
  'defSwitchPlay', // 49 Troca de corredor
  'defSetPieceBoxParticipation', // 50 Participação na área adversária em bolas paradas
  'defLongClearance', // 51 Chutão para frente
] as const;

/** Instruções coletivas SEM POSSE (5.4), itens 52–63. Intensidade 0–10. */
export const WITHOUT_BALL_INSTRUCTION_KEYS = [
  // Ataque
  'counterPress', // 52 Pressão pós-perda
  'pressOnDefenders', // 53 Pressão sobre defensores adversários
  'blockHeight', // 54 Altura do bloco
  'pressDirection', // 55 Direcionamento da pressão (0 esquerda, 5 centro, 10 direita)
  // Meio-campo
  'compactness', // 56 Compactação
  'midPressIntensity', // 57 Intensidade da pressão no meio
  'midfieldHeight', // 58 Altura do meio-campo
  'manMarking', // 59 Marcação individual
  // Defesa
  'defensiveLineHeight', // 60 Altura da linha defensiva
  'defPressIntensity', // 61 Intensidade da pressão na defesa
  'lineWidth', // 62 Amplitude da linha
  'offsideTrap', // 63 Armadilha impedimento
] as const;

export type WithBallInstructionKey = (typeof WITH_BALL_INSTRUCTION_KEYS)[number];
export type WithoutBallInstructionKey = (typeof WITHOUT_BALL_INSTRUCTION_KEYS)[number];

/** Cada valor é um inteiro de 0 a 10 (0 = ausência da ação; 10 = intensidade máxima). */
export interface CollectiveInstructions {
  withBall: Record<WithBallInstructionKey, number>;
  withoutBall: Record<WithoutBallInstructionKey, number>;
}

// ---------------------------------------------------------------- instruções individuais (5.5)

/** Instruções individuais COM POSSE (5.5), itens 64–85. Intensidade 0–10. */
export const INDIVIDUAL_WITH_BALL_KEYS = [
  'freedomOfMovement', // 64 Liberdade de movimentação
  'attackParticipation', // 65 Participação no ataque
  'comeShortToReceive', // 66 Aproximação para receber a bola
  'ballCarrying', // 67 Condução de bola
  'dribbling', // 68 Dribles e jogadas individuais
  'shotFrequency', // 69 Frequência de finalizações
  'dropToBuildUp', // 70 Recuar para ajudar na construção
  'crossBall', // 71 Cruzar a bola
  'positionForCrosses', // 72 Posicionamento para receber cruzamentos
  'lookForThroughPasses', // 73 Procurar passes em profundidade
  'oneTouchPlay', // 74 Jogar de primeira
  'shieldBall', // 75 Proteger a bola
  'stayForward', // 76 Permanecer mais avançado
  'swapPositions', // 77 Trocar de posição com um companheiro
  'supportCarrier', // 78 Apoiar o jogador que conduz a bola
  'riskyPasses', // 79 Arriscar passes
  'getIntoBox', // 80 Aproximar-se da área para finalizar
  'drawFouls', // 81 Procurar faltas
  'createSpace', // 82 Movimentar-se para criar espaço
  'secondBalls', // 83 Participar da disputa por segundas bolas
  'offerDepth', // 84 Dar opção de passe em profundidade
  'preferForwardPass', // 85 Priorizar o passe para frente
] as const;

/** Instruções individuais SEM POSSE (5.5), itens 86–100. Intensidade 0–10. */
export const INDIVIDUAL_WITHOUT_BALL_KEYS = [
  'pressCarrier', // 86 Pressionar o portador da bola
  'trackOpponent', // 87 Acompanhar um adversário
  'dropToDefend', // 88 Recuar para ajudar na defesa
  'anticipate', // 89 Antecipar a jogada
  'tackleToWin', // 90 Dar combate para recuperar a bola
  'closePassingLanes', // 91 Fechar linhas de passe
  'holdPosition', // 92 Manter a posição
  'coverTeammate', // 93 Cobrir o companheiro
  'leaveDefensiveLine', // 94 Afastar-se da linha defensiva
  'aerialDuels', // 95 Disputar bolas aéreas
  'trackRunsOffBall', // 96 Acompanhar a movimentação dos adversários sem a bola
  'blockShots', // 97 Bloquear finalizações
  'trackToRegion', // 98 Acompanhar o adversário até determinada região
  'duelIntensity', // 99 Intensidade na disputa de bola
  'tacticalFouls', // 100 Fazer faltas táticas
] as const;

export type IndividualWithBallKey = (typeof INDIVIDUAL_WITH_BALL_KEYS)[number];
export type IndividualWithoutBallKey = (typeof INDIVIDUAL_WITHOUT_BALL_KEYS)[number];

/**
 * Instruções individuais de UM jogador de linha (5.5). Chave presente = instrução
 * ATIVADA com aquela intensidade (0–10); chave ausente = não ativada (o comportamento
 * decorre dos atributos, função/posição e instruções coletivas).
 */
export interface IndividualInstructions {
  withBall?: Partial<Record<IndividualWithBallKey, number>>;
  withoutBall?: Partial<Record<IndividualWithoutBallKey, number>>;
}

// ---------------------------------------------------------------- partida

export type Side = 'home' | 'away';

export interface Vec2 {
  x: number;
  y: number;
}

/** Estado de um jogador em campo. */
export interface PlayerMatchState {
  playerId: string;
  side: Side;
  shirtNumber: number;
  /** goleiro da escalação (posição estrutural 0). */
  isGoalkeeper: boolean;
  /** rótulo da posição estrutural vigente (muda com a formação com/sem posse), ex.: "DEF CE". */
  slotLabel: string;
  pos: Vec2; // metros
  vel: Vec2; // m/s
  target: Vec2; // posição-alvo atual (metros)
  energy: number; // 0–100
  /** segundos restantes até reagir a uma mudança de alvo (transição). */
  reactionTimer: number;
  /**
   * Envolvido no lance (resposta do Ricardo 28/11): quem está envolvido gasta energia;
   * quem está fora do lance anda/se posiciona e recupera. Por ora = deslocando-se acima
   * do ritmo de caminhada (TODO Fase 6: com a bola, disputando, pressionando).
   * Opcional para compatibilidade; o motor sempre preenche.
   */
  involved?: boolean;
}

export interface BallState {
  pos: Vec2; // metros
  vel: Vec2; // m/s
  /** altura em metros (0 = no chão). > 0 só nos lançamentos/chutões (ver `flight`). TODO cruzamentos. */
  z: number;
  /** Fase 6: playerId de quem está com a bola dominada (a bola acompanha o jogador). Ausente = bola livre/em trajetória. */
  carrierId?: string;
  /** Resp. 6 (30/11): voo de um lançamento/chutão pelo alto (aditivo; ausente = bola rasteira). `z` segue uma parábola. */
  flight?: { to: Vec2; remaining: number; total: number; apex: number };
  /** 28/12 (uso interno): cruzamento com a bola no ar; o duelo aéreo é resolvido quando o voo termina (`arrived`). */
  cross?: { side: Side; targetId: string; crosserId: string; duelDraw: number; cornerDraw: number; arrived?: boolean };
  /** Fase 6: destinatário do passe em andamento (ausente se não há passe em curso). */
  intendedReceiverId?: string;
  /** Fase 6 (uso interno): quem fez o último passe e quando (s de jogo). */
  passerId?: string;
  passTime?: number;
  /** Fase 6 (uso interno): instante (s de jogo) em que o portador decide de novo o que fazer (passar ou seguir conduzindo). */
  nextDecisionAt?: number;
  /** Fase 6: instante (s de jogo) em que o portador atual dominou a bola. */
  carrierSince?: number;
  /** 27/12 (uso interno, item 23): posição em que o portador atual dominou a bola. */
  carrierFrom?: Vec2;
  /** Saída de bola em andamento (autoPlay): até o primeiro passe o adversário não pressiona e o portador não conduz. */
  kickoff?: boolean;
  /** Fase 9 (uso interno): lado do último toque na bola (define de quem é o lateral/escanteio/tiro de meta). */
  lastTouchSide?: Side;
  /** interno: o passe em curso já teve o sorteio de desvio por defensor (uma vez por passe). */
  deflectChecked?: boolean;
  /** interno: origem do escanteio se esta bola livre sair pela linha de fundo. */
  cornerOrigin?: 'save' | 'block' | 'passDeflect' | 'interception' | 'wideDeflect' | 'loose';
  /** Fase 9: bola parada de reinício (lateral/escanteio) esperando o cobrador; só o time `side` pode dominá-la. Some quando alguém a domina. */
  restart?: { type: RestartType; side: Side };
  /** Fase 9 (24/12): tiro livre (após falta) esperando o cobrador; só o time `side` pode dominar a bola. Campo separado de `restart` para não ampliar RestartType. */
  freeKick?: { side: Side; /** 28/12 (resp. Ricardo): instante (s de jogo) a partir do qual a bola pode ser cobrada; antes disso fica parada com a barreira visível */ readyAt?: number; /** 25/12 (Regra 13): ids dos defensores da barreira a 9,15 m (falta direta perto do gol); ausente = sem barreira */ wall?: string[] };
  /** Fase 6: adversário (1, PROVISÓRIO) que pressiona o portador com autoPlay. */
  presserId?: string;
  /** Resp. 5 (30/11): todos os pressionadores do portador (o 1º = presserId). Ausente = nenhum. */
  presserIds?: string[];
  /** interno: marca da última "oportunidade criada" contada (estatística). */
  opportunityKey?: string;
  /** Fase 6: jogadores (1 por time, PROVISÓRIO) que vão buscar a bola livre. Ausente/vazio = ninguém (ou bola dominada). */
  chaserIds?: string[];
}

export type MatchEventType = 'kickoff' | 'possessionChange' | 'halfTime' | 'fullTime' | 'pass' | 'reception' | 'tackle' | 'interception' | 'shot' | 'goal' | 'save' | 'substitution' | 'shotOffTarget' | 'shotBlocked' | 'throwIn' | 'goalKick' | 'corner' | 'tacticChange' | 'foul' | 'yellowCard' | 'redCard' | 'penalty' | 'cross';

/** Fase 9: tipo de reinício de bola parada (por ora: lateral, tiro de meta, escanteio). */
export type RestartType = 'throwIn' | 'goalKick' | 'corner';

/** Fase 7: resultado de uma finalização. */
export type ShotOutcome = 'goal' | 'saved' | 'wide' | 'blocked';

/**
 * Fase 7: trajetória da última finalização (para a interface desenhar). Linha reta (chute
 * rasteiro/sem altura — TODO altura/curva). `to` = ponto visado na linha de fundo (dentro do
 * gol em gol/defesa; fora das traves no chute para fora); no bloqueio, `to` = ponto onde o
 * defensor bloqueou (`blockerId`).
 */
export interface ShotTrajectory {
  t: number;
  side: Side;
  shooterId: string;
  from: Vec2;
  to: Vec2;
  outcome: ShotOutcome;
  blockerId?: string;
}

/** 25/12 (Regra 12): motivo do cartão (campo `reason` de yellowCard/redCard). */
export type CardReason = 'reckless' | 'promisingAttack' | 'dogsoAttempt' | 'secondYellow' | 'seriousFoulPlay' | 'dogso' | 'dogsoHolding';

export interface MatchEvent {
  t: number; // segundos de jogo
  type: MatchEventType;
  side?: Side;
  text: string; // em português, pronto para exibir
  /** só em eventos `corner`: de onde veio o escanteio (aditivo; análise/testes). */
  origin?: 'save' | 'block' | 'passDeflect' | 'interception' | 'wideDeflect' | 'loose';
  /** 25/12: só em `yellowCard`/`redCard`: motivo (aditivo). */
  reason?: CardReason;
}

export interface MatchConfig {
  seed: number; // semente do gerador aleatório
  /** duração de cada tempo em segundos (padrão 45*60). */
  halfLengthSeconds?: number;
  /** Fase 9: false desliga os acréscimos (padrão: ligados — 1 min no 1º tempo, 3 min no 2º, +30 s por gol/substituição). */
  stoppage?: boolean;
  homeSetup?: TeamSetup; // se ausente, escolha automática (4-4-2)
  awaySetup?: TeamSetup;
  /**
   * Fase 6: partida "joga sozinha" — o portador decide passes curtos (Visão de jogo /
   * Tomada de decisão), conduz para a frente, e o mais próximo de cada time vai buscar
   * a bola livre; na saída, a bola é entregue ao jogador do time da posse mais próximo
   * do centro. Padrão: false (comportamento antigo, ninguém decide nada).
   */
  autoPlay?: boolean;
}

export interface MatchState {
  /** 01/01/2027: lados controlados pela IA (marcado por `aiManagerReview`); só eles "protegem a vantagem" quando ganham. */
  aiSides?: { home?: boolean; away?: boolean };
  /** Fase 7: trajetória da última finalização (ausente até o 1º chute). */
  lastShot?: ShotTrajectory;
  timeSeconds: number; // tempo de jogo decorrido
  period: 1 | 2;
  finished: boolean;
  halfLengthSeconds: number;
  score: { home: number; away: number };
  /** Lado com a posse; null = bola sem dono. */
  possession: Side | null;
  homeClubId: string;
  awayClubId: string;
  homeSetup: TeamSetup;
  awaySetup: TeamSetup;
  /** 22 jogadores: 11 da casa e depois 11 visitantes. */
  players: PlayerMatchState[];
  ball: BallState;
  events: MatchEvent[];
  /** Fichas dos 22 jogadores em campo, por playerId (o motor lê os atributos daqui; sem estado global).
   *  SOMENTE LEITURA: é compartilhado entre estados sucessivos para não copiar a cada passo. */
  roster: Record<string, Player>;
  /** estado interno do gerador aleatório (determinismo). */
  rngState: number;
  /** Fase 6: cópia de MatchConfig.autoPlay (ausente = false). Pode ser trocado com `setAutoPlay`. */
  autoPlay?: boolean;
  /** Resp. 10 (30/11): estatísticas da partida por time (criadas por createMatch). */
  stats?: { home: TeamMatchStats; away: TeamMatchStats };
  /** Substituições feitas (contador informativo; o limite 5/3 paradas é controlado pela interface). */
  substitutions?: { home: number; away: number };
  /** playerIds que saíram por substituição (não podem voltar). */
  substitutedOut?: string[];
  /** Fase 9 (24/12): cartões por jogador (amarelos acumulados; `red` = expulso). Ausente = ninguém tem cartão. */
  cards?: Record<string, { yellow: number; red: boolean }>;
  /** Fase 9: playerIds expulsos (saem de `players`; o time joga com menos, sem reposição). */
  sentOff?: string[];
  /** Fase 9 (3. Acréscimos): fim do 1º tempo em segundos de jogo (inclui o acréscimo); ausente até o 1º tempo acabar. */
  firstHalfEndSeconds?: number;
  /** Fase 9: segundos extras já somados ao acréscimo do período atual (+30 s por gol/substituição, escalados pela duração do tempo). */
  addedExtraSeconds?: number;
  /** Fase 9: acréscimo total anunciado do período atual (base + extras), em segundos de jogo; ausente com `noStoppage`. */
  addedSeconds?: number;
  /** 26 Pressão pós-perda (24/12): time que acabou de perder a bola e quando (s de jogo). */
  lostBall?: { side: Side; t: number };
  /** Fase 9: desliga os acréscimos (testes antigos). Cópia de MatchConfig.stoppage === false. */
  noStoppage?: boolean;
  /** Fase 9 (uso interno): time que sofreu gol de pênalti e deve dar a saída (consumido por `step`). */
  kickoffPending?: Side;
}

/** Estatísticas de um time na partida (resp. 10, 30/11). */
export interface TeamMatchStats {
  /** segundos com a posse (posse null não conta para ninguém) */
  possessionSeconds: number;
  /** posse em % (0–100) do tempo com dono; 50/50 no início */
  possessionPct: number;
  shots: number;
  shotsOnTarget: number;
  /** Fase 7: finalizações bloqueadas por defensor (7.4) e para fora. Opcionais (aditivo); shots = noGol + bloqueadas + fora. */
  shotsBlocked?: number;
  shotsOffTarget?: number;
  passesCompleted: number;
  passesFailed: number;
  tackles: number;
  interceptions: number;
  /** oportunidades criadas: posses em que o portador tinha chance de chute direto avaliada (mesmo sem chutar) */
  chancesCreated: number;
  /** 27/12: cruzamentos tentados e cabeceios resultantes (opcionais, aditivos) */
  crosses?: number;
  headers?: number;
  /** 30/12: gols de cabeça (cabeceio na chegada do cruzamento) */
  headerGoals?: number;
  /** Fase 9 (24/12): escanteios, faltas cometidas, cartões */
  corners: number;
  fouls: number;
  yellowCards: number;
  redCards: number;
}

// ---------------------------------------------------------------- API
// Implementada em src/game-engine/index.ts:
//   createMatch(home: Club, away: Club, config: MatchConfig): MatchState
//   step(state: MatchState, dtSeconds: number): MatchState   (puro: não altera `state`)
//   setPossession(state: MatchState, side: Side | null): MatchState
//   createDemoClubs(seed?: number): [Club, Club]
export const PITCH_LENGTH = 105;
export const PITCH_WIDTH = 68;
