import { useEffect, useRef, useState } from 'react';
import { FootballField } from './FootballField';
import { PainelPartida, ResumoFinal, UltimoLance } from './PainelPartida';
import { Escalacao } from './Escalacao';
import { Tatica } from './Tatica';
import type { FontePartida } from './fonte';
import { t } from './i18n';
import type { PartidaView } from './viewModel';
import { apitarPara, somLigado, definirSom } from './apito';
import type { LojaRascunhos } from './rascunho';
import { golRecente, tempoExibido } from './viewModel';
import { adversarioBloqueadoAtivo } from './fontePadrao';
import { useTelaAcesa } from './telaAcesa';

// Resp. 12 do Ricardo (30/11): só 4x, 8x e 16x (1x = tempo real). Padrão 4x.
// 16x: ~16 s de jogo por segundo = ~160 passos de 0,1 s/s (vários passos por quadro em fonte.avancar).
export const VELOCIDADES = [4, 8, 16] as const;
type Velocidade = (typeof VELOCIDADES)[number];

declare global {
  interface Window { __fm?: { ler: () => PartidaView; fonte: string; rodando: () => boolean; avancar: (dtSegundos: number) => void } }
}

export function App({ fonte, aviso }: { fonte: FontePartida; aviso?: string }) {
  const [partida, setPartida] = useState<PartidaView>(() => fonte.ler());
  const [rodando, setRodando] = useState(false);
  const [iniciado, setIniciado] = useState(false);
  const [velocidade, setVelocidade] = useState<Velocidade>(4);
  const [erro, setErro] = useState<string | null>(null);
  // Resp. 15: "Modo análise" liga/desliga os destaques (portador, passe, pressionador); começa ligado
  const [analise, setAnalise] = useState(true);
  const bloqueado = (lado: 0 | 1) => lado === 1 && adversarioBloqueadoAtivo();
  const [aba, setAba] = useState<'partida' | 'escalacao' | 'tatica'>('partida');
  // alterações não aplicadas na Escalação/Tática: sobrevivem à troca de aba e de time
  const loja = useRef<LojaRascunhos>(new Map()).current;
  const velRef = useRef<Velocidade>(4);
  velRef.current = velocidade;
  const rodandoRef = useRef(false);
  rodandoRef.current = rodando;
  useTelaAcesa(rodando); // celular: tela não apaga com a partida rodando
  // apito do árbitro a cada evento novo em que ele participa (falta, cartão, gol, pênalti, intervalo, fim)
  const [som, setSom] = useState(somLigado());
  const nEventos = useRef(0);
  useEffect(() => {
    const evs = partida.eventos ?? [];
    if (evs.length > nEventos.current && nEventos.current > 0) apitarPara(evs.slice(nEventos.current).map((e) => e.tipo));
    nEventos.current = evs.length;
  }, [partida]);

  useEffect(() => {
    window.__fm = { ler: () => fonte.ler(), fonte: fonte.nome, rodando: () => rodandoRef.current,
      // passo manual (só para testes: avança o motor sem o relógio e redesenha)
      avancar: (dt) => { fonte.avancar(dt); fonte.consumirIntervalo?.(); setPartida(fonte.ler()); } };
  }, [fonte]);

  // laço de animação: tempo real × velocidade
  useEffect(() => {
    if (!rodando) return;
    let id = 0;
    let anterior = performance.now();
    const quadro = (agora: number) => {
      const dt = Math.min(0.25, (agora - anterior) / 1000); // evita saltos após aba inativa
      anterior = agora;
      try {
        fonte.avancar(dt * velRef.current);
        setPartida(fonte.ler());
        if (fonte.terminou()) { setRodando(false); return; }
        if (fonte.consumirIntervalo?.()) { setRodando(false); return; } // resp. 5 (01/12): pausa sozinho no intervalo
      } catch (e) {
        setErro(String(e));
        setRodando(false);
        console.error(e);
        return;
      }
      id = requestAnimationFrame(quadro);
    };
    id = requestAnimationFrame(quadro);
    return () => cancelAnimationFrame(id);
  }, [rodando, fonte]);

  // Atalhos de teclado (acessibilidade): Espaço = iniciar/pausar/continuar;
  // Só na aba Partida e fora de campos/botões (que já tratam Espaço sozinhos).
  useEffect(() => {
    if (aba !== 'partida') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.ctrlKey || e.altKey || e.metaKey) return;
      const alvo = e.target as HTMLElement | null;
      if (alvo && /^(BUTTON|INPUT|SELECT|TEXTAREA|A)$/.test(alvo.tagName)) return;
      if (fonte.terminou()) return;
      e.preventDefault();
      setRodando((r) => !r);
      setIniciado(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [aba, fonte]);

  const reiniciar = () => { fonte.reiniciar(); setPartida(fonte.ler()); setRodando(false); setIniciado(false); setErro(null); };
  const [casa, fora] = partida.clubes;
  const gol = golRecente(partida);
  const periodo = partida.periodo === 'fim' ? t('fimDeJogo')
    : partida.noIntervalo ? t('intervalo')
    : partida.periodo === 'segundo' ? t('segundoTempo')
    : partida.periodo === 'intervalo' ? t('intervalo') : t('primeiroTempo');

  return (
    <div className="app">
      <header className="placar" data-testid="placar" role="group" aria-label={t('placarAria')}>
        <span className="time casa">
          <i className="cor" style={{ background: casa.cores.camisa }} />
          {partida.posse === 0 && <b className="bola-posse" title={t('posse')}>●</b>}
          <span className="nome-time" data-testid="nome-casa" title={casa.nome}>{casa.nome}</span>
        </span>
        <span className={`gols${gol !== null ? ' gol-recente' : ''}`} data-testid="gols" role="status" aria-live="polite">{partida.placar[0]} – {partida.placar[1]}
          {gol !== null && <span className="aviso-gol" data-testid="aviso-gol" style={{ borderColor: partida.clubes[gol].cores.camisa }}>{t('gol')} {partida.clubes[gol].nome}</span>}
        </span>
        <span className="time fora">
          <span className="nome-time" data-testid="nome-fora" title={fora.nome}>{fora.nome}</span>
          {partida.posse === 1 && <b className="bola-posse" title={t('posse')}>●</b>}
          <i className="cor" style={{ background: fora.cores.camisa }} />
        </span>
        <span className="relogio" data-testid="relogio">{tempoExibido(partida.segundos, partida)}</span>
        <span className="periodo">{periodo}</span>
      </header>

      {fonte.escalacao && (
        <nav className="abas">
          <button data-testid="aba-partida" className={aba === 'partida' ? 'ativo' : ''} aria-current={aba === 'partida' ? 'page' : undefined} onClick={() => setAba('partida')}>{t('abaPartida')}</button>
          <button data-testid="aba-escalacao" className={aba === 'escalacao' ? 'ativo' : ''} aria-current={aba === 'escalacao' ? 'page' : undefined} onClick={() => { setRodando(false); setAba('escalacao'); }}>{t('abaEscalacao')}</button>
          {fonte.taticas && <button data-testid="aba-tatica" className={aba === 'tatica' ? 'ativo' : ''} aria-current={aba === 'tatica' ? 'page' : undefined} onClick={() => { setRodando(false); setAba('tatica'); }}>{t('abaTatica')}</button>}
        </nav>
      )}

      {aba === 'tatica' && fonte.taticas ? (
        <Tatica loja={loja} bloqueado={bloqueado} tat={fonte.taticas} esc={fonte.escalacao} ind={fonte.individuais} aoAlterarEmJogo={() => setPartida(fonte.ler())} nomes={[casa.nome, fora.nome]} aoAplicar={() => { setPartida(fonte.ler()); setIniciado(fonte.ler().segundos > 0); }} />
      ) : aba === 'escalacao' && fonte.escalacao ? (
        <Escalacao loja={loja} esc={fonte.escalacao} aoAplicar={() => { setPartida(fonte.ler()); setIniciado(false); setErro(null); }}
          subs={fonte.substituicoes} emAndamento={partida.segundos > 0 && !fonte.terminou()} bloqueado={bloqueado}
          emCampo={(l) => fonte.ler().jogadores.filter((j) => j.lado === l).map((j) => j.id)}
          energiaDe={(l, id) => fonte.ler().jogadores.find((j) => j.lado === l && j.id === id)?.energia}
          aoSubstituir={() => setPartida(fonte.ler())} />
      ) : (<>
      {partida.noIntervalo && (
        <div className="faixa-intervalo" data-testid="faixa-intervalo" role="status">
          <span><b>{t('intervalo')}.</b> {t('faixaIntervalo')}</span>
          <button className="principal" data-testid="int-continuar" onClick={() => { setRodando(true); setIniciado(true); }}>{t('continuar')}</button>
          {fonte.substituicoes && <button data-testid="int-subs" onClick={() => setAba('escalacao')}>{t('substituicoes')}</button>}
          {fonte.taticas && <button data-testid="int-tatica" onClick={() => setAba('tatica')}>{t('abaTatica')}</button>}
        </div>
      )}
      {partida.periodo === 'fim' && <ResumoFinal partida={partida} />}
      <FootballField partida={partida} analise={analise} />
      {/* celular: o último lance logo abaixo do campo (a lista completa fica bem abaixo); o leitor de tela usa a lista */}
      <UltimoLance partida={partida} />

      <footer className="controles">
        <button data-testid="btn-iniciar" onClick={() => { setRodando(!rodando); setIniciado(true); }} disabled={fonte.terminou()}>
          {fonte.terminou() ? t('fimDeJogo') : rodando ? t('pausar') : iniciado ? t('continuar') : t('iniciar')}
        </button>
        <button data-testid="btn-reiniciar" onClick={reiniciar}>{t('reiniciar')}</button>
        <span className="grupo-vel" role="group" aria-label={t('velocidade')}>
          <span className="rotulo">{t('velocidade')}:</span>
          {VELOCIDADES.map((v) => (
            <button key={v} data-testid={`vel-${v}`} className={v === velocidade ? 'ativo' : ''} aria-pressed={v === velocidade} onClick={() => setVelocidade(v)}>
              {v}x
            </button>
          ))}
        </span>
        <button data-testid="btn-som" className={som ? 'ativo' : ''} aria-pressed={som} title={t('dicaSom')}
          onClick={() => { definirSom(!som); setSom(!som); if (!som) apitarPara(['kickoff']); }}>{som ? t('somLigado') : t('somDesligado')}</button>
        <button data-testid="btn-analise" className={analise ? 'ativo' : ''} title={t('dicaAnalise')} aria-pressed={analise}
          onClick={() => setAnalise(!analise)}>{t('modoAnalise')}</button>
        {fonte.automatico && (
          <button data-testid="btn-auto" className={partida.automatico ? 'ativo' : ''} title={t('dicaAutomatico')}
            onClick={() => { fonte.automatico!.definir(!fonte.automatico!.ligado()); setPartida(fonte.ler()); }} disabled={fonte.terminou()}>
            {partida.automatico ? t('automaticoLigado') : t('automaticoDesligado')}
          </button>
        )}
        {/* botões de teste (Fases 5–6): só com o jogo automático desligado */}
        {fonte.trocarPosse && !partida.automatico && (
          <button data-testid="btn-posse" onClick={() => { fonte.trocarPosse?.(); setPartida(fonte.ler()); }} disabled={fonte.terminou()}>
            {t('trocarPosse')}
          </button>
        )}
        {fonte.passeCurto && !partida.automatico && (
          <button data-testid="btn-passe" onClick={() => { fonte.passeCurto?.(); setPartida(fonte.ler()); }} disabled={fonte.terminou()}>
            {t('passeCurto')}
          </button>
        )}
        <span className="status">
          {erro ? `${t('erroMotor')}: ${erro}` : aviso ?? (fonte.nome === 'motor' ? t('motorConectado') : t('aguardandoMotor'))}
        </span>
      </footer>

      <PainelPartida partida={partida} />
      </>)}
    </div>
  );
}
