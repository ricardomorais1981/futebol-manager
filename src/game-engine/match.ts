/**
 * Estado da partida, relógio e API principal (createMatch / step / setPossession).
 * step é puro: devolve um novo estado e não altera o recebido.
 */
import { autoTeamSetup, FORMATIONS, validateTeamSetup } from './formations';
import { movePlayer, reactionTimeOf } from './movement';
import { createRng, nextFloat } from './rng';
import {
  PITCH_LENGTH,
  PITCH_WIDTH,
  type Club,
  type CollectiveInstructions,
  type IndividualInstructions,
  type MatchConfig,
  type MatchState,
  type Player,
  type PlayerMatchState,
  type Side,
  type TeamSetup,
  type Vec2,
} from './types';
import { MOVEMENT_PARAMS } from './movement';
import { applyCollectiveInstructions, individualShiftX, TACTICS_PARAMS, validateCollectiveInstructions, validateIndividualInstructions } from './tactics';
import { advanceBall, applyShortPass, attachBall, carrySpeedFactorOf } from './ball';

function getPlayer(state: MatchState, id: string): Player {
  const p = state.roster[id];
  if (!p) throw new Error(`jogador desconhecido: ${id}`);
  return p;
}

/** Lado que ataca para +x no período atual (casa no 1º tempo, visitante no 2º). */
function attacksPositiveX(side: Side, period: 1 | 2): boolean {
  return (side === 'home') === (period === 1);
}

function currentSlotIndex(state: MatchState, ps: PlayerMatchState): { withBall: boolean; index: number } {
  const setup = ps.side === 'home' ? state.homeSetup : state.awaySetup;
  // Sem posse (inclui bola sem dono) → formação sem posse.
  const withBall = state.possession === ps.side;
  const slots = withBall ? setup.slotsWithBall : setup.slotsWithoutBall;
  return { withBall, index: slots.indexOf(ps.playerId) };
}

function currentSlot(state: MatchState, ps: PlayerMatchState) {
  const setup = ps.side === 'home' ? state.homeSetup : state.awaySetup;
  const { withBall, index } = currentSlotIndex(state, ps);
  return FORMATIONS[withBall ? setup.formationWithBall : setup.formationWithoutBall].slots[index]!;
}

/** Posições estruturais do time após as instruções coletivas (referencial de quem ataca para +x). */
function teamShape(state: MatchState, side: Side, withBall: boolean): Vec2[] {
  const setup = side === 'home' ? state.homeSetup : state.awaySetup;
  const formation = FORMATIONS[withBall ? setup.formationWithBall : setup.formationWithoutBall];
  return applyCollectiveInstructions(formation, setup.instructions, withBall);
}

type ShapeCache = Map<string, Vec2[]>;

/**
 * Posição-alvo de um jogador conforme a formação vigente (com/sem posse) e as
 * instruções coletivas do time (Fase 4, tactics.ts).
 */
export function targetFor(state: MatchState, ps: PlayerMatchState, cache?: ShapeCache): Vec2 {
  const { withBall, index } = currentSlotIndex(state, ps);
  const key = `${ps.side}:${withBall}`;
  let shape = cache?.get(key);
  if (!shape) {
    shape = teamShape(state, ps.side, withBall);
    cache?.set(key, shape);
  }
  const setup = ps.side === 'home' ? state.homeSetup : state.awaySetup;
  const shift = individualShiftX(setup.individualInstructions?.[ps.playerId], withBall);
  const base = shape[index]!;
  const pt = shift ? { x: Math.max(TACTICS_PARAMS.minX, Math.min(TACTICS_PARAMS.maxX, base.x + shift)), y: base.y } : base;
  return attacksPositiveX(ps.side, state.period)
    ? { x: pt.x, y: pt.y }
    : { x: PITCH_LENGTH - pt.x, y: PITCH_WIDTH - pt.y };
}

function buildPlayers(club: Club, side: Side, setup: TeamSetup): PlayerMatchState[] {
  return setup.slotsWithBall.map((id) => {
    const p = club.squad.find((q) => q.id === id)!;
    return {
      playerId: id,
      side,
      shirtNumber: p.shirtNumber,
      isGoalkeeper: id === setup.slotsWithBall[0],
      slotLabel: '',
      pos: { x: 0, y: 0 },
      vel: { x: 0, y: 0 },
      target: { x: 0, y: 0 },
      energy: 100,
      reactionTimer: 0,
      involved: false,
    };
  });
}

function placeAtTargets(state: MatchState) {
  const cache: ShapeCache = new Map();
  for (const ps of state.players) {
    ps.target = targetFor(state, ps, cache);
    ps.slotLabel = currentSlot(state, ps).label;
    ps.pos = { ...ps.target };
    ps.vel = { x: 0, y: 0 };
    ps.reactionTimer = 0;
  }
}

/**
 * Cria a partida. Sem `homeSetup`/`awaySetup`, usa escalação automática 4-4-2
 * com a MESMA formação com e sem posse (Doc. Mestre 5.1) — nesse caso a troca de
 * posse não gera deslocamento (alvos iguais). Para formações diferentes use
 * `withFormationWithoutBall(autoTeamSetup(clube, '4-3-3'), '4-4-2')`.
 */
export function createMatch(home: Club, away: Club, config: MatchConfig): MatchState {
  const homeSetup = config.homeSetup ?? autoTeamSetup(home, '4-4-2');
  const awaySetup = config.awaySetup ?? autoTeamSetup(away, '4-4-2');
  for (const [club, setup] of [[home, homeSetup], [away, awaySetup]] as const) {
    const errors = validateTeamSetup(club, setup);
    if (errors.length) throw new Error(`Escalação inválida (${club.name}): ${errors.join('; ')}`);
  }
  const rng = createRng(config.seed);
  // TODO Fase 9: sorteio de quem dá a saída. Por ora: casa dá a saída.
  nextFloat(rng); // reserva o primeiro número da semente para o sorteio futuro
  const state: MatchState = {
    timeSeconds: 0,
    period: 1,
    finished: false,
    halfLengthSeconds: config.halfLengthSeconds ?? 45 * 60,
    score: { home: 0, away: 0 },
    possession: 'home',
    homeClubId: home.id,
    awayClubId: away.id,
    homeSetup,
    awaySetup,
    players: [...buildPlayers(home, 'home', homeSetup), ...buildPlayers(away, 'away', awaySetup)],
    ball: { pos: { x: PITCH_LENGTH / 2, y: PITCH_WIDTH / 2 }, vel: { x: 0, y: 0 }, z: 0 },
    events: [{ t: 0, type: 'kickoff', side: 'home', text: 'Início de jogo' }],
    roster: Object.fromEntries(
      [...home.squad, ...away.squad]
        .filter((p) => homeSetup.slotsWithBall.includes(p.id) || awaySetup.slotsWithBall.includes(p.id))
        .map((p) => [p.id, structuredClone(p)]),
    ),
    rngState: rng.state,
  };
  placeAtTargets(state);
  return state;
}

/** Cópia profunda do estado, exceto `roster` (somente leitura, compartilhado entre estados). */
function cloneState(s: MatchState): MatchState {
  const { roster, ...rest } = s;
  return { ...structuredClone(rest), roster };
}

/**
 * Muda a posse (transição). Cada jogador só passa a buscar a nova posição-alvo
 * depois do seu tempo de reação (Velocidade de reação) — Doc. Mestre 5.1.
 * TODO Fase 6: a posse vai mudar pelas ações com bola; por enquanto é chamada externamente.
 */
export function setPossession(state: MatchState, side: Side | null): MatchState {
  if (state.possession === side) return state;
  const s = cloneState(state);
  // Invariante (Fase 6): se há portador, a posse é do time dele. Forçar a posse de fora
  // (botão de teste / chamadas externas) entrega a bola ao jogador mais próximo dela no
  // novo time; com `null`, a bola fica livre (e quem a tinha não a domina de novo por um instante).
  const carrier = s.ball.carrierId ? s.players.find((p) => p.playerId === s.ball.carrierId) : undefined;
  if (carrier && carrier.side !== side) {
    if (side === null) {
      s.ball = { pos: { ...s.ball.pos }, vel: { x: 0, y: 0 }, z: 0, passerId: carrier.playerId, passTime: s.timeSeconds };
    } else {
      const nearest = s.players
        .filter((p) => p.side === side)
        .reduce((a, b) => (Math.hypot(b.pos.x - s.ball.pos.x, b.pos.y - s.ball.pos.y) < Math.hypot(a.pos.x - s.ball.pos.x, a.pos.y - s.ball.pos.y) ? b : a));
      attachBall(s, nearest);
    }
  }
  applyPossession(s, side);
  return s;
}

/** Muda a posse no próprio estado (uso interno): tempos de reação + evento. */
function applyPossession(s: MatchState, side: Side | null) {
  if (s.possession === side) return;
  s.possession = side;
  for (const ps of s.players) ps.reactionTimer = reactionTimeOf(getPlayer(s, ps.playerId));
  s.events.push({
    t: s.timeSeconds,
    type: 'possessionChange',
    side: side ?? undefined,
    text: side ? `Posse: ${side === 'home' ? 'casa' : 'visitante'}` : 'Bola sem dono',
  });
}

/**
 * Fase 6: entrega a bola dominada a um jogador (ex.: saída de bola, testes).
 * A posse passa para o time dele (com transição, se mudar).
 */
export function giveBall(state: MatchState, playerId: string): MatchState {
  const s = cloneState(state);
  const ps = s.players.find((p) => p.playerId === playerId);
  if (!ps) throw new Error(`jogador fora de campo: ${playerId}`);
  attachBall(s, ps);
  applyPossession(s, ps.side);
  return s;
}

/**
 * Fase 6: passe curto rasteiro do portador para um companheiro (ball.ts).
 * A bola sai com erro de direção/força conforme Passe curto; o destinatário
 * vai ao encontro da bola; quem chegar primeiro a ela e conseguir dominá-la
 * (Domínio de bola) fica com ela — se for adversário, a posse muda.
 * TODO: decisão automática de passar (para quem/quando) — ainda não especificada.
 */
export function shortPass(state: MatchState, fromId: string, toId: string): MatchState {
  const s = cloneState(state);
  applyShortPass(s, fromId, toId);
  return s;
}

/**
 * Troca as instruções coletivas de um time durante a partida (Fase 4, item 125).
 * Os jogadores passam a buscar as novas posições após o tempo de reação de cada um.
 */
export function setCollectiveInstructions(state: MatchState, side: Side, instructions: CollectiveInstructions): MatchState {
  const errors = validateCollectiveInstructions(instructions);
  if (errors.length) throw new Error(`Instruções inválidas: ${errors.join('; ')}`);
  const s = cloneState(state);
  const key = side === 'home' ? 'homeSetup' : 'awaySetup';
  s[key] = { ...s[key], instructions: structuredClone(instructions) };
  for (const ps of s.players) if (ps.side === side) ps.reactionTimer = reactionTimeOf(getPlayer(s, ps.playerId));
  return s;
}

/**
 * Troca as instruções individuais (5.5) de um time durante a partida.
 * Os jogadores passam a buscar as novas posições após o tempo de reação.
 */
export function setIndividualInstructions(state: MatchState, side: Side, individual: Record<string, IndividualInstructions>): MatchState {
  const key = side === 'home' ? 'homeSetup' : 'awaySetup';
  const newSetup = { ...state[key], individualInstructions: structuredClone(individual) };
  const errors = validateIndividualInstructions(newSetup);
  if (errors.length) throw new Error(`Instruções individuais inválidas: ${errors.join('; ')}`);
  const s = cloneState(state);
  s[key] = newSetup;
  for (const ps of s.players) if (ps.side === side) ps.reactionTimer = reactionTimeOf(getPlayer(s, ps.playerId));
  return s;
}

/** Atalho: troca (ou remove, com `undefined`) as instruções individuais de UM jogador durante a partida. */
export function setPlayerIndividualInstructions(state: MatchState, side: Side, playerId: string, ins: IndividualInstructions | undefined): MatchState {
  const current = { ...((side === 'home' ? state.homeSetup : state.awaySetup).individualInstructions ?? {}) };
  if (ins) current[playerId] = ins;
  else delete current[playerId];
  return setIndividualInstructions(state, side, current);
}

function advance(s: MatchState, dt: number) {
  const cache: ShapeCache = new Map();
  const ball = s.ball;
  const loose = !ball.carrierId;
  for (const ps of s.players) {
    if (ps.reactionTimer <= 0) {
      ps.target = targetFor(s, ps, cache);
      ps.slotLabel = currentSlot(s, ps).label;
      // Fase 6: o destinatário do passe vai ao encontro da bola
      if (loose && ps.playerId === ball.intendedReceiverId) ps.target = { ...ball.pos };
    }
    const involved = ps.playerId === ball.carrierId || (loose && ps.playerId === ball.intendedReceiverId);
    const pl = getPlayer(s, ps.playerId);
    movePlayer(ps, pl, dt, involved, ps.playerId === ball.carrierId ? carrySpeedFactorOf(pl) : 1);
  }
  s.timeSeconds += dt;
  const got = advanceBall(s, dt);
  if (got) applyPossession(s, got.side);
}

/** Avança a partida dtSeconds (subdivide em passos de até 0,1 s). Puro e determinístico. */
export function step(state: MatchState, dtSeconds: number): MatchState {
  if (state.finished || dtSeconds <= 0) return state;
  const s = cloneState(state);
  let remaining = dtSeconds;
  while (remaining > 1e-9 && !s.finished) {
    const periodEnd = s.halfLengthSeconds * s.period;
    const dt = Math.min(remaining, MOVEMENT_PARAMS.maxSubstep, periodEnd - s.timeSeconds);
    advance(s, dt);
    remaining -= dt;
    if (s.timeSeconds >= periodEnd - 1e-9) {
      s.timeSeconds = periodEnd;
      // TODO Fase 9: acréscimos, intervalo, recuperação de energia no intervalo.
      if (s.period === 1) {
        s.events.push({ t: s.timeSeconds, type: 'halfTime', text: 'Fim do 1º tempo' });
        s.period = 2;
        s.possession = 'away';
        placeAtTargets(s); // troca de lado: posições de saída do 2º tempo
        s.ball = { pos: { x: PITCH_LENGTH / 2, y: PITCH_WIDTH / 2 }, vel: { x: 0, y: 0 }, z: 0 };
        s.events.push({ t: s.timeSeconds, type: 'kickoff', side: 'away', text: 'Início do 2º tempo' });
      } else {
        s.finished = true;
        s.events.push({ t: s.timeSeconds, type: 'fullTime', text: 'Fim de jogo' });
      }
    }
  }
  return s;
}

