// Estado de exemplo (4-4-2 x 4-3-3) para desenhar enquanto o motor não existe.
// Clubes fictícios.
import type { JogadorView, PartidaView } from './viewModel';

const f442: [number, number][] = [
  [5, 34], [20, 10], [18, 26], [18, 42], [20, 58], [38, 10], [36, 27], [36, 41], [38, 58], [48, 28], [48, 40],
];
const f433: [number, number][] = [
  [5, 34], [20, 8], [17, 26], [17, 42], [20, 60], [33, 22], [30, 34], [33, 46], [46, 12], [49, 34], [46, 56],
];

export function criarPartidaDemo(): PartidaView {
  const jogadores: JogadorView[] = [];
  f442.forEach(([x, y], i) => jogadores.push({ id: `a${i}`, numero: i + 1, lado: 0, x, y, goleiro: i === 0 }));
  f433.forEach(([x, y], i) => jogadores.push({ id: `b${i}`, numero: i + 1, lado: 1, x: 105 - x, y: 68 - y, goleiro: i === 0 }));
  return {
    jogadores,
    bola: { x: 52.5, y: 34 },
    clubes: [
      { nome: 'Atlético Serra Azul', cores: { camisa: '#1f5fbf', numero: '#ffffff' }, goleiro: '#f2c230' },
      { nome: 'União Vale Verde', cores: { camisa: '#d8d8d8', numero: '#b3261e' }, goleiro: '#2b2b2b' },
    ],
    placar: [0, 0],
    segundos: 0,
    periodo: 'primeiro',
  };
}
