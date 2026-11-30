// Fonte de estado da partida para a interface: o motor real ou o estado de exemplo.
import type { Club, CollectiveInstructions, IndividualInstructions, TeamSetup } from '../game-engine/types';
import type { PartidaView } from './viewModel';

export interface FontePartida {
  nome: 'motor' | 'demo';
  /** cria/reinicia a partida */
  reiniciar(): void;
  /** avança dt segundos de jogo */
  avancar(dtSegundos: number): void;
  ler(): PartidaView;
  terminou(): boolean;
  /** teste de transição (Fase 5): inverte a posse. Só existe com o motor. */
  trocarPosse?(): void;
  /** teste da Fase 6: passe curto do portador ao companheiro mais próximo. Só existe com o motor. */
  passeCurto?(): void;
  /** escalação (Fases 2–3). Só existe com o motor. */
  escalacao?: {
    clubes(): [Club, Club];
    setups(): [TeamSetup, TeamSetup];
    /** valida com validateTeamSetup; sem erros, aplica e reinicia a partida. Devolve os erros. */
    aplicar(lado: 0 | 1, setup: TeamSetup): string[];
  };
  /** instruções coletivas (Fase 4) — alteração durante a partida. Só existe com o motor. */
  taticas?: {
    ler(lado: 0 | 1): CollectiveInstructions;
    /** valida e aplica no estado atual (setCollectiveInstructions); devolve os erros */
    aplicar(lado: 0 | 1, ins: CollectiveInstructions): string[];
  };
  /** instruções individuais (Fase 4, 5.5) — alteração de UM jogador durante a partida
   *  (setPlayerIndividualInstructions; undefined remove). Só existe com o motor. Devolve os erros. */
  individuais?: {
    aplicar(lado: 0 | 1, playerId: string, ins: IndividualInstructions | undefined): string[];
  };
  /** partida jogando sozinha (autoPlay do motor, Fase 6). Só existe com o motor. */
  automatico?: {
    ligado(): boolean;
    definir(ligado: boolean): void;
  };
}
