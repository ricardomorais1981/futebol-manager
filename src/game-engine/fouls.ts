/**
 * Fase 9 (24/12/2026): faltas, cartões e pênaltis. Todos os parâmetros são PROVISÓRIOS
 * (Ricardo definiu só a meta: ~25 faltas e ~4 amarelos por jogo, falta na área = pênalti,
 * 2 amarelos = expulsão; "desarme que falha pode virar falta, mais chance com Intensidade").
 */
import { attachBall } from './ball';
import { createRng, nextFloat } from './rng';
import { PITCH_LENGTH, PITCH_WIDTH, type CardReason, type MatchState, type PlayerMatchState, type Side, type Vec2 } from './types';

export const FOUL_PARAMS = {
  /** 28/12 (Ricardo): tiro livre com a bola parada ~3 s, barreira visível, antes de cobrar */
  freeKickWaitSeconds: 3,
  /** chance de um desarme que falhou virar falta (atributos neutros, Intensidade 5) */
  baseChance: 0.05,
  /** dentro da própria grande área o defensor tem muito mais cuidado: multiplica a chance (PROVISÓRIO; sem isso saíam ~20 pênaltis por jogo) */
  boxCaution: 0.06,
  /** 25/12 (Ricardo): defensor também cauteloso perto da área (falta ali gera chance de gol): faixa (m) além da área e multiplicador */
  nearBoxMargin: 10,
  nearBoxCaution: 0.4,
  /** por nível de Intensidade da pressão acima de 5 (±): multiplica a chance */
  perPressLevel: 0.08,
  /** Agressividade competitiva (1–100) desloca a chance em ±aggressionSpan (em fração) em torno de 50 */
  aggressionSpan: 0.4,
  /** parte das faltas (descuidadas/imprudentes) que gera cartão amarelo; o restante dos ~4 amarelos vem de ataque promissor e DOGSO na área */
  yellowShare: 0.14,
  /** 25/12 — Regra 12 (IFAB/CBF): jogo brusco grave = vermelho direto. A fonte não dá frequência; calibrado p/ ~0,1 vermelho direto por jogo (somado ao DOGSO) */
  seriousFoulShare: 0.004,
  /** DOGSO (anulação de chance clara de gol) — os 4 critérios da Regra 12; os limiares numéricos são PROVISÓRIOS (a Regra não dá números) */
  dogsoMaxDistance: 32, // (1) distância do local da falta até o centro do gol (m)
  dogsoMinForwardSpeed: 2, // (2) direção geral da jogada: componente da velocidade do atacante rumo ao gol (m/s)
  dogsoCoverReach: 25, // (4) defensor (fora o goleiro e o infrator) à frente do atacante, a até X m dele...
  dogsoCoverWidth: 14, // ... e a até Y m de largura, conta como cobertura (então não é chance clara)
  /** na área (pênalti): sem possibilidade de jogar a bola (agarrar/puxar/empurrar) = vermelho; tentando jogar a bola = amarelo. Parte das faltas desse tipo (PROVISÓRIO) */
  holdingShareInBox: 0.2,
  /** ataque promissor interrompido por falta (fora da área) = amarelo: o atacante com a bola, rumo ao gol, a até X m do gol adverso, a ≥ Y m/s */
  promisingAttackDistance: 40,
  promisingAttackMinSpeed: 4,
  /** barreira (Regra 13): faltas diretas a até X m do gol (fora da área) ganham barreira; 9,15 m; atacantes a ≥ 1 m da barreira */
  wallMaxDistance: 33,
  wallDistance: 9.15,
  wallAttackerGap: 1,
  wallSpacing: 0.7,
  /** profundidade (m) e largura (m) da grande área */
  boxDepth: 16.5,
  boxHalfWidth: 20.16,
  /** distância da marca do pênalti (m) */
  penaltySpotDistance: 11,
  /** pênalti: chance de gol base (xG real ≈ 0,76–0,79) e efeito por ponto do atributo Pênaltis (acima/abaixo de 50) */
  penaltyGoalChance: 0.77,
  penaltyPerPoint: 0.0026, // 25/12: cobrador com Pênaltis 100 => ~90% (resposta do Ricardo)
  /** pênalti defendido × para fora, entre os que não são gol (fração defendida) */
  penaltySavedShare: 0.65,
} as const;

/** Chance de um desarme falho virar falta. `pressDelta` = Intensidade da pressão do time (nível − 5). */
export function foulChance(aggression: number, pressDelta: number, inOwnBox = false, nearOwnBox = false): number {
  const a = 1 + FOUL_PARAMS.aggressionSpan * ((aggression - 50) / 50);
  const p = Math.max(0.2, 1 + FOUL_PARAMS.perPressLevel * pressDelta);
  return Math.max(0, Math.min(0.9, FOUL_PARAMS.baseChance * a * p * (inOwnBox ? FOUL_PARAMS.boxCaution : nearOwnBox ? FOUL_PARAMS.nearBoxCaution : 1)));
}

/** true se o ponto está na grande área defendida por quem ataca para o lado `dir`. */
export function inDefendedBox(pos: { x: number; y: number }, attackDir: 1 | -1): boolean {
  const endX = attackDir > 0 ? PITCH_LENGTH : 0;
  return Math.abs(pos.x - endX) <= FOUL_PARAMS.boxDepth && Math.abs(pos.y - PITCH_WIDTH / 2) <= FOUL_PARAMS.boxHalfWidth;
}

/** true se o ponto está na faixa logo à frente da grande área defendida (fora dela). */
export function nearDefendedBox(pos: { x: number; y: number }, attackDir: 1 | -1): boolean {
  if (inDefendedBox(pos, attackDir)) return false;
  const endX = attackDir > 0 ? PITCH_LENGTH : 0;
  return Math.abs(pos.x - endX) <= FOUL_PARAMS.boxDepth + FOUL_PARAMS.nearBoxMargin && Math.abs(pos.y - PITCH_WIDTH / 2) <= FOUL_PARAMS.boxHalfWidth + FOUL_PARAMS.nearBoxMargin;
}

function nameOf(s: MatchState, id: string): string {
  return s.roster[id]?.name ?? id;
}

/** Adiciona 30 s (escalados) ao acréscimo do período atual (gol, substituição). Altera `s`. */
export function addStoppage(s: MatchState): void {
  const inc = 30 * (s.halfLengthSeconds / 2700);
  s.addedExtraSeconds = (s.addedExtraSeconds ?? 0) + inc;
  if (s.addedSeconds !== undefined) s.addedSeconds += inc;
}

/** Tamanho da barreira pela distância ao gol (a Regra 13 só fala em "3 ou mais"; 3–5 é PROVISÓRIO). */
export function wallSizeFor(distanceToGoal: number): number {
  return distanceToGoal <= 20 ? 5 : distanceToGoal <= 27 ? 4 : 3;
}

/** Classificação disciplinar da falta (Regra 12): ver docs/REGRAS-ARBITRAGEM-CBF.md. */
export interface FoulContext {
  /** o atacante conduzia a bola */
  victimHadBall: boolean;
  /** direção em que o time da vítima ataca */
  dir: 1 | -1;
  inBox: boolean;
  /** distância (m) do local da falta ao centro do gol adversário */
  goalDistance: number;
  /** componente da velocidade da vítima rumo ao gol (m/s) */
  forwardSpeed: number;
  /** defensores de linha (≠ infrator) à frente da vítima que ainda cobrem a jogada */
  coveringDefenders: number;
}

export function foulContext(s: MatchState, victim: PlayerMatchState, foulBy: PlayerMatchState, spot: Vec2, dir: 1 | -1): FoulContext {
  const goalX = dir > 0 ? PITCH_LENGTH : 0;
  const covering = s.players.filter(
    (p) =>
      p.side === foulBy.side &&
      !p.isGoalkeeper &&
      p.playerId !== foulBy.playerId &&
      (p.pos.x - victim.pos.x) * dir > 0 &&
      (p.pos.x - victim.pos.x) * dir <= FOUL_PARAMS.dogsoCoverReach &&
      Math.abs(p.pos.y - victim.pos.y) <= FOUL_PARAMS.dogsoCoverWidth,
  ).length;
  return {
    victimHadBall: s.ball.carrierId === victim.playerId,
    dir,
    inBox: inDefendedBox(spot, dir),
    goalDistance: Math.hypot(goalX - spot.x, PITCH_WIDTH / 2 - spot.y),
    forwardSpeed: victim.vel.x * dir,
    coveringDefenders: covering,
  };
}

/** DOGSO: distância ao gol, direção da jogada, chance de manter/ganhar a bola e nº/posição dos defensores (Regra 12). */
export function isDogso(c: FoulContext): boolean {
  return c.victimHadBall && c.goalDistance <= FOUL_PARAMS.dogsoMaxDistance && c.forwardSpeed >= FOUL_PARAMS.dogsoMinForwardSpeed && c.coveringDefenders === 0;
}

/** Ataque promissor interrompido (não chega a DOGSO): amarelo, só fora da área. */
export function isPromisingAttack(c: FoulContext): boolean {
  return !c.inBox && c.victimHadBall && c.goalDistance <= FOUL_PARAMS.promisingAttackDistance && c.forwardSpeed >= FOUL_PARAMS.promisingAttackMinSpeed;
}

/**
 * Decisão disciplinar. `drawA` decide jogo brusco grave; `drawB` o amarelo "comum" (imprudente); `drawC` se a falta de
 * DOGSO na área foi agarrando/puxando (sem possibilidade de jogar a bola → vermelho) ou tentando a bola (→ amarelo).
 */
export function disciplineFor(c: FoulContext, drawA: number, drawB: number, drawC: number): { card: 'yellow' | 'red' | null; reason?: CardReason } {
  if (drawA < FOUL_PARAMS.seriousFoulShare) return { card: 'red', reason: 'seriousFoulPlay' };
  if (isDogso(c)) {
    if (!c.inBox) return { card: 'red', reason: 'dogso' };
    return drawC < FOUL_PARAMS.holdingShareInBox ? { card: 'red', reason: 'dogsoHolding' } : { card: 'yellow', reason: 'dogsoAttempt' };
  }
  if (isPromisingAttack(c)) return { card: 'yellow', reason: 'promisingAttack' };
  if (drawB < FOUL_PARAMS.yellowShare) return { card: 'yellow', reason: 'reckless' };
  return { card: null };
}

/** Posições da barreira: sobre a linha bola→centro do gol, a 9,15 m da bola, lado a lado. */
export function wallSlots(ball: Vec2, goal: Vec2, n: number): Vec2[] {
  const dx = goal.x - ball.x, dy = goal.y - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d, uy = dy / d;
  const r = FOUL_PARAMS.wallDistance + 0.1;
  const cx = ball.x + ux * r, cy = ball.y + uy * r;
  return Array.from({ length: n }, (_, i) => ({ x: cx - uy * (i - (n - 1) / 2) * FOUL_PARAMS.wallSpacing, y: cy + ux * (i - (n - 1) / 2) * FOUL_PARAMS.wallSpacing }));
}

/** Alvos (por jogador) da barreira enquanto há `ball.freeKick.wall`. Vazio se não há barreira. */
export function freeKickWallTargets(s: MatchState): Map<string, Vec2> {
  const res = new Map<string, Vec2>();
  const fk = s.ball.freeKick;
  if (!fk?.wall?.length) return res;
  const attackerDir: 1 | -1 = (fk.side === 'home') === (s.period === 1) ? 1 : -1;
  const slots = wallSlots(s.ball.pos, { x: attackerDir > 0 ? PITCH_LENGTH : 0, y: PITCH_WIDTH / 2 }, fk.wall.length);
  // cada jogador da barreira vai ao espaço livre mais próximo (ordem por y para não se cruzarem)
  const ids = fk.wall.filter((id) => s.players.some((p) => p.playerId === id));
  const sorted = ids.map((id) => s.players.find((p) => p.playerId === id)!).sort((a, b) => a.pos.y - b.pos.y);
  const slotsSorted = [...slots].sort((a, b) => a.y - b.y);
  sorted.forEach((p, i) => res.set(p.playerId, slotsSorted[Math.min(i, slotsSorted.length - 1)]!));
  return res;
}

/**
 * Regra 13: enquanto a bola do tiro livre não está em jogo, adversários (menos o goleiro) ficam a ≥ 9,15 m
 * e, havendo barreira, os atacantes a ≥ 1 m dela. Move (empurra) quem estiver dentro. Altera `s`.
 */
export function enforceFreeKickDistances(s: MatchState): void {
  const fk = s.ball.freeKick;
  if (!fk) return;
  const b = s.ball.pos;
  const wallPlayers = (fk.wall ?? []).map((id) => s.players.find((p) => p.playerId === id)).filter((p): p is PlayerMatchState => !!p);
  for (const p of s.players) {
    if (p.isGoalkeeper) continue;
    if (p.side !== fk.side) {
      const d = Math.hypot(p.pos.x - b.x, p.pos.y - b.y);
      if (d < FOUL_PARAMS.wallDistance) {
        const ux = d > 0.01 ? (p.pos.x - b.x) / d : 0, uy = d > 0.01 ? (p.pos.y - b.y) / d : 1;
        p.pos = { x: b.x + ux * FOUL_PARAMS.wallDistance, y: b.y + uy * FOUL_PARAMS.wallDistance };
      }
    } else if (wallPlayers.length) {
      for (const w of wallPlayers) {
        const d = Math.hypot(p.pos.x - w.pos.x, p.pos.y - w.pos.y);
        if (d < FOUL_PARAMS.wallAttackerGap) {
          const ux = d > 0.01 ? (p.pos.x - w.pos.x) / d : 0, uy = d > 0.01 ? (p.pos.y - w.pos.y) / d : 1;
          p.pos = { x: w.pos.x + ux * FOUL_PARAMS.wallAttackerGap, y: w.pos.y + uy * FOUL_PARAMS.wallAttackerGap };
        }
      }
    }
  }
}

function sendOff(s: MatchState, p: PlayerMatchState): void {
  s.players = s.players.filter((q) => q.playerId !== p.playerId);
  s.sentOff = [...(s.sentOff ?? []), p.playerId];
  const b = s.ball;
  if (b.presserId === p.playerId) b.presserId = undefined;
  if (b.presserIds) {
    b.presserIds = b.presserIds.filter((id) => id !== p.playerId);
    if (!b.presserIds.length) b.presserIds = undefined;
  }
}

/**
 * Resolve uma falta cometida por `foulBy` sobre `victim` (o portador). Altera `s`: estatística, evento,
 * cartão (2º amarelo = vermelho, o jogador sai), e a bola parada: tiro livre (`ball.freeKick`) ou,
 * se dentro da área de quem cometeu, pênalti cobrado na hora (PROVISÓRIO; gol → `s.kickoffPending`).
 * 25/12: disciplina pela Regra 12 (`disciplineFor`: jogo brusco grave, DOGSO, ataque promissor, imprudente) e barreira
 * a 9,15 m (Regra 13) em falta perto do gol. TODO: vantagem, conduta violenta, outras advertências.
 */
const YELLOW_TEXT: Partial<Record<CardReason, string>> = { reckless: ' (jogo imprudente)', promisingAttack: ' (interromper ataque promissor)', dogsoAttempt: ' (falta na área tentando jogar a bola, anulando chance clara)' };
const RED_TEXT: Record<CardReason, string> = { secondYellow: '2º amarelo', seriousFoulPlay: 'jogo brusco grave', dogso: 'anular chance clara de gol', dogsoHolding: 'anular chance clara de gol na área, sem tentar jogar a bola', reckless: '', promisingAttack: '', dogsoAttempt: '' };

export function resolveFoul(s: MatchState, victim: PlayerMatchState, foulBy: PlayerMatchState): void {
  const rng = createRng(s.rngState);
  const cardDraw = nextFloat(rng);
  const penDraw = nextFloat(rng);
  const penKind = nextFloat(rng);
  const cardDraw2 = nextFloat(rng);
  const holdDraw = nextFloat(rng);
  s.rngState = rng.state;
  const st = s.stats?.[foulBy.side];
  if (st) st.fouls++;
  const spot = { x: Math.max(0, Math.min(PITCH_LENGTH, victim.pos.x)), y: Math.max(0, Math.min(PITCH_WIDTH, victim.pos.y)) };
  const dir: 1 | -1 = (victim.side === 'home') === (s.period === 1) ? 1 : -1;
  s.events.push({ t: s.timeSeconds, type: 'foul', side: foulBy.side, text: `Falta: ${nameOf(s, foulBy.playerId)} em ${nameOf(s, victim.playerId)}` });
  const ctx = foulContext(s, victim, foulBy, spot, dir);
  const verdict = disciplineFor(ctx, cardDraw, cardDraw2, holdDraw);
  const who = nameOf(s, foulBy.playerId);
  if (verdict.card) {
    s.cards = { ...(s.cards ?? {}) };
    const c = { ...(s.cards[foulBy.playerId] ?? { yellow: 0, red: false }) };
    if (verdict.card === 'yellow') {
      c.yellow++;
      if (st) st.yellowCards++;
      s.events.push({ t: s.timeSeconds, type: 'yellowCard', side: foulBy.side, text: `Cartão amarelo: ${who}${YELLOW_TEXT[verdict.reason!] ?? ''}`, reason: verdict.reason });
    }
    if (verdict.card === 'red' || c.yellow >= 2) {
      const second = verdict.card === 'yellow';
      c.red = true;
      if (st) st.redCards++;
      const reason: CardReason = second ? 'secondYellow' : verdict.reason!;
      s.events.push({ t: s.timeSeconds, type: 'redCard', side: foulBy.side, text: `Expulsão (${RED_TEXT[reason]}): ${who}`, reason });
      sendOff(s, foulBy);
    }
    s.cards[foulBy.playerId] = c;
  }
  if (!ctx.inBox) {
    s.ball = { pos: spot, vel: { x: 0, y: 0 }, z: 0, freeKick: { side: victim.side, readyAt: s.timeSeconds + FOUL_PARAMS.freeKickWaitSeconds }, lastTouchSide: victim.side };
    // Regra 13: barreira em falta direta perto do gol (os defensores mais próximos da linha bola→gol)
    if (ctx.goalDistance <= FOUL_PARAMS.wallMaxDistance) {
      const n = wallSizeFor(ctx.goalDistance);
      const slots = wallSlots(spot, { x: dir > 0 ? PITCH_LENGTH : 0, y: PITCH_WIDTH / 2 }, n);
      const mid = slots[Math.floor(n / 2)]!;
      const wall = s.players
        .filter((p) => p.side !== victim.side && !p.isGoalkeeper)
        .sort((a, b) => Math.hypot(a.pos.x - mid.x, a.pos.y - mid.y) - Math.hypot(b.pos.x - mid.x, b.pos.y - mid.y))
        .slice(0, n)
        .map((p) => p.playerId);
      if (wall.length >= 3) s.ball.freeKick = { side: victim.side, wall, readyAt: s.timeSeconds + FOUL_PARAMS.freeKickWaitSeconds };
    }
    enforceFreeKickDistances(s);
    return;
  }
  // pênalti: cobrador = melhor Pênaltis do time (jogador de linha); resolvido na hora
  const takers = s.players.filter((p) => p.side === victim.side && !p.isGoalkeeper);
  const taker = takers.reduce((a, b) => (s.roster[b.playerId]!.attributes.technical.penalties > s.roster[a.playerId]!.attributes.technical.penalties ? b : a));
  const gk = s.players.find((p) => p.side !== victim.side && p.isGoalkeeper);
  const pen = s.roster[taker.playerId]!.attributes.technical.penalties;
  const pGoal = Math.max(0.5, Math.min(0.92, FOUL_PARAMS.penaltyGoalChance + FOUL_PARAMS.penaltyPerPoint * (pen - 50)));
  const goal = penDraw < pGoal;
  const rest = (penDraw - pGoal) / (1 - pGoal); // 0–1 reaproveitado
  void penKind;
  const saved = !goal && rest < FOUL_PARAMS.penaltySavedShare;
  const shooter = nameOf(s, taker.playerId);
  s.events.push({ t: s.timeSeconds, type: 'penalty', side: victim.side, text: `Pênalti para ${victim.side === 'home' ? 'a casa' : 'o visitante'}: ${shooter}` });
  s.events.push({ t: s.timeSeconds, type: 'shot', side: victim.side, text: `Finalização: ${shooter} (pênalti)` });
  const ost = s.stats?.[victim.side];
  if (ost) {
    ost.shots++;
    if (goal || saved) ost.shotsOnTarget++;
    else ost.shotsOffTarget = (ost.shotsOffTarget ?? 0) + 1;
  }
  const endX = dir > 0 ? PITCH_LENGTH : 0;
  s.lastShot = {
    t: s.timeSeconds,
    side: victim.side,
    shooterId: taker.playerId,
    from: { x: endX - dir * FOUL_PARAMS.penaltySpotDistance, y: PITCH_WIDTH / 2 },
    to: { x: endX, y: PITCH_WIDTH / 2 + (goal ? 2 : saved ? 1 : 5) * (rest < 0.5 ? -1 : 1) },
    outcome: goal ? 'goal' : saved ? 'saved' : 'wide',
  };
  if (goal) {
    s.score[victim.side]++;
    s.events.push({ t: s.timeSeconds, type: 'goal', side: victim.side, text: `GOL! ${shooter} (pênalti)` });
    addStoppage(s);
    s.kickoffPending = victim.side === 'home' ? 'away' : 'home';
    return;
  }
  if (gk) {
    gk.pos = { x: endX - dir * 2, y: PITCH_WIDTH / 2 };
    gk.vel = { x: 0, y: 0 };
    attachBall(s, gk);
    s.events.push(
      saved
        ? { t: s.timeSeconds, type: 'save', side: gk.side, text: `Defesa: ${nameOf(s, gk.playerId)} (pênalti)` }
        : { t: s.timeSeconds, type: 'shotOffTarget', side: victim.side, text: `Para fora: ${shooter} (pênalti)` },
    );
  }
}

export type { Side };
