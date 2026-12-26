// Converte o MatchState do motor (src/game-engine) para o PartidaView da interface.
// Motor: origem no canto inferior esquerdo (y para cima). Tela: y para baixo → y' = 68 - y.
import { autoTeamSetup, createDemoClubs, aiTeamSetup, withFormationWithoutBall, createMatch, setPossession, step, validateTeamSetup, defaultCollectiveInstructions, validateCollectiveInstructions, setCollectiveInstructions, giveBall, shortPass, setPlayerIndividualInstructions, setAutoPlay, substitute, looseBallChasersOf, LOOSE_BALL_CHASERS_MAX, setLooseBallChasers, aiManagerInit, aiManagerReview } from '../game-engine/index';
import type { AiManagerMemory } from '../game-engine/index';
import type { Club, FormationId, IndividualInstructions, MatchConfig, MatchState, TeamSetup } from '../game-engine/types';
import { PITCH_WIDTH } from '../game-engine/types';
import type { FontePartida, SituacaoSubstituicoes } from './fonte';
import type { CoresClube, EstatisticasView, PartidaView } from './viewModel';
import { CHAVES_ESTATISTICAS } from './viewModel';

/** Regra de substituições (resp. 11 do Ricardo, 30/11): até 5 trocas em no máximo 3 paradas (+ intervalo). */
export const LIMITE_TROCAS = 5;
export const LIMITE_PARADAS = 3;
/** segundos de jogo após o evento halfTime em que uma parada ainda conta como "intervalo" (PROVISÓRIO) */
export const JANELA_INTERVALO = 1;

/** substitute(state, side, outId, inPlayer) do motor (30/11 noite). A interface controla o limite de trocas/paradas. */
export function funcaoSubstituir(): typeof substitute | undefined {
  return typeof substitute === 'function' ? substitute : undefined;
}

/** escanteios/faltas/cartões só existem com a Fase 9 do motor (hoje sempre 0 em stats) → "—" até lá */
export const FASE9_PRONTA = true;
/** escanteios reais em `stats.corners` desde 02/12 (COMUNICACAO [07:40]); faltas/cartões seguem "—" (Doc. Mestre não define faltas) */
export const ESCANTEIOS_PRONTOS = true;

type Par = [number | null, number | null];
const vazio = (): Par => [null, null];

/**
 * Estatísticas (resp. 10). Preferência: MatchState.stats do motor (formato sugerido em COMUNICACAO.md;
 * TODO confirmar nomes quando o MOTOR publicar). Sem stats: contagem provisória pelos eventos
 * (finalizações, no gol = gol + defesa, desarmes, interceptações); o resto fica "—".
 */
export function estatisticasView(s: MatchState): EstatisticasView {
  const r = Object.fromEntries(CHAVES_ESTATISTICAS.map((k) => [k, vazio()])) as unknown as EstatisticasView;
  const st = (s as unknown as { stats?: { home?: Record<string, unknown>; away?: Record<string, unknown> } }).stats;
  if (st && st.home && st.away) {
    const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    const par = (k: string): Par => [n(st.home![k]), n(st.away![k])];
    r.finalizacoes = par('shots');
    r.finalizacoesNoGol = par('shotsOnTarget');
    r.finalizacoesParaFora = par('shotsOffTarget');
    r.finalizacoesBloqueadas = par('shotsBlocked');
    r.passesCertos = par('passesCompleted');
    r.passesErrados = par('passesFailed');
    r.desarmes = par('tackles');
    r.interceptacoes = par('interceptions');
    r.oportunidadesCriadas = par('chancesCreated');
    if (ESCANTEIOS_PRONTOS || FASE9_PRONTA) r.escanteios = par('corners');
    if (FASE9_PRONTA) {
      r.faltas = par('fouls');
      r.cartoesAmarelos = par('yellowCards');
      r.cartoesVermelhos = par('redCards');
    }
    r.acertoPasses = [0, 1].map((i) => {
      const c = r.passesCertos[i], e = r.passesErrados[i];
      return c !== null && e !== null && c + e > 0 ? Math.round((100 * c) / (c + e)) : null;
    }) as Par;
    r.origem = 'motor';
    return r;
  }
  const c = { shot: [0, 0], noGol: [0, 0], fora: [0, 0], bloq: [0, 0], tackle: [0, 0], interception: [0, 0] };
  for (const e of s.events) {
    if (!e.side) continue;
    const i = e.side === 'home' ? 0 : 1;
    if (e.type === 'shot') c.shot[i]++;
    else if (e.type === 'goal') c.noGol[i]++;
    else if (e.type === 'save') c.noGol[1 - i]++; // side do save = time do goleiro
    else if (e.type === 'shotOffTarget') c.fora[i]++;
    else if (e.type === 'shotBlocked') c.bloq[1 - i]++; // side do bloqueio = time do defensor
    else if (e.type === 'tackle') c.tackle[i]++;
    else if (e.type === 'interception') c.interception[i]++;
  }
  r.finalizacoes = c.shot as Par;
  r.finalizacoesNoGol = c.noGol as Par;
  r.finalizacoesParaFora = c.fora as Par;
  r.finalizacoesBloqueadas = c.bloq as Par;
  r.desarmes = c.tackle as Par;
  r.interceptacoes = c.interception as Par;
  r.origem = 'eventos';
  return r;
}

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

type EventoView = NonNullable<PartidaView['eventos']>[number];
// Cache: a lista de eventos cresce a partida toda (milhares com autoPlay) e paraView roda a cada quadro.
// Os objetos de evento do motor são imutáveis, então cada um é convertido uma vez só.
const cacheEventos = new WeakMap<MatchState['events'][number], EventoView>();
const cacheEventosIA = new WeakMap<MatchState['events'][number], EventoView>();
/** decisões da IA da Fase 8: trocas e mudanças táticas do visitante quando ele é controlado pela IA */
const TIPOS_IA = ['substitution', 'tacticChange'];
function eventosView(evs: MatchState['events'], marcarIA = false): EventoView[] {
  const cache = marcarIA ? cacheEventosIA : cacheEventos;
  return evs.map((e) => {
    let v = cache.get(e);
    if (!v) {
      v = { segundos: e.t, texto: e.text, tipo: e.type, ...(e.origin ? { origem: e.origin } : {}), ...(e.reason ? { motivo: e.reason } : {}), ...(e.side ? { lado: e.side === 'home' ? 0 as const : 1 as const } : {}),
        ...(marcarIA && e.side === 'away' && TIPOS_IA.includes(e.type) ? { ia: true as const } : {}) };
      cache.set(e, v);
    }
    return v;
  });
}

export function paraView(s: MatchState, casa: Club, fora: Club, posseSegundos?: [number, number], marcarIA = false): PartidaView {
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
      ...(s.cards?.[p.playerId]?.yellow ? { amarelos: s.cards[p.playerId]!.yellow } : {}),
    })),
    bola: { x: s.ball.pos.x, y: PITCH_WIDTH - s.ball.pos.y, z: s.ball.z },
    clubes: [
      { nome: casa.name, cores: coresDoClube(casa), goleiro: '#f2c230' },
      { nome: fora.name, cores: coresDoClube(fora), goleiro: '#7e3fbf' },
    ],
    placar: [s.score.home, s.score.away],
    segundos: s.timeSeconds,
    // Fase 9: acréscimos (só leitura de campos do motor; ausentes = relógio cru)
    ...(!s.noStoppage ? { duracaoTempo: s.halfLengthSeconds } : {}),
    ...(s.addedSeconds !== undefined && !s.noStoppage ? { acrescimo: s.addedSeconds } : {}),
    ...(s.firstHalfEndSeconds !== undefined && !s.noStoppage ? { fimPrimeiroTempo: s.firstHalfEndSeconds } : {}),
    posse: s.possession === 'home' ? 0 : s.possession === 'away' ? 1 : null,
    periodo: s.finished ? 'fim' : s.period === 1 ? 'primeiro' : 'segundo',
    ...(s.ball.carrierId ? { portadorId: s.ball.carrierId } : {}),
    ...(!s.ball.carrierId && s.ball.intendedReceiverId ? { destinatarioId: s.ball.intendedReceiverId } : {}),
    ...(s.ball.carrierId && s.ball.presserId ? { pressionadorId: s.ball.presserId } : {}),
    ...(s.ball.carrierId && s.ball.presserIds?.length ? { pressionadoresIds: s.ball.presserIds } : {}),
    // Fase 9: bola parada esperando o cobrador (lateral/escanteio) — só leitura de `ball.restart`
    ...(s.ball.restart ? { reinicio: { tipo: s.ball.restart.type, lado: s.ball.restart.side === 'home' ? 0 as const : 1 as const } }
      : s.ball.freeKick ? { reinicio: { tipo: 'freeKick' as const, lado: s.ball.freeKick.side === 'home' ? 0 as const : 1 as const } } : {}),
    ...(s.ball.freeKick?.wall?.length ? { barreiraIds: s.ball.freeKick.wall } : {}),
    ...(s.lastShot ? { ultimoChute: {
      segundos: s.lastShot.t,
      lado: s.lastShot.side === 'home' ? 0 as const : 1 as const,
      de: { x: s.lastShot.from.x, y: PITCH_WIDTH - s.lastShot.from.y },
      para: { x: s.lastShot.to.x, y: PITCH_WIDTH - s.lastShot.to.y },
      resultado: s.lastShot.outcome,
    } } : {}),
    automatico: s.autoPlay ?? false,
    eventos: eventosView(s.events, marcarIA),
    estatisticas: estatisticasView(s),
    // posse: do motor (stats.possessionSeconds) quando existir; senão a contada pela interface
    ...(s.stats ? { posseSegundos: [s.stats.home.possessionSeconds, s.stats.away.possessionSeconds] as [number, number] } : posseSegundos ? { posseSegundos } : {}),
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

/**
 * @param automatico partida "joga sozinha" (MatchConfig.autoPlay do motor: decisão de passe,
 *   condução, bola livre, pressão). Desligado, só os botões de teste movem a bola.
 */
export function criarFonteMotor(seed = 1, duracaoTempo?: number, automatico = false, adversarioIA = false): FontePartida {
  const [casa, fora] = createDemoClubs(seed);
  let config: MatchConfig = {
    seed,
    ...(duracaoTempo ? { halfLengthSeconds: duracaoTempo } : {}),
    autoPlay: automatico,
    homeSetup: setupDemo(casa, '4-3-3', '4-4-2'),
    // resp. 14 (30/11): com o adversário bloqueado, a escalação do visitante é a da IA (Fase 8: aiTeamSetup)
    awaySetup: adversarioIA ? aiTeamSetup(fora) : setupDemo(fora, '4-2-3-1', '4-5-1'),
  };
  let estado: MatchState = createMatch(casa, fora, config);
  let anterior: MatchState = estado; // para interpolar entre passos fixos (movimento suave a 60 fps)
  let acumulado = 0;
  // Fase 8: IA adaptativa do visitante (só com o adversário bloqueado); memória nova a cada partida
  let memoriaIA: AiManagerMemory | null = adversarioIA ? aiManagerInit(estado, 'away') : null;
  const novaMemoriaIA = () => { memoriaIA = adversarioIA ? aiManagerInit(estado, 'away') : null; };
  let posse: [number, number] = [0, 0]; // segundos de posse contados pela interface
  // substituições: "marcha" muda sempre que o jogo anda; trocas na mesma marcha = mesma parada
  let marcha = 0;
  let intervaloPendente = false;
  const novaSub = () => ({ trocas: 0, paradas: 0, marcha: -1, sairam: [] as string[], entraram: [] as string[] });
  let subs = [novaSub(), novaSub()];
  const noIntervalo = () => {
    if (estado.period !== 2) return false;
    const ht = [...estado.events].reverse().find((e) => e.type === 'halfTime');
    return !!ht && estado.timeSeconds - ht.t <= JANELA_INTERVALO;
  };
  const situacao = (lado: 0 | 1): SituacaoSubstituicoes => ({
    trocas: subs[lado].trocas, paradas: subs[lado].paradas, sairam: [...subs[lado].sairam], entraram: [...subs[lado].entraram],
    expulsos: (estado.sentOff ?? []).filter((id) => (lado === 0 ? casa : fora).squad.some((p) => p.id === id)),
    paradaAtualContada: subs[lado].marcha === marcha, noIntervalo: noIntervalo(),
  });
  const contarPosse = (s: MatchState, dt: number) => {
    if (s.possession === 'home') posse = [posse[0] + dt, posse[1]];
    else if (s.possession === 'away') posse = [posse[0], posse[1] + dt];
  };
  return {
    nome: 'motor',
    reiniciar() { estado = createMatch(casa, fora, config); novaMemoriaIA(); anterior = estado; acumulado = 0; posse = [0, 0]; subs = [novaSub(), novaSub()]; marcha++; intervaloPendente = false; },
    avancar(dt) {
      acumulado += dt;
      if (acumulado >= PASSO_SIM && !estado.finished) marcha++;
      // passo fixo: resultado não depende da taxa de quadros
      while (acumulado >= PASSO_SIM && !estado.finished) {
        anterior = estado;
        contarPosse(estado, PASSO_SIM);
        const periodoAntes = estado.period;
        estado = step(estado, PASSO_SIM);
        if (memoriaIA) { const r = aiManagerReview(estado, 'away', fora, memoriaIA); estado = r.state; memoriaIA = r.memory; }
        acumulado -= PASSO_SIM;
        // resp. 5 (01/12): para no instante do intervalo; a interface pausa (trocas ali não contam como parada)
        if (periodoAntes === 1 && estado.period === 2) { intervaloPendente = true; acumulado = 0; break; }
      }
    },
    ler: () => ({ ...interpolar(paraView(anterior, casa, fora), paraView(estado, casa, fora, posse, !!memoriaIA), acumulado / PASSO_SIM),
      ...(noIntervalo() && !estado.finished ? { noIntervalo: true } : {}) }),
    terminou: () => estado.finished,
    consumirIntervalo() { const v = intervaloPendente; intervaloPendente = false; return v; },
    escalacao: {
      clubes: () => [casa, fora],
      setups: () => [config.homeSetup!, config.awaySetup!],
      setupsPartida: () => [estado.homeSetup, estado.awaySetup],
      aplicar(lado, setup) {
        const erros = validateTeamSetup(lado === 0 ? casa : fora, setup);
        if (erros.length) return erros;
        config = lado === 0 ? { ...config, homeSetup: setup } : { ...config, awaySetup: setup };
        estado = createMatch(casa, fora, config); novaMemoriaIA(); anterior = estado; acumulado = 0; posse = [0, 0]; subs = [novaSub(), novaSub()]; marcha++;
        return [];
      },
    },
    taticas: {
      ler: (lado) => structuredClone((lado === 0 ? estado.homeSetup : estado.awaySetup).instructions ?? defaultCollectiveInstructions()),
      // tática do início da partida (para destacar o que a IA mudou); o config não é alterado pela IA
      inicial: (lado) => structuredClone((lado === 0 ? config.homeSetup : config.awaySetup)?.instructions ?? defaultCollectiveInstructions()),
      aplicar(lado, ins) {
        const erros = validateCollectiveInstructions(ins);
        if (erros.length) return erros;
        const side = lado === 0 ? 'home' : 'away';
        estado = setCollectiveInstructions(estado, side, ins); anterior = estado;
        // vale também ao reiniciar
        if (lado === 0) config = { ...config, homeSetup: { ...config.homeSetup!, instructions: structuredClone(ins) } };
        else config = { ...config, awaySetup: { ...config.awaySetup!, instructions: structuredClone(ins) } };
        return [];
      },
      bolaLivre: {
        ler: (lado) => looseBallChasersOf(lado === 0 ? estado.homeSetup : estado.awaySetup),
        aplicar(lado, n) {
          if (!Number.isInteger(n) || n < 1 || n > LOOSE_BALL_CHASERS_MAX) return [`Bola livre: inteiro de 1 a ${LOOSE_BALL_CHASERS_MAX}`];
          const chave = lado === 0 ? 'homeSetup' : 'awaySetup';
          try {
            estado = setLooseBallChasers(estado, lado === 0 ? 'home' : 'away', n); anterior = estado;
          } catch (e) {
            return [(e as Error).message];
          }
          config = { ...config, [chave]: { ...config[chave]!, looseBallChasers: n } };
          return [];
        },
      },
    },
    substituicoes: {
      disponivel: () => funcaoSubstituir() !== undefined,
      situacao,
      substituir(lado, outId, inId) {
        const fn = funcaoSubstituir();
        if (!fn) return ['O motor ainda não tem substitute() (pedido em COMUNICACAO.md).'];
        const jogador = (lado === 0 ? casa : fora).squad.find((p) => p.id === inId);
        if (!jogador) return [`Jogador ${inId} não está no elenco.`];
        if (estado.finished) return ['A partida terminou.'];
        if (estado.timeSeconds <= 0) return ['Antes do início use a Escalação.'];
        const sb = subs[lado];
        if (sb.trocas >= LIMITE_TROCAS) return [`Limite de ${LIMITE_TROCAS} substituições atingido.`];
        if (sb.sairam.includes(inId)) return ['Jogador substituído não pode voltar.'];
        const novaParada = sb.marcha !== marcha && !noIntervalo();
        if (novaParada && sb.paradas >= LIMITE_PARADAS) return [`Limite de ${LIMITE_PARADAS} paradas para substituição atingido (o intervalo não conta).`];
        try {
          estado = fn(estado, lado === 0 ? 'home' : 'away', outId, jogador); anterior = estado;
        } catch (e) {
          return [(e as Error).message];
        }
        if (novaParada) sb.paradas++;
        sb.marcha = marcha;
        sb.trocas++;
        sb.sairam.push(outId);
        sb.entraram.push(inId);
        return [];
      },
    },
    automatico: {
      ligado: () => estado.autoPlay ?? false,
      definir(on) {
        estado = setAutoPlay(estado, on); anterior = estado;
        config = { ...config, autoPlay: on }; // vale também ao reiniciar
      },
    },
    individuais: {
      aplicar(lado, playerId, ins) {
        const side = lado === 0 ? 'home' : 'away';
        try {
          estado = setPlayerIndividualInstructions(estado, side, playerId, ins); anterior = estado;
        } catch (e) {
          return [(e as Error).message];
        }
        // vale também ao reiniciar (só para quem é titular no início: quem entrou depois volta ao banco)
        const chave = lado === 0 ? 'homeSetup' : 'awaySetup';
        if (!config[chave]!.slotsWithBall.includes(playerId)) return [];
        const ind = { ...(config[chave]!.individualInstructions ?? {}) } as Record<string, IndividualInstructions>;
        if (ins) ind[playerId] = structuredClone(ins); else delete ind[playerId];
        config = { ...config, [chave]: { ...config[chave]!, individualInstructions: ind } };
        return [];
      },
    },
    passeCurto() {
      // TESTE (Fase 6): ainda não há decisão automática de passe no motor.
      // Sem portador, entrega a bola ao jogador de linha mais próximo dela (do time com a posse, ou da casa).
      let s = estado;
      if (!s.ball.carrierId) {
        const lado = s.possession ?? 'home';
        const cand = s.players.filter((p) => p.side === lado && !p.isGoalkeeper);
        const d = (p: { pos: { x: number; y: number } }) => Math.hypot(p.pos.x - s.ball.pos.x, p.pos.y - s.ball.pos.y);
        cand.sort((a, b) => d(a) - d(b));
        if (!cand[0]) return;
        s = giveBall(s, cand[0].playerId);
      }
      const portador = s.players.find((p) => p.playerId === s.ball.carrierId);
      if (!portador) return;
      const dist = (p: { pos: { x: number; y: number } }) => Math.hypot(p.pos.x - portador.pos.x, p.pos.y - portador.pos.y);
      const companheiro = s.players
        .filter((p) => p.side === portador.side && p.playerId !== portador.playerId && dist(p) <= 30)
        .sort((a, b) => dist(a) - dist(b))[0];
      if (companheiro) s = shortPass(s, portador.playerId, companheiro.playerId);
      estado = s; anterior = s;
    },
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
      // por id (um expulso sai da lista e desloca os índices — Fase 9)
      const ja = a.jogadores[i]?.id === j.id ? a.jogadores[i] : a.jogadores.find((x) => x.id === j.id);
      return ja ? { ...j, x: lerp(ja.x, j.x), y: lerp(ja.y, j.y) } : j;
    }),
    bola: { ...b.bola, x: lerp(a.bola.x, b.bola.x), y: lerp(a.bola.y, b.bola.y) },
  };
}
