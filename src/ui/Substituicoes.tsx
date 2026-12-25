// Resp. 11 do Ricardo (30/11): substituições com o jogo pausado — até 5 trocas em no máximo
// 3 paradas (+ intervalo). O reserva entra no lugar do titular na mesma posição nas duas formações
// (feito pelo motor: substitute(state, side, outId, inId)). A interface só conta trocas/paradas.
import { useState } from 'react';
import type { Club } from '../game-engine/types';
import type { FontePartida } from './fonte';
import { LIMITE_PARADAS, LIMITE_TROCAS } from './engineAdapter';
import { t } from './i18n';

type Subs = NonNullable<FontePartida['substituicoes']>;

export function Substituicoes({ subs, clube, lado, emCampo, aoSubstituir, posicaoDe, energiaDe, adequacaoDe }: {
  subs: Subs; clube: Club; lado: 0 | 1; emCampo: string[]; aoSubstituir: () => void;
  /** nome da posição detalhada atual do jogador em campo (formação com posse), se houver */
  posicaoDe?: (id: string) => string | undefined;
  /** energia atual de quem está em campo */
  energiaDe?: (id: string) => number | undefined;
  /** adequação (cálculo do motor) do reserva na posição de quem sai */
  adequacaoDe?: (saiId: string, entraId: string) => number | undefined;
}) {
  const sit = subs.situacao(lado);
  const disponivel = subs.disponivel();
  const nome = (id: string) => { const p = clube.squad.find((q) => q.id === id); return p ? `${p.shirtNumber} · ${p.name}` : id; };
  const emCampoSet = new Set(emCampo);
  const saem = emCampo.filter((id) => clube.squad.some((p) => p.id === id));
  const entram = clube.squad.filter((p) => !emCampoSet.has(p.id) && !sit.sairam.includes(p.id) && !(sit.expulsos ?? []).includes(p.id)).map((p) => p.id);
  const [sai, setSai] = useState<string>('');
  const [entra, setEntra] = useState<string>('');
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const saiId = saem.includes(sai) ? sai : saem[0] ?? '';
  const entraId = entram.includes(entra) ? entra : entram[0] ?? '';
  const esgotado = sit.trocas >= LIMITE_TROCAS || (!sit.paradaAtualContada && !sit.noIntervalo && sit.paradas >= LIMITE_PARADAS);
  const substituir = () => {
    const e = subs.substituir(lado, saiId, entraId);
    setMsg(e.length ? { ok: false, texto: e.join('; ') } : { ok: true, texto: `${t('substituicaoFeita')}: ${nome(saiId)} → ${nome(entraId)}` });
    if (!e.length) { setSai(''); setEntra(''); aoSubstituir(); }
  };
  return (
    <section className="substituicoes" data-testid="substituicoes">
      <h3>{t('substituicoes')}</h3>
      <p className="contador" data-testid="sub-contador">
        {t('trocas')}: <b>{sit.trocas}/{LIMITE_TROCAS}</b> · {t('paradas')}: <b>{sit.paradas}/{LIMITE_PARADAS}</b>
        {sit.noIntervalo && <span className="intervalo"> · {t('intervaloNaoConta')}</span>}
        {sit.paradaAtualContada && !sit.noIntervalo && <span> · {t('paradaJaContada')}</span>}
      </p>
      <label>{t('sai')}
        <select data-testid="sub-sai" value={saiId} onChange={(e: { target: { value: string } }) => setSai(e.target.value)}>
          {saem.map((id) => <option key={id} value={id}>{nome(id)}{posicaoDe?.(id) ? ` (${posicaoDe(id)})` : ''}{energiaDe?.(id) !== undefined ? ` · ${t('energia')} ${Math.floor(energiaDe(id)!)}` : ''}</option>)}
        </select>
      </label>
      <label>{t('entra')}
        <select data-testid="sub-entra" value={entraId} onChange={(e: { target: { value: string } }) => setEntra(e.target.value)}>
          {entram.map((id) => <option key={id} value={id}>{nome(id)}{adequacaoDe?.(saiId, id) !== undefined ? ` · ${t('adequacaoCurta')} ${adequacaoDe(saiId, id)}` : ''}</option>)}
        </select>
      </label>
      <button data-testid="sub-confirmar" disabled={!disponivel || esgotado || !saiId || !entraId} onClick={substituir}>{t('substituir')}</button>
      {!disponivel && <p className="nota" data-testid="sub-indisponivel">{t('substituicaoIndisponivel')}</p>}
      {msg && <p className={msg.ok ? 'ok' : 'erro'} data-testid={msg.ok ? 'sub-ok' : 'sub-erro'}>{msg.texto}</p>}
      {sit.entraram.length > 0 && (
        <ul className="sub-feitas" data-testid="sub-feitas">
          {sit.entraram.map((id, i) => <li key={id}>{nome(sit.sairam[i]!)} → {nome(id)}</li>)}
        </ul>
      )}
    </section>
  );
}
