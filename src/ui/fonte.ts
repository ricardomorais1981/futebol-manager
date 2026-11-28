// Fonte de estado da partida para a interface: o motor real ou o estado de exemplo.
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
}
