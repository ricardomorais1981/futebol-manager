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
  /** Fase 9: cartões amarelos acumulados (2 = expulso e sai do campo) */
  amarelos?: number;
}

export interface PartidaView {
  jogadores: JogadorView[];
  bola: { x: number; y: number; z?: number };
  clubes: [{ nome: string; cores: CoresClube; goleiro?: string }, { nome: string; cores: CoresClube; goleiro?: string }];
  placar: [number, number];
  segundos: number; // tempo de jogo decorrido
  posse?: 0 | 1 | null;
  periodo?: 'primeiro' | 'intervalo' | 'segundo' | 'fim';
  /** o jogo está parado no intervalo (antes de começar o 2º tempo) */
  noIntervalo?: boolean;
  /** eventos do motor (texto já em português), do mais antigo ao mais recente */
  eventos?: { segundos: number; texto: string; tipo?: string; lado?: 0 | 1; origem?: string; /** motivo do cartão (`reason` do motor) */ motivo?: string; /** decisão da IA do adversário (troca ou mudança tática) */ ia?: boolean }[];
  /** segundos de jogo com a posse de cada lado (contados pela interface; TODO: vir do motor na Fase 9, item 142) */
  posseSegundos?: [number, number];
  /** id do jogador com a bola dominada (Fase 6), se houver */
  portadorId?: string;
  /** destinatário do passe em curso (Fase 6; bola livre a caminho dele), se houver */
  destinatarioId?: string;
  /** adversário que pressiona o portador (Fase 6, autoPlay), se houver */
  pressionadorId?: string;
  /** todos os que pressionam o portador (resp. 5: até 3 conforme a Intensidade da pressão); o 1º = pressionadorId */
  pressionadoresIds?: string[];
  /** Fase 7: última finalização (trajetória em linha reta do motor, `MatchState.lastShot`), se houver */
  ultimoChute?: ChuteView;
  /** Fase 9: bola parada de reinício esperando o cobrador (`ball.restart` do motor), se houver */
  /** Fase 9: ids dos defensores da barreira (`ball.freeKick.wall`), se houver */
  barreiraIds?: string[];
  reinicio?: { tipo: 'throwIn' | 'goalKick' | 'corner' | 'freeKick'; lado: 0 | 1 };
  /**
   * Fase 9 (resp. 3 de 24/12): acréscimos. `duracaoTempo` = duração regulamentar de cada tempo (s);
   * `fimPrimeiroTempo` = instante em que o 1º tempo acabou (inclui o acréscimo; ausente até acabar);
   * `acrescimo` = acréscimo anunciado do período atual (s). Sem esses campos o relógio é o cru.
   */
  duracaoTempo?: number;
  fimPrimeiroTempo?: number;
  acrescimo?: number;
  /** partida jogando sozinha (autoPlay) */
  automatico?: boolean;
  /** estatísticas por time [casa, fora] (resp. 10 do Ricardo, 30/11); null = sem dado ("—") */
  estatisticas?: EstatisticasView;
}

/** chaves das estatísticas exibidas, na ordem da tela (resp. 10 do Ricardo, 30/11) */
export const CHAVES_ESTATISTICAS = [
  'finalizacoes', 'finalizacoesNoGol', 'finalizacoesParaFora', 'finalizacoesBloqueadas', 'passesCertos', 'passesErrados', 'acertoPasses',
  'desarmes', 'interceptacoes', 'oportunidadesCriadas', 'escanteios', 'faltas', 'cartoesAmarelos', 'cartoesVermelhos',
] as const;
export type ChaveEstatistica = (typeof CHAVES_ESTATISTICAS)[number];
export type EstatisticasView = Record<ChaveEstatistica, [number | null, number | null]> & {
  /** de onde vieram os números: 'motor' (MatchState.stats) ou 'eventos' (contagem provisória da interface) */
  origem: 'motor' | 'eventos';
};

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

/**
 * Relógio exibido no formato do futebol: "45:00 +00:42" dentro do acréscimo; no 2º tempo o relógio recomeça
 * em 45:00 (o motor soma o acréscimo do 1º tempo ao tempo de jogo; aqui só subtraímos para exibir).
 */
export function tempoExibido(segundos: number, p: Pick<PartidaView, 'duracaoTempo' | 'fimPrimeiroTempo'>): string {
  const meio = p.duracaoTempo;
  const fim1 = p.fimPrimeiroTempo;
  if (!meio) return formatarRelogio(segundos);
  const segundoTempo = fim1 !== undefined && segundos >= fim1;
  const exibido = segundoTempo ? segundos - (fim1 - meio) : segundos;
  const limite = segundoTempo ? 2 * meio : meio;
  if (exibido <= limite) return formatarRelogio(exibido);
  return `${formatarRelogio(limite)} +${formatarRelogio(exibido - limite)}`;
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

/** um evento é "recente" (destacado no painel) até 3 s de jogo depois de acontecer — só visual */
export const DESTAQUE_EVENTO_S = 3;
export function eventoRecente(evSegundos: number, agora: number): boolean {
  return agora - evSegundos >= 0 && agora - evSegundos < DESTAQUE_EVENTO_S;
}

/** destaque do gol no placar: segundos de jogo (só visual) */
export const DESTAQUE_GOL_S = 5;
/** lado (0 casa, 1 fora) do gol mais recente se aconteceu há menos de DESTAQUE_GOL_S; senão null */
export function golRecente(p: PartidaView): 0 | 1 | null {
  const evs = p.eventos ?? [];
  for (let i = evs.length - 1; i >= 0; i--) {
    const e = evs[i]!;
    if (p.segundos - e.segundos >= DESTAQUE_GOL_S) return null;
    if (e.tipo === 'goal' && e.lado !== undefined && e.segundos <= p.segundos) return e.lado;
  }
  return null;
}

/** Fase 7: resultado e trajetória de uma finalização (coordenadas da tela, metros) */
export type ResultadoChute = 'goal' | 'saved' | 'wide' | 'blocked';
export interface ChuteView {
  segundos: number;
  lado: 0 | 1;
  de: { x: number; y: number };
  para: { x: number; y: number };
  resultado: ResultadoChute;
}

/** a trajetória do chute fica na tela por DESTAQUE_CHUTE_S segundos de jogo (só visual) */
export const DESTAQUE_CHUTE_S = 3;
/** opacidade (1 → 0) da trajetória do último chute; 0 = não desenhar */
export function opacidadeChute(p: PartidaView): number {
  const c = p.ultimoChute;
  if (!c) return 0;
  const dt = p.segundos - c.segundos;
  if (dt < 0 || dt >= DESTAQUE_CHUTE_S) return 0;
  return 1 - 0.7 * (dt / DESTAQUE_CHUTE_S);
}

/** cor da trajetória pelo resultado (mesmas cores da lista de eventos) */
export const COR_CHUTE: Record<ResultadoChute, string> = {
  goal: '#ffe14d', saved: '#c9b6ff', wide: '#e8ecef', blocked: '#ff8a3d',
};
