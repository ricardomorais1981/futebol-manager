import {
  MENTAL_KEYS,
  PHYSICAL_KEYS,
  TECHNICAL_KEYS,
  type MentalKey,
  type PhysicalKey,
  type PlayerAttributes,
  type TechnicalKey,
} from './types';

/** Rótulos em português (nomes do Documento Mestre, seção 2). */
export const ATTRIBUTE_LABELS_PT: Record<TechnicalKey | PhysicalKey | MentalKey, string> = {
  shortPassing: 'Passe curto',
  longPassing: 'Passe longo',
  launching: 'Lançamento',
  crossing: 'Cruzamento',
  throughPassing: 'Passe em profundidade',
  vision: 'Visão de jogo',
  ballReception: 'Domínio de bola',
  ballControl: 'Controle de bola',
  ballCarrying: 'Condução de bola',
  dribbling: 'Drible',
  ballShielding: 'Proteção de bola',
  finishing: 'Finalização',
  longShots: 'Chute de longa distância',
  offensiveHeading: 'Cabeceio ofensivo',
  defensiveHeading: 'Cabeceio defensivo',
  firstTouch: 'Primeiro toque',
  freeKicks: 'Bola parada – faltas',
  corners: 'Bola parada – escanteios',
  penalties: 'Bola parada – pênaltis',
  tackling: 'Desarme',
  interception: 'Interceptação',
  manMarking: 'Marcação individual',
  oneTouchPlay: 'Jogo de primeira',
  weakFoot: 'Uso do pé não dominante',
  topSpeed: 'Velocidade máxima',
  acceleration: 'Aceleração',
  agility: 'Agilidade',
  balance: 'Equilíbrio',
  strength: 'Força física',
  stamina: 'Resistência física',
  muscularEndurance: 'Resistência muscular',
  jumping: 'Impulsão',
  muscularPower: 'Potência muscular',
  reactionSpeed: 'Velocidade de reação',
  coordination: 'Coordenação motora',
  flexibility: 'Flexibilidade',
  mobility: 'Mobilidade',
  changeOfDirection: 'Mudança de direção',
  recoveryCapacity: 'Capacidade de recuperação',
  robustness: 'Robustez física',
  tacticalIntelligence: 'Inteligência tática',
  decisionMaking: 'Tomada de decisão',
  concentration: 'Concentração',
  anticipation: 'Antecipação',
  positioning: 'Posicionamento',
  gameReading: 'Leitura de jogo',
  creativity: 'Criatividade',
  composure: 'Compostura',
  bravery: 'Coragem',
  determination: 'Determinação',
  tacticalDiscipline: 'Disciplina tática',
  teamwork: 'Trabalho em equipe',
  leadership: 'Liderança',
  competitiveAggression: 'Agressividade competitiva',
  consistency: 'Consistência',
  adaptability: 'Capacidade de adaptação',
  resilience: 'Resiliência',
};

export const ALL_ATTRIBUTE_COUNT = TECHNICAL_KEYS.length + PHYSICAL_KEYS.length + MENTAL_KEYS.length;

export function clampAttr(v: number): number {
  return Math.max(1, Math.min(100, Math.round(v)));
}

/**
 * Profissionalismo (Documento Mestre 2.5): indicador 1–100 calculado a partir de
 * Determinação, Disciplina tática, Consistência, Capacidade de adaptação e
 * Tomada de decisão.
 * Média simples (pesos iguais) — DEFINIDO pelo Ricardo em 28/11/2026.
 */
export function computeProfessionalism(attrs: PlayerAttributes): number {
  const m = attrs.mental;
  const avg =
    (m.determination + m.tacticalDiscipline + m.consistency + m.adaptability + m.decisionMaking) / 5;
  return clampAttr(avg);
}

/** Rótulos PT dos atributos de goleiro (resp. 8, 30/11). */
export const GOALKEEPER_ATTRIBUTE_LABELS_PT: Record<import('./types').GoalkeeperKey, string> = {
  reflexes: 'Reflexos',
  elasticity: 'Elasticidade',
  gkPositioning: 'Posicionamento',
  oneOnOnes: 'Saída do gol',
  aerialReach: 'Jogo aéreo',
  handling: 'Segurança',
  distribution: 'Reposição',
  footwork: 'Jogo com os pés',
};
