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
  type MatchConfig,
  type MatchState,
  type Player,
  type PlayerMatchState,
  type Side,
  type TeamSetup,
  type Vec2,
} from './types';
import { MOVEMENT_PARAMS } from './movement';

function getPlayer(state: MatchState, id: string): Player {
  const p = state.roster[id];
  if (!p) throw new Error(`jogador desconhecido: ${id}`);
  return p;
}

/** Lado que ataca para +x no período atual (casa no 1º tempo, visitante no 2º). */
function attacksPositiveX(side: Side, period: 1 | 2): boolean {
  return (side === 'home') === (period === 1);
}

function currentSlot(state: MatchState, ps: PlayerMatchState) {
  const setup = ps.side === 'home' ? state.homeSetup : state.awaySetup;
  // Sem posse (inclui bola sem dono) → formação sem posse.
  const withBall = state.possession === ps.side;
  const formation = FORMATIONS[withBall ? setup.formationWithBall : setup.formationWithoutBall];
  const slots = withBall ? setup.slotsWithBall : setup.slotsWithoutBall;
  return formation.slots[slots.indexOf(ps.playerId)]!;
}

/** Posição-alvo de um jogador conforme a formação vigente (com/sem posse). */
export function targetFor(state: MatchState, ps: PlayerMatchState): Vec2 {
  const slot = currentSlot(state, ps);
  return attacksPositiveX(ps.side, state.period)
    ? { x: slot.x, y: slot.y }
    : { x: PITCH_LENGTH - slot.x, y: PITCH_WIDTH - slot.y };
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
    };
  });
}

function placeAtTargets(state: MatchState) {
  for (const ps of state.players) {
    ps.target = targetFor(state, ps);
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
  s.possession = side;
  for (const ps of s.players) ps.reactionTimer = reactionTimeOf(getPlayer(s, ps.playerId));
  s.events.push({
    t: s.timeSeconds,
    type: 'possessionChange',
    side: side ?? undefined,
    text: side ? `Posse: ${side === 'home' ? 'casa' : 'visitante'}` : 'Bola sem dono',
  });
  return s;
}

function advance(s: MatchState, dt: number) {
  for (const ps of s.players) {
    if (ps.reactionTimer <= 0) {
      ps.target = targetFor(s, ps);
      ps.slotLabel = currentSlot(s, ps).label;
    }
    movePlayer(ps, getPlayer(s, ps.playerId), dt);
  }
  // TODO Fase 6: movimento da bola. Por ora a bola fica parada.
  s.timeSeconds += dt;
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

