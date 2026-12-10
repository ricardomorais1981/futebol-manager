/**
 * Fase 7 (início): modelo de finalização do Documento Mestre, seção 7 — funções puras.
 * AINDA NÃO ligado à partida (falta: decisão de finalizar, execução/trajetória do chute,
 * goleiro, bloqueio/desvio 7.4, reinícios). TODO próxima sessão.
 *
 *   P_gol = P_oportunidade + M_finalizador − M_goleiro + I        (7.1, limitado a 0–100%)
 *   M_finalizador = (A − 50) × 0,08 p.p.;  M_goleiro = (G − 50) × 0,08 p.p.;  I ~ U(−2, +2) p.p.  (7.2)
 *   P_oportunidade = 100 / (1 + e^(−Z))                                  (7.5, PROVISÓRIA)
 *   Z = c0 + cD·D + cA·A + cH·H + cGD·max(0,10−GD) + cGC·GC + cN·N + cDF·max(0,5−DF) + cPR·PR + DIR + ALT
 *   (estrutura do Doc. Mestre; os coeficientes −0,50/−0,13/1,80… do documento foram RECALIBRADOS
 *   pelo xG real em 01/12 — ver CHANCE_COEFFS). O que o documento NÃO
 * define (como calcular GC, DIR, ALT; pesos de A e G; atributos do goleiro) está em
 * SHOOTING_PARAMS como PROVISÓRIO.
 */
import { PITCH_LENGTH, PITCH_WIDTH, type Player, type Vec2 } from './types';

/**
 * Coeficientes de Z (Doc. Mestre 7.5 — ESTRUTURA logística aprovada; só os NÚMEROS mudaram).
 * PROVISÓRIOS, CALIBRADOS PELO xG REAL (resp. do Ricardo, 01/12): "se em 5.000 finalizações
 * parecidas 1.000 viraram gol, o xG é 0,20". Âncoras: pênalti ≈ 0,76–0,79; chute de 30 m ≈ 0,03.
 * Intercepto e distância foram resolvidos para bater exatamente essas duas âncoras (com ângulo 3,0,
 * GD −0,20 e GC −1,50 fixados); os demais pesos foram escolhidos para que as situações "típicas"
 * (com marcação) fiquem na faixa do xG real. Goleiro médio (alcance 1,5 m), GC geométrico.
 *
 *   Tabela de calibração (P_oportunidade, 0–1) — conferida em tests/engine/xg-calibration.test.ts
 *   situação                                                     livre   N=1, PR=2, DF=2 m   cabeceio livre
 *   pênalti (11 m, central, goleiro na linha)                    0,775   0,33               0,56
 *   6 m central, goleiro na linha                                0,93    0,67               0,84
 *   6 m central, goleiro saiu 2 m (GD 4, GC 0,70)                0,87    0,49               0,71
 *   8 m central                                                  0,88    0,52               0,73
 *   13 m central                                                 0,64    0,21               0,40
 *   16 m central (meia-lua da área)                              0,44    0,10               0,22
 *   20 m central                                                 0,22    0,04               0,09
 *   25 m central                                                 0,08    0,013              0,03
 *   30 m central                                                 0,030   0,004              0,011
 *   ângulo fechado (x=100, y=20: 14 m do gol, 5 m da linha de fundo) 0,15 0,02              0,06
 *   ângulo fechado (x=103, y=26: 2 m da linha de fundo)         0,21    0,04               0,09
 *
 * OBS. (pergunta ao Ricardo em STATUS.md): com a estrutura 7.5 (monótona na distância), "pênalti 0,78"
 * obriga um chute LIVRE de mais perto a valer mais que 0,78. O xG real médio de 6 m (~0,4) e de 16 m
 * (~0,1) inclui marcação/pressão — na tabela isso corresponde às colunas com N/PR/DF.
 */
export const CHANCE_COEFFS = {
  intercept: 1.995,
  distance: -0.186,
  angle: 3.0,
  header: -1.0,
  gkDistance: -0.2,
  gkDistanceRef: 10,
  gkCoverage: -1.5,
  defendersInPath: -0.8,
  defendersInPathMax: 3,
  nearestDefender: -0.08,
  nearestDefenderRef: 5,
  pressure: -0.45,
  dirMin: -0.15,
  dirMax: 0.15,
  altMin: -0.08,
  altMax: 0.08,
} as const;

/** Doc. Mestre 7.2 (provisório do documento) + escolhas PROVISÓRIAS deste motor. */
export const SHOOTING_PARAMS = {
  /** p.p. por ponto de A/G acima de 50 (7.2) */
  individualPerPoint: 0.08,
  /** imprevisibilidade I: uniforme em ±este valor (p.p.) (7.2) */
  randomnessPP: 2,
  /** largura do gol (m) — medida oficial */
  goalWidth: 7.32,
  /** "defensor na trajetória": distância máx. (m) ao segmento bola–gol. PROVISÓRIO */
  pathMargin: 1.0,
  /**
   * Pesos de A (finalizador), atributos sugeridos em 7.2. PROVISÓRIOS. Cabeceio ofensivo
   * entra no lugar de Finalização quando for cabeceio; Chute de longa distância acima de
   * `longShotFromMeters`; Uso do pé não dominante quando o pé for o não dominante.
   */
  finisherWeights: { main: 0.5, composure: 0.2, decisionMaking: 0.15, balance: 0.15 },
  longShotFromMeters: 20,
  /** Atributos do goleiro para G — o documento diz que dependem da situação; PROVISÓRIO */
  goalkeeperWeights: { reactionSpeed: 0.35, positioning: 0.25, agility: 0.2, concentration: 0.2 },
  /**
   * Resp. 8 (30/11): G com atributos de goleiro (quando o jogador tem `goalkeeping`). Pesos PROVISÓRIOS.
   * TODO: pesos conforme a situação do chute (cabeceio/cruzamento → Jogo aéreo; 1×1 → Saída do gol).
   */
  gkSpecificWeights: { reflexes: 0.3, elasticity: 0.2, gkPositioning: 0.25, oneOnOnes: 0.1, handling: 0.1, concentration: 0.05 },
  /** Resp. 8: alcance do goleiro (GC) = gkReachMeters × (k0 + k1·Elasticidade/100) × (Envergadura/ref). PROVISÓRIO */
  gkReachElasticityBase: 0.85,
  gkReachElasticityPerPoint: 0.3,
  gkReachWingspanRefCm: 192,
  /** GC (cobertura do gol pelo goleiro, 0–1) quando não há goleiro/posição. PROVISÓRIO (cálculo não definido) */
  defaultGkCoverage: 0.5,
  /** alcance lateral do goleiro (m) usado no cálculo geométrico de GC. PROVISÓRIO */
  gkReachMeters: 1.5,
} as const;

export interface ChanceInputs {
  /** D: distância finalizador–centro do gol (m) */
  distance: number;
  /** A: ângulo visível do gol (rad) */
  angle: number;
  /** H: cabeceio? */
  header: boolean;
  /** GD: distância goleiro–finalizador (m) */
  gkDistance: number;
  /** GC: cobertura do gol pelo goleiro, 0–1 */
  gkCoverage: number;
  /** N: defensores na trajetória (limitado a 3) */
  defendersInPath: number;
  /** DF: distância ao defensor mais próximo (m) */
  nearestDefender: number;
  /** PR: 0 livre; 1 próximo sem pressão direta; 2 pressão direta; 3 tentativa de desarme */
  pressure: 0 | 1 | 2 | 3;
  /** DIR: qualidade da direção (−0,15 a +0,15). Cálculo TODO; padrão 0 */
  dir?: number;
  /** ALT: qualidade da altura (−0,08 a +0,08). Cálculo TODO; padrão 0 */
  alt?: number;
  /**
   * Deslocamento aditivo de Z (recalibração do Posicionamento do goleiro, 03/12): quando o goleiro
   * se posiciona antes do chute (GK_POSITIONING_PARAMS.enabled), o xG real médio já inclui isso; o
   * motor soma `GK_POSITIONING_PARAMS.zBonus` para manter ~25 chutes e ~2,5–3 gols. Padrão 0.
   */
  zOffset?: number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Z da fórmula 7.5. */
export function chanceZ(i: ChanceInputs): number {
  const c = CHANCE_COEFFS;
  return (
    c.intercept +
    c.distance * i.distance +
    c.angle * i.angle +
    c.header * (i.header ? 1 : 0) +
    c.gkDistance * Math.max(0, c.gkDistanceRef - i.gkDistance) +
    c.gkCoverage * clamp(i.gkCoverage, 0, 1) +
    c.defendersInPath * clamp(Math.round(i.defendersInPath), 0, c.defendersInPathMax) +
    c.nearestDefender * Math.max(0, c.nearestDefenderRef - i.nearestDefender) +
    c.pressure * i.pressure +
    clamp(i.dir ?? 0, c.dirMin, c.dirMax) +
    clamp(i.alt ?? 0, c.altMin, c.altMax) +
    (i.zOffset ?? 0)
  );
}

/**
 * xG TÍPICO da distância (0–1) — resp. do Ricardo de 01/12 (alternativa b). PROVISÓRIO:
 * xG da 7.5 de um chute CENTRAL àquela distância, goleiro médio na linha, na situação "marcado"
 * (1 defensor na trajetória, pressão direta, defensor a `typicalNearestDefender` m) — a coluna
 * "marcado" da tabela de calibração, que bate com o xG real médio (16 m ≈ 0,10; 30 m ≈ 0,004)
 * — multiplicado por `typicalScale` (parâmetro de calibração da frequência de chutes).
 */
export const TYPICAL_XG_PARAMS = {
  typicalDefendersInPath: 1,
  typicalPressure: 2 as 0 | 1 | 2 | 3,
  typicalNearestDefender: 2,
  /** PROVISÓRIO: 3,5 → 3,3 (08/12, após passe longo/lançamento: ~21 chutes, ~3 gols). Calibrado (01/12) para ~25 finalizações, ~2,7 gols (~11%) por jogo com Frequência 5 e chute até 30 m */
  typicalScale: 3.3,
};

export function typicalXg(distance: number): number {
  const T = TYPICAL_XG_PARAMS;
  const d = Math.max(1, distance);
  const shooter = { x: PITCH_LENGTH - d, y: PITCH_WIDTH / 2 };
  const gkLine = { x: PITCH_LENGTH, y: PITCH_WIDTH / 2 };
  // Posicionamento ligado: o goleiro típico também se posiciona (Posicionamento médio, 50). Sem zBonus (só vale na P_gol).
  const gk = GK_POSITIONING_PARAMS.enabled ? goalkeeperPositioningTarget(gkLine, shooter, PITCH_LENGTH, 50) ?? gkLine : gkLine;
  const g = geometricInputs(shooter, 1, gk, []);
  const p = chanceQuality({
    ...g,
    header: false,
    defendersInPath: T.typicalDefendersInPath,
    pressure: T.typicalPressure,
    nearestDefender: T.typicalNearestDefender,
    gkCoverage: goalkeeperCoverage(shooter, gk, 1, SHOOTING_PARAMS.gkReachMeters),
  });
  return Math.min(1, (p / 100) * T.typicalScale);
}

/** P_oportunidade (%), 0–100. */
export function chanceQuality(i: ChanceInputs): number {
  return 100 / (1 + Math.exp(-chanceZ(i)));
}

/** P_gol (%) = P_op + M_fin − M_gol + I, limitado a 0–100 (7.1). `u` ∈ [0,1) gera I uniforme em ±2 p.p. */
export function goalProbability(pOpportunity: number, finisherA: number, goalkeeperG: number, u: number): number {
  const k = SHOOTING_PARAMS.individualPerPoint;
  const I = (u * 2 - 1) * SHOOTING_PARAMS.randomnessPP;
  return clamp(pOpportunity + (finisherA - 50) * k - (goalkeeperG - 50) * k + I, 0, 100);
}

/** Centro do gol que `attackDir` (+1 = ataca para x = 105) ataca. */
export function goalCenter(attackDir: 1 | -1): Vec2 {
  return { x: attackDir > 0 ? PITCH_LENGTH : 0, y: PITCH_WIDTH / 2 };
}

/** Ângulo visível do gol (rad) a partir de `p`: ângulo entre as duas traves. */
export function visibleGoalAngle(p: Vec2, attackDir: 1 | -1): number {
  const g = goalCenter(attackDir);
  const half = SHOOTING_PARAMS.goalWidth / 2;
  const a1 = Math.atan2(g.y - half - p.y, g.x - p.x);
  const a2 = Math.atan2(g.y + half - p.y, g.x - p.x);
  let d = Math.abs(a2 - a1);
  if (d > Math.PI) d = 2 * Math.PI - d;
  return d;
}

function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const L2 = vx * vx + vy * vy;
  const t = L2 > 0 ? clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / L2, 0, 1) : 0;
  return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
}

/**
 * Monta as variáveis geométricas (D, A, GD, N, DF) a partir das posições no instante do chute.
 * `defenders` = jogadores de linha adversários. GC/DIR/ALT/PR vêm de fora (cálculo TODO).
 */
export function geometricInputs(
  shooter: Vec2,
  attackDir: 1 | -1,
  goalkeeper: Vec2 | undefined,
  defenders: Vec2[],
): Pick<ChanceInputs, 'distance' | 'angle' | 'gkDistance' | 'defendersInPath' | 'nearestDefender'> {
  const g = goalCenter(attackDir);
  const distance = Math.hypot(g.x - shooter.x, g.y - shooter.y);
  let n = 0;
  let nearest = Infinity;
  for (const d of defenders) {
    if (distToSegment(d, shooter, g) <= SHOOTING_PARAMS.pathMargin) n++;
    nearest = Math.min(nearest, Math.hypot(d.x - shooter.x, d.y - shooter.y));
  }
  return {
    distance,
    angle: visibleGoalAngle(shooter, attackDir),
    gkDistance: goalkeeper ? Math.hypot(goalkeeper.x - shooter.x, goalkeeper.y - shooter.y) : Infinity,
    defendersInPath: Math.min(n, CHANCE_COEFFS.defendersInPathMax),
    nearestDefender: nearest,
  };
}

/** A: avaliação contextual do finalizador (0–100) — 7.2, pesos PROVISÓRIOS. */
export function finisherRating(p: Player, ctx: { header: boolean; distance: number; weakFoot?: boolean }): number {
  const t = p.attributes.technical;
  const m = p.attributes.mental;
  const w = SHOOTING_PARAMS.finisherWeights;
  let main = ctx.header ? t.offensiveHeading : t.finishing;
  if (!ctx.header && ctx.distance >= SHOOTING_PARAMS.longShotFromMeters) main = (main + t.longShots) / 2;
  if (!ctx.header && ctx.weakFoot) main = (main + t.weakFoot) / 2;
  return w.main * main + w.composure * m.composure + w.decisionMaking * m.decisionMaking + w.balance * p.attributes.physical.balance;
}

/** G: avaliação do goleiro (0–100). Com `goalkeeping` (resp. 8) usa os atributos de goleiro; sem, a fórmula antiga. Pesos PROVISÓRIOS. */
export function goalkeeperRating(p: Player): number {
  if (p.goalkeeping) {
    const g = p.goalkeeping;
    const k = SHOOTING_PARAMS.gkSpecificWeights;
    return k.reflexes * g.reflexes + k.elasticity * g.elasticity + k.gkPositioning * g.gkPositioning + k.oneOnOnes * g.oneOnOnes + k.handling * g.handling + k.concentration * p.attributes.mental.concentration;
  }
  const w = SHOOTING_PARAMS.goalkeeperWeights;
  const ph = p.attributes.physical;
  const m = p.attributes.mental;
  return w.reactionSpeed * ph.reactionSpeed + w.positioning * m.positioning + w.agility * ph.agility + w.concentration * m.concentration;
}

/**
 * GC (PROVISÓRIO — o Doc. Mestre 7.5 pede para definir o cálculo): fração do ângulo visível do
 * gol, vista do finalizador, que fica "tapada" pelo alcance do goleiro (disco de raio
 * gkReachMeters na posição dele). 0 = goleiro fora do caminho; 1 = cobre o gol todo.
 */
export function goalkeeperCoverage(shooter: Vec2, gk: Vec2, attackDir: 1 | -1, reach: number = SHOOTING_PARAMS.gkReachMeters): number {
  const g = goalCenter(attackDir);
  const half = SHOOTING_PARAMS.goalWidth / 2;
  const ang = (p: Vec2) => Math.atan2(p.y - shooter.y, p.x - shooter.x);
  const ref = ang(g);
  const norm = (a: number) => {
    let d = a - ref;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return d;
  };
  const p1 = norm(ang({ x: g.x, y: g.y - half }));
  const p2 = norm(ang({ x: g.x, y: g.y + half }));
  const lo = Math.min(p1, p2);
  const hi = Math.max(p1, p2);
  const dGk = Math.hypot(gk.x - shooter.x, gk.y - shooter.y);
  // goleiro atrás do finalizador (ou colado nele) não cobre o gol pela frente
  if ((gk.x - shooter.x) * attackDir <= 0) return 0;
  if (dGk <= reach) return 1;
  const c = norm(ang(gk));
  const w = Math.asin(Math.min(1, reach / dGk));
  const covered = Math.max(0, Math.min(hi, c + w) - Math.max(lo, c - w));
  return hi > lo ? Math.min(1, covered / (hi - lo)) : 0;
}

/** Alcance do goleiro (m) para o GC (resp. 8): cresce com Elasticidade, Altura/Envergadura. PROVISÓRIO. */
export function goalkeeperReachOf(p: Player): number {
  const P = SHOOTING_PARAMS;
  const el = p.goalkeeping?.elasticity ?? 50;
  const span = p.wingspanCm ?? p.anthropometrics?.heightCm ?? P.gkReachWingspanRefCm;
  return P.gkReachMeters * (P.gkReachElasticityBase + (P.gkReachElasticityPerPoint * el) / 100) * (span / P.gkReachWingspanRefCm);
}

/**
 * Fase 7 — trajetória da finalização (7.4). PROVISÓRIO: o Documento Mestre define o bloqueio
 * (defensor que fecha a trajetória → não é chute a gol; a bola rebate e segue em jogo), mas não
 * define a chance de o chute ir para fora nem os números abaixo — todos PROVISÓRIOS (perguntas
 * ao Ricardo em STATUS.md). O gol continua decidido só pela P_gol (7.1/7.2), que já desconta
 * os defensores na trajetória; a trajetória classifica os chutes que NÃO viraram gol.
 */
export const SHOT_TRAJECTORY_PARAMS = {
  /** distância máx. (m) do defensor à linha do chute para "fechar a trajetória" (corpo). PROVISÓRIO */
  blockMargin: 2.0,
  /** o defensor só bloqueia se estiver a pelo menos isto (m) do finalizador. PROVISÓRIO */
  blockMinDistance: 1.0,
  /** dos chutes que não viram gol (e não são bloqueados), fração que vai para fora. PROVISÓRIO (real ≈ 0,6) */
  wideShareOfMisses: 0.6,
  /**
   * Resp. 1 (01/12 manhã): chute para fora depende da Finalização e da distância. Parte de
   * `wideShareOfMisses` a `wideRefDistance` m e atributo 50; cada metro a mais soma `widePerMeter`;
   * cada ponto de Finalização (ou Chute de longa distância acima de `longShotFromMeters`) acima de 50
   * subtrai `widePerAttrPoint`; limitado a [`wideMin`, `wideMax`]. PROVISÓRIO.
   */
  wideRefDistance: 16,
  widePerMeter: 0.012,
  widePerAttrPoint: 0.006,
  wideMin: 0.15,
  wideMax: 0.9,
  /** no chute para fora, quanto (m) além da trave a bola passa: uniforme entre min e max. PROVISÓRIO */
  wideMinBeyondPost: 0.3,
  wideMaxBeyondPost: 3.0,
  /** margem (m) dentro das traves para o ponto visado em gol/defesa. PROVISÓRIO */
  insidePostMargin: 0.3,
  /** rebote após bloqueio: velocidade (m/s) uniforme entre min e max; desvio do ângulo de volta ±(graus). PROVISÓRIO */
  reboundSpeedMin: 5,
  reboundSpeedMax: 12,
  reboundSpreadDeg: 70,
  /**
   * Rebote do goleiro na defesa (resp. 8: Segurança = segurar sem dar rebote). Chance de soltar a
   * bola = `gkParryMax` × (1 − Segurança/100). PROVISÓRIO (Segurança 50 → 20%).
   */
  gkParryMax: 0.4,
  /** pesos do chute no rebote (força = Finalização/Longa distância; proximidade = 1 − d/gkParryFarDistance). PROVISÓRIO */
  gkParryShotWeight: 0.8,
  gkParryProximityWeight: 0.8,
  gkParryFarDistance: 35,
};

/**
 * Fração (0–1) dos chutes que não viram gol e não foram bloqueados que vão PARA FORA (resp. 1, 01/12 manhã):
 * melhor Finalização/Chute de longa distância e mais perto do gol → menos chutes para fora. PROVISÓRIO.
 */
export function wideShareOf(shooter: Player, distance: number): number {
  const P = SHOT_TRAJECTORY_PARAMS;
  const t = shooter.attributes.technical;
  const attr = distance >= SHOOTING_PARAMS.longShotFromMeters ? t.longShots : t.finishing;
  const v = P.wideShareOfMisses + P.widePerMeter * (distance - P.wideRefDistance) - P.widePerAttrPoint * (attr - 50);
  return clamp(v, P.wideMin, P.wideMax);
}

/**
 * Chance (0–1) de o goleiro soltar a bola (rebote) numa defesa: Segurança (resp. 8) e, desde a resp. 3 de
 * 01/12 manhã, também o chute — mais perto do gol e mais forte (Finalização/Chute de longa distância do
 * finalizador) → mais rebote. Fator do chute = 1 + `gkParryShotWeight` × (força − 0,5) + `gkParryProximityWeight`
 * × (proximidade − 0,5), com proximidade = 1 − distância/`gkParryFarDistance`. Sem `shot`, só a Segurança. PROVISÓRIO.
 */
export function goalkeeperParryChance(p: Player, shot?: { shooter: Player; distance: number }): number {
  const handling = p.goalkeeping?.handling ?? 50;
  const base = SHOT_TRAJECTORY_PARAMS.gkParryMax * (1 - clamp(handling, 0, 100) / 100);
  if (!shot) return base;
  const P = SHOT_TRAJECTORY_PARAMS;
  const t = shot.shooter.attributes.technical;
  const power = clamp((shot.distance >= SHOOTING_PARAMS.longShotFromMeters ? t.longShots : t.finishing) / 100, 0, 1);
  const prox = clamp(1 - shot.distance / P.gkParryFarDistance, 0, 1);
  const factor = clamp(1 + P.gkParryShotWeight * (power - 0.5) + P.gkParryProximityWeight * (prox - 0.5), 0.2, 2);
  return clamp(base * factor, 0, 1);
}

/**
 * Ponto visado na linha de fundo. `onTarget` = entre as traves; senão, fora (lado sorteado).
 * `u1`, `u2` ∈ [0,1).
 */
export function shotTargetPoint(attackDir: 1 | -1, onTarget: boolean, u1: number, u2: number): Vec2 {
  const P = SHOT_TRAJECTORY_PARAMS;
  const g = goalCenter(attackDir);
  const half = SHOOTING_PARAMS.goalWidth / 2;
  if (onTarget) {
    const w = half - P.insidePostMargin;
    return { x: g.x, y: g.y + (u1 * 2 - 1) * w };
  }
  const side = u1 < 0.5 ? -1 : 1;
  const beyond = P.wideMinBeyondPost + u2 * (P.wideMaxBeyondPost - P.wideMinBeyondPost);
  return { x: g.x, y: g.y + side * (half + beyond) };
}

/**
 * 7.4 — defensor que fecha a trajetória do chute (o mais próximo do finalizador), ou undefined.
 * Considera só quem está entre o finalizador e o ponto visado, a ≤ `blockMargin` da linha.
 */
export function shotBlocker<T extends { pos: Vec2 }>(from: Vec2, to: Vec2, defenders: T[], marginFactorOf?: (d: T) => number): T | undefined {
  const P = SHOT_TRAJECTORY_PARAMS;
  const vx = to.x - from.x;
  const vy = to.y - from.y;
  const L2 = vx * vx + vy * vy;
  if (L2 <= 0) return undefined;
  let best: T | undefined;
  let bestT = Infinity;
  for (const d of defenders) {
    const t = ((d.pos.x - from.x) * vx + (d.pos.y - from.y) * vy) / L2;
    if (t <= 0 || t >= 1) continue;
    const dist = Math.hypot(d.pos.x - (from.x + t * vx), d.pos.y - (from.y + t * vy));
    if (dist > P.blockMargin * (marginFactorOf ? marginFactorOf(d) : 1)) continue;
    if (Math.hypot(d.pos.x - from.x, d.pos.y - from.y) < P.blockMinDistance) continue;
    if (t < bestT) {
      bestT = t;
      best = d;
    }
  }
  return best;
}

/** Velocidade do rebote após bloqueio (volta para o lado do finalizador, com desvio). `u1`,`u2` ∈ [0,1). */
export function reboundVelocity(from: Vec2, to: Vec2, u1: number, u2: number): Vec2 {
  const P = SHOT_TRAJECTORY_PARAMS;
  const back = Math.atan2(from.y - to.y, from.x - to.x);
  const ang = back + ((u1 * 2 - 1) * P.reboundSpreadDeg * Math.PI) / 180;
  const sp = P.reboundSpeedMin + u2 * (P.reboundSpeedMax - P.reboundSpeedMin);
  return { x: Math.cos(ang) * sp, y: Math.sin(ang) * sp };
}

/**
 * Fase 7 — Posicionamento do goleiro ANTES do chute (resp. 8 do Ricardo, 30/11: "o goleiro se
 * coloca melhor antes do chute"). O Doc. Mestre não dá a fórmula: tudo PROVISÓRIO.
 * Com a bola a até `activeDistance` m do gol que defende, o ponto ideal fica na linha entre o
 * centro do gol e a bola (bissetriz do ângulo das traves, aproximada), a `idealDepth` m da linha
 * (no máximo metade da distância até a bola). O goleiro vai da posição da formação (`base`) em
 * direção ao ideal na fração `minShare + (1 − minShare)·Posicionamento/100`: quem posiciona
 * pior fica mais preso ao centro da linha e tapa menos o ângulo (GC menor na 7.5).
 */
export const GK_POSITIONING_PARAMS = {
  /**
   * DESLIGADO por padrão (01/12, manhã): ligado, o goleiro tapa mais o ângulo e, com a calibração
   * atual (xG da 7.5 e xG típico medidos com o goleiro parado no centro da linha), as finalizações
   * caem de ~22 para ~9 e os gols de ~2 para ~0,5 por jogo. Ligar junto com a recalibração (TODO).
   */
  enabled: true,
  /** Deslocamento de Z somado à 7.5 com o Posicionamento ligado (recalibração 03/12, PROVISÓRIO) */
  zBonus: 0.8,
  activeDistance: 35,
  idealDepth: 3,
  minShare: 0.5,
};

/** Deslocamento de Z da 7.5 conforme o Posicionamento do goleiro esteja ligado (0 se desligado). */
export function gkPositioningZOffset(): number {
  return GK_POSITIONING_PARAMS.enabled ? GK_POSITIONING_PARAMS.zBonus : 0;
}

export function goalkeeperPositioningTarget(base: Vec2, ball: Vec2, defendedGoalX: number, gkPositioning: number): Vec2 | undefined {
  const P = GK_POSITIONING_PARAMS;
  const g = { x: defendedGoalX, y: PITCH_WIDTH / 2 };
  const dx = ball.x - g.x;
  const dy = ball.y - g.y;
  const d = Math.hypot(dx, dy);
  const inFront = defendedGoalX === 0 ? ball.x > 0 : ball.x < PITCH_LENGTH;
  if (!inFront || d > P.activeDistance || d < 1e-6) return undefined;
  const depth = Math.min(P.idealDepth, d / 2);
  const ideal = { x: g.x + (dx / d) * depth, y: g.y + (dy / d) * depth };
  const share = P.minShare + (1 - P.minShare) * clamp(gkPositioning, 0, 100) / 100;
  return { x: base.x + (ideal.x - base.x) * share, y: base.y + (ideal.y - base.y) * share };
}

/** Atributo Posicionamento do goleiro (de goleiro; sem ele, o Posicionamento mental). */
export function goalkeeperPositioningOf(p: Player): number {
  return p.goalkeeping?.gkPositioning ?? p.attributes.mental.positioning;
}
