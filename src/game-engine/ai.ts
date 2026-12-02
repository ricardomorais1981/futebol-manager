/**
 * Fase 8 (início) — IA adversária: escolha de formação e titulares (Doc. Mestre, item 137) e
 * "decisões táticas com base nos próprios atletas" (138).
 *
 * O Documento Mestre NÃO define o critério da IA. Versão mais simples e leve (PROVISÓRIO):
 * para cada formação aprovada, escala os 11 melhores pela Adequação à Função (autoSelectLineup)
 * e escolhe a formação cuja média de Adequação (com a posição certa de cada slot) é a maior.
 * Empate → a primeira na ordem de FORMATION_IDS (determinístico, sem sorteio).
 * Mesma formação com e sem posse (5.1) e SEM instruções coletivas (padrão).
 * TODO: leitura do adversário e adaptações durante a partida (139) — critérios não definidos.
 */
import { FORMATIONS, FORMATION_IDS, autoSelectLineup, autoTeamSetup } from './formations';
import { computeRoleSuitability } from './suitability';
import type { Club, FormationId, TeamSetup } from './types';

/** Média da Adequação à Função (1–100) dos 11 titulares escolhidos automaticamente para a formação. */
export function formationFitOf(club: Club, formationId: FormationId): number {
  const lineup = autoSelectLineup(club, formationId);
  const slots = FORMATIONS[formationId].slots;
  const byId = new Map(club.squad.map((p) => [p.id, p]));
  let sum = 0;
  lineup.forEach((id, i) => {
    sum += computeRoleSuitability(byId.get(id)!, slots[i]!.role);
  });
  return sum / lineup.length;
}

/** Formação que melhor aproveita os atletas do clube, com a nota de cada uma (para a interface/testes). */
export function aiChooseFormation(club: Club): { formation: FormationId; fits: Record<string, number> } {
  const fits: Record<string, number> = {};
  let best: FormationId = FORMATION_IDS[0]!;
  for (const id of FORMATION_IDS) {
    fits[id] = formationFitOf(club, id);
    if (fits[id]! > fits[best]! + 1e-9) best = id;
  }
  return { formation: best, fits };
}

/** Escalação completa da IA: melhor formação para o elenco + melhores titulares dela. */
export function aiTeamSetup(club: Club): TeamSetup {
  return autoTeamSetup(club, aiChooseFormation(club).formation);
}
