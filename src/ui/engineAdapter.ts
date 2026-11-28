// Converte o MatchState do motor (src/game-engine) para o PartidaView da interface.
// Motor: origem no canto inferior esquerdo (y para cima). Tela: y para baixo → y' = 68 - y.
import { autoTeamSetup, createDemoClubs, withFormationWithoutBall, createMatch, setPossession, step } from '../game-engine/index';
import type { Club, FormationId, MatchConfig, MatchState, TeamSetup } from '../game-engine/types';
import { PITCH_WIDTH } from '../game-engine/types';
import type { FontePartida } from './fonte';
import type { CoresClube, PartidaView } from './viewModel';

/** passo fixo da simulação (segundos de jogo) */
export const PASSO_SIM = 0.1;

export function coresDoClube(c: Club): CoresClube {
  return { camisa: c.colors.primary, numero: corLegivel(c.colors.primary, c.colors.secondary) };
}

/** usa a cor secundária para o número se tiver contraste; senão branco/preto. */
function corLegivel(fundo: string, preferida: string): string {
  const lum = (hex: string) => {
    const h = hex.replace('#', '');
    if (h.length < 6) return 0.5;
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  if (Math.abs(lum(fundo) - lum(preferida)) > 0.35) return preferida;
  return lum(fundo) > 0.5 ? '#111111' : '#ffffff';
}

export function paraView(s: MatchState, casa: Club, fora: Club): PartidaView {
  return {
    jogadores: s.players.map((p) => ({
      id: p.playerId,
      numero: p.shirtNumber,
      lado: p.side === 'home' ? 0 : 1,
      x: p.pos.x,
      y: PITCH_WIDTH - p.pos.y,
      goleiro: p.isGoalkeeper,
      rotulo: p.slotLabel,
      nome: s.roster?.[p.playerId]?.name,
      energia: p.energy,
    })),
    bola: { x: s.ball.pos.x, y: PITCH_WIDTH - s.ball.pos.y, z: s.ball.z },
    clubes: [
      { nome: casa.name, cores: coresDoClube(casa), goleiro: '#f2c230' },
      { nome: fora.name, cores: coresDoClube(fora), goleiro: '#7e3fbf' },
    ],
    placar: [s.score.home, s.score.away],
    segundos: s.timeSeconds,
    posse: s.possession === 'home' ? 0 : s.possession === 'away' ? 1 : null,
    periodo: s.finished ? 'fim' : s.period === 1 ? 'primeiro' : 'segundo',
  };
}

/**
 * Escalação de demonstração com formações diferentes com e sem posse,
 * para que a troca de posse produza movimento visível (Doc. Mestre 5.1).
 * O motor distribui os mesmos 11 pela proximidade (withFormationWithoutBall).
 */
function setupDemo(c: Club, comBola: FormationId, semBola: FormationId): TeamSetup {
  return withFormationWithoutBall(autoTeamSetup(c, comBola), semBola);
}

export function criarFonteMotor(seed = 1, duracaoTempo?: number): FontePartida {
  const [casa, fora] = createDemoClubs(seed);
  const config: MatchConfig = {
    seed,
    ...(duracaoTempo ? { halfLengthSeconds: duracaoTempo } : {}),
    homeSetup: setupDemo(casa, '4-3-3', '4-4-2'),
    awaySetup: setupDemo(fora, '4-2-3-1', '4-5-1'),
  };
  let estado: MatchState = createMatch(casa, fora, config);
  let anterior: MatchState = estado; // para interpolar entre passos fixos (movimento suave a 60 fps)
  let acumulado = 0;
  return {
    nome: 'motor',
    reiniciar() { estado = createMatch(casa, fora, config); anterior = estado; acumulado = 0; },
    avancar(dt) {
      acumulado += dt;
      // passo fixo: resultado não depende da taxa de quadros
      while (acumulado >= PASSO_SIM && !estado.finished) {
        anterior = estado;
        estado = step(estado, PASSO_SIM);
        acumulado -= PASSO_SIM;
      }
    },
    ler: () => interpolar(paraView(anterior, casa, fora), paraView(estado, casa, fora), acumulado / PASSO_SIM),
    terminou: () => estado.finished,
    trocarPosse() { estado = setPossession(estado, estado.possession === 'home' ? 'away' : 'home'); anterior = estado; },
  };
}

/**
 * Mistura visual entre dois passos (a = anterior, b = atual, f em 0..1).
 * Não altera o estado do motor; não interpola através da troca de lados no intervalo.
 */
export function interpolar(a: PartidaView, b: PartidaView, f: number): PartidaView {
  const k = Math.max(0, Math.min(1, f));
  if (k === 0 || a.periodo !== b.periodo) return b;
  const lerp = (x: number, y: number) => x + (y - x) * k;
  return {
    ...b,
    jogadores: b.jogadores.map((j, i) => {
      const ja = a.jogadores[i];
      return ja && ja.id === j.id ? { ...j, x: lerp(ja.x, j.x), y: lerp(ja.y, j.y) } : j;
    }),
    bola: { ...b.bola, x: lerp(a.bola.x, b.bola.x), y: lerp(a.bola.y, b.bola.y) },
  };
}
