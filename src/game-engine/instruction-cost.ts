/**
 * 22 (resp. 24/12, 2ª rodada): custo das instruções individuais no máximo. Sem limite de quantidade por
 * jogador: quanto mais instruções "no extremo" o jogador tem, mais ele se cansa e mais erra os passes/lançamentos.
 * Todos os números PROVISÓRIOS. Sem instruções individuais, nenhum efeito.
 */
import type { MatchState, Side } from './types';

export const INSTRUCTION_COST_PARAMS = {
  /** gasto de energia (quando envolvido no lance) × (1 + k·carga) */
  energyPerLoad: 0.04,
  /** desvio angular dos passes/lançamentos × (1 + k·carga) */
  errorPerLoad: 0.04,
} as const;

/**
 * Carga de instruções de um jogador: soma, por instrução individual ativada, de quão extrema ela é (0 no neutro,
 * 1 no máximo). Com bola: |v − 5|/5 (5 neutro; 0 e 10 = 1). Sem bola: v/10 (10 = 1; 0 = sem efeito).
 */
export function instructionLoadOf(s: MatchState, side: Side, playerId: string): number {
  const ind = (side === 'home' ? s.homeSetup : s.awaySetup).individualInstructions?.[playerId];
  if (!ind) return 0;
  let load = 0;
  for (const v of Object.values(ind.withBall ?? {})) if (typeof v === 'number') load += Math.min(1, Math.abs(v - 5) / 5);
  for (const v of Object.values(ind.withoutBall ?? {})) if (typeof v === 'number') load += Math.min(1, Math.max(0, v) / 10);
  return load;
}

export const instructionEnergyFactor = (load: number): number => 1 + INSTRUCTION_COST_PARAMS.energyPerLoad * load;
export const instructionErrorFactor = (load: number): number => 1 + INSTRUCTION_COST_PARAMS.errorPerLoad * load;
