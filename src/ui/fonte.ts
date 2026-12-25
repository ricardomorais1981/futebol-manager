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
  /** resp. 5 (01/12): true UMA vez quando o jogo acabou de chegar ao intervalo (a interface pausa sozinha) */
  consumirIntervalo?(): boolean;
  /** teste de transição (Fase 5): inverte a posse. Só existe com o motor. */
  trocarPosse?(): void;
  /** teste da Fase 6: passe curto do portador ao companheiro mais próximo. Só existe com o motor. */
  passeCurto?(): void;
  /** escalação (Fases 2–3). Só existe com o motor. */
  escalacao?: {
    clubes(): [Club, Club];
    setups(): [TeamSetup, TeamSetup];
    /** escalação atual da partida (muda com as substituições) */
    setupsPartida?(): [TeamSetup, TeamSetup];
    /** valida com validateTeamSetup; sem erros, aplica e reinicia a partida. Devolve os erros. */
    aplicar(lado: 0 | 1, setup: TeamSetup): string[];
  };
  /** instruções coletivas (Fase 4) — alteração durante a partida. Só existe com o motor. */
  taticas?: {
    ler(lado: 0 | 1): CollectiveInstructions;
    /** instruções do início da partida (a IA muda só o estado, não isto): serve para destacar o que mudou */
    inicial?(lado: 0 | 1): CollectiveInstructions;
    /** valida e aplica no estado atual (setCollectiveInstructions); devolve os erros */
    aplicar(lado: 0 | 1, ins: CollectiveInstructions): string[];
    /** "Bola livre" (resp. 5): quantos jogadores de linha buscam a bola livre (TeamSetup.looseBallChasers, 1–10) */
    bolaLivre?: { ler(lado: 0 | 1): number; aplicar(lado: 0 | 1, n: number): string[] };
  };
  /** instruções individuais (Fase 4, 5.5) — alteração de UM jogador durante a partida
   *  (setPlayerIndividualInstructions; undefined remove). Só existe com o motor. Devolve os erros. */
  individuais?: {
    aplicar(lado: 0 | 1, playerId: string, ins: IndividualInstructions | undefined): string[];
  };
  /** substituições em jogo (resp. 11 do Ricardo, 30/11): até 5 trocas em no máximo 3 paradas (+ intervalo),
   *  só com o jogo pausado. Depende de substitute() do motor. Só existe com o motor. */
  substituicoes?: {
    /** o motor já tem substitute()? */
    disponivel(): boolean;
    situacao(lado: 0 | 1): SituacaoSubstituicoes;
    /** reserva `inId` entra no lugar de `outId` (mesma posição nas duas formações). Devolve os erros. */
    substituir(lado: 0 | 1, outId: string, inId: string): string[];
  };
  /** partida jogando sozinha (autoPlay do motor, Fase 6). Só existe com o motor. */
  automatico?: {
    ligado(): boolean;
    definir(ligado: boolean): void;
  };
}

export interface SituacaoSubstituicoes {
  trocas: number;
  paradas: number;
  /** ids de quem já saiu (não pode voltar) */
  sairam: string[];
  /** Fase 9: ids de expulsos (saíram do campo sem reposição; não podem voltar nem ser trocados) */
  expulsos?: string[];
  /** ids de quem entrou */
  entraram: string[];
  /** a parada atual já foi contada (outra troca agora não gasta parada) */
  paradaAtualContada: boolean;
  /** a parada atual é o intervalo (não conta como parada) */
  noIntervalo: boolean;
}
