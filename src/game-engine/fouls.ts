/**
 * Fase 9 (24/12/2026): faltas, cartões e pênaltis. Todos os parâmetros são PROVISÓRIOS
 * (Ricardo definiu só a meta: ~25 faltas e ~4 amarelos por jogo, falta na área = pênalti,
 * 2 amarelos = expulsão; "desarme que falha pode virar falta, mais chance com Intensidade").
 */
import { attachBall } from './ball';
import { createRng, nextFloat } from './rng';
import { PITCH_LENGTH, PITCH_WIDTH, type MatchState, type PlayerMatchState, type Side } from './types';

export const FOUL_PARAMS = {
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
  /** parte das faltas que gera cartão amarelo (~4 amarelos em ~25 faltas) */
  yellowShare: 0.16,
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
 * TODO: barreira a 9,15 m (hoje só o time que cobra pode dominar a bola) e vermelho direto.
 */
export function resolveFoul(s: MatchState, victim: PlayerMatchState, foulBy: PlayerMatchState): void {
  const rng = createRng(s.rngState);
  const cardDraw = nextFloat(rng);
  const penDraw = nextFloat(rng);
  const penKind = nextFloat(rng);
  s.rngState = rng.state;
  const st = s.stats?.[foulBy.side];
  if (st) st.fouls++;
  const spot = { x: Math.max(0, Math.min(PITCH_LENGTH, victim.pos.x)), y: Math.max(0, Math.min(PITCH_WIDTH, victim.pos.y)) };
  s.events.push({ t: s.timeSeconds, type: 'foul', side: foulBy.side, text: `Falta: ${nameOf(s, foulBy.playerId)} em ${nameOf(s, victim.playerId)}` });
  if (cardDraw < FOUL_PARAMS.yellowShare) {
    s.cards = { ...(s.cards ?? {}) };
    const c = { ...(s.cards[foulBy.playerId] ?? { yellow: 0, red: false }) };
    c.yellow++;
    if (st) st.yellowCards++;
    s.events.push({ t: s.timeSeconds, type: 'yellowCard', side: foulBy.side, text: `Cartão amarelo: ${nameOf(s, foulBy.playerId)}` });
    if (c.yellow >= 2) {
      c.red = true;
      if (st) st.redCards++;
      s.events.push({ t: s.timeSeconds, type: 'redCard', side: foulBy.side, text: `Expulsão (2º amarelo): ${nameOf(s, foulBy.playerId)}` });
      sendOff(s, foulBy);
    }
    s.cards[foulBy.playerId] = c;
  }
  const dir: 1 | -1 = (victim.side === 'home') === (s.period === 1) ? 1 : -1;
  if (!inDefendedBox(spot, dir)) {
    s.ball = { pos: spot, vel: { x: 0, y: 0 }, z: 0, freeKick: { side: victim.side }, lastTouchSide: victim.side };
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
