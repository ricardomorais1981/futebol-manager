// Acha sementes para o smoke test (o motor muda a calibração e os resultados por semente mudam).
// Imprime JSON: { gol: semente com o 1º gol cedo (<= 90 s), tatica: semente em que a IA muda a tática }.
import { criarFonteMotor } from '../../src/ui/engineAdapter';

function acharGol(): number | null {
  for (let seed = 1; seed <= 400; seed++) {
    const f = criarFonteMotor(seed, undefined, true);
    for (let s = 0; s < 90; s++) {
      f.avancar(1);
      if (f.ler().ultimoChute?.resultado === 'goal') return seed;
    }
  }
  return null;
}

function acharTatica(): number | null {
  for (let seed = 1; seed <= 20; seed++) {
    const f = criarFonteMotor(seed, undefined, true, true);
    while (!f.terminou()) {
      f.avancar(30);
      if (f.consumirIntervalo?.()) continue;
      if (f.ler().eventos?.some((e) => e.tipo === 'tacticChange')) return seed;
    }
  }
  return null;
}

console.log(JSON.stringify({ gol: acharGol(), tatica: acharTatica() }));
