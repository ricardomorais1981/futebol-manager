/**
 * Movimentação simples (início da Fase 5): cada jogador corre até a posição-alvo
 * com velocidade máxima e aceleração vindas dos atributos, com tempo de reação
 * nas transições e gasto de energia.
 *
 * Todos os números de MOVEMENT_PARAMS são PROVISÓRIOS (o Documento Mestre não
 * define escalas físicas); ficam reunidos aqui para calibração.
 */
import type { Player, PlayerMatchState } from './types';
import { PITCH_LENGTH, PITCH_WIDTH } from './types';

export const MOVEMENT_PARAMS = {
  /** velocidade máxima (m/s) para atributo 1 e 100 */
  /** 24 (24/12): peso da Velocidade máxima reduzido (faixa 5,5–9,5 → 6,3–9,0) */
  topSpeedMin: 6.3,
  topSpeedMax: 9.0,
  /** aceleração (m/s²) para atributo 1 e 100 */
  accelMin: 2.5,
  accelMax: 5.5,
  /** tempo de reação (s) a uma transição para atributo 1 e 100 */
  reactionMax: 0.8,
  reactionMin: 0.15,
  /** fração da velocidade máxima mantida com energia 0 */
  minEnergySpeedFactor: 0.75,
  /** gasto basal de energia por segundo de jogo (≈ 21,6 em 90 min) */
  baseDrainPerSecond: 0.004,
  /** 27/12: fração do gasto que resta com energia 0 (gasto × (piso + (1 − piso)·energia/100)); 1 = sem suavização */
  drainTaperFloor: 0.12,
  /** gasto extra por segundo correndo na velocidade máxima, para Resistência física 1 e 100 */
  sprintDrainLowStamina: 0.3,
  sprintDrainHighStamina: 0.1,
  /** Mudança de direção: fração da aceleração disponível numa inversão total (180°) para atributo 1 e 100 */
  reverseAccelFactorMin: 0.45,
  reverseAccelFactorMax: 0.9,
  /** Antropometria (2.4): % de gordura de referência; cada ponto acima reduz velocidade/aceleração nesta fração */
  refBodyFatPercent: 10,
  perFatPointPenalty: 0.008,
  /** limites do multiplicador de gordura */
  fatFactorMin: 0.92,
  fatFactorMax: 1.02,
  /** Peso (2.4): IMC acima deste valor reduz a aceleração nesta fração por ponto */
  refBmi: 24,
  perBmiPointAccelPenalty: 0.015,
  /**
   * Recuperação de energia (resposta do Ricardo 28/11, DEFINIDO; taxas PROVISÓRIAS):
   * quem está fora do lance (andando ou parado, posicionado) recupera; quem está
   * envolvido gasta. Por ora "envolvido" = deslocando-se acima desta velocidade (m/s);
   * TODO Fase 6: com a bola, disputando, pressionando, correndo para a jogada.
   */
  walkSpeedThreshold: 2.2,
  /** energia recuperada por segundo fora do lance, para Capacidade de recuperação 1 e 100 */
  recoveryPerSecondMin: 0.01,
  recoveryPerSecondMax: 0.04,
  /** passo interno máximo de integração (s) */
  maxSubstep: 0.1,
} as const;

const lerp = (a: number, b: number, attr: number) => a + (b - a) * ((attr - 1) / 99);

/**
 * Doc. Mestre 2.4: redução adequada de gordura pode favorecer velocidade e aceleração.
 * Multiplicador PROVISÓRIO e pequeno.
 */
export function bodyFatFactor(p: Player): number {
  const P = MOVEMENT_PARAMS;
  const f = 1 - (p.anthropometrics.bodyFatPercent - P.refBodyFatPercent) * P.perFatPointPenalty;
  return Math.max(P.fatFactorMin, Math.min(P.fatFactorMax, f));
}

/** Doc. Mestre 2.4: excesso de peso pode prejudicar a aceleração. PROVISÓRIO. */
export function weightAccelFactor(p: Player): number {
  const P = MOVEMENT_PARAMS;
  const h = p.anthropometrics.heightCm / 100;
  const bmi = p.anthropometrics.weightKg / (h * h);
  return 1 - Math.max(0, bmi - P.refBmi) * P.perBmiPointAccelPenalty;
}

export function maxSpeedOf(p: Player, energy: number): number {
  const base = lerp(MOVEMENT_PARAMS.topSpeedMin, MOVEMENT_PARAMS.topSpeedMax, p.attributes.physical.topSpeed);
  const k = MOVEMENT_PARAMS.minEnergySpeedFactor;
  return base * bodyFatFactor(p) * (k + (1 - k) * (energy / 100));
}

export function accelerationOf(p: Player): number {
  return lerp(MOVEMENT_PARAMS.accelMin, MOVEMENT_PARAMS.accelMax, p.attributes.physical.acceleration) * bodyFatFactor(p) * weightAccelFactor(p);
}

/**
 * Fração da aceleração disponível ao mudar de direção (Mudança de direção, 1–100).
 * `cosTurn` = cosseno do ângulo entre a velocidade atual e a direção desejada.
 */
export function turnAccelFactor(p: Player, cosTurn: number): number {
  const P = MOVEMENT_PARAMS;
  const reverse = lerp(P.reverseAccelFactorMin, P.reverseAccelFactorMax, p.attributes.physical.changeOfDirection);
  const turn = (1 - cosTurn) / 2; // 0 = mesma direção, 1 = inversão
  return 1 - turn * (1 - reverse);
}

export function reactionTimeOf(p: Player): number {
  return lerp(MOVEMENT_PARAMS.reactionMax, MOVEMENT_PARAMS.reactionMin, p.attributes.physical.reactionSpeed);
}

/**
 * Avança um jogador `dt` segundos em direção a `ps.target` (altera `ps`).
 * Já influenciam: Velocidade máxima, Aceleração, Velocidade de reação,
 * Mudança de direção, Resistência física, % de gordura e peso (IMC).
 * Energia: gasta quando envolvido no lance, recupera fora dele (updateEnergy).
 * TODO Fase 5: Agilidade, Equilíbrio, Mobilidade, Massa muscular ainda não influenciam;
 * desvio de colegas/adversários também não.
 */
export function movePlayer(ps: PlayerMatchState, p: Player, dt: number, forceInvolved = false, speedFactor = 1, drainFactor = 1): void {
  if (ps.reactionTimer > 0) ps.reactionTimer = Math.max(0, ps.reactionTimer - dt);

  const vmax = maxSpeedOf(p, ps.energy) * speedFactor;
  let acc = accelerationOf(p);
  const dx = ps.target.x - ps.pos.x;
  const dy = ps.target.y - ps.pos.y;
  const dist = Math.hypot(dx, dy);
  const speed0 = Math.hypot(ps.vel.x, ps.vel.y);
  if (speed0 > 1 && dist > 0.05) {
    acc *= turnAccelFactor(p, (ps.vel.x * dx + ps.vel.y * dy) / (speed0 * dist));
  }

  // velocidade desejada: até vmax, reduzindo para conseguir frear no alvo
  let dvx = -ps.vel.x;
  let dvy = -ps.vel.y;
  if (dist > 0.05) {
    const speed = Math.min(vmax, Math.sqrt(2 * acc * dist));
    dvx = (dx / dist) * speed - ps.vel.x;
    dvy = (dy / dist) * speed - ps.vel.y;
  }
  const dvLen = Math.hypot(dvx, dvy);
  const maxDv = acc * dt;
  if (dvLen > maxDv) {
    dvx = (dvx / dvLen) * maxDv;
    dvy = (dvy / dvLen) * maxDv;
  }
  ps.vel.x += dvx;
  ps.vel.y += dvy;
  ps.pos.x = Math.max(0, Math.min(PITCH_LENGTH, ps.pos.x + ps.vel.x * dt));
  ps.pos.y = Math.max(0, Math.min(PITCH_WIDTH, ps.pos.y + ps.vel.y * dt));

  // energia (Doc. Mestre 2.2 + resposta do Ricardo 28/11)
  updateEnergy(ps, p, dt, forceInvolved, drainFactor);
}

/** Velocidade nominal (energia cheia) do jogador. */
function nominalMaxSpeed(p: Player): number {
  return lerp(MOVEMENT_PARAMS.topSpeedMin, MOVEMENT_PARAMS.topSpeedMax, p.attributes.physical.topSpeed) * bodyFatFactor(p);
}

/** Taxa de recuperação de energia por segundo fora do lance (Capacidade de recuperação). PROVISÓRIO. */
export function recoveryRateOf(p: Player): number {
  return lerp(MOVEMENT_PARAMS.recoveryPerSecondMin, MOVEMENT_PARAMS.recoveryPerSecondMax, p.attributes.physical.recoveryCapacity);
}

/**
 * Envolvido no lance → gasta (basal + esforço, modulado por Resistência física);
 * fora do lance (andando/parado) → recupera (Capacidade de recuperação). Limite 0–100.
 * `forceInvolved`: TODO Fase 6 (portador da bola, disputa, pressão).
 */
export function updateEnergy(ps: PlayerMatchState, p: Player, dt: number, forceInvolved = false, drainFactor = 1): void {
  const speedNow = Math.hypot(ps.vel.x, ps.vel.y);
  ps.involved = forceInvolved || speedNow > MOVEMENT_PARAMS.walkSpeedThreshold;
  if (!ps.involved) {
    ps.energy = Math.min(100, ps.energy + recoveryRateOf(p) * dt);
    return;
  }
  const effort = Math.min(1, speedNow / nominalMaxSpeed(p)) ** 2;
  const sprintDrain = lerp(MOVEMENT_PARAMS.sprintDrainLowStamina, MOVEMENT_PARAMS.sprintDrainHighStamina, p.attributes.physical.stamina);
  // 27/12 (suavização, PROVISÓRIO): o gasto diminui com a energia (piso `drainTaperFloor`), então ninguém chega a ~0 aos 90 min
  const taper = MOVEMENT_PARAMS.drainTaperFloor + (1 - MOVEMENT_PARAMS.drainTaperFloor) * (ps.energy / 100);
  ps.energy = Math.max(0, ps.energy - (MOVEMENT_PARAMS.baseDrainPerSecond + sprintDrain * effort) * taper * drainFactor * dt);
}
