// Desenho do campo em Canvas 2D. Medidas oficiais em metros (campo 105 x 68).
import { t } from './i18n';
import type { PartidaView } from './viewModel';
import { COR_CHUTE, corContraste, opacidadeChute } from './viewModel';
import { spritesProntos as spritesOk, carregarSprites, carregarBola, bolaPronta, desenharBolaSprite, desenharSprite, escolherEstado, uniformePara } from './sprites';

export const CAMPO = { comprimento: 105, largura: 68 } as const;
export const MARGEM = 4; // metros de grama em volta das linhas
export const PROPORCAO = (CAMPO.comprimento + 2 * MARGEM) / (CAMPO.largura + 2 * MARGEM);

const M = {
  raioCirculo: 9.15,
  grandeAreaProf: 16.5,
  grandeAreaLarg: 40.32,
  pequenaAreaProf: 5.5,
  pequenaAreaLarg: 18.32,
  marcaPenalti: 11,
  raioEscanteio: 1,
  golLarg: 7.32,
  golProf: 2,
};

/** movimento suavizado de cada jogador (só visual): velocidade em m/s e distância percorrida (avança os quadros) */
interface Movimento { x: number; y: number; s: number; vx: number; vy: number; fase: number }
const movimentos = new Map<string, Movimento>();
function atualizarMovimentos(p: PartidaView): void {
  for (const j of p.jogadores) {
    const m = movimentos.get(j.id);
    if (!m || p.segundos < m.s - 1e-6) { movimentos.set(j.id, { x: j.x, y: j.y, s: p.segundos, vx: 0, vy: 0, fase: 0 }); continue; }
    const dt = p.segundos - m.s;
    if (dt < 1e-6) continue; // mesmo passo: não muda
    const dx = j.x - m.x, dy = j.y - m.y;
    if (Math.hypot(dx, dy) > 30) { m.vx = 0; m.vy = 0; } // teleporte (saque inicial/troca de lado)
    else {
      const k = Math.min(1, dt / 0.4); // suavização ~0,4 s de jogo
      m.vx += (dx / dt - m.vx) * k; m.vy += (dy / dt - m.vy) * k;
      m.fase += Math.hypot(dx, dy);
    }
    m.x = j.x; m.y = j.y; m.s = p.segundos;
  }
}
/** liga/desliga os sprites (testes); por padrão ligado, com o círculo como fallback se a imagem não carregar */
export const opcoesVisuais = { sprites: true };

export interface Escala { px: number; ox: number; oy: number } // pixels por metro + origem

let giroBola = 0;
let ultimaBola = { x: 0, y: 0 };

export function calcularEscala(larguraPx: number, alturaPx: number): Escala {
  const px = Math.min(larguraPx / (CAMPO.comprimento + 2 * MARGEM), alturaPx / (CAMPO.largura + 2 * MARGEM));
  const ox = (larguraPx - CAMPO.comprimento * px) / 2;
  const oy = (alturaPx - CAMPO.largura * px) / 2;
  return { px, ox, oy };
}

export function desenharCampo(ctx: CanvasRenderingContext2D, w: number, h: number, e: Escala): void {
  const X = (m: number) => e.ox + m * e.px;
  const Y = (m: number) => e.oy + m * e.px;
  const L = CAMPO.comprimento, A = CAMPO.largura;

  // grama com faixas
  ctx.fillStyle = '#2e7d32';
  ctx.fillRect(0, 0, w, h);
  const faixas = 14;
  for (let i = 0; i < faixas; i++) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = '#33873a';
    ctx.fillRect(X((L / faixas) * i), Y(-MARGEM), (L / faixas) * e.px, (A + 2 * MARGEM) * e.px);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = Math.max(1.5, 0.12 * e.px); // 12 cm (oficial), mínimo 1,5 px
  ctx.lineCap = 'round';

  // linhas externas e meio-campo
  ctx.strokeRect(X(0), Y(0), L * e.px, A * e.px);
  linha(ctx, X(L / 2), Y(0), X(L / 2), Y(A));

  // círculo central e marca central
  circulo(ctx, X(L / 2), Y(A / 2), M.raioCirculo * e.px);
  ponto(ctx, X(L / 2), Y(A / 2), 0.25 * e.px);

  for (const lado of [0, 1] as const) {
    const dir = lado === 0 ? 1 : -1;
    const base = lado === 0 ? 0 : L;
    // grande área
    const ga = M.grandeAreaLarg;
    retangulo(ctx, X(base), Y((A - ga) / 2), dir * M.grandeAreaProf * e.px, ga * e.px);
    // pequena área
    const pa = M.pequenaAreaLarg;
    retangulo(ctx, X(base), Y((A - pa) / 2), dir * M.pequenaAreaProf * e.px, pa * e.px);
    // marca do pênalti
    const px = base + dir * M.marcaPenalti;
    ponto(ctx, X(px), Y(A / 2), 0.25 * e.px);
    // arco da grande área (parte do círculo de 9,15 m fora da área)
    const ang = Math.acos((M.grandeAreaProf - M.marcaPenalti) / M.raioCirculo);
    ctx.beginPath();
    if (lado === 0) ctx.arc(X(px), Y(A / 2), M.raioCirculo * e.px, -ang, ang);
    else ctx.arc(X(px), Y(A / 2), M.raioCirculo * e.px, Math.PI - ang, Math.PI + ang);
    ctx.stroke();
    // gol (fora da linha de fundo)
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    retangulo(ctx, X(base), Y((A - M.golLarg) / 2), -dir * M.golProf * e.px, M.golLarg * e.px);
    ctx.restore();
  }
  // arcos de escanteio
  const r = M.raioEscanteio * e.px;
  arco(ctx, X(0), Y(0), r, 0, Math.PI / 2);
  arco(ctx, X(L), Y(0), r, Math.PI / 2, Math.PI);
  arco(ctx, X(L), Y(A), r, Math.PI, 1.5 * Math.PI);
  arco(ctx, X(0), Y(A), r, 1.5 * Math.PI, 2 * Math.PI);
}

/** @param analise "Modo análise" (resp. 15 do Ricardo, 30/11): destaques do portador, da trajetória do passe e do pressionador. */
export function desenharPartida(ctx: CanvasRenderingContext2D, p: PartidaView, e: Escala, analise = true): void {
  const X = (m: number) => e.ox + m * e.px;
  const Y = (m: number) => e.oy + m * e.px;
  const raio = Math.max(7, 1.3 * e.px);
  if (opcoesVisuais.sprites) { carregarSprites(); carregarBola(); atualizarMovimentos(p); }

  // trajetória do passe em curso (Fase 6): linha tracejada da bola ao destinatário (só visual)
  const dest = analise ? trajetoriaPasse(p) : null;
  if (dest) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,225,77,0.85)';
    ctx.lineWidth = Math.max(1.5, raio * 0.2);
    ctx.setLineDash([raio * 0.6, raio * 0.45]);
    linha(ctx, X(p.bola.x), Y(p.bola.y), X(dest.x), Y(dest.y));
    ctx.beginPath(); ctx.arc(X(dest.x), Y(dest.y), raio * 1.45, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // Fase 7 (resp. 9 de 01/12: só com o Modo análise ligado): trajetória da última finalização (linha reta do motor; some em DESTAQUE_CHUTE_S s de jogo)
  const alfa = opacidadeChute(p);
  if (analise && alfa > 0 && p.ultimoChute) desenharChute(ctx, p.ultimoChute, X, Y, raio, alfa);

  // Fase 9: tiro livre — círculo de 9,15 m em volta da bola parada (só visual)
  if (p.reinicio?.tipo === 'freeKick') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(1, raio * 0.12);
    ctx.setLineDash([raio * 0.5, raio * 0.4]);
    ctx.beginPath(); ctx.arc(X(p.bola.x), Y(p.bola.y), 9.15 * e.px, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  for (const j of p.jogadores) {
    const clube = p.clubes[j.lado];
    const cor = j.goleiro && clube.goleiro ? clube.goleiro : clube.cores.camisa;
    // sombra
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(X(j.x) + raio * 0.15, Y(j.y) + raio * 0.2, raio, 0, Math.PI * 2);
    ctx.fill();
    // sprite do jogador (8 direções/estado pelo movimento); sem imagem, círculo com número
    let comSprite = false;
    if (opcoesVisuais.sprites) {
      const m = movimentos.get(j.id);
      const est = escolherEstado(m?.vx ?? 0, m?.vy ?? 0, p.bola.x - j.x, p.bola.y - j.y, m?.fase ?? 0);
      const u = uniformePara(cor, distanciaCor);
      // anel no chão na cor do clube (o atlas só tem amarelo e branco): distingue os times
      if (spritesOk(u)) {
        ctx.strokeStyle = cor; ctx.lineWidth = Math.max(2, raio * 0.28);
        ctx.beginPath(); ctx.ellipse(X(j.x), Y(j.y), raio * 0.95, raio * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
        comSprite = desenharSprite(ctx, u, est, X(j.x), Y(j.y) + raio * 0.35, Math.max(26, 4.6 * e.px));
      }
    }
    if (!comSprite) {
    ctx.fillStyle = cor;
    ctx.beginPath();
    ctx.arc(X(j.x), Y(j.y), raio, 0, Math.PI * 2);
    ctx.fill();
    // contorno: branco se a camisa se confunde com a grama, senão escuro
    const pertoDaGrama = distanciaCor(cor, '#2e7d32') < 90;
    ctx.lineWidth = Math.max(1, raio * (pertoDaGrama ? 0.22 : 0.14));
    ctx.strokeStyle = pertoDaGrama ? 'rgba(255,255,255,0.95)' : 'rgba(0,0,0,0.55)';
    ctx.stroke();
    }
    // barreira (Fase 9): anel branco tracejado nos defensores da barreira
    if (p.barreiraIds?.includes(j.id)) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = Math.max(1.5, raio * 0.2);
      ctx.setLineDash([raio * 0.35, raio * 0.3]);
      ctx.beginPath(); ctx.arc(X(j.x), Y(j.y), raio * 1.3, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // portador da bola (Fase 6): anel amarelo
    if (analise && p.portadorId && j.id === p.portadorId) {
      ctx.save();
      ctx.strokeStyle = '#ffe14d';
      ctx.lineWidth = Math.max(2, raio * 0.3);
      ctx.beginPath(); ctx.arc(X(j.x), Y(j.y), raio * 1.45, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // quem pressiona o portador (Fase 6, autoPlay): anel tracejado laranja
    if (analise && (j.id === p.pressionadorId || (p.pressionadoresIds?.includes(j.id) ?? false))) {
      ctx.save();
      ctx.strokeStyle = '#ff8a3d';
      ctx.lineWidth = Math.max(1.5, raio * 0.22);
      ctx.setLineDash([raio * 0.4, raio * 0.3]);
      ctx.beginPath(); ctx.arc(X(j.x), Y(j.y), raio * 1.45, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (!comSprite) {
      ctx.fillStyle = j.goleiro ? corContraste(cor) : clube.cores.numero;
      ctx.font = `bold ${Math.round(raio * 1.05)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(j.numero), X(j.x), Y(j.y) + raio * 0.05);
    }
    // Fase 9: cartão amarelo acumulado (retângulo no canto do jogador; só visual)
    if (j.amarelos) {
      const w = raio * 0.7, h = raio * 1.0;
      ctx.fillStyle = '#ffd400';
      ctx.fillRect(X(j.x) + raio * 0.7, Y(j.y) - raio * 1.5, w, h);
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = Math.max(1, raio * 0.1);
      ctx.strokeRect(X(j.x) + raio * 0.7, Y(j.y) - raio * 1.5, w, h);
    }
  }

  // bola: no alto (cruzamento, lançamento, chute alto) ela cresce, como se estivesse mais perto da câmera;
  // a sombra fica no chão, menor e mais clara. Rasteira = tamanho normal.
  const z = p.bola.z ?? 0;
  const rb0 = Math.max(3, 0.45 * e.px);
  const alto = Math.min(z, 4) / 4; // 0 (chão) .. 1 (>= 4 m: ápice típico do cruzamento, 2 + 0,08 x distância)
  const rb = rb0 * (1 + alto * 1.3);
  const pb = posicaoBolaDesenho(p, (raio + rb0) / e.px);
  const sobe = alto * e.px * 1.6; // a bola "sobe" na tela
  ctx.fillStyle = `rgba(0,0,0,${0.4 - alto * 0.18})`;
  ctx.beginPath();
  ctx.arc(X(pb.x) + z * e.px * 0.15, Y(pb.y) + z * e.px * 0.15, rb0 * (1 - alto * 0.25), 0, Math.PI * 2);
  ctx.fill();
  if (alto > 0.15) { // fio fino da sombra até a bola: deixa a altura legível
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X(pb.x) + z * e.px * 0.15, Y(pb.y) + z * e.px * 0.15); ctx.lineTo(X(pb.x), Y(pb.y) - sobe); ctx.stroke();
  }
  // giro da bola proporcional ao deslocamento visual (só visual)
  giroBola += Math.hypot(pb.x - ultimaBola.x, pb.y - ultimaBola.y) / Math.max(0.05, rb0 / e.px);
  ultimaBola = { x: pb.x, y: pb.y };
  let desenhou = false;
  if (opcoesVisuais.sprites && bolaPronta()) {
    if (alto > 0.15) { ctx.strokeStyle = '#1f5fbf'; ctx.lineWidth = Math.max(1, rb * 0.18); ctx.beginPath(); ctx.arc(X(pb.x), Y(pb.y) - sobe, rb * 1.12, 0, Math.PI * 2); ctx.stroke(); }
    desenhou = desenharBolaSprite(ctx, X(pb.x), Y(pb.y) - sobe, rb, giroBola);
  }
  if (!desenhou) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = alto > 0.15 ? '#1f5fbf' : '#111111';
    ctx.lineWidth = Math.max(1, rb * 0.25);
    ctx.beginPath();
    ctx.arc(X(pb.x), Y(pb.y) - sobe, rb, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Fase 9: rótulo do reinício ao lado da bola parada (texto da interface; só visual)
  if (p.reinicio) {
    const txt = t(p.reinicio.tipo === 'throwIn' ? 'rotuloLateral' : p.reinicio.tipo === 'corner' ? 'rotuloEscanteio' : p.reinicio.tipo === 'freeKick' ? 'rotuloFalta' : 'rotuloTiroDeMeta');
    ctx.font = `bold ${Math.max(11, 1.1 * e.px)}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    const w = ctx.measureText(txt).width + 8, h = Math.max(15, 1.5 * e.px);
    ctx.fillRect(X(pb.x) + rb + 4, Y(pb.y) - h / 2, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, X(pb.x) + rb + 8, Y(pb.y));
  }
}

/** linha cheia do chute com marca no fim: gol/defesa = círculo; para fora = X; bloqueio = traço perpendicular */
function desenharChute(ctx: CanvasRenderingContext2D, c: NonNullable<PartidaView['ultimoChute']>,
  X: (m: number) => number, Y: (m: number) => number, raio: number, alfa: number) {
  const x1 = X(c.de.x), y1 = Y(c.de.y), x2 = X(c.para.x), y2 = Y(c.para.y);
  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.strokeStyle = COR_CHUTE[c.resultado];
  ctx.lineWidth = Math.max(2, raio * 0.28);
  ctx.lineCap = 'round';
  linha(ctx, x1, y1, x2, y2);
  const m = raio * 0.6;
  if (c.resultado === 'wide') {
    linha(ctx, x2 - m, y2 - m, x2 + m, y2 + m);
    linha(ctx, x2 - m, y2 + m, x2 + m, y2 - m);
  } else if (c.resultado === 'blocked') {
    const d = Math.hypot(x2 - x1, y2 - y1) || 1;
    const nx = -(y2 - y1) / d, ny = (x2 - x1) / d;
    linha(ctx, x2 - nx * m * 1.6, y2 - ny * m * 1.6, x2 + nx * m * 1.6, y2 + ny * m * 1.6);
  } else {
    ctx.fillStyle = COR_CHUTE[c.resultado];
    ctx.beginPath(); ctx.arc(x2, y2, m * 0.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function linha(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function circulo(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
}
function ponto(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, r), 0, Math.PI * 2); ctx.fill();
}
function arco(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a0: number, a1: number) {
  ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.stroke();
}
function retangulo(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.stroke();
}

/** distância euclidiana RGB (0..441) entre duas cores #rrggbb */
export function distanciaCor(c1: string, c2: string): number {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
  const [a, b] = [rgb(c1), rgb(c2)];
  return Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
}

/**
 * Onde desenhar a bola. Livre: na posição do motor. Dominada: o motor a põe 0,5 m à frente do
 * portador, o que ficaria escondido sob o círculo do jogador; desenhamos encostada na borda do
 * círculo, na mesma direção (deslocamento só visual; o estado do motor não muda).
 */
export function posicaoBolaDesenho(p: PartidaView, distMin: number): { x: number; y: number } {
  const j = p.portadorId ? p.jogadores.find((q) => q.id === p.portadorId) : undefined;
  if (!j) return p.bola;
  const dx = p.bola.x - j.x, dy = p.bola.y - j.y;
  const d = Math.hypot(dx, dy);
  if (d >= distMin) return p.bola;
  const ux = d > 1e-6 ? dx / d : 1, uy = d > 1e-6 ? dy / d : 0;
  return { x: j.x + ux * distMin, y: j.y + uy * distMin };
}

/** destino desenhado do passe em curso: posição do destinatário, se houver e a bola estiver livre */
export function trajetoriaPasse(p: PartidaView): { x: number; y: number } | null {
  if (!p.destinatarioId || p.portadorId) return null;
  const j = p.jogadores.find((q) => q.id === p.destinatarioId);
  return j ? { x: j.x, y: j.y } : null;
}
