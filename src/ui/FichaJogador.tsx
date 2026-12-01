// Fase 2, item 116: ficha individual do jogador (57 atributos, 4 antropométricas, Profissionalismo).
// Só exibe dados do motor; rótulos em português vêm de ATTRIBUTE_LABELS_PT.
import { ATTRIBUTE_LABELS_PT, GOALKEEPER_ATTRIBUTE_LABELS_PT, GOALKEEPER_KEYS, MENTAL_KEYS, PHYSICAL_KEYS, TECHNICAL_KEYS } from '../game-engine/index';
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

const num = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

export function FichaJogador({ jogador, aoFechar }: { jogador: Player; aoFechar: () => void }) {
  const a = jogador.anthropometrics;
  return (
    <div className="ficha" data-testid="ficha-jogador">
      <header>
        <h3>{jogador.shirtNumber} · {jogador.name}</h3>
        <button onClick={aoFechar} data-testid="ficha-fechar" aria-label={t('fechar')}>×</button>
      </header>
      <p className="ficha-resumo">
        {jogador.age} {t('anos')} · {num(a.heightCm)} cm · {num(a.weightKg)} kg · {t('gordura')} {num(a.bodyFatPercent)}% · {t('massaMuscular')} {num(a.muscleMassKg)} kg
        {jogador.wingspanCm !== undefined && <> · {t('envergadura')} {num(jogador.wingspanCm)} cm</>}
        · <b>{t('profissionalismo')}: {jogador.professionalism}</b>
      </p>
      <div className="ficha-grupos">
        {/* resp. 8 (30/11): no goleiro, os atributos de goleiro substituem os técnicos de linha */}
        {jogador.goalkeeping
          ? <Grupo titulo={t('goleiroAtributos')} chaves={GOALKEEPER_KEYS} valores={jogador.goalkeeping as unknown as Record<string, number>} rotulos={GOALKEEPER_ATTRIBUTE_LABELS_PT as Record<string, string>} />
          : <Grupo titulo={t('tecnicos')} chaves={TECHNICAL_KEYS} valores={jogador.attributes.technical as unknown as Record<string, number>} />}
        <Grupo titulo={t('fisicos')} chaves={PHYSICAL_KEYS} valores={jogador.attributes.physical as unknown as Record<string, number>} />
        <Grupo titulo={t('mentais')} chaves={MENTAL_KEYS} valores={jogador.attributes.mental as unknown as Record<string, number>} />
      </div>
    </div>
  );
}
