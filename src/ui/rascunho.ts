// Rascunhos das telas Escalação e Tática: o que o treinador mudou e ainda não aplicou.
// Ficam guardados no App, então trocar de aba ou de time não descarta nada.
// Cada rascunho lembra sobre qual valor da partida foi feito (a "base"): se a partida mudar por baixo
// (substituição, IA, outra aplicação), o rascunho antigo é descartado e vale o que está na partida.
import { useState } from 'react';

export type LojaRascunhos = Map<string, { base: string; valor: unknown }>;

/** texto canônico para comparar: ordem das chaves não importa; objetos vazios e undefined não contam */
export function canonico(v: unknown): string {
  const limpar = (x: unknown): unknown => {
    if (Array.isArray(x)) return x.map(limpar);
    if (!x || typeof x !== 'object') return x;
    const pares = Object.entries(x)
      .map(([k, y]) => [k, limpar(y)] as const)
      .filter(([, y]) => y !== undefined && !(y && typeof y === 'object' && !Array.isArray(y) && Object.keys(y).length === 0))
      .sort(([a], [b]) => (a < b ? -1 : 1));
    return Object.fromEntries(pares);
  };
  return JSON.stringify(limpar(v)) ?? '';
}

export function lerRascunho<T>(loja: LojaRascunhos, chave: string, atual: T): { valor: T; pendente: boolean } {
  const base = canonico(atual);
  const g = loja.get(chave);
  if (!g) return { valor: atual, pendente: false };
  if (g.base !== base) { loja.delete(chave); return { valor: atual, pendente: false }; }
  return { valor: g.valor as T, pendente: canonico(g.valor) !== base };
}

export function gravarRascunho<T>(loja: LojaRascunhos, chave: string, atual: T, valor: T): void {
  const base = canonico(atual);
  if (canonico(valor) === base) loja.delete(chave);
  else loja.set(chave, { base, valor });
}

/** [rascunho (ou o valor atual), mudar, há alteração não aplicada?] */
export function useRascunho<T>(loja: LojaRascunhos, chave: string, atual: T): [T, (v: T) => void, boolean] {
  const [, redesenhar] = useState(0);
  const { valor, pendente } = lerRascunho(loja, chave, atual);
  return [valor, (v: T) => { gravarRascunho(loja, chave, atual, v); redesenhar((n) => n + 1); }, pendente];
}
