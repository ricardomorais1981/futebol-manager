/**
 * Adequação à Função (Doc. Mestre 2.5; resposta do Ricardo 28/11/2026).
 *
 * DEFINIDO em linhas gerais: a adequação combina
 *   (a) a experiência do jogador na função (se já atuou nela) e
 *   (b) as características físicas e mentais dele,
 * calculada a partir dos atributos, da função e do contexto com/sem posse (2.5).
 * Não é atributo fixo: é recalculada sempre que pedida.
 *
 * PROVISÓRIO (fácil de calibrar em SUITABILITY_PARAMS):
 * - "função" = setor da posição estrutural (GK/DF/MF/FW) até haver lista de funções;
 * - quais atributos entram em cada função/contexto e seus pesos;
 * - (DEFINIDO 30/11, resp. 3: técnicos entram; pesos técnico 20% / físico 40% / mental 40%);
 * - quanto a experiência pesa.
 */
import type { MentalKey, PhysicalKey, Player, SlotRole, TechnicalKey } from './types';
import { positionExperienceOf, type DetailedPosition } from './positions';

interface RoleProfile {
  technical: TechnicalKey[];
  physical: PhysicalKey[];
  mental: MentalKey[];
}

/** Atributos relevantes por função e contexto (com posse / sem posse). PROVISÓRIO. */
export const ROLE_PROFILES: Record<SlotRole, { withBall: RoleProfile; withoutBall: RoleProfile }> = {
  GK: {
    withBall: { technical: ['shortPassing', 'longPassing', 'launching', 'ballReception'], physical: ['reactionSpeed', 'agility'], mental: ['composure', 'decisionMaking', 'concentration'] },
    withoutBall: { technical: ['defensiveHeading'], physical: ['reactionSpeed', 'agility', 'jumping', 'flexibility', 'coordination'], mental: ['positioning', 'concentration', 'anticipation', 'bravery'] },
  },
  DF: {
    withBall: { technical: ['shortPassing', 'longPassing', 'ballReception', 'ballControl'], physical: ['strength', 'acceleration'], mental: ['composure', 'decisionMaking', 'positioning'] },
    withoutBall: { technical: ['tackling', 'interception', 'manMarking', 'defensiveHeading'], physical: ['strength', 'jumping', 'topSpeed', 'reactionSpeed'], mental: ['positioning', 'anticipation', 'concentration', 'tacticalDiscipline', 'bravery'] },
  },
  MF: {
    withBall: { technical: ['shortPassing', 'longPassing', 'throughPassing', 'vision', 'ballControl', 'firstTouch'], physical: ['stamina', 'agility', 'balance'], mental: ['decisionMaking', 'creativity', 'composure', 'teamwork', 'tacticalIntelligence'] },
    withoutBall: { technical: ['tackling', 'interception'], physical: ['stamina', 'muscularEndurance', 'acceleration'], mental: ['positioning', 'gameReading', 'teamwork', 'tacticalDiscipline', 'determination'] },
  },
  FW: {
    withBall: { technical: ['finishing', 'dribbling', 'ballControl', 'offensiveHeading', 'firstTouch'], physical: ['topSpeed', 'acceleration', 'agility', 'balance'], mental: ['composure', 'anticipation', 'decisionMaking', 'creativity'] },
    withoutBall: { technical: ['tackling'], physical: ['stamina', 'acceleration', 'topSpeed'], mental: ['determination', 'teamwork', 'competitiveAggression', 'tacticalDiscipline'] },
  },
};

export const SUITABILITY_PARAMS = {
  /** pesos dos grupos de atributos na parte (b); somam 1 */
  /** DEFINIDO (Ricardo, 30/11, resp. 3): técnico 20%, físico 40%, mental 40% (+ experiência na função) */
  technicalWeight: 0.2,
  physicalWeight: 0.4,
  mentalWeight: 0.4,
  /** peso do contexto com posse (o restante é sem posse) quando o contexto não é informado */
  withBallShare: 0.5,
  /**
   * Experiência (a): sem nenhuma experiência na função, a adequação perde esta fração;
   * com experiência 100, não perde nada (interpolação linear).
   */
  noExperiencePenalty: 0.15,
} as const;

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function profileScore(p: Player, prof: RoleProfile): number {
  const P = SUITABILITY_PARAMS;
  const a = p.attributes;
  const t = avg(prof.technical.map((k) => a.technical[k]));
  const f = avg(prof.physical.map((k) => a.physical[k]));
  const m = avg(prof.mental.map((k) => a.mental[k]));
  return t * P.technicalWeight + f * P.physicalWeight + m * P.mentalWeight;
}

/** Experiência na função (0–100); 0 se nunca atuou nela. */
export function roleExperienceOf(p: Player, role: SlotRole): number {
  return Math.max(0, Math.min(100, p.roleExperience?.[role] ?? 0));
}

/**
 * Adequação à Função, 1–100.
 * `context`: 'withBall' | 'withoutBall' | undefined (média ponderada dos dois).
 * `position` (opcional, resp. 4): posição detalhada do slot (detailedPositionOfSlot) — a experiência
 * passa a ser a dessa posição. Os perfis de atributos continuam por setor (TODO: perfil por posição).
 */
export function computeRoleSuitability(p: Player, role: SlotRole, context?: 'withBall' | 'withoutBall', position?: DetailedPosition): number {
  const P = SUITABILITY_PARAMS;
  const prof = ROLE_PROFILES[role];
  const attrScore =
    context === 'withBall'
      ? profileScore(p, prof.withBall)
      : context === 'withoutBall'
        ? profileScore(p, prof.withoutBall)
        : profileScore(p, prof.withBall) * P.withBallShare + profileScore(p, prof.withoutBall) * (1 - P.withBallShare);
  // resp. 4 (30/11): com a posição detalhada, a experiência é a da posição (fallback: setor)
  const exp = (position ? positionExperienceOf(p, position) : roleExperienceOf(p, role)) / 100;
  const factor = 1 - P.noExperiencePenalty * (1 - exp);
  return Math.max(1, Math.min(100, Math.round(attrScore * factor)));
}
