// Formato que a camada visual desenha. Independente do motor:
// um adaptador (engineAdapter.ts) converte o MatchState do motor para isto.
export interface CoresClube { camisa: string; numero: string }

export interface JogadorView {
  id: string;
  numero: number;
  lado: 0 | 1; // 0 = mandante, 1 = visitante
  x: number; // metros, 0..105 (esquerda → direita)
  y: number; // metros, 0..68 (topo → base)
  goleiro?: boolean;
  rotulo?: string; // posição estrutural atual, ex.: "ATA"
  nome?: string;
  energia?: number; // 0..100
}

export interface PartidaView {
  jogadores: JogadorView[];
  bola: { x: number; y: number; z?: number };
  clubes: [{ nome: string; cores: CoresClube; goleiro?: string }, { nome: string; cores: CoresClube; goleiro?: string }];
  placar: [number, number];
  segundos: number; // tempo de jogo decorrido
  posse?: 0 | 1 | null;
  periodo?: 'primeiro' | 'intervalo' | 'segundo' | 'fim';
  /** eventos do motor (texto já em português), do mais antigo ao mais recente */
  eventos?: { segundos: number; texto: string }[];
  /** segundos de jogo com a posse de cada lado (contados pela interface; TODO: vir do motor na Fase 9, item 142) */
  posseSegundos?: [number, number];
  /** id do jogador com a bola dominada (Fase 6), se houver */
  portadorId?: string;
}

/** percentual de posse [casa, fora] arredondado; null sem tempo de posse */
export function percentualPosse(ps?: [number, number]): [number, number] | null {
  if (!ps) return null;
  const tot = ps[0] + ps[1];
  if (tot <= 0) return null;
  const c = Math.round((ps[0] / tot) * 100);
  return [c, 100 - c];
}

/** faixa visual da barra de energia (só cor; limites provisórios da interface, sem efeito no jogo) */
export function faixaEnergia(e: number): 'alta' | 'media' | 'baixa' {
  return e >= 70 ? 'alta' : e >= 40 ? 'media' : 'baixa';
}

export function formatarRelogio(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

/** luminância relativa aproximada (0..1) de uma cor hex #rrggbb */
export function luminancia(hex: string): number {
  const h = hex.replace('#', '');
  if (h.length < 6) return 0.5;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** preto ou branco, o que for mais legível sobre o fundo */
export function corContraste(fundo: string): string {
  return luminancia(fundo) > 0.5 ? '#111111' : '#ffffff';
}
