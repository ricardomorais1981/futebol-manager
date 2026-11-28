/**
 * Formações aprovadas (Documento Mestre 5.1) e escolha automática dos titulares (Fase 3).
 *
 * PROVISÓRIO: o documento lista as formações mas não define coordenadas.
 * As posições abaixo são um desenho genérico por linhas (defesa → ataque),
 * no referencial de quem ataca para +x, com o time inteiro no próprio campo
 * (x < 52,5) para servir também como posição de saída.
 * Ajustes por instruções coletivas (altura do bloco, amplitude etc.) são Fase 4 — TODO.
 */
import { PITCH_WIDTH, type Club, type Formation, type FormationId, type FormationSlot, type Player, type SlotRole, type TeamSetup } from './types';

export const FORMATION_IDS: readonly FormationId[] = [
  '4-3-3', '4-4-2', '4-2-3-1', '4-1-4-1', '4-3-1-2', '3-5-2', '3-4-3', '5-3-2', '4-5-1', '5-4-1',
];

const GK_X = 5;
const DEPTHS: Record<number, number[]> = {
  3: [16, 33, 48],
  4: [16, 27, 38, 49],
};

function lineLabels(n: number, role: SlotRole): string[] {
  const base = role === 'DF' ? 'DEF' : role === 'MF' ? 'MEI' : 'ATA';
  if (n === 1) return [base];
  const sides = ['D', 'CD', 'C', 'CE', 'E'];
  const pickIdx: Record<number, number[]> = { 2: [1, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4] };
  // y cresce de baixo para cima; quem ataca para +x tem a direita em y pequeno
  return pickIdx[n]!.map((i) => `${base} ${sides[i]}`);
}

function buildFormation(id: FormationId): Formation {
  const lines = id.split('-').map(Number);
  const depths = DEPTHS[lines.length]!;
  const slots: FormationSlot[] = [{ index: 0, label: 'GOL', role: 'GK', x: GK_X, y: PITCH_WIDTH / 2 }];
  lines.forEach((n, li) => {
    const role: SlotRole = li === 0 ? 'DF' : li === lines.length - 1 ? 'FW' : 'MF';
    // linhas com poucos jogadores ficam mais centralizadas
    const spread = n >= 4 ? 56 : n === 3 ? 44 : n === 2 ? 24 : 0;
    const labels = lineLabels(n, role);
    for (let i = 0; i < n; i++) {
      const y = n === 1 ? PITCH_WIDTH / 2 : PITCH_WIDTH / 2 - spread / 2 + (spread * i) / (n - 1);
      slots.push({ index: slots.length, label: labels[i]!, role, x: depths[li]!, y });
    }
  });
  return { id, slots };
}

export const FORMATIONS: Record<FormationId, Formation> = Object.fromEntries(
  FORMATION_IDS.map((id) => [id, buildFormation(id)]),
) as Record<FormationId, Formation>;

/**
 * Nota provisória de um jogador para um setor, só para a escolha automática.
 * TODO (Doc. Mestre item 164): a Adequação à Função oficial (pesos, função,
 * contexto com/sem posse, experiência) ainda não está definida.
 */
export function provisionalRoleScore(p: Player, role: SlotRole): number {
  const t = p.attributes.technical;
  const f = p.attributes.physical;
  const m = p.attributes.mental;
  switch (role) {
    case 'GK':
      return (f.reactionSpeed + m.positioning + f.jumping + f.agility + m.concentration) / 5;
    case 'DF':
      return (t.tackling + t.interception + t.manMarking + t.defensiveHeading + m.positioning) / 5;
    case 'MF':
      return (t.shortPassing + t.vision + t.ballControl + f.stamina + m.decisionMaking) / 5;
    case 'FW':
      return (t.finishing + t.dribbling + t.offensiveHeading + f.acceleration + m.composure) / 5;
  }
}

/** Escolha automática dos 11 titulares para uma formação (guloso: melhor par jogador×posição primeiro). */
export function autoSelectLineup(club: Club, formationId: FormationId): string[] {
  const formation = FORMATIONS[formationId];
  const pairs: { slot: number; playerId: string; score: number }[] = [];
  for (const slot of formation.slots) {
    for (const p of club.squad) pairs.push({ slot: slot.index, playerId: p.id, score: provisionalRoleScore(p, slot.role) });
  }
  pairs.sort((a, b) => b.score - a.score || a.slot - b.slot || a.playerId.localeCompare(b.playerId));
  const result: (string | undefined)[] = new Array(11).fill(undefined);
  const used = new Set<string>();
  for (const pr of pairs) {
    if (result[pr.slot] !== undefined || used.has(pr.playerId)) continue;
    result[pr.slot] = pr.playerId;
    used.add(pr.playerId);
  }
  if (result.some((r) => r === undefined)) throw new Error(`Elenco de ${club.name} tem menos de 11 jogadores`);
  return result as string[];
}

/** Escalação automática: mesma formação com e sem posse, mesmos jogadores nas mesmas posições. */
export function autoTeamSetup(club: Club, formationId: FormationId = '4-4-2'): TeamSetup {
  const slots = autoSelectLineup(club, formationId);
  return { formationWithBall: formationId, formationWithoutBall: formationId, slotsWithBall: slots, slotsWithoutBall: [...slots] };
}

/** Valida as regras do 5.1: 11 jogadores, sem repetição, mesmos 11 nas duas formações, todos do elenco. */
export function validateTeamSetup(club: Club, setup: TeamSetup): string[] {
  const errors: string[] = [];
  const ids = new Set(club.squad.map((p) => p.id));
  const a = setup.slotsWithBall;
  const b = setup.slotsWithoutBall;
  if (a.length !== 11 || b.length !== 11) errors.push('cada formação precisa de 11 jogadores');
  if (new Set(a).size !== a.length || new Set(b).size !== b.length) errors.push('jogador repetido na formação');
  if ([...a].sort().join() !== [...b].sort().join()) errors.push('as duas formações devem usar os mesmos 11 jogadores');
  for (const id of a) if (!ids.has(id)) errors.push(`jogador ${id} não pertence ao elenco`);
  return errors;
}

/**
 * Define a formação sem posse e distribui os MESMOS 11 jogadores nas posições
 * dela pela menor distância à posição que cada um ocupa na formação com posse
 * (guloso, par mais próximo primeiro; goleiro continua goleiro).
 * É só o padrão inicial: o treinador pode trocar jogadores entre posições (5.1).
 */
export function withFormationWithoutBall(setup: TeamSetup, formationId: FormationId): TeamSetup {
  const from = FORMATIONS[setup.formationWithBall].slots;
  const to = FORMATIONS[formationId].slots;
  const pairs: { fromIdx: number; toIdx: number; d: number }[] = [];
  for (const a of from) {
    for (const b of to) {
      if ((a.role === 'GK') !== (b.role === 'GK')) continue;
      pairs.push({ fromIdx: a.index, toIdx: b.index, d: Math.hypot(a.x - b.x, a.y - b.y) });
    }
  }
  pairs.sort((p, q) => p.d - q.d || p.fromIdx - q.fromIdx || p.toIdx - q.toIdx);
  const result: (string | undefined)[] = new Array(11).fill(undefined);
  const usedFrom = new Set<number>();
  for (const pr of pairs) {
    if (usedFrom.has(pr.fromIdx) || result[pr.toIdx] !== undefined) continue;
    result[pr.toIdx] = setup.slotsWithBall[pr.fromIdx];
    usedFrom.add(pr.fromIdx);
  }
  return { ...setup, formationWithoutBall: formationId, slotsWithoutBall: result as string[] };
}
