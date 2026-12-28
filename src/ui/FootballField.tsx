// Componente do campo: canvas redimensionável que mantém a proporção 105x68 (+ margem).
import { useEffect, useRef, useState } from 'react';
import { PROPORCAO, calcularEscala, desenharCampo, desenharPartida } from './pitch';
import type { PartidaView } from './viewModel';
import { t } from './i18n';
import { carregarSprites } from './sprites';

export function FootballField({ partida, analise = true }: { partida: PartidaView | null; analise?: boolean }) {
  const caixaRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const partidaRef = useRef<PartidaView | null>(partida);
  partidaRef.current = partida;
  const analiseRef = useRef(analise);
  analiseRef.current = analise;

  const desenhar = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width / dpr, h = canvas.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const e = calcularEscala(w, h);
    desenharCampo(ctx, w, h, e);
    if (partidaRef.current) desenharPartida(ctx, partidaRef.current, e, analiseRef.current);
  };

  // redimensionamento mantendo proporção
  useEffect(() => {
    carregarSprites(() => desenhar());
    const caixa = caixaRef.current, canvas = canvasRef.current;
    if (!caixa || !canvas) return;
    const ajustar = () => {
      const largura = caixa.clientWidth;
      // tela baixa (celular deitado): o campo ocupa só o que sobra entre o topo dele e a linha dos controles
      const alturaMax = window.innerHeight <= 500
        ? window.innerHeight - (caixa.getBoundingClientRect().top + window.scrollY) - 54
        : window.innerHeight - 160;
      let w = largura, h = largura / PROPORCAO;
      if (h > alturaMax && alturaMax > 100) { h = alturaMax; w = h * PROPORCAO; }
      const dpr = window.devicePixelRatio || 1;
      canvas.style.width = `${Math.floor(w)}px`;
      canvas.style.height = `${Math.floor(h)}px`;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      desenhar();
    };
    const ro = new ResizeObserver(ajustar);
    ro.observe(caixa);
    window.addEventListener('resize', ajustar);
    ajustar();
    return () => { ro.disconnect(); window.removeEventListener('resize', ajustar); };
  }, []);

  useEffect(() => { desenhar(); }, [partida, analise]);

  // dica ao passar o mouse sobre um jogador (nome, posição, energia)
  const [dica, setDica] = useState<{ x: number; y: number; id: string; direita?: number } | null>(null);
  const aoMover = (ev: { clientX: number; clientY: number }) => {
    const canvas = canvasRef.current, p = partidaRef.current;
    if (!canvas || !p) return;
    const r = canvas.getBoundingClientRect();
    const mx = ev.clientX - r.left, my = ev.clientY - r.top;
    const e = calcularEscala(r.width, r.height);
    let melhor: { id: string; d: number } | null = null;
    // tela de toque: o dedo é bem menos preciso que o mouse, o alvo mínimo é maior (vale o jogador mais próximo)
    const raioMin = window.matchMedia('(pointer: coarse)').matches ? 22 : 10;
    for (const j of p.jogadores) {
      const d = Math.hypot(e.ox + j.x * e.px - mx, e.oy + j.y * e.px - my);
      if (d < Math.max(raioMin, 1.6 * e.px) && (!melhor || d < melhor.d)) melhor = { id: j.id, d };
    }
    // na metade direita a dica abre para a esquerda, para não sair da tela (celular)
    setDica(melhor ? { x: mx, y: my, id: melhor.id, ...(mx > r.width / 2 ? { direita: r.width - mx + 14 } : {}) } : null);
  };
  const jDica = dica && partida ? partida.jogadores.find((j) => j.id === dica.id) : undefined;

  return (
    <div className="campo-caixa" ref={caixaRef}>
      <div className="campo-interno">
        <canvas id="campo" ref={canvasRef} role="img" aria-label={t('campoAria')}
          onMouseMove={aoMover} onMouseLeave={() => setDica(null)} />
        {dica && jDica && (
          <div className="dica" data-testid="dica" style={dica.direita === undefined ? { left: dica.x + 14, top: dica.y + 14 } : { right: dica.direita, top: dica.y + 14 }}>
            <strong>{jDica.numero} · {jDica.nome ?? '—'}</strong>
            {jDica.rotulo && <span>{jDica.rotulo}</span>}
            {jDica.energia !== undefined && <span>{t('energia')}: {Math.round(jDica.energia)}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
