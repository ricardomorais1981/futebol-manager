// Sprites dos jogadores (melhoria gráfica, 28/12): atlas PROVISÓRIO (recorte automático de docs/arte).
// Se a imagem não carregar, pitch.ts continua desenhando o círculo (fallback). Só visual: não altera o motor.
export type Uniforme = 'amarelo' | 'branco';
export type Banda = 'parado_frente' | 'parado_costas' | 'corrida_a' | 'corrida_b' | 'caminhada_a' | 'lateral' | 'costas_andando';

interface Atlas { W: number; H: number; cols: number; bandas: Record<Banda, number[]> }
// índices dos quadros por faixa (de docs/arte/atlas-jogador.json)
const ATLAS: Record<Uniforme, Atlas> = {
  amarelo: { W: 150, H: 124, cols: 12, bandas: { parado_frente: [0,1,2,3,4,5], parado_costas: [6,7,8,9,10,11], corrida_a: [12,13,14,15,16,17,18,19,20,21,22,23], corrida_b: [24,25,26,27,28,29,30,31,32,33,34,35], caminhada_a: [36,37,38,39,40,41,42,43,44,45,46,47], lateral: [48,49,50,51,52,53,54,55,56,57], costas_andando: [58,59,60,61,62,63,64,65,66,67] } },
  branco: { W: 83, H: 115, cols: 12, bandas: { parado_frente: [0,1,2,3,4,5,6,7,8], parado_costas: [9,10,11,12,13,14,15,16,17], corrida_a: [18,19,20,21,22,23,24,25,26,27,28,29], corrida_b: [30,31,32,33,34,35,36,37,38,39,40,41], caminhada_a: [42,43,44,45,46,47,48,49,50,51,52,53], lateral: [54,55,56,57,58,59,60,61,62,63,64,65], costas_andando: [66,67,68,69,70,71,72,73,74,75] } },
};
// quadros ruins do recorte provisório (juntam dois bonecos): amarelo.lateral #56
const RUINS: Record<Uniforme, number[]> = { amarelo: [56], branco: [] };

const imagens: Partial<Record<Uniforme, HTMLImageElement>> = {};
const prontas: Partial<Record<Uniforme, boolean>> = {};
let iniciado = false;
const urls: Partial<Record<Uniforme, string>> = {};
/** main.tsx informa as imagens embutidas no bundle (data URI do esbuild; evita canvas 'tainted' em file://) */
export function definirImagensSprites(u: Record<Uniforme, string>): void { Object.assign(urls, u); }
let aoCarregar: (() => void) | null = null;

/** começa o carregamento (uma vez); `cb` é chamado quando uma imagem fica pronta (para redesenhar) */
export function carregarSprites(cb?: () => void): void {
  if (cb) aoCarregar = cb;
  if (iniciado || typeof Image === 'undefined') return;
  iniciado = true;
  for (const u of ['amarelo', 'branco'] as const) {
    const img = new Image();
    img.onload = () => { prontas[u] = true; aoCarregar?.(); };
    img.onerror = () => { prontas[u] = false; };
    img.src = urls[u] ?? `sprites/atlas-jogador-${u}.png`;
    imagens[u] = img;
  }
}

export function spritesProntos(u: Uniforme): boolean { return prontas[u] === true; }

/** uniforme mais próximo da cor da camisa (só há amarelo e branco no atlas provisório) */
export function uniformePara(cor: string, dist: (a: string, b: string) => number): Uniforme {
  return dist(cor, '#f2c230') <= dist(cor, '#e8e8e8') ? 'amarelo' : 'branco';
}

export interface EstadoSprite { banda: Banda; espelhar: boolean; fase: number }

/**
 * Escolhe faixa e espelhamento. (vx,vy) = velocidade em m/s (y cresce para baixo = para perto da câmera);
 * (bx,by) = direção até a bola (para onde o corpo olha). `fase` = distância percorrida (m), que avança os quadros.
 * Regras PROVISÓRIAS (o atlas não traz as 8 direções rotuladas): ver docs/arte/LEIA-ME.md.
 */
export function escolherEstado(vx: number, vy: number, bx: number, by: number, fase: number): EstadoSprite {
  const v = Math.hypot(vx, vy);
  const espelhar = (v > 0.4 ? vx : bx) < 0;
  if (v < 0.4) return { banda: by < 0 ? 'parado_costas' : 'parado_frente', espelhar: false, fase: 0 };
  // ângulo do movimento (8 setores de 45°): 0 = direita, 90 = baixo
  const setor = Math.round(Math.atan2(vy, vx) / (Math.PI / 4));
  const subindo = setor === -1 || setor === -2 || setor === -3; // NE, N, NO
  const descendo = setor === 1 || setor === 2 || setor === 3;
  const bd = Math.hypot(bx, by) || 1;
  const cosRel = (vx * bx + vy * by) / (v * bd); // 1 = andando em direção à bola; -1 = recuando
  if (v < 3.5 && cosRel < -0.5) return { banda: 'costas_andando', espelhar: false, fase }; // recuo defensivo, de costas
  if (v < 3.5 && Math.abs(cosRel) < 0.5 && (setor === 0 || setor === 4)) return { banda: 'lateral', espelhar, fase }; // deslocamento lateral
  if (subindo) return { banda: v < 3.5 ? 'costas_andando' : 'corrida_b', espelhar: false, fase };
  if (v < 2.2) return { banda: descendo ? 'parado_frente' : 'caminhada_a', espelhar, fase };
  return { banda: descendo ? 'corrida_a' : 'corrida_b', espelhar, fase };
}

/** desenha um quadro com os pés em (x,y), altura `h` px. Retorna false se não pôde (usar o círculo). */
export function desenharSprite(ctx: CanvasRenderingContext2D, u: Uniforme, est: EstadoSprite, x: number, y: number, h: number): boolean {
  const img = imagens[u], a = ATLAS[u];
  if (!img || !prontas[u]) return false;
  const ids = a.bandas[est.banda].filter((i) => !RUINS[u].includes(i));
  if (!ids.length) return false;
  const idx = ids[Math.floor(est.fase / 0.9) % ids.length]!; // um quadro a cada ~0,9 m percorrido
  const sc = h / a.H, w = a.W * sc;
  const c = idx % a.cols, r = Math.floor(idx / a.cols);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y);
  if (est.espelhar) ctx.scale(-1, 1);
  ctx.drawImage(img, c * a.W, r * a.H, a.W, a.H, -w / 2, -h, w, h);
  ctx.restore();
  return true;
}

// ---- bola em sprite (docs/arte/bola.png reduzida) ----
let imgBola: HTMLImageElement | null = null;
let bolaOk = false;
let urlBola: string | undefined;
export function definirImagemBola(u: string): void { urlBola = u; }
export function carregarBola(cb?: () => void): void {
  if (imgBola || typeof Image === 'undefined' || !urlBola) return;
  const img = new Image();
  img.onload = () => { bolaOk = true; cb?.(); };
  img.onerror = () => { bolaOk = false; };
  img.src = urlBola;
  imgBola = img;
}
export function bolaPronta(): boolean { return bolaOk; }
/** desenha a bola (sprite) centrada em (x,y) com raio r, girada em `rot` rad; false se a imagem não estiver pronta (fallback: círculo) */
export function desenharBolaSprite(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): boolean {
  if (!bolaOk || !imgBola) return false;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.drawImage(imgBola, -r * 1.15, -r * 1.15, r * 2.3, r * 2.3);
  ctx.restore();
  return true;
}
