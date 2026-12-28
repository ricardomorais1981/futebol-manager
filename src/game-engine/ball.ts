/**
 * Fase 6 (início): bola em movimento, portador e a primeira ação — passe curto
 * rasteiro — com recepção/domínio (módulos Physics/Passing do Doc. Mestre 6.2).
 *
 * O Documento Mestre lista as ações (130–132) e os atributos (Passe curto,
 * Domínio de bola) mas não define fórmulas. Tudo em BALL_PARAMS é PROVISÓRIO.
 * Ainda NÃO há decisão automática de quando/para quem passar (IA de decisão):
 * o passe é pedido de fora com `shortPass` (como `setPossession`). TODO.
 */
import { instructionLoadOf, instructionErrorFactor } from './instruction-cost';
import { createRng, nextFloat, nextGaussian } from './rng';
import { PITCH_LENGTH, PITCH_WIDTH, type RestartType, type Side, type MatchState, type Player, type PlayerMatchState, type Vec2 } from './types';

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
  /** 21 (24/12): chance de passe mal batido (erro grande de direção) para Passe curto 1 e 100; PROVISÓRIO */
  shortPassMishitMax: 0.5,
  shortPassMishitMin: 0.03,
  shortPassMishitAngleDeg: 70,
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

/**
 * Resp. 6 do Ricardo (30/11), DEFINIDO: passe curto = rasteiro até ~20 m; passe longo = rasteiro ou
 * meia altura, 20–40 m, no pé; lançamento = pelo alto, acima de ~30 m, no espaço à frente do
 * companheiro. As distâncias abaixo são as definidas; os demais números são PROVISÓRIOS.
 * (Passe longo: só a versão rasteira por enquanto.)
 */
export const PASS_PARAMS = {
  shortMaxDistance: 20,
  longMaxDistance: 40,
  launchMinDistance: 30,
  /** PROVISÓRIO: o documento/resposta não dá o máximo do lançamento */
  launchMaxDistance: 55,
  longArrivalSpeed: 3.5,
  /** lançamento: metros à frente do companheiro (no sentido do ataque) */
  launchLeadMeters: 6,
  /** tempo de voo (s) = base + distância ÷ velocidade */
  flightBaseSeconds: 0.8,
  flightSpeed: 25,
  /** altura máxima (m) = base + k × distância */
  apexBase: 2,
  apexPerMeter: 0.08,
  /** acima desta altura (m) ninguém domina nem desvia a bola */
  controlHeight: 1.8,
  /** velocidade rasteira (m/s) com que a bola segue depois de cair */
  landingSpeed: 3.5,
  /** erro de direção (graus) e de distância (relativo) para o atributo 1 e 100 */
  angleSdMax: 9,
  angleSdMin: 1.5,
  distanceSdMax: 0.15,
  distanceSdMin: 0.03,
} as const;

/** Chuta a bola pelo alto até `target` (com erro conforme `attr`). Altera `s`. */
export function launchBall(s: MatchState, from: PlayerMatchState, target: Vec2, attr: number, receiverId?: string): void {
  const P = PASS_PARAMS;
  const rng = createRng(s.rngState);
  const angErr = (nextGaussian(rng) * lerp(P.angleSdMax, P.angleSdMin, attr) * instructionErrorFactor(instructionLoadOf(s, from.side, from.playerId)) * Math.PI) / 180;
  const distErr = 1 + nextGaussian(rng) * lerp(P.distanceSdMax, P.distanceSdMin, attr);
  s.rngState = rng.state;
  const dx = target.x - s.ball.pos.x;
  const dy = target.y - s.ball.pos.y;
  const ang = Math.atan2(dy, dx) + angErr;
  const d = Math.hypot(dx, dy) * distErr;
  const total = P.flightBaseSeconds + d / P.flightSpeed;
  const to = { x: s.ball.pos.x + Math.cos(ang) * d, y: s.ball.pos.y + Math.sin(ang) * d };
  s.ball = {
    pos: { ...s.ball.pos },
    vel: { x: (to.x - s.ball.pos.x) / total, y: (to.y - s.ball.pos.y) / total },
    z: 0,
    flight: { to, remaining: total, total, apex: P.apexBase + P.apexPerMeter * d },
    ...(receiverId ? { intendedReceiverId: receiverId } : {}),
    passerId: from.playerId,
    passTime: s.timeSeconds,
    lastTouchSide: from.side,
  };
}

/** Ponto visado por um lançamento: à frente do companheiro, dentro do campo. */
export function launchTargetFor(s: MatchState, to: PlayerMatchState): Vec2 {
  const dir = (to.side === 'home') === (s.period === 1) ? 1 : -1;
  return {
    x: Math.max(3, Math.min(PITCH_LENGTH - 3, to.pos.x + dir * PASS_PARAMS.launchLeadMeters)),
    y: Math.max(2, Math.min(PITCH_WIDTH - 2, to.pos.y)),
  };
}

/** Passe longo (rasteiro, no pé; atributo Passe longo) ou lançamento (pelo alto, no espaço; atributo Lançamento). Altera `s`. */
export function applyLongBall(s: MatchState, fromId: string, toId: string, kind: 'long' | 'launch'): void {
  if (s.ball.carrierId !== fromId) throw new Error('passe: só o portador da bola pode passar');
  const from = s.players.find((p) => p.playerId === fromId)!;
  const to = s.players.find((p) => p.playerId === toId);
  if (!to || to.side !== from.side || to.playerId === fromId) throw new Error('passe: destinatário deve ser um companheiro');
  const passer = s.roster[fromId]!;
  if (kind === 'launch') {
    launchBall(s, from, launchTargetFor(s, to), passer.attributes.technical.launching, toId);
    s.events.push({ t: s.timeSeconds, type: 'pass', side: from.side, text: `Lançamento: ${passer.name} → ${s.roster[toId]!.name}` });
    return;
  }
  const dx = to.pos.x - s.ball.pos.x;
  const dy = to.pos.y - s.ball.pos.y;
  const attr = passer.attributes.technical.longPassing;
  const rng = createRng(s.rngState);
  const angErr = (nextGaussian(rng) * lerp(BALL_PARAMS.shortPassAngleSdMax, BALL_PARAMS.shortPassAngleSdMin, attr) * instructionErrorFactor(instructionLoadOf(s, from.side, from.playerId)) * Math.PI) / 180;
  const speedErr = 1 + nextGaussian(rng) * lerp(BALL_PARAMS.shortPassSpeedSdMax, BALL_PARAMS.shortPassSpeedSdMin, attr);
  s.rngState = rng.state;
  const ang = Math.atan2(dy, dx) + angErr;
  const v0 = launchSpeedFor(Math.hypot(dx, dy), PASS_PARAMS.longArrivalSpeed) * speedErr;
  s.ball = {
    pos: { ...s.ball.pos },
    vel: { x: Math.cos(ang) * v0, y: Math.sin(ang) * v0 },
    z: 0,
    intendedReceiverId: toId,
    passerId: fromId,
    passTime: s.timeSeconds,
    lastTouchSide: from.side,
  };
  s.events.push({ t: s.timeSeconds, type: 'pass', side: from.side, text: `Passe longo: ${passer.name} → ${s.roster[toId]!.name}` });
}

/** Fase 9: medidas oficiais dos reinícios (m). Metade da largura do gol = 3,66 m. */
export const RESTART_PARAMS = {
  /** distância do tiro de meta à linha de fundo (borda da pequena área) */
  goalKickDistance: 5.5,
  /** resp. do Ricardo 04/12 (PROVISÓRIO): fração das defesas do goleiro em que a bola sai pela linha de fundo → escanteio */
  cornerAfterSave: 0.2,
  /** resp. do Ricardo 04/12 (PROVISÓRIO): fração dos bloqueios/cortes de defensor em que a bola sai pela linha de fundo → escanteio */
  cornerAfterBlock: 0.3,
  /**
   * Outras origens de escanteio (pedido do Ricardo, 04/12; todas PROVISÓRIAS — valores plausíveis, não forçados):
   * passe/cruzamento/lançamento em direção ao próprio fundo que passa perto de um defensor (dentro de
   * `passDeflectRadius`, nos `passDeflectZone` m finais) é desviado/cortado com essa chance e sai pela linha de fundo.
   */
  cornerPassDeflect: 0.2,
  passDeflectRadius: 3.5,
  passDeflectZone: 45,
  /** passe interceptado por defensor na própria zona de defesa (`interceptionZone` m): domínio ruim → bola sai pelo fundo. */
  cornerAfterInterception: 0.08,
  interceptionZone: 40,
  /** parte dos chutes PARA FORA é desviada por um defensor antes de sair pela linha de fundo → escanteio. */
  cornerWideDeflect: 0.2,
} as const;

/** Origem de um escanteio (campo opcional `origin` no evento `corner`, só para análise/testes). */
export type CornerOrigin = 'save' | 'block' | 'passDeflect' | 'interception' | 'wideDeflect' | 'loose';

/** Lado que defende o gol em x = 0 ou x = PITCH_LENGTH no período dado (quem ataca +x é a casa no 1º tempo). */
function defenderOfEnd(end: 0 | typeof PITCH_LENGTH, period: 1 | 2): Side {
  const homeAttacksPositive = period === 1;
  // gol em x = PITCH_LENGTH é defendido por quem NÃO ataca +x
  const positiveDefender: Side = homeAttacksPositive ? 'away' : 'home';
  return end === PITCH_LENGTH ? positiveDefender : positiveDefender === 'home' ? 'away' : 'home';
}

/**
 * Fase 9: a bola saiu de jogo por `exit` (ponto no limite, já recortado). `lastSide` tocou por último.
 * - linha lateral → lateral para o adversário de `lastSide`;
 * - linha de fundo: se o último toque foi do defensor → escanteio do atacante; senão → tiro de meta do defensor.
 * Tiro de meta: o goleiro pega a bola na pequena área (instantâneo, PROVISÓRIO). Lateral/escanteio: a bola
 * fica parada no ponto (`ball.restart`) e o jogador de linha mais próximo do time vai cobrar. Altera `s`.
 */
export function ballOutOfPlay(s: MatchState, exit: Vec2, lastSide: Side, origin: CornerOrigin = 'loose'): RestartType {
  const other: Side = lastSide === 'home' ? 'away' : 'home';
  const rawX = exit.x;
  const rawY = exit.y;
  const onEndLine = rawX <= 0 || rawX >= PITCH_LENGTH;
  if (!onEndLine) {
    const y = rawY <= 0 ? 0 : PITCH_WIDTH;
    const pos = { x: Math.max(0, Math.min(PITCH_LENGTH, rawX)), y };
    s.ball = { pos, vel: { x: 0, y: 0 }, z: 0, restart: { type: 'throwIn', side: other }, lastTouchSide: lastSide };
    s.events.push({ t: s.timeSeconds, type: 'throwIn', side: other, text: `Lateral: ${other === 'home' ? 'casa' : 'visitante'}` });
    return 'throwIn';
  }
  const end: 0 | typeof PITCH_LENGTH = rawX <= 0 ? 0 : PITCH_LENGTH;
  const defender = defenderOfEnd(end, s.period);
  const attacker: Side = defender === 'home' ? 'away' : 'home';
  if (lastSide === defender) {
    const pos = { x: end, y: rawY < PITCH_WIDTH / 2 ? 0 : PITCH_WIDTH };
    s.ball = { pos, vel: { x: 0, y: 0 }, z: 0, restart: { type: 'corner', side: attacker }, lastTouchSide: lastSide };
    if (s.stats) s.stats[attacker].corners++;
    s.events.push({ t: s.timeSeconds, type: 'corner', side: attacker, text: `Escanteio: ${attacker === 'home' ? 'casa' : 'visitante'}`, origin });
    return 'corner';
  }
  // tiro de meta: o goleiro do defensor repõe a bola
  const gk = s.players.find((p) => p.side === defender && p.isGoalkeeper)!;
  const spotX = end === 0 ? RESTART_PARAMS.goalKickDistance : PITCH_LENGTH - RESTART_PARAMS.goalKickDistance;
  gk.pos = { x: spotX, y: PITCH_WIDTH / 2 };
  gk.vel = { x: 0, y: 0 };
  attachBall(s, gk);
  s.events.push({ t: s.timeSeconds, type: 'goalKick', side: defender, text: `Tiro de meta: ${s.roster[gk.playerId]!.name}` });
  return 'goalKick';
}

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
  const angErr = (nextGaussian(rng) * lerp(BALL_PARAMS.shortPassAngleSdMax, BALL_PARAMS.shortPassAngleSdMin, attr) * instructionErrorFactor(instructionLoadOf(s, from.side, from.playerId)) * Math.PI) / 180;
  const speedErr = 1 + nextGaussian(rng) * lerp(BALL_PARAMS.shortPassSpeedSdMax, BALL_PARAMS.shortPassSpeedSdMin, attr);
  s.rngState = rng.state;
  const mishit = nextFloat(rng) < lerp(BALL_PARAMS.shortPassMishitMax, BALL_PARAMS.shortPassMishitMin, attr);
  const mishitErr = mishit ? ((nextFloat(rng) < 0.5 ? -1 : 1) * (0.45 + 0.55 * nextFloat(rng)) * BALL_PARAMS.shortPassMishitAngleDeg * Math.PI) / 180 : 0;
  s.rngState = rng.state;
  const ang = Math.atan2(dy, dx) + angErr + mishitErr;
  const v0 = launchSpeedFor(d, BALL_PARAMS.shortPassArrivalSpeed) * speedErr;
  s.ball = {
    pos: { ...s.ball.pos },
    vel: { x: Math.cos(ang) * v0, y: Math.sin(ang) * v0 },
    z: 0,
    // passe mal batido: o companheiro não "lê" a intenção — a bola vira disputa (21, 24/12)
    ...(mishit ? {} : { intendedReceiverId: toId }),
    passerId: fromId,
    passTime: s.timeSeconds,
    lastTouchSide: from.side,
  };
  s.events.push({ t: s.timeSeconds, type: 'pass', side: from.side, text: `Passe curto: ${passer.name} → ${s.roster[toId]!.name}` });
}

/** Coloca a bola dominada com um jogador (ex.: saída de bola). Altera `s`. */
export function attachBall(s: MatchState, ps: PlayerMatchState): void {
  s.ball = { pos: { ...ps.pos }, vel: { ...ps.vel }, z: 0, carrierId: ps.playerId, carrierSince: s.timeSeconds, carrierFrom: { ...ps.pos }, lastTouchSide: ps.side };
}

/** Linha de fundo (x) que o time `side` defende no período atual. */
function ownEndOf(s: MatchState, side: Side): 0 | typeof PITCH_LENGTH {
  return (side === 'home') === (s.period === 1) ? 0 : PITCH_LENGTH;
}

/**
 * Origem 1 (cruzamento/passe longo/lançamento cortado ou desviado): quando um passe em curso passa perto de um
 * defensor na sua zona final (`passDeflectZone` m da própria linha de fundo), ele o desvia com `cornerPassDeflect`: a bola segue
 * para a linha de fundo do defensor (último toque dele). Sorteio único por passe. Altera `s`; devolve true se desviou.
 */
function tryPassDeflection(s: MatchState): boolean {
  const b = s.ball;
  const passer = s.players.find((p) => p.playerId === b.passerId);
  if (!passer) return false;
  const sp = Math.hypot(b.vel.x, b.vel.y);
  if (sp < 1) return false;
  let near: PlayerMatchState | undefined;
  let nearD: number = RESTART_PARAMS.passDeflectRadius;
  for (const q of s.players) {
    if (q.side === passer.side || q.isGoalkeeper) continue;
    const end = ownEndOf(s, q.side);
    if (Math.abs(q.pos.x - end) > RESTART_PARAMS.passDeflectZone) continue;
    const d = Math.hypot(q.pos.x - b.pos.x, q.pos.y - b.pos.y);
    if (d < nearD) { near = q; nearD = d; }
  }
  if (!near) return false;
  b.deflectChecked = true;
  const rng = createRng(s.rngState);
  const draw = nextFloat(rng);
  const lateral = nextFloat(rng);
  s.rngState = rng.state;
  if (draw >= RESTART_PARAMS.cornerPassDeflect) return false;
  const end = ownEndOf(s, near.side);
  const tx = end;
  const ty = Math.max(0, Math.min(PITCH_WIDTH, near.pos.y + (lateral - 0.5) * 30));
  const dx = tx - b.pos.x;
  const dy = ty - b.pos.y;
  const dist = Math.hypot(dx, dy) || 1;
  const v = Math.max(sp * 0.85, launchSpeedFor(dist, 3.5));
  if (s.stats) s.stats[passer.side].passesFailed++;
  s.ball = { pos: { ...b.pos }, vel: { x: (dx / dist) * v, y: (dy / dist) * v }, z: 0, passerId: near.playerId, passTime: s.timeSeconds, lastTouchSide: near.side, deflectChecked: true, cornerOrigin: 'passDeflect' };
  return true;
}

/** Passe que sai de campo conta como passe errado (chutão e desvio não têm destinatário e ficam de fora). */
function countPassOut(s: MatchState) {
  if (!s.stats || !s.ball.intendedReceiverId) return;
  const passer = s.players.find((p) => p.playerId === s.ball.passerId);
  if (passer) s.stats[passer.side].passesFailed++;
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
    const rawX = c.pos.x + dir.x * BALL_PARAMS.carryOffset;
    const rawY = c.pos.y + dir.y * BALL_PARAMS.carryOffset;
    // Fase 9: bola conduzida para fora do campo → reinício (lateral / escanteio / tiro de meta)
    if (s.autoPlay && (rawX < 0 || rawX > PITCH_LENGTH || rawY < 0 || rawY > PITCH_WIDTH)) {
      ballOutOfPlay(s, { x: rawX, y: rawY }, c.side);
      return s.ball.carrierId ? s.players.find((p) => p.playerId === s.ball.carrierId) : undefined;
    }
    b.pos = { x: Math.max(0, Math.min(PITCH_LENGTH, rawX)), y: Math.max(0, Math.min(PITCH_WIDTH, rawY)) };
    b.vel = { ...c.vel };
    return undefined;
  }
  const sp = Math.hypot(b.vel.x, b.vel.y);
  if (b.flight) {
    // bola no ar: velocidade horizontal constante, altura em parábola
    const f = b.flight;
    const h = Math.min(dt, f.remaining);
    b.pos = { x: b.pos.x + b.vel.x * h, y: b.pos.y + b.vel.y * h };
    f.remaining -= h;
    const u = 1 - f.remaining / f.total;
    b.z = Math.max(0, 4 * f.apex * u * (1 - u));
    if (f.remaining <= 1e-9) {
      const k = sp > 0 ? PASS_PARAMS.landingSpeed / sp : 0;
      b.vel = { x: b.vel.x * k, y: b.vel.y * k };
      b.z = 0;
      delete b.flight;
      if (b.cross) b.cross.arrived = true;
    }
    const out = b.pos.x <= 0 || b.pos.x >= PITCH_LENGTH || b.pos.y <= 0 || b.pos.y >= PITCH_WIDTH;
    if (out && s.autoPlay) {
      const last = b.lastTouchSide ?? 'home';
      countPassOut(s);
      ballOutOfPlay(s, { x: b.pos.x, y: b.pos.y }, last, b.cornerOrigin ?? 'loose');
      return s.ball.carrierId ? s.players.find((p) => p.playerId === s.ball.carrierId) : undefined;
    }
    if (out) {
      b.pos = { x: Math.max(0, Math.min(PITCH_LENGTH, b.pos.x)), y: Math.max(0, Math.min(PITCH_WIDTH, b.pos.y)) };
      b.vel = { x: 0, y: 0 };
      b.z = 0;
      delete b.flight;
    }
    if (b.cross?.arrived) return undefined; // 28/12: chegada do cruzamento = duelo aéreo (match.ts), ninguém domina antes
    if (b.z > PASS_PARAMS.controlHeight) return undefined; // alta demais para dominar/desviar
  } else if (sp > 0) {
    const nsp = Math.max(0, sp - BALL_PARAMS.rollingDecel * dt);
    const avgSp = (sp + nsp) / 2;
    b.pos = { x: b.pos.x + (b.vel.x / sp) * avgSp * dt, y: b.pos.y + (b.vel.y / sp) * avgSp * dt };
    b.vel = { x: (b.vel.x / sp) * nsp, y: (b.vel.y / sp) * nsp };
    if (s.autoPlay && (b.pos.x <= 0 || b.pos.x >= PITCH_LENGTH || b.pos.y <= 0 || b.pos.y >= PITCH_WIDTH)) {
      // Fase 9: bola livre saiu de jogo. Último toque = quem passou/rebateu por último (lastTouchSide).
      const last = b.lastTouchSide ?? (b.passerId ? s.players.find((p) => p.playerId === b.passerId)?.side : undefined) ?? 'home';
      const exitPt = { x: b.pos.x, y: b.pos.y };
      countPassOut(s);
      ballOutOfPlay(s, exitPt, last, b.cornerOrigin ?? 'loose');
      return s.ball.carrierId ? s.players.find((p) => p.playerId === s.ball.carrierId) : undefined;
    }
    if (b.pos.x <= 0 || b.pos.x >= PITCH_LENGTH || b.pos.y <= 0 || b.pos.y >= PITCH_WIDTH) {
      // sem autoPlay (testes/compatibilidade): a bola para no limite do campo, sem reinício
      b.pos = { x: Math.max(0, Math.min(PITCH_LENGTH, b.pos.x)), y: Math.max(0, Math.min(PITCH_WIDTH, b.pos.y)) };
      b.vel = { x: 0, y: 0 };
    }
  }
  if (s.autoPlay && b.intendedReceiverId && b.passerId && !b.deflectChecked && !b.flight) {
    const deflected = tryPassDeflection(s);
    if (deflected) return undefined;
  }
  const ballSpeed = Math.hypot(b.vel.x, b.vel.y);
  let best: PlayerMatchState | undefined;
  let bestD: number = BALL_PARAMS.controlRadius;
  for (const ps of s.players) {
    if (ps.playerId === b.passerId && s.timeSeconds - (b.passTime ?? -Infinity) < BALL_PARAMS.passerIgnoreSeconds) continue;
    if (b.restart && ps.side !== b.restart.side) continue;
    if (b.freeKick && (ps.side !== b.freeKick.side || s.timeSeconds < (b.freeKick.readyAt ?? -Infinity))) continue; // readyAt: bola parada ~3 s; // tiro livre (Fase 9) // bola parada: só o time que cobra domina
    const d = Math.hypot(ps.pos.x - b.pos.x, ps.pos.y - b.pos.y);
    if (d <= bestD && ballSpeed <= maxControlSpeedOf(s.roster[ps.playerId]!)) {
      best = ps;
      bestD = d;
    }
  }
  if (best) {
    const passer = b.intendedReceiverId && b.passerId ? s.players.find((p) => p.playerId === b.passerId) : undefined;
    if (s.autoPlay && passer && passer.side !== best.side) {
      // origem 2: passe cortado na própria zona de defesa, domínio ruim → bola sai pela linha de fundo (escanteio)
      const ownEnd = ownEndOf(s, best.side);
      if (Math.abs(best.pos.x - ownEnd) < RESTART_PARAMS.interceptionZone) {
        const rng = createRng(s.rngState);
        const draw = nextFloat(rng);
        s.rngState = rng.state;
        if (draw < RESTART_PARAMS.cornerAfterInterception) {
          if (s.stats) {
            s.stats[passer.side].passesFailed++;
            s.stats[best.side].interceptions++;
          }
          s.events.push({ t: s.timeSeconds, type: 'interception', side: best.side, text: `Interceptação: ${s.roster[best.playerId]!.name} (bola pela linha de fundo)` });
          ballOutOfPlay(s, { x: ownEnd + (ownEnd === 0 ? -0.3 : 0.3), y: best.pos.y }, best.side, 'interception');
          return undefined;
        }
      }
    }
    const takingRestart = !!b.restart || !!b.freeKick;
    attachBall(s, best);
    if (takingRestart) {
      // Cobrador para sobre a bola: sem isso o embalo levava a bola para fora de novo (no canto, lateral e
      // escanteio se alternavam por minutos sem ninguém conseguir jogar).
      best.vel = { x: 0, y: 0 };
      best.target = { ...best.pos };
      s.ball.vel = { x: 0, y: 0 };
    }
    // quem passou e recuperou a própria bola não conta como passe certo nem errado
    if (passer && s.stats && passer.playerId !== best.playerId) {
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
