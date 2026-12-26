// Fase 10, item 144: indicadores de energia e estatísticas básicas.
// Só exibe dados que o motor já fornece (energia, posse, eventos).
// Resp. 10 do Ricardo (30/11): posse, finalizações (total/no gol), passes (certos/errados/%), desarmes,
// interceptações, oportunidades criadas, escanteios/faltas/cartões. Números do MatchState.stats do motor
// quando existir; senão contagem provisória pelos eventos e "—" no que o motor ainda não fornece.
import { t, origemEscanteio, motivoCartao } from './i18n';
import type { JogadorView, PartidaView } from './viewModel';
import { CHAVES_ESTATISTICAS, eventoRecente, faixaEnergia, percentualPosse, tempoExibido } from './viewModel';

function ListaEnergia({ partida, lado }: { partida: PartidaView; lado: 0 | 1 }) {
  const clube = partida.clubes[lado];
  const jogadores = partida.jogadores.filter((j) => j.lado === lado);
  return (
    <section className="painel-time" data-testid={`energia-${lado}`}>
      <h3><i className="cor" style={{ background: clube.cores.camisa }} />{clube.nome} — {t('energia')}</h3>
      <ul>
        {jogadores.map((j: JogadorView) => {
          const e = Math.max(0, Math.min(100, j.energia ?? 100));
          return (
            <li key={j.id} data-testid="linha-energia" title={`${j.nome ?? ''} ${e.toFixed(1)}`}
              className={j.id === partida.portadorId ? 'com-bola' : j.id === partida.pressionadorId || partida.pressionadoresIds?.includes(j.id) ? 'pressionando' : undefined}>
              <span className="num">{j.numero}</span>
              <span className="nome">{j.nome ?? '—'}{j.id === partida.portadorId && <b className="marca-bola" title={t('comABola')}> ●</b>}</span>
              <span className="pos">{j.rotulo ?? ''}</span>
              <span className="barra" role="meter" aria-label={`${t('energia')} ${j.nome ?? ''}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(e)}><i className={faixaEnergia(e)} style={{ width: `${e}%` }} /></span>
              <span className="valor" data-testid="valor-energia">{Math.floor(e)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function media(js: JogadorView[]): number | null {
  const vs = js.map((j) => j.energia).filter((v): v is number => typeof v === 'number');
  return vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null;
}

/** Resumo exibido ao fim do jogo: placar final e lista de gols. Só lê o que o motor já registrou nos eventos. */
export function ResumoFinal({ partida }: { partida: PartidaView }) {
  const gols = (partida.eventos ?? []).filter((e) => e.tipo === 'goal');
  const [casa, fora] = partida.clubes;
  return (
    <section className="resumo-final" data-testid="resumo-final" aria-label={t('resumoFinal')}>
      <h3>{t('resumoFinal')}</h3>
      <p className="resumo-placar" data-testid="resumo-placar">{t('placarFinal')}: {casa.nome} {partida.placar[0]} – {partida.placar[1]} {fora.nome}</p>
      <ul data-testid="resumo-gols">
        {gols.length === 0 && <li className="vazio">{t('semGols')}</li>}
        {gols.map((e, i) => (
          <li key={`${e.segundos}-${i}`}>
            {e.lado !== undefined && <i className="cor" style={{ background: partida.clubes[e.lado].cores.camisa }} />}
            <span className="min">{tempoExibido(e.segundos, partida)}</span> {(e.tipo === 'yellowCard' || e.tipo === 'redCard') && <i className={`icone-cartao ${e.tipo === 'redCard' ? 'verm' : 'amar'}`} data-testid="icone-cartao" aria-hidden="true" title={motivoCartao(e.motivo)} />}{e.texto}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Último evento registrado pelo motor, em uma linha (só aparece em telas estreitas, via CSS). */
export function UltimoLance({ partida }: { partida: PartidaView }) {
  const e = (partida.eventos ?? []).at(-1);
  return (
    <p className={`ultimo-lance${e?.tipo === 'goal' ? ' gol' : ''}`} data-testid="ultimo-lance" aria-hidden="true">
      {!e ? t('semEventos') : <>
        {e.lado !== undefined && <i className="cor" style={{ background: partida.clubes[e.lado].cores.camisa }} />}
        <span className="min">{tempoExibido(e.segundos, partida)}</span> <span className="txt">{e.texto}</span>
      </>}
    </p>
  );
}

export function PainelPartida({ partida }: { partida: PartidaView }) {
  const pp = percentualPosse(partida.posseSegundos);
  const mCasa = media(partida.jogadores.filter((j) => j.lado === 0));
  const mFora = media(partida.jogadores.filter((j) => j.lado === 1));
  const eventos = (partida.eventos ?? []).slice(-8).reverse();
  const fmt = (v: number | null, suf = '') => (v === null ? t('semDados') : `${Math.round(v)}${suf}`);
  return (
    <>
    <div className="painel">
      <ListaEnergia partida={partida} lado={0} />
      <section className="painel-centro">
        <h3>{t('estatisticas')}</h3>
        <table className="estat" data-testid="estatisticas">
          {/* diz de quem é cada coluna (no celular os painéis ficam empilhados) */}
          <thead>
            <tr>
              {[0, 1].map((l) => {
                const c = partida.clubes[l]!;
                const th = <th key={l} scope="col" className="estat-time" data-testid={`estat-time-${l}`}><i className="cor" style={{ background: c.cores.camisa }} />{c.nome}</th>;
                return l === 0 ? th : [<td key="meio" />, th];
              })}
            </tr>
          </thead>
          <tbody>
            <tr><td>{pp ? `${pp[0]}%` : t('semDados')}</td><th>{t('posseDeBola')}</th><td>{pp ? `${pp[1]}%` : t('semDados')}</td></tr>
            {partida.estatisticas && CHAVES_ESTATISTICAS.map((k) => {
              const [a, b] = partida.estatisticas![k];
              const suf = k === 'acertoPasses' ? '%' : '';
              return <tr key={k} data-testid={`estat-${k}`}><td>{fmt(a, suf)}</td><th>{t(k)}</th><td>{fmt(b, suf)}</td></tr>;
            })}
            <tr><td>{fmt(mCasa)}</td><th>{t('energiaMedia')}</th><td>{fmt(mFora)}</td></tr>
          </tbody>
        </table>
        {partida.estatisticas?.origem === 'eventos' && <p className="nota-estat" data-testid="estat-origem">{t('origemEventos')}</p>}
        <h3>{t('eventos')}</h3>
        <ol className="eventos" data-testid="eventos" role="log" aria-label={t('eventosAria')}>
          {eventos.length === 0 && <li className="vazio">{t('semEventos')}</li>}
          {eventos.map((e, i) => (
            <li key={`${e.segundos}-${i}`} data-tipo={e.tipo}
              className={`ev-${e.tipo ?? 'outro'}${e.lado !== undefined ? ` lado-${e.lado}` : ''}${eventoRecente(e.segundos, partida.segundos) ? ' recente' : ''}`}>
              {e.lado !== undefined && <i className="cor" style={{ background: partida.clubes[e.lado].cores.camisa }} />}
              <span className="min">{tempoExibido(e.segundos, partida)}</span> {(e.tipo === 'yellowCard' || e.tipo === 'redCard') && <i className={`icone-cartao ${e.tipo === 'redCard' ? 'verm' : 'amar'}`} data-testid="icone-cartao" aria-hidden="true" title={motivoCartao(e.motivo)} />}{e.texto}{e.ia && <b className="marca-ia" data-testid="marca-ia" title={t('iaMarcaDica')}> {t('iaMarca')}</b>}{e.tipo === 'yellowCard' && motivoCartao(e.motivo) && <small className="origem" data-testid="motivo-cartao"> ({motivoCartao(e.motivo)})</small>}{e.tipo === 'corner' && origemEscanteio(e.origem) && <small className="origem" data-testid="origem-escanteio"> ({origemEscanteio(e.origem)})</small>}</li>
          ))}
        </ol>
      </section>
      <ListaEnergia partida={partida} lado={1} />
    </div>
    </>
  );
}
