// Apito do árbitro (só interface; WebAudio, sem arquivos de som). Toca a cada participação do árbitro.
// Padrões: 'curto' (falta, cartão, gol, pênalti, apito inicial), 'longo' (intervalo e fim: três toques longos).
let ctx: AudioContext | null = null;
let ligado = true;
try { ligado = localStorage.getItem('fm-som') !== '0'; } catch { /* sem armazenamento: segue ligado */ }

export function somLigado() { return ligado; }
export function definirSom(v: boolean) {
  ligado = v;
  try { localStorage.setItem('fm-som', v ? '1' : '0'); } catch { /* ignora */ }
}

/** tipos de evento do motor em que o árbitro apita, e o padrão de cada um */
const PADRAO: Record<string, 'curto' | 'longo'> = {
  kickoff: 'curto', foul: 'curto', yellowCard: 'curto', redCard: 'curto', penalty: 'curto', goal: 'curto',
  offside: 'curto', halfTime: 'longo', fullTime: 'longo',
};

function apitar(inicio: number, dur: number, c: AudioContext) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, inicio);
  g.gain.exponentialRampToValueAtTime(0.25, inicio + 0.02);
  g.gain.setValueAtTime(0.25, inicio + dur - 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
  g.connect(c.destination);
  // dois tons próximos + tremolo rápido dão o "trilado" do apito
  for (const f of [2900, 3100]) {
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f, inicio);
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.frequency.value = 38; lg.gain.value = 90;
    lfo.connect(lg); lg.connect(o.frequency);
    o.connect(g);
    o.start(inicio); lfo.start(inicio);
    o.stop(inicio + dur + 0.02); lfo.stop(inicio + dur + 0.02);
  }
}

/** toca o apito para o conjunto de tipos de evento novos (no máximo um apito por chamada) */
export function apitarPara(tipos: (string | undefined)[]) {
  if (!ligado || typeof window === 'undefined') return;
  const achados = tipos.map((t) => (t ? PADRAO[t] : undefined)).filter(Boolean) as ('curto' | 'longo')[];
  if (!achados.length) return;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + 0.02;
    if (achados.includes('longo')) { apitar(t0, 0.7, ctx); apitar(t0 + 0.9, 0.7, ctx); apitar(t0 + 1.8, 1.0, ctx); }
    else { apitar(t0, 0.35, ctx); }
  } catch { /* navegador sem áudio ou bloqueado: ignora */ }
}
