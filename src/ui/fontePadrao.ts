// Escolhe a fonte de estado: o motor real; se falhar ao criar, cai no estado de exemplo.
import { criarFonteDemo } from './demoFonte';
import { criarFonteMotor } from './engineAdapter';
import type { FontePartida } from './fonte';

/** partida joga sozinha por padrão (autoPlay do motor, avisado pelo MOTOR em 30/11) */
export const AUTOMATICO_PADRAO = true;

/**
 * Resp. 14 do Ricardo (30/11): com a IA da Fase 8, a escalação/tática do adversário (visitante) fica
 * bloqueada — o usuário só vê. Até a Fase 8 existir fica false (edição dos dois times para testes).
 * true → Escalação/Tática/Individuais do visitante em somente leitura. `?bloq=1` na URL liga (teste).
 */
export const adversarioBloqueado = false;
export function adversarioBloqueadoAtivo(): boolean {
  try { return adversarioBloqueado || new URLSearchParams(window.location.search).get('bloq') === '1'; } catch { return adversarioBloqueado; }
}

export function criarFontePadrao(): FontePartida {
  // parâmetros de teste na URL: ?seed=7&tempo=60 (duração de cada tempo em segundos)
  //   &auto=0|1 (partida jogando sozinha; padrão em AUTOMATICO_PADRAO)
  const q = new URLSearchParams(window.location.search);
  const seed = Number(q.get('seed')) || 2026;
  const tempo = Number(q.get('tempo')) || undefined;
  try {
    const auto = q.get('auto');
    return criarFonteMotor(seed, tempo, auto === null ? AUTOMATICO_PADRAO : auto === '1', adversarioBloqueadoAtivo());
  } catch (e) {
    console.warn('Motor indisponível, usando estado de exemplo:', e);
    return criarFonteDemo();
  }
}
