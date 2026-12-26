// Fase 2, item 116: ficha individual do jogador (57 atributos, 4 antropométricas, Profissionalismo).
// Só exibe dados do motor; rótulos em português vêm de ATTRIBUTE_LABELS_PT.
import { useEffect, useRef } from 'react';
import { ATTRIBUTE_LABELS_PT, DETAILED_POSITIONS, DETAILED_POSITION_LABELS_PT, GOALKEEPER_ATTRIBUTE_LABELS_PT, GOALKEEPER_KEYS, MENTAL_KEYS, PHYSICAL_KEYS, TECHNICAL_KEYS } from '../game-engine/index';
import type { Player } from '../game-engine/types';
import { t } from './i18n';

function Grupo({ titulo, chaves, valores, rotulos = ATTRIBUTE_LABELS_PT as Record<string, string> }: { titulo: string; chaves: readonly string[]; valores: Record<string, number>; rotulos?: Record<string, string> }) {
  return (
    <section className="ficha-grupo">
      <h4>{titulo} ({chaves.length})</h4>
      <ul>
        {chaves.map((k) => (
          <li key={k} data-testid="ficha-atributo">
            <span className="rot">{rotulos[k] ?? k}</span>
            <span className="barra"><i style={{ width: `${valores[k]}%` }} /></span>
            <span className="val">{valores[k]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Experiência por posição detalhada (lista enxuta de 10). Só aparece quando o motor preenche
 * `Player.positionExperience` (hoje o demo ainda não preenche). Só lê o dado — não calcula nada.
 */
function ExperienciaPosicoes({ exp }: { exp: NonNullable<Player['positionExperience']> }) {
  return (
    <section className="ficha-grupo" data-testid="ficha-experiencia">
      <h4>{t('experienciaPosicao')}</h4>
      <ul>
        {DETAILED_POSITIONS.map((p) => {
          const v = exp[p];
          return (
            <li key={p} data-testid="ficha-exp-posicao">
              <span className="rot">{DETAILED_POSITION_LABELS_PT[p]}</span>
              <span className="barra"><i style={{ width: `${v ?? 0}%` }} /></span>
              <span className="val">{v ?? t('semDados')}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const num = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

export function FichaJogador({ jogador, aoFechar }: { jogador: Player; aoFechar: () => void }) {
  const a = jogador.anthropometrics;
  // ao abrir (ou trocar de jogador) leva a tela e o foco até a ficha: no celular ela fica bem abaixo da lista.
  // Ao fechar, o foco volta ao botão que a abriu.
  const caixa = useRef<HTMLDivElement | null>(null);
  const origem = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ativo = document.activeElement;
    if (ativo instanceof HTMLElement && ativo !== document.body && !el.contains(ativo)) origem.current = ativo;
    el.focus({ preventScroll: true });
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.top > window.innerHeight * 0.6) el.scrollIntoView({ block: 'start' });
  }, [jogador.id]);
  const fechar = () => { aoFechar(); origem.current?.focus(); };
  // teclado: Esc fecha a ficha
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar(); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  });
  return (
    <div className="ficha" ref={caixa} tabIndex={-1} data-testid="ficha-jogador" role="region" aria-label={jogador.name}>
      <header>
        <h3>{jogador.shirtNumber} · {jogador.name}</h3>
        <button onClick={fechar} data-testid="ficha-fechar" aria-label={t('fechar')}>×</button>
      </header>
      <p className="ficha-resumo">
        {jogador.age} {t('anos')} · {t('peDominante')}: {t(jogador.dominantFoot === 'left' ? 'peEsquerdo' : jogador.dominantFoot === 'both' ? 'peAmbos' : 'peDireito')} · {num(a.heightCm)} cm · {num(a.weightKg)} kg · {t('gordura')} {num(a.bodyFatPercent)}% · {t('massaMuscular')} {num(a.muscleMassKg)} kg
        {jogador.wingspanCm !== undefined && <> · {t('envergadura')} {num(jogador.wingspanCm)} cm</>}
        {' '}· <b>{t('profissionalismo')}: {jogador.professionalism}</b>
      </p>
      <div className="ficha-grupos">
        {/* resp. 8 (30/11): no goleiro, os atributos de goleiro substituem os técnicos de linha */}
        {jogador.goalkeeping
          ? <Grupo titulo={t('goleiroAtributos')} chaves={GOALKEEPER_KEYS} valores={jogador.goalkeeping as unknown as Record<string, number>} rotulos={GOALKEEPER_ATTRIBUTE_LABELS_PT as Record<string, string>} />
          : <Grupo titulo={t('tecnicos')} chaves={TECHNICAL_KEYS} valores={jogador.attributes.technical as unknown as Record<string, number>} />}
        <Grupo titulo={t('fisicos')} chaves={PHYSICAL_KEYS} valores={jogador.attributes.physical as unknown as Record<string, number>} />
        <Grupo titulo={t('mentais')} chaves={MENTAL_KEYS} valores={jogador.attributes.mental as unknown as Record<string, number>} />
      </div>
      {jogador.positionExperience && <div className="ficha-grupos"><ExperienciaPosicoes exp={jogador.positionExperience} /></div>}
    </div>
  );
}
