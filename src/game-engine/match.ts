/**
 * Estado da partida, relógio e API principal (createMatch / step / setPossession).
 * step é puro: devolve um novo estado e não altera o recebido.
 */
import { instructionLoadOf, instructionEnergyFactor } from './instruction-cost';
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
  type TeamMatchStats,
  type TeamSetup,
  type Vec2,
} from './types';
import { MOVEMENT_PARAMS } from './movement';
import { applyCollectiveInstructions, individualShiftX, TACTICS_PARAMS, validateCollectiveInstructions, validateIndividualInstructions } from './tactics';
import { advanceBall, applyShortPass, attachBall, carrySpeedFactorOf } from './ball';
import { GK_POSITIONING_PARAMS, goalkeeperPositioningOf, goalkeeperPositioningTarget } from './shooting';
import { addStoppage, freeKickWallTargets, enforceFreeKickDistances } from './fouls';
import { resolveCrossArrival, crossRunTarget, anticipateReactionFactor, carrierDecision, carryTarget, choosePressers, individualOffBallTarget, looseBallChasers, tryTackle } from './decisions';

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
  const abs = attacksPositiveX(ps.side, state.period)
    ? { x: pt.x, y: pt.y }
    : { x: PITCH_LENGTH - pt.x, y: PITCH_WIDTH - pt.y };
  // 1 (24/12): o bloco acompanha a bola — desliza metade do deslocamento dela no comprimento e um quarto na largura
  // (PROVISÓRIO; só com autoPlay; goleiro fica fora)
  if (state.autoPlay && BLOCK_FOLLOW.enabled && !ps.isGoalkeeper) {
    const dx = BLOCK_FOLLOW.lengthShare * (state.ball.pos.x - PITCH_LENGTH / 2);
    const dy = BLOCK_FOLLOW.widthShare * (state.ball.pos.y - PITCH_WIDTH / 2);
    return { x: Math.max(1, Math.min(PITCH_LENGTH - 1, abs.x + dx)), y: Math.max(1, Math.min(PITCH_WIDTH - 1, abs.y + dy)) };
  }
  return abs;
}

/** 1 Bloco acompanhando a bola (resp. 24/12). PROVISÓRIO. */
export const BLOCK_FOLLOW = { enabled: true, lengthShare: 0.35, widthShare: 0.175 };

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
    stats: { home: emptyTeamStats(), away: emptyTeamStats() },
    roster: Object.fromEntries(
      [...home.squad, ...away.squad]
        .filter((p) => homeSetup.slotsWithBall.includes(p.id) || awaySetup.slotsWithBall.includes(p.id))
        .map((p) => [p.id, structuredClone(p)]),
    ),
    rngState: rng.state,
    autoPlay: config.autoPlay ?? false,
    ...(config.stoppage === false ? { noStoppage: true } : { addedSeconds: (STOPPAGE_PARAMS.firstHalfSeconds * (config.halfLengthSeconds ?? 2700)) / 2700 }),
  };
  placeAtTargets(state);
  if (state.autoPlay) kickoffBall(state, 'home');
  return state;
}

/** Após um gol: saída de bola do time que sofreu (PROVISÓRIO). */
function kickoffAfterGoal(s: MatchState, conceded: Side) {
  s.possession = conceded;
  placeAtTargets(s);
  kickoffBall(s, conceded);
  s.events.push({ t: s.timeSeconds, type: 'kickoff', side: conceded, text: 'Saída de bola' });
}

/**
 * Saída de bola simplificada (autoPlay): entrega a bola ao jogador de linha do time
 * que dá a saída mais próximo do centro. TODO Fase 9: reinício de verdade.
 */
function kickoffBall(s: MatchState, side: Side) {
  const c = { x: PITCH_LENGTH / 2, y: PITCH_WIDTH / 2 };
  const cand = s.players.filter((p) => p.side === side && !p.isGoalkeeper);
  const nearest = cand.reduce((a, b) => (Math.hypot(b.pos.x - c.x, b.pos.y - c.y) < Math.hypot(a.pos.x - c.x, a.pos.y - c.y) ? b : a));
  nearest.pos = { ...c };
  attachBall(s, nearest);
  // Regra da saída (Fase 9 simplificada): adversários fora do círculo central até a bola rolar
  s.ball.kickoff = true;
  keepKickoffPositions(s, side);
}

/**
 * Posições na saída (regra oficial do futebol): todos no próprio campo — instruções que adiantam
 * jogadores (altura do bloco, profundidade, 76, 94) só valem depois que a bola rola — e os
 * adversários de quem dá a saída fora do círculo central. O cobrador fica no centro.
 */
function keepKickoffPositions(s: MatchState, kickingSide: Side) {
  for (const p of s.players) {
    if (p.playerId === s.ball.carrierId) continue;
    p.pos = { x: attacksPositiveX(p.side, s.period) ? Math.min(p.pos.x, PITCH_LENGTH / 2) : Math.max(p.pos.x, PITCH_LENGTH / 2), y: p.pos.y };
  }
  keepOutOfCenterCircle(s, kickingSide);
}

/** Raio do círculo central (m), medida oficial. */
export const CENTER_CIRCLE_RADIUS = 9.15;

/** Na saída, os adversários de quem dá a saída ficam fora do círculo central. */
function keepOutOfCenterCircle(s: MatchState, kickingSide: Side) {
  const c = { x: PITCH_LENGTH / 2, y: PITCH_WIDTH / 2 };
  for (const p of s.players) {
    if (p.side === kickingSide) continue;
    const dx = p.pos.x - c.x;
    const dy = p.pos.y - c.y;
    const d = Math.hypot(dx, dy);
    if (d >= CENTER_CIRCLE_RADIUS) continue;
    // empurra para fora, para o lado do próprio campo
    const own = attacksPositiveX(p.side, s.period) ? -1 : 1;
    const ux = d > 1e-6 ? dx / d : own;
    const uy = d > 1e-6 ? dy / d : 0;
    p.pos = { x: c.x + ux * CENTER_CIRCLE_RADIUS, y: c.y + uy * CENTER_CIRCLE_RADIUS };
  }
}

/**
 * Fase 6: liga/desliga a partida "jogando sozinha" (decisão de passe, condução,
 * busca da bola livre). Ao ligar com a bola parada sem dono, ninguém recebe a bola
 * de graça: o mais próximo de cada time vai buscá-la.
 */
export function setAutoPlay(state: MatchState, on: boolean): MatchState {
  if ((state.autoPlay ?? false) === on) return state;
  const s = cloneState(state);
  s.autoPlay = on;
  return s;
}

/** Cópia profunda do estado, exceto `roster` (somente leitura, compartilhado entre estados). */
function cloneState(s: MatchState): MatchState {
  const { roster, events, ...rest } = s;
  // eventos são imutáveis depois de criados: cópia rasa da lista basta (muito mais rápido em jogos longos)
  return { ...structuredClone(rest), events: [...events], roster };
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
  if (s.possession) s.lostBall = { side: s.possession, t: s.timeSeconds }; // 26: pressão pós-perda
  s.possession = side;
  // 89 Antecipar a jogada: quem fica sem a bola reage mais rápido à transição (1 = sem instrução)
  for (const ps of s.players) ps.reactionTimer = reactionTimeOf(getPlayer(s, ps.playerId)) * anticipateReactionFactor(s, ps, side);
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
  // Fase 6 (autoPlay): o portador decide (passe curto ou seguir conduzindo).
  if (s.autoPlay && s.ball.carrierId) {
    const carrier = s.players.find((p) => p.playerId === s.ball.carrierId)!;
    const nEv = s.events.length;
    const passed = carrierDecision(s, carrier);
    const newEv = s.events.slice(nEv);
    if (newEv.some((e) => e.type === 'goal')) {
      // Fase 7 (PROVISÓRIO): após o gol, saída do time que sofreu (TODO Fase 9: reinício completo)
      kickoffAfterGoal(s, carrier.side === 'home' ? 'away' : 'home');
    } else if (newEv.some((e) => e.type === 'shotBlocked')) {
      applyPossession(s, null); // 7.4: rebote do bloqueio = bola livre
    } else if (newEv.some((e) => e.type === 'save' || e.type === 'shotOffTarget')) {
      const gk = s.players.find((p) => p.playerId === s.ball.carrierId);
      applyPossession(s, gk ? gk.side : null); // sem portador = rebote do goleiro (bola livre)
    }
    // pressão e desarme (resp. 5/7): até N adversários (Intensidade da pressão) pressionam e tentam desarmar
    if (!passed && s.ball.carrierId === carrier.playerId && !s.ball.kickoff) {
      const prs = choosePressers(s, carrier);
      s.ball.presserId = prs[0]?.id;
      s.ball.presserIds = prs.length ? prs.map((p) => p.id) : undefined;
      for (const pr of prs) {
        const presser = s.players.find((p) => p.playerId === pr.id)!;
        if (tryTackle(s, carrier, presser, dt)) {
          if (s.kickoffPending) {
            // pênalti convertido (Fase 9): saída de quem sofreu o gol
            const conceded = s.kickoffPending;
            s.kickoffPending = undefined;
            kickoffAfterGoal(s, conceded);
          } else applyPossession(s, s.ball.freeKick ? s.ball.freeKick.side : s.ball.carrierId ? s.players.find((p) => p.playerId === s.ball.carrierId)?.side ?? null : null); // falta: tiro livre / goleiro com a bola
          break;
        }
      }
    }
  }
  const ball = s.ball;
  const presserTargets = new Map<string, Vec2>();
  if (s.autoPlay && ball.carrierId && ball.presserId) {
    for (const pr of choosePressers(s, s.players.find((p) => p.playerId === ball.carrierId)!)) presserTargets.set(pr.id, pr.target);
  }
  const wallTargets = freeKickWallTargets(s);
  const loose = !ball.carrierId;
  const chasers = s.autoPlay && loose ? looseBallChasers(s) : undefined;
  ball.chaserIds = chasers && chasers.size ? [...chasers.keys()] : undefined;
  for (const ps of s.players) {
    const chase = chasers?.get(ps.playerId);
    if (ps.reactionTimer <= 0) {
      ps.target = targetFor(s, ps, cache);
      ps.slotLabel = currentSlot(s, ps).label;
      // Fase 6: o destinatário do passe vai ao encontro da bola
      if (loose && ps.playerId === ball.intendedReceiverId) ps.target = { ...ball.pos };
      if (s.autoPlay && ps.playerId === ball.carrierId && !ps.isGoalkeeper && !ball.kickoff) ps.target = carryTarget(s, ps); // goleiro não conduz (PROVISÓRIO)
      // 70, 80 e 93: ajustes individuais que dependem de onde está a bola (sem instrução, nada muda)
      if (s.autoPlay && ps.playerId !== ball.carrierId && !ps.isGoalkeeper) ps.target = individualOffBallTarget(s, ps, ps.target);
      if (s.autoPlay && !ps.isGoalkeeper) ps.target = crossRunTarget(s, ps, ps.target); // cruzamentos (27/12)
      // Fase 7 (PROVISÓRIO): goleiro se posiciona conforme a bola perto do gol (Posicionamento)
      if (s.autoPlay && GK_POSITIONING_PARAMS.enabled && ps.isGoalkeeper && ps.playerId !== ball.carrierId) {
        const goalX = attacksPositiveX(ps.side, s.period) ? 0 : PITCH_LENGTH;
        const gkT = goalkeeperPositioningTarget(ps.target, ball.pos, goalX, goalkeeperPositioningOf(getPlayer(s, ps.playerId)));
        if (gkT) ps.target = gkT;
      }
    }
    // quem vai buscar a bola livre não espera o tempo de reação da transição (já está reagindo à bola)
    if (chase) ps.target = chase;
    const wallT = wallTargets.get(ps.playerId);
    if (wallT) ps.target = wallT; // Regra 13: barreira
    const pt = presserTargets.get(ps.playerId);
    const pressing = !!pt;
    if (pt) ps.target = pt;
    const involved = ps.playerId === ball.carrierId || (loose && ps.playerId === ball.intendedReceiverId) || !!chase || pressing;
    const pl = getPlayer(s, ps.playerId);
    movePlayer(ps, pl, dt, involved, ps.playerId === ball.carrierId ? carrySpeedFactorOf(pl) : 1, instructionEnergyFactor(instructionLoadOf(s, ps.side, ps.playerId)));
  }
  if (s.ball.freeKick) enforceFreeKickDistances(s); // Regra 13: adversários a ≥ 9,15 m até a bola entrar em jogo
  if (ball.kickoff && ball.carrierId) {
    const kicker = s.players.find((p) => p.playerId === ball.carrierId)!;
    keepKickoffPositions(s, kicker.side);
  }
  s.timeSeconds += dt;
  if (s.stats && s.possession) {
    s.stats[s.possession].possessionSeconds += dt;
    const tot = s.stats.home.possessionSeconds + s.stats.away.possessionSeconds;
    s.stats.home.possessionPct = (100 * s.stats.home.possessionSeconds) / tot;
    s.stats.away.possessionPct = 100 - s.stats.home.possessionPct;
  }
  let got = advanceBall(s, dt);
  if (s.ball.cross?.arrived) {
    const nEv = s.events.length;
    const sideWon = resolveCrossArrival(s);
    if (s.ball.cross) s.ball.cross = undefined;
    const newEv = s.events.slice(nEv);
    // cabeceio do cruzamento: mesma sequência de um chute do portador (gol -> saída; bloqueio -> bola livre; defesa/fora -> goleiro/rebote)
    if (newEv.some((e) => e.type === 'goal')) kickoffAfterGoal(s, newEv.find((e) => e.type === 'goal')!.side === 'home' ? 'away' : 'home');
    else if (newEv.some((e) => e.type === 'shotBlocked')) applyPossession(s, null);
    else if (newEv.some((e) => e.type === 'save' || e.type === 'shotOffTarget')) {
      const gk = s.players.find((p) => p.playerId === s.ball.carrierId);
      applyPossession(s, gk ? gk.side : null);
    } else if (sideWon) applyPossession(s, sideWon);
    got = undefined;
  }
  if (s.ball.cross && !s.ball.flight) s.ball.cross = undefined; // voo interrompido (bola saiu)
  if (got) applyPossession(s, got.side);
  else if (s.ball.restart && s.possession !== s.ball.restart.side) applyPossession(s, s.ball.restart.side);
  else if (s.ball.freeKick && s.possession !== s.ball.freeKick.side) applyPossession(s, s.ball.freeKick.side); // Fase 9: tiro livre // Fase 9: lateral/escanteio
}

/** Escala dos acréscimos (24/12): 1 min no 1º tempo e 3 min no 2º para tempos de 45 min; proporcional se o tempo for menor. */
export const STOPPAGE_PARAMS = { firstHalfSeconds: 60, secondHalfSeconds: 180, perEventSeconds: 30 } as const;

/** Instante (s de jogo) em que o período atual termina, já com o acréscimo. */
export function periodEndOf(s: MatchState): number {
  const half = s.halfLengthSeconds;
  if (s.noStoppage) return half * s.period;
  const scale = half / 2700;
  const base = (s.period === 1 ? STOPPAGE_PARAMS.firstHalfSeconds : STOPPAGE_PARAMS.secondHalfSeconds) * scale;
  const start = s.period === 1 ? 0 : (s.firstHalfEndSeconds ?? half);
  return start + half + base + (s.addedExtraSeconds ?? 0);
}

/** Avança a partida dtSeconds (subdivide em passos de até 0,1 s). Puro e determinístico. */
export function step(state: MatchState, dtSeconds: number): MatchState {
  if (state.finished || dtSeconds <= 0) return state;
  const s = cloneState(state);
  let remaining = dtSeconds;
  while (remaining > 1e-9 && !s.finished) {
    const periodEnd = periodEndOf(s);
    const dt = Math.min(remaining, MOVEMENT_PARAMS.maxSubstep, periodEnd - s.timeSeconds);
    advance(s, dt);
    remaining -= dt;
    if (s.timeSeconds >= periodEnd - 1e-9) {
      s.timeSeconds = periodEnd;
      // TODO Fase 9: acréscimos, intervalo, recuperação de energia no intervalo.
      if (s.period === 1) {
        s.events.push({ t: s.timeSeconds, type: 'halfTime', text: 'Fim do 1º tempo' });
        s.firstHalfEndSeconds = s.timeSeconds;
        s.addedExtraSeconds = 0;
        if (!s.noStoppage) s.addedSeconds = (STOPPAGE_PARAMS.secondHalfSeconds * s.halfLengthSeconds) / 2700;
        applyHalfTimeRecovery(s);
        s.period = 2;
        s.possession = 'away';
        placeAtTargets(s); // troca de lado: posições de saída do 2º tempo
        s.ball = { pos: { x: PITCH_LENGTH / 2, y: PITCH_WIDTH / 2 }, vel: { x: 0, y: 0 }, z: 0 };
        if (s.autoPlay) kickoffBall(s, 'away');
        s.events.push({ t: s.timeSeconds, type: 'kickoff', side: 'away', text: 'Início do 2º tempo' });
      } else {
        s.finished = true;
        s.events.push({ t: s.timeSeconds, type: 'fullTime', text: 'Fim de jogo' });
      }
    }
  }
  return s;
}


/** Estatísticas zeradas de um time (resp. 10). */
export function emptyTeamStats(): TeamMatchStats {
  return {
    possessionSeconds: 0,
    possessionPct: 50,
    shots: 0,
    shotsOnTarget: 0,
    shotsBlocked: 0,
    shotsOffTarget: 0,
    passesCompleted: 0,
    passesFailed: 0,
    tackles: 0,
    interceptions: 0,
    chancesCreated: 0,
    corners: 0,
    fouls: 0,
    yellowCards: 0,
    redCards: 0,
  };
}

/** Recuperação no intervalo (resp. 5, 30/11): de min a max pontos conforme Capacidade de recuperação (1–100). Faixa PROVISÓRIA. */
export const HALF_TIME_RECOVERY = { min: 10, max: 30 } as const;
export function halfTimeRecoveryOf(p: Player): number {
  const a = p.attributes.physical.recoveryCapacity;
  return HALF_TIME_RECOVERY.min + (HALF_TIME_RECOVERY.max - HALF_TIME_RECOVERY.min) * ((a - 1) / 99);
}
/** Aplica a recuperação do intervalo a todos os jogadores em campo (altera `s`). TODO Fase 9: intervalo com tela/substituições. */
export function applyHalfTimeRecovery(s: MatchState): void {
  for (const ps of s.players) ps.energy = Math.min(100, ps.energy + halfTimeRecoveryOf(s.roster[ps.playerId]!));
}

/**
 * Substituição em jogo (resp. 11, 30/11; pedido do VISUAL). Puro: devolve novo estado sem reiniciar.
 * O reserva `inPlayer` (ficha do elenco, passada pela interface) entra no lugar de `outId` na mesma
 * posição nas duas formações (com e sem posse), na posição atual dele em campo, com energia 100
 * (PROVISÓRIO — Doc. Mestre não define), herda instruções individuais? NÃO: as do titular são removidas.
 * Quem sai não volta (`state.substitutedOut`). O limite de 5 trocas / 3 paradas fica na interface (contador
 * informativo em `state.substitutions`). Evento 'substitution'. Lança Error em casos inválidos.
 */
export function substitute(state: MatchState, side: Side, outId: string, inPlayer: Player): MatchState {
  const inId = inPlayer.id;
  const out = state.players.find((p) => p.playerId === outId);
  if (!out) throw new Error(`Substituição inválida: ${outId} não está em campo`);
  if (out.side !== side) throw new Error(`Substituição inválida: ${outId} não é do time ${side}`);
  if (state.players.some((p) => p.playerId === inId)) throw new Error(`Substituição inválida: ${inId} já está em campo`);
  if (state.substitutedOut?.includes(inId)) throw new Error(`Substituição inválida: ${inId} já saiu e não pode voltar`);
  if (state.finished) throw new Error('Substituição inválida: partida encerrada');
  const s = cloneState(state);
  const key = side === 'home' ? 'homeSetup' : 'awaySetup';
  const setup = s[key];
  const ind = { ...(setup.individualInstructions ?? {}) };
  delete ind[outId];
  s[key] = {
    ...setup,
    slotsWithBall: setup.slotsWithBall.map((id) => (id === outId ? inId : id)),
    slotsWithoutBall: setup.slotsWithoutBall.map((id) => (id === outId ? inId : id)),
    individualInstructions: Object.keys(ind).length ? ind : undefined,
  };
  s.roster = { ...state.roster, [inId]: structuredClone(inPlayer) };
  const ps = s.players.find((p) => p.playerId === outId)!;
  ps.playerId = inId;
  ps.shirtNumber = inPlayer.shirtNumber;
  ps.energy = 100;
  ps.reactionTimer = 0;
  if (s.ball.carrierId === outId) s.ball.carrierId = inId;
  for (const k of ['presserId', 'intendedReceiverId', 'passerId'] as const) if (s.ball[k] === outId) s.ball[k] = inId;
  if (s.ball.presserIds) s.ball.presserIds = s.ball.presserIds.map((id) => (id === outId ? inId : id));
  s.substitutedOut = [...(state.substitutedOut ?? []), outId];
  addStoppage(s);
  const cnt = s.substitutions ?? { home: 0, away: 0 };
  s.substitutions = { ...cnt, [side]: cnt[side] + 1 };
  s.events.push({ t: s.timeSeconds, type: 'substitution', side, text: `Substituição: ${state.roster[outId]?.name ?? outId} → ${inPlayer.name}` });
  return s;
}

/** Troca a instrução "Bola livre" (resp. 5) de um time durante a partida (puro). Lança Error fora de 1–10. */
export function setLooseBallChasers(state: MatchState, side: Side, n: number): MatchState {
  if (!Number.isInteger(n) || n < 1 || n > 10) throw new Error('Bola livre: número de jogadores deve ser inteiro de 1 a 10');
  const s = cloneState(state);
  const key = side === 'home' ? 'homeSetup' : 'awaySetup';
  s[key] = { ...s[key], looseBallChasers: n };
  return s;
}
