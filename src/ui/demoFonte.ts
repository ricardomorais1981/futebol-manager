// Fonte de exemplo (sem motor): posições fixas, só o relógio anda.
import { criarPartidaDemo } from './demoState';
import type { FontePartida } from './fonte';

export function criarFonteDemo(): FontePartida {
  let p = criarPartidaDemo();
  return {
    nome: 'demo',
    reiniciar() { p = criarPartidaDemo(); },
    avancar(dt) { p = { ...p, segundos: Math.min(90 * 60, p.segundos + dt) }; },
    ler: () => p,
    terminou: () => p.segundos >= 90 * 60,
  };
}
