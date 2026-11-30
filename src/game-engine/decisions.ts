/**
 * Fase 6: decisões automáticas simples (para a partida "jogar sozinha" com `autoPlay`).
 *
 *  - Bola livre: quem vai buscar. PROVISÓRIO (pergunta 5 ao Ricardo ainda aberta):
 *    1 jogador de linha por time — o que chega primeiro ao ponto previsto da bola;
 *    se houver destinatário de passe, ele é o de seu time.
 *  - Portador: depois de um tempo de decisão (Tomada de decisão), escolhe um passe
 *    curto (≤ 30 m) avaliando linha de passe livre, companheiro desmarcado e progressão;
 *    a percepção tem ruído que diminui com Visão de jogo. Sem boa opção, conduz para a frente.
 *
 * O Documento Mestre cita os atributos (2.1 Visão de jogo, 2.3 Tomada de decisão) mas não
 * define fórmulas: TODOS os números em DECISION_PARAMS são PROVISÓRIOS.
 * Ainda não usam as instruções coletivas (circulação, verticalidade…) — TODO.
 */
import { BALL_PARAMS, applyShortPass, attachBall } from './ball';
import { SHOOTING_PARAMS, chanceQuality, goalkeeperCoverage, finisherRating, geometricInputs, goalProbability, goalkeeperRating } from './shooting';
import { maxSpeedOf } from './movement';
import { createRng, nextFloat, nextGaussian } from './rng';
import { PITCH_LENGTH, PITCH_WIDTH, type MatchState, type Player, type PlayerMatchState, type Side, type Vec2, type WithBallInstructionKey, type WithoutBallInstructionKey } from './types';

export const DECISION_PARAMS = {
  /** tempo (s) com a bola antes de decidir, para Tomada de decisão 1 e 100 */
  holdSecondsMax: 2.5,
  holdSecondsMin: 0.8,
  /** sem boa opção, reavalia depois deste intervalo (s) */
  recheckSeconds: 0.5,
  /** distância mínima do passe (m) */
  minPassDistance: 5,
  /** linha de passe: adversário a menos disto (m) do trajeto conta como bloqueio parcial */
  laneMargin: 3,
  /** pesos da avaliação de cada opção de passe */
  weightProgress: 1.0, // por metro ganho rumo ao gol adversário (÷10)
  weightOpenness: 1.0, // espaço livre do destinatário (m até o adversário mais próximo, ÷5, teto 2)
  weightLane: 1.5, // linha de passe livre (0–1)
  /** nota mínima para passar (abaixo disso, segue conduzindo) */
  minScore: 1.2,
  /** desvio-padrão do ruído de percepção na nota, para Visão de jogo 1 e 100 */
  perceptionSdMax: 0.8,
  perceptionSdMin: 0.1,
  /** segurando a bola há mais que isto (s), passa para a melhor opção percebida mesmo abaixo de minScore */
  forcePassAfterSeconds: 4,
  /** pressão: o adversário pressionador fica a esta distância (m) à frente do portador, entre ele e o gol */
  pressStandOffMeters: 1.0,
  /** interceptação: tempo (s) que o adversário leva para "ler" o passe e ir à bola, para Antecipação 1 e 100 */
  passReadSecondsMax: 0.9,
  passReadSecondsMin: 0.2,
  /** pressão: só pressiona se o adversário mais rápido estiver a até esta distância (m) do portador */
  pressMaxDistance: 15,
  /** pressão: abaixo desta energia o jogador deixa de pressionar (PROVISÓRIO; pergunta ao Ricardo) */
  pressMinEnergy: 35,
  /** desarme: alcance (m) */
  tackleRange: 1.6,
  /** desarme: tentativas por segundo quando em alcance */
  tackleAttemptsPerSecond: 0.8,
  /** desarme: chance de sucesso base (atributos iguais) e efeito da diferença (por ponto de atributo) */
  tackleBaseChance: 0.35,
  tackleChancePerPoint: 0.006,
  tackleChanceMin: 0.05,
  tackleChanceMax: 0.85,
  /** após um desarme, a bola sai solta nesta velocidade (m/s) */
  tackleLooseSpeed: 3,
  /** finalização (Fase 7, PROVISÓRIO): só considera chutar até esta distância (m) do centro do gol */
  shootMaxDistance: 25,
  /** finalização: chuta se a P_gol esperada (sem I) for ao menos isto (%) */
  shootMinProbability: 10,
  /** pressão sobre o finalizador (PR): ≤ isto (m) = pressão direta (2); ≤ shootNearDistance = próximo (1) */
  shootDirectPressure: 2,
  shootNearDistance: 5,
  /** condução: ponto-alvo à frente do portador (m) */
  carryAheadMeters: 8,
  /** condução: o portador não avança além desta distância (m) da linha de fundo adversária */
  carryStopFromGoalLine: 12,
} as const;

/**
 * Efeito PROVISÓRIO das instruções coletivas nas decisões (5 = neutro, sem efeito).
 * O Documento Mestre lista as instruções (5.3/5.4) mas não define o efeito numérico.
 */
export const DECISION_INSTRUCTION_PARAMS = {
  /** Velocidade de circulação (28/39/47 conforme o terço do portador): tempo de decisão × (1 − k·(nível−5)) */
  circulationPerLevel: 0.06,
  /** Verticalidade do ataque (29): peso da progressão × (1 + k·(nível−5)) */
  verticalityPerLevel: 0.12,
  /** Frequência de finalizações (33): limiar de P_gol − k p.p.·(nível−5) */
  shotFrequencyPerLevel: 1,
  /** Pressão (53 no terço defensivo do portador, 57 no meio, 61 no terço ofensivo dele): alcance × (1 + k·(nível−5)) */
  pressPerLevel: 0.12,
} as const;

/** Terço do campo em que o portador está, do ponto de vista do time dele: 0 defensivo, 1 meio, 2 ofensivo. */
export function thirdOf(s: MatchState, ps: PlayerMatchState): 0 | 1 | 2 {
  const dir = attackDirection(ps.side, s.period);
  const x = dir > 0 ? ps.pos.x : PITCH_LENGTH - ps.pos.x;
  return x < PITCH_LENGTH / 3 ? 0 : x < (2 * PITCH_LENGTH) / 3 ? 1 : 2;
}

function withBallLevel(s: MatchState, side: Side, key: WithBallInstructionKey): number {
  return ((side === 'home' ? s.homeSetup : s.awaySetup).instructions?.withBall[key] ?? 5) - 5;
}
function withoutBallLevel(s: MatchState, side: Side, key: WithoutBallInstructionKey): number {
  return ((side === 'home' ? s.homeSetup : s.awaySetup).instructions?.withoutBall[key] ?? 5) - 5;
}

const lerp = (a: number, b: number, attr: number) => a + (b - a) * ((attr - 1) / 99);
const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

export function attackDirection(side: Side, period: 1 | 2): 1 | -1 {
  return (side === 'home') === (period === 1) ? 1 : -1;
}

/** Tempo (s) que o portador leva para decidir (Tomada de decisão). PROVISÓRIO. */
export function decisionHoldSecondsOf(p: Player): number {
  return lerp(DECISION_PARAMS.holdSecondsMax, DECISION_PARAMS.holdSecondsMin, p.attributes.mental.decisionMaking);
}

/** Distância do ponto `p` ao segmento a–b. */
function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const L2 = vx * vx + vy * vy;
  const t = L2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / L2)) : 0;
  return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
}

export interface PassOption {
  receiverId: string;
  score: number; // nota "real" (sem ruído)
}

/** Avalia as opções de passe curto do portador (sem ruído). Exportada para testes/calibração. */
export function evaluatePassOptions(s: MatchState, carrier: PlayerMatchState): PassOption[] {
  const dir = attackDirection(carrier.side, s.period);
  const opponents = s.players.filter((p) => p.side !== carrier.side);
  const out: PassOption[] = [];
  for (const mate of s.players) {
    if (mate.side !== carrier.side || mate.playerId === carrier.playerId) continue;
    const d = dist(mate.pos, s.ball.pos);
    if (d < DECISION_PARAMS.minPassDistance || d > BALL_PARAMS.shortPassMaxDistance) continue;
    let laneMin = Infinity;
    let open = Infinity;
    for (const o of opponents) {
      laneMin = Math.min(laneMin, distToSegment(o.pos, s.ball.pos, mate.pos));
      open = Math.min(open, dist(o.pos, mate.pos));
    }
    const lane = Math.min(1, laneMin / DECISION_PARAMS.laneMargin);
    const progress = ((mate.pos.x - carrier.pos.x) * dir) / 10;
    const openness = Math.min(2, open / 5);
    const vert = Math.max(0, 1 + DECISION_INSTRUCTION_PARAMS.verticalityPerLevel * withBallLevel(s, carrier.side, 'attackVerticality'));
    const score =
      DECISION_PARAMS.weightProgress * vert * progress + DECISION_PARAMS.weightOpenness * openness + DECISION_PARAMS.weightLane * lane;
    out.push({ receiverId: mate.playerId, score });
  }
  return out;
}

/**
 * Decisão do portador (altera `s`). Chamada a cada passo com bola dominada e autoPlay.
 * Devolve o id do destinatário se passou.
 */
export function carrierDecision(s: MatchState, carrier: PlayerMatchState): string | undefined {
  const b = s.ball;
  const pl = s.roster[carrier.playerId]!;
  if (b.nextDecisionAt === undefined) {
    const third = thirdOf(s, carrier);
    const key = (['defCirculationSpeed', 'midCirculationSpeed', 'attackCirculationSpeed'] as const)[third];
    const f = Math.max(0.2, 1 - DECISION_INSTRUCTION_PARAMS.circulationPerLevel * withBallLevel(s, carrier.side, key));
    b.nextDecisionAt = s.timeSeconds + decisionHoldSecondsOf(pl) * f;
  }
  if (s.timeSeconds + 1e-9 < b.nextDecisionAt) return undefined;
  if (tryShot(s, carrier)) return undefined;
  const options = evaluatePassOptions(s, carrier);
  const rng = createRng(s.rngState);
  const sd = lerp(DECISION_PARAMS.perceptionSdMax, DECISION_PARAMS.perceptionSdMin, pl.attributes.technical.vision);
  let best: PassOption | undefined;
  let bestPerceived = -Infinity;
  for (const o of options) {
    const perceived = o.score + nextGaussian(rng) * sd;
    if (perceived > bestPerceived) {
      bestPerceived = perceived;
      best = o;
    }
  }
  s.rngState = rng.state;
  const held = s.timeSeconds - (b.carrierSince ?? s.timeSeconds);
  if (best && (bestPerceived >= DECISION_PARAMS.minScore || held >= DECISION_PARAMS.forcePassAfterSeconds)) {
    applyShortPass(s, carrier.playerId, best.receiverId);
    return best.receiverId;
  }
  b.nextDecisionAt = s.timeSeconds + DECISION_PARAMS.recheckSeconds;
  return undefined;
}

/** Ponto-alvo do portador que conduz: à frente, rumo ao gol adversário, sem passar do limite. PROVISÓRIO. */
export function carryTarget(s: MatchState, carrier: PlayerMatchState): Vec2 {
  const dir = attackDirection(carrier.side, s.period);
  const limit = dir > 0 ? PITCH_LENGTH - DECISION_PARAMS.carryStopFromGoalLine : DECISION_PARAMS.carryStopFromGoalLine;
  const x = carrier.pos.x + dir * DECISION_PARAMS.carryAheadMeters;
  return { x: dir > 0 ? Math.min(limit, x) : Math.max(limit, x), y: Math.max(2, Math.min(PITCH_WIDTH - 2, carrier.pos.y)) };
}

/** Posição prevista da bola livre daqui a `t` s (rolando com desaceleração). */
export function predictBall(s: MatchState, t: number): Vec2 {
  const b = s.ball;
  const sp = Math.hypot(b.vel.x, b.vel.y);
  if (sp <= 0) return { ...b.pos };
  const tt = Math.min(t, sp / BALL_PARAMS.rollingDecel);
  const d = sp * tt - 0.5 * BALL_PARAMS.rollingDecel * tt * tt;
  return {
    x: Math.max(0, Math.min(PITCH_LENGTH, b.pos.x + (b.vel.x / sp) * d)),
    y: Math.max(0, Math.min(PITCH_WIDTH, b.pos.y + (b.vel.y / sp) * d)),
  };
}

/** Ponto de encontro aproximado de um jogador com a bola livre (iteração simples). */
export function interceptPoint(s: MatchState, ps: PlayerMatchState): { point: Vec2; time: number } {
  const v = Math.max(1, maxSpeedOf(s.roster[ps.playerId]!, ps.energy));
  let t = dist(ps.pos, s.ball.pos) / v;
  let point = predictBall(s, t);
  for (let i = 0; i < 3; i++) {
    t = dist(ps.pos, point) / v;
    point = predictBall(s, t);
  }
  return { point, time: t };
}

/**
 * Bola livre: escolhe quem vai buscar (1 por time, jogadores de linha; PROVISÓRIO) e
 * devolve o alvo de cada um. O destinatário de passe é o "buscador" do time dele.
 */
/** Tempo para ler um passe adversário e partir para interceptar (Antecipação, Doc. Mestre 2.3 / módulo Defending). PROVISÓRIO. */
export function passReadSecondsOf(p: Player): number {
  return lerp(DECISION_PARAMS.passReadSecondsMax, DECISION_PARAMS.passReadSecondsMin, p.attributes.mental.anticipation);
}

export function looseBallChasers(s: MatchState): Map<string, Vec2> {
  const res = new Map<string, Vec2>();
  const b = s.ball;
  const passerSide = b.intendedReceiverId && b.passerId ? s.players.find((p) => p.playerId === b.passerId)?.side : undefined;
  const sincePass = s.timeSeconds - (b.passTime ?? -Infinity);
  for (const side of ['home', 'away'] as const) {
    let bestId: string | undefined;
    let bestT = Infinity;
    let bestPt: Vec2 = b.pos;
    for (const ps of s.players) {
      if (ps.side !== side || ps.isGoalkeeper) continue;
      if (ps.playerId === b.passerId && s.timeSeconds - (b.passTime ?? -Infinity) < BALL_PARAMS.passerIgnoreSeconds) continue;
      // passe adversário em curso: só parte para interceptar depois de "ler" o passe (Antecipação)
      if (passerSide && ps.side !== passerSide && sincePass < passReadSecondsOf(s.roster[ps.playerId]!)) continue;
      const { point, time } = interceptPoint(s, ps);
      const prio = ps.playerId === b.intendedReceiverId ? -1 : time;
      if (prio < bestT) {
        bestT = prio;
        bestId = ps.playerId;
        bestPt = point;
      }
    }
    if (bestId) res.set(bestId, bestPt);
  }
  return res;
}

/**
 * Pressão (autoPlay, PROVISÓRIO — pergunta 5): o adversário de linha que chega primeiro ao
 * portador vai pressioná-lo, posicionando-se entre ele e o próprio gol. TODO: instruções
 * de pressão (52–63), cobertura, mais de um pressionador.
 */
export function choosePresser(s: MatchState, carrier: PlayerMatchState): { id: string; target: Vec2 } | undefined {
  let best: PlayerMatchState | undefined;
  let bestT = Infinity;
  for (const ps of s.players) {
    if (ps.side === carrier.side || ps.isGoalkeeper || ps.energy < DECISION_PARAMS.pressMinEnergy) continue;
    const t = dist(ps.pos, carrier.pos) / Math.max(1, maxSpeedOf(s.roster[ps.playerId]!, ps.energy));
    if (t < bestT) {
      bestT = t;
      best = ps;
    }
  }
  const pkey = (['pressOnDefenders', 'midPressIntensity', 'defPressIntensity'] as const)[thirdOf(s, carrier)];
  const reach = DECISION_PARAMS.pressMaxDistance * Math.max(0, 1 + DECISION_INSTRUCTION_PARAMS.pressPerLevel * withoutBallLevel(s, best?.side ?? carrier.side, pkey));
  if (!best || dist(best.pos, carrier.pos) > reach) return undefined;
  const dir = attackDirection(carrier.side, s.period);
  return { id: best.playerId, target: { x: carrier.pos.x + dir * DECISION_PARAMS.pressStandOffMeters, y: carrier.pos.y } };
}

/** Chance de um desarme dar certo: Desarme do defensor × Drible do portador. PROVISÓRIO. */
export function tackleChance(defender: Player, carrier: Player): number {
  const diff = defender.attributes.technical.tackling - carrier.attributes.technical.dribbling;
  const c = DECISION_PARAMS.tackleBaseChance + diff * DECISION_PARAMS.tackleChancePerPoint;
  return Math.max(DECISION_PARAMS.tackleChanceMin, Math.min(DECISION_PARAMS.tackleChanceMax, c));
}

/**
 * Tentativa de desarme (altera `s`): se o pressionador está a ≤ tackleRange do portador,
 * tenta com frequência tackleAttemptsPerSecond. Sucesso → a bola sai solta (direção aleatória
 * para o lado do defensor) e ninguém a domina de imediato. Devolve true se desarmou.
 */
export function tryTackle(s: MatchState, carrier: PlayerMatchState, presser: PlayerMatchState, dt: number): boolean {
  if (dist(carrier.pos, presser.pos) > DECISION_PARAMS.tackleRange) return false;
  const rng = createRng(s.rngState);
  const attempt = nextFloat(rng) < DECISION_PARAMS.tackleAttemptsPerSecond * dt;
  let ok = false;
  if (attempt) ok = nextFloat(rng) < tackleChance(s.roster[presser.playerId]!, s.roster[carrier.playerId]!);
  s.rngState = rng.state;
  if (!ok) return false;
  const ang = Math.atan2(presser.pos.y - carrier.pos.y, presser.pos.x - carrier.pos.x);
  const v = DECISION_PARAMS.tackleLooseSpeed;
  s.ball = {
    pos: { ...s.ball.pos },
    vel: { x: Math.cos(ang) * v, y: Math.sin(ang) * v },
    z: 0,
    passerId: carrier.playerId,
    passTime: s.timeSeconds,
  };
  s.events.push({
    t: s.timeSeconds,
    type: 'tackle',
    side: presser.side,
    text: `Desarme: ${s.roster[presser.playerId]!.name} em ${s.roster[carrier.playerId]!.name}`,
  });
  return true;
}

/** Variáveis da oportunidade (7.3/7.5) do portador agora. GC/DIR/ALT: PROVISÓRIOS (padrões). */
export function shotInputsFor(s: MatchState, carrier: PlayerMatchState) {
  const dir = attackDirection(carrier.side, s.period);
  const gk = s.players.find((p) => p.side !== carrier.side && p.isGoalkeeper);
  const defenders = s.players.filter((p) => p.side !== carrier.side && !p.isGoalkeeper).map((p) => p.pos);
  const geo = geometricInputs(carrier.pos, dir, gk?.pos, defenders);
  const pressure: 0 | 1 | 2 = geo.nearestDefender <= DECISION_PARAMS.shootDirectPressure ? 2 : geo.nearestDefender <= DECISION_PARAMS.shootNearDistance ? 1 : 0;
  const gkCoverage = gk ? goalkeeperCoverage(carrier.pos, gk.pos, dir) : SHOOTING_PARAMS.defaultGkCoverage;
  return { ...geo, header: false, gkCoverage, pressure, gk };
}

/**
 * Fase 7 (início, PROVISÓRIO): decide e resolve a finalização na hora (sem trajetória do chute).
 * Gol → placar + evento 'goal'; senão → evento 'save' e a bola fica com o goleiro adversário
 * (TODO: chute para fora, bloqueio/desvio 7.4, rebote, escanteio — Fase 7/9). Altera `s`.
 * Devolve 'goal' | 'saved' se chutou.
 */
export function tryShot(s: MatchState, carrier: PlayerMatchState): 'goal' | 'saved' | undefined {
  const inp = shotInputsFor(s, carrier);
  if (inp.distance > DECISION_PARAMS.shootMaxDistance || !inp.gk) return undefined;
  const shooter = s.roster[carrier.playerId]!;
  const A = finisherRating(shooter, { header: false, distance: inp.distance });
  const G = goalkeeperRating(s.roster[inp.gk.playerId]!);
  const pOp = chanceQuality(inp);
  const minP = DECISION_PARAMS.shootMinProbability - DECISION_INSTRUCTION_PARAMS.shotFrequencyPerLevel * withBallLevel(s, carrier.side, 'shotFrequency');
  if (goalProbability(pOp, A, G, 0.5) < minP) return undefined;
  const rng = createRng(s.rngState);
  const p = goalProbability(pOp, A, G, nextFloat(rng));
  const goal = nextFloat(rng) * 100 < p;
  s.rngState = rng.state;
  s.events.push({
    t: s.timeSeconds,
    type: 'shot',
    side: carrier.side,
    text: `Finalização: ${shooter.name} (${inp.distance.toFixed(0)} m, ${p.toFixed(0)}%)`,
  });
  if (goal) {
    s.score[carrier.side]++;
    s.events.push({ t: s.timeSeconds, type: 'goal', side: carrier.side, text: `GOL! ${shooter.name}` });
    return 'goal';
  }
  attachBall(s, inp.gk);
  s.events.push({ t: s.timeSeconds, type: 'save', side: inp.gk.side, text: `Defesa: ${s.roster[inp.gk.playerId]!.name}` });
  return 'saved';
}
