// Escolhe a fonte de estado: o motor real; se falhar ao criar, cai no estado de exemplo.
import { criarFonteDemo } from './demoFonte';
import { criarFonteMotor } from './engineAdapter';
import type { FontePartida } from './fonte';

export function criarFontePadrao(): FontePartida {
  // parâmetros de teste na URL: ?seed=7&tempo=60 (duração de cada tempo em segundos)
  const q = new URLSearchParams(window.location.search);
  const seed = Number(q.get('seed')) || 2026;
  const tempo = Number(q.get('tempo')) || undefined;
  try {
    return criarFonteMotor(seed, tempo);
  } catch (e) {
    console.warn('Motor indisponível, usando estado de exemplo:', e);
    return criarFonteDemo();
  }
}
