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

export interface Player {
  id: string; // único no jogo, ex.: "c1-p07"
  name: string; // fictício
  shirtNumber: number;
  age: number;
  attributes: PlayerAttributes;
  anthropometrics: Anthropometrics;
  /** Indicador calculado (2.5), 1–100. Informativo; não é 58º atributo. */
  professionalism: number;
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
  formationWithBall: FormationId;
  formationWithoutBall: FormationId;
  slotsWithBall: string[]; // 11 playerIds
  slotsWithoutBall: string[]; // mesmos 11 playerIds, possivelmente em outra ordem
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
}

export interface BallState {
  pos: Vec2; // metros
  vel: Vec2; // m/s
  /** altura em metros (0 = no chão). Por enquanto sempre 0 — TODO Fase 6. */
  z: number;
  /** TODO Fase 6: quem conduz, passes etc. */
}

export type MatchEventType = 'kickoff' | 'possessionChange' | 'halfTime' | 'fullTime';

export interface MatchEvent {
  t: number; // segundos de jogo
  type: MatchEventType;
  side?: Side;
  text: string; // em português, pronto para exibir
}

export interface MatchConfig {
  seed: number; // semente do gerador aleatório
  /** duração de cada tempo em segundos (padrão 45*60). */
  halfLengthSeconds?: number;
  homeSetup?: TeamSetup; // se ausente, escolha automática (4-4-2)
  awaySetup?: TeamSetup;
}

export interface MatchState {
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
}

// ---------------------------------------------------------------- API
// Implementada em src/game-engine/index.ts:
//   createMatch(home: Club, away: Club, config: MatchConfig): MatchState
//   step(state: MatchState, dtSeconds: number): MatchState   (puro: não altera `state`)
//   setPossession(state: MatchState, side: Side | null): MatchState
//   createDemoClubs(seed?: number): [Club, Club]
export const PITCH_LENGTH = 105;
export const PITCH_WIDTH = 68;
