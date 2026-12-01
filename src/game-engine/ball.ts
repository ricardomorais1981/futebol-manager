/**
 * Fase 6 (início): bola em movimento, portador e a primeira ação — passe curto
 * rasteiro — com recepção/domínio (módulos Physics/Passing do Doc. Mestre 6.2).
 *
 * O Documento Mestre lista as ações (130–132) e os atributos (Passe curto,
 * Domínio de bola) mas não define fórmulas. Tudo em BALL_PARAMS é PROVISÓRIO.
 * Ainda NÃO há decisão automática de quando/para quem passar (IA de decisão):
 * o passe é pedido de fora com `shortPass` (como `setPossession`). TODO.
 */
import { createRng, nextGaussian } from './rng';
import { PITCH_LENGTH, PITCH_WIDTH, type MatchState, type Player, type PlayerMatchState, type Vec2 } from './types';

export const BALL_PARAMS = {
  /** desaceleração da bola rolando na grama (m/s²) */
  rollingDecel: 0.9,
  /** distância da bola à frente do portador (m) */
  carryOffset: 0.5,
  /** raio em que um jogador consegue dominar a bola (m) */
  controlRadius: 1.0,
  /** velocidade máxima dominável (m/s) para Domínio de bola 1 e 100 */
  maxControlSpeedMin: 8,
  maxControlSpeedMax: 16,
  /** velocidade com que o passe curto deve chegar ao destinatário (m/s) */
  shortPassArrivalSpeed: 3.5,
  /** distância máxima considerada passe curto (m) */
  shortPassMaxDistance: 30,
  /** desvio-padrão do erro de direção (graus) para Passe curto 1 e 100 */
  shortPassAngleSdMax: 8,
  shortPassAngleSdMin: 1,
  /** desvio-padrão do erro relativo de força para Passe curto 1 e 100 */
  shortPassSpeedSdMax: 0.15,
  shortPassSpeedSdMin: 0.03,
  /** Condução de bola: fração da velocidade máxima do portador para atributo 1 e 100 */
  carrySpeedFactorMin: 0.8,
  carrySpeedFactorMax: 0.95,
  /** tempo (s) em que quem passou não pode dominar a própria bola */
  passerIgnoreSeconds: 0.5,
} as const;

const lerp = (a: number, b: number, attr: number) => a + (b - a) * ((attr - 1) / 99);

export function maxControlSpeedOf(p: Player): number {
  return lerp(BALL_PARAMS.maxControlSpeedMin, BALL_PARAMS.maxControlSpeedMax, p.attributes.technical.ballReception);
}

/** Fração da velocidade máxima de quem conduz a bola (Condução de bola, 2.1). PROVISÓRIO. */
export function carrySpeedFactorOf(p: Player): number {
  return lerp(BALL_PARAMS.carrySpeedFactorMin, BALL_PARAMS.carrySpeedFactorMax, p.attributes.technical.ballCarrying);
}

/** Velocidade inicial para a bola percorrer `d` metros e chegar com `vArr` (m/s), com desaceleração constante. */
export function launchSpeedFor(d: number, vArr: number): number {
  return Math.sqrt(vArr * vArr + 2 * BALL_PARAMS.rollingDecel * d);
}

/**
 * Executa um passe curto rasteiro de `fromId` (precisa ser o portador) para `toId` (companheiro).
 * Erro de direção e força dependem de Passe curto (Doc. Mestre 2.1); usa o gerador da partida.
 * Altera `s` (uso interno — a API pública pura está em match.ts).
 */
export function applyShortPass(s: MatchState, fromId: string, toId: string): void {
  if (s.ball.carrierId !== fromId) throw new Error('passe: só o portador da bola pode passar');
  const from = s.players.find((p) => p.playerId === fromId)!;
  const to = s.players.find((p) => p.playerId === toId);
  if (!to || to.side !== from.side || to.playerId === fromId) throw new Error('passe: destinatário deve ser um companheiro');
  const dx = to.pos.x - s.ball.pos.x;
  const dy = to.pos.y - s.ball.pos.y;
  const d = Math.hypot(dx, dy);
  if (d > BALL_PARAMS.shortPassMaxDistance) throw new Error(`passe curto: distância ${d.toFixed(1)} m acima do limite`);
  const passer = s.roster[fromId]!;
  const attr = passer.attributes.technical.shortPassing;
  const rng = createRng(s.rngState);
  const angErr = (nextGaussian(rng) * lerp(BALL_PARAMS.shortPassAngleSdMax, BALL_PARAMS.shortPassAngleSdMin, attr) * Math.PI) / 180;
  const speedErr = 1 + nextGaussian(rng) * lerp(BALL_PARAMS.shortPassSpeedSdMax, BALL_PARAMS.shortPassSpeedSdMin, attr);
  s.rngState = rng.state;
  const ang = Math.atan2(dy, dx) + angErr;
  const v0 = launchSpeedFor(d, BALL_PARAMS.shortPassArrivalSpeed) * speedErr;
  s.ball = {
    pos: { ...s.ball.pos },
    vel: { x: Math.cos(ang) * v0, y: Math.sin(ang) * v0 },
    z: 0,
    intendedReceiverId: toId,
    passerId: fromId,
    passTime: s.timeSeconds,
  };
  s.events.push({ t: s.timeSeconds, type: 'pass', side: from.side, text: `Passe curto: ${passer.name} → ${s.roster[toId]!.name}` });
}

/** Coloca a bola dominada com um jogador (ex.: saída de bola). Altera `s`. */
export function attachBall(s: MatchState, ps: PlayerMatchState): void {
  s.ball = { pos: { ...ps.pos }, vel: { ...ps.vel }, z: 0, carrierId: ps.playerId, carrierSince: s.timeSeconds };
}

/**
 * Avança a bola `dt` segundos. Com portador: acompanha o jogador. Livre: rola
 * desacelerando; ao chegar na linha, para (TODO Fase 9: laterais, tiro de meta, escanteio).
 * Depois tenta a recepção: o jogador elegível mais próximo dentro do raio de
 * domínio, se a bola não estiver rápida demais para o Domínio de bola dele.
 * Devolve o jogador que dominou (ou undefined).
 */
export function advanceBall(s: MatchState, dt: number): PlayerMatchState | undefined {
  const b = s.ball;
  if (b.carrierId) {
    const c = s.players.find((p) => p.playerId === b.carrierId)!;
    const sp = Math.hypot(c.vel.x, c.vel.y);
    const dir: Vec2 = sp > 0.2 ? { x: c.vel.x / sp, y: c.vel.y / sp } : { x: 0, y: 0 };
    // TODO Fase 9: bola conduzida para fora (lateral/linha de fundo); por ora fica no limite do campo
    b.pos = {
      x: Math.max(0, Math.min(PITCH_LENGTH, c.pos.x + dir.x * BALL_PARAMS.carryOffset)),
      y: Math.max(0, Math.min(PITCH_WIDTH, c.pos.y + dir.y * BALL_PARAMS.carryOffset)),
    };
    b.vel = { ...c.vel };
    return undefined;
  }
  const sp = Math.hypot(b.vel.x, b.vel.y);
  if (sp > 0) {
    const nsp = Math.max(0, sp - BALL_PARAMS.rollingDecel * dt);
    const avgSp = (sp + nsp) / 2;
    b.pos = { x: b.pos.x + (b.vel.x / sp) * avgSp * dt, y: b.pos.y + (b.vel.y / sp) * avgSp * dt };
    b.vel = { x: (b.vel.x / sp) * nsp, y: (b.vel.y / sp) * nsp };
    if (b.pos.x <= 0 || b.pos.x >= PITCH_LENGTH || b.pos.y <= 0 || b.pos.y >= PITCH_WIDTH) {
      b.pos = { x: Math.max(0, Math.min(PITCH_LENGTH, b.pos.x)), y: Math.max(0, Math.min(PITCH_WIDTH, b.pos.y)) };
      b.vel = { x: 0, y: 0 };
    }
  }
  const ballSpeed = Math.hypot(b.vel.x, b.vel.y);
  let best: PlayerMatchState | undefined;
  let bestD: number = BALL_PARAMS.controlRadius;
  for (const ps of s.players) {
    if (ps.playerId === b.passerId && s.timeSeconds - (b.passTime ?? -Infinity) < BALL_PARAMS.passerIgnoreSeconds) continue;
    const d = Math.hypot(ps.pos.x - b.pos.x, ps.pos.y - b.pos.y);
    if (d <= bestD && ballSpeed <= maxControlSpeedOf(s.roster[ps.playerId]!)) {
      best = ps;
      bestD = d;
    }
  }
  if (best) {
    const passer = b.intendedReceiverId && b.passerId ? s.players.find((p) => p.playerId === b.passerId) : undefined;
    attachBall(s, best);
    if (passer && s.stats) {
      if (passer.side === best.side) s.stats[passer.side].passesCompleted++;
      else {
        s.stats[passer.side].passesFailed++;
        s.stats[best.side].interceptions++;
      }
    }
    if (passer && passer.side !== best.side) {
      // passe em curso dominado por adversário
      s.events.push({ t: s.timeSeconds, type: 'interception', side: best.side, text: `Interceptação: ${s.roster[best.playerId]!.name}` });
    } else {
      s.events.push({ t: s.timeSeconds, type: 'reception', side: best.side, text: `Domínio: ${s.roster[best.playerId]!.name}` });
    }
  }
  return best;
}
