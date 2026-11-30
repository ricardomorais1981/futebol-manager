// Fase 10, item 144: indicadores de energia e estatísticas básicas.
// Só exibe dados que o motor já fornece (energia, posse, eventos).
// TODO (Pergunta para o Ricardo): quais estatísticas exibir além da posse (Doc. Mestre item 142 não lista).
import { t } from './i18n';
import type { JogadorView, PartidaView } from './viewModel';
import { eventoRecente, faixaEnergia, formatarRelogio, percentualPosse } from './viewModel';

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
              className={j.id === partida.portadorId ? 'com-bola' : j.id === partida.pressionadorId ? 'pressionando' : undefined}>
              <span className="num">{j.numero}</span>
              <span className="nome">{j.nome ?? '—'}{j.id === partida.portadorId && <b className="marca-bola" title={t('comABola')}> ●</b>}</span>
              <span className="pos">{j.rotulo ?? ''}</span>
              <span className="barra"><i className={faixaEnergia(e)} style={{ width: `${e}%` }} /></span>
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

export function PainelPartida({ partida }: { partida: PartidaView }) {
  const pp = percentualPosse(partida.posseSegundos);
  const mCasa = media(partida.jogadores.filter((j) => j.lado === 0));
  const mFora = media(partida.jogadores.filter((j) => j.lado === 1));
  const eventos = (partida.eventos ?? []).slice(-8).reverse();
  const fmt = (v: number | null, suf = '') => (v === null ? t('semDados') : `${Math.round(v)}${suf}`);
  return (
    <div className="painel">
      <ListaEnergia partida={partida} lado={0} />
      <section className="painel-centro">
        <h3>{t('estatisticas')}</h3>
        <table className="estat" data-testid="estatisticas">
          <tbody>
            <tr><td>{pp ? `${pp[0]}%` : t('semDados')}</td><th>{t('posseDeBola')}</th><td>{pp ? `${pp[1]}%` : t('semDados')}</td></tr>
            <tr><td>{fmt(mCasa)}</td><th>{t('energiaMedia')}</th><td>{fmt(mFora)}</td></tr>
          </tbody>
        </table>
        <h3>{t('eventos')}</h3>
        <ol className="eventos" data-testid="eventos">
          {eventos.length === 0 && <li className="vazio">{t('semEventos')}</li>}
          {eventos.map((e, i) => (
            <li key={`${e.segundos}-${i}`} data-tipo={e.tipo}
              className={`ev-${e.tipo ?? 'outro'}${e.lado !== undefined ? ` lado-${e.lado}` : ''}${eventoRecente(e.segundos, partida.segundos) ? ' recente' : ''}`}>
              {e.lado !== undefined && <i className="cor" style={{ background: partida.clubes[e.lado].cores.camisa }} />}
              <span className="min">{formatarRelogio(e.segundos)}</span> {e.texto}</li>
          ))}
        </ol>
      </section>
      <ListaEnergia partida={partida} lado={1} />
    </div>
  );
}
