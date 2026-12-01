/**
 * Lista ENXUTA de posições (resp. 4 + pendente A do Ricardo, 30/11/2026 — fase de teste):
 * Goleiro; Lateral direito; Lateral esquerdo; Zagueiro; Volante; Meia; Meia ofensivo;
 * Ponta direita; Ponta esquerda; Centroavante. A experiência na função passa a ser guardada
 * por essa posição detalhada (`Player.positionExperience?`).
 *
 * O MAPEAMENTO slot da formação → posição é PROPOSTA do MOTOR (PROVISÓRIO, para o Ricardo
 * confirmar), pois o Doc. Mestre não o define:
 * - GOL → Goleiro.
 * - Defesa com 4 ou 5: os dois das pontas (D/E) → Lateral D/E; os demais → Zagueiro. Defesa com 3 → Zagueiros.
 * - Ataque: 1 ou 2 → Centroavante; 3 → Ponta D, Centroavante, Ponta E.
 * - Formações de 3 linhas (um só meio-campo): 3 no meio → Meia, Volante (centro), Meia;
 *   4 → Ponta D, Meia, Meia, Ponta E; 5 → Ponta D, Meia, Volante, Meia, Ponta E.
 * - Formações de 4 linhas: 1ª linha do meio → Volante(s) (com 3: Meia, Volante, Meia);
 *   2ª linha: 1 → Meia ofensivo; 3 → Ponta D, Meia ofensivo, Ponta E; 4 → Ponta D, Meia, Meia, Ponta E.
 */
import { FORMATIONS } from './formations';
import type { FormationId, Player, SlotRole } from './types';

export const DETAILED_POSITIONS = ['GK', 'RB', 'LB', 'CB', 'DM', 'CM', 'AM', 'RW', 'LW', 'ST'] as const;
export type DetailedPosition = (typeof DETAILED_POSITIONS)[number];

export const DETAILED_POSITION_LABELS_PT: Record<DetailedPosition, string> = {
  GK: 'Goleiro',
  RB: 'Lateral direito',
  LB: 'Lateral esquerdo',
  CB: 'Zagueiro',
  DM: 'Volante',
  CM: 'Meia',
  AM: 'Meia ofensivo',
  RW: 'Ponta direita',
  LW: 'Ponta esquerda',
  ST: 'Centroavante',
};

/** Setor (GK/DF/MF/FW) de cada posição detalhada. */
export const SECTOR_OF_POSITION: Record<DetailedPosition, SlotRole> = {
  GK: 'GK', RB: 'DF', LB: 'DF', CB: 'DF', DM: 'MF', CM: 'MF', AM: 'MF', RW: 'MF', LW: 'MF', ST: 'FW',
};

function lineMap(n: number, kind: 'DF' | 'FW' | 'MF1' | 'MF2' | 'MFonly'): DetailedPosition[] {
  // ordem dos slots dentro da linha: da direita (D) para a esquerda (E), como em formations.ts
  switch (kind) {
    case 'DF':
      return n >= 4 ? ['RB', ...Array<DetailedPosition>(n - 2).fill('CB'), 'LB'] : Array<DetailedPosition>(n).fill('CB');
    case 'FW':
      return n === 3 ? ['RW', 'ST', 'LW'] : Array<DetailedPosition>(n).fill('ST');
    case 'MFonly':
      if (n === 3) return ['CM', 'DM', 'CM'];
      if (n === 4) return ['RW', 'CM', 'CM', 'LW'];
      if (n === 5) return ['RW', 'CM', 'DM', 'CM', 'LW'];
      return Array<DetailedPosition>(n).fill('CM');
    case 'MF1':
      return n === 3 ? ['CM', 'DM', 'CM'] : Array<DetailedPosition>(n).fill('DM');
    case 'MF2':
      if (n === 1) return ['AM'];
      if (n === 3) return ['RW', 'AM', 'LW'];
      if (n === 4) return ['RW', 'CM', 'CM', 'LW'];
      return Array<DetailedPosition>(n).fill('AM');
  }
}

/** Posição detalhada de cada slot (0–10) de uma formação. PROVISÓRIO (ver cabeçalho). */
export function detailedPositionsOf(formationId: FormationId): DetailedPosition[] {
  const lines = formationId.split('-').map(Number);
  const out: DetailedPosition[] = ['GK'];
  lines.forEach((n, li) => {
    const kind = li === 0 ? 'DF' : li === lines.length - 1 ? 'FW' : lines.length === 3 ? 'MFonly' : li === 1 ? 'MF1' : 'MF2';
    out.push(...lineMap(n, kind));
  });
  if (out.length !== FORMATIONS[formationId].slots.length) throw new Error(`mapeamento de posições inválido: ${formationId}`);
  return out;
}

export function detailedPositionOfSlot(formationId: FormationId, slotIndex: number): DetailedPosition {
  return detailedPositionsOf(formationId)[slotIndex]!;
}

/**
 * Experiência (0–100) na posição detalhada. Se o jogador ainda não tem `positionExperience`
 * (dados antigos), usa a experiência do setor (`roleExperience`) — compatível.
 */
export function positionExperienceOf(p: Player, pos: DetailedPosition): number {
  const v = p.positionExperience?.[pos] ?? p.roleExperience?.[SECTOR_OF_POSITION[pos]] ?? 0;
  return Math.max(0, Math.min(100, v));
}
