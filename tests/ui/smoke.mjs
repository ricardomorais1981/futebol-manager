// Teste de fumaça da interface: build → abre dist/index.html no Chrome headless.
// Uso: node tests/ui/smoke.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const shots = join(root, 'tests/ui/screenshots');
mkdirSync(shots, { recursive: true });

const falhas = [];
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'FALHA'} ${msg}`); if (!cond) falhas.push(msg); };

execFileSync(join(root, 'node_modules/.bin/tsx'), [join(root, 'tests/ui/unit.ts')], { stdio: 'inherit' });
execFileSync(process.execPath, [join(root, 'scripts/build.mjs')], { stdio: 'inherit' });

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 820 } });
  const erros = [];
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  page.on('pageerror', (e) => erros.push(String(e)));

  await page.goto(pathToFileURL(join(root, 'dist/index.html')).href);
  await page.waitForSelector('canvas#campo');

  const dims = await page.$eval('canvas#campo', (c) => ({ w: c.clientWidth, h: c.clientHeight }));
  ok(dims.w > 300 && dims.h > 200, `canvas existe e tem tamanho (${dims.w}x${dims.h})`);
  ok(Math.abs(dims.w / dims.h - 113 / 76) < 0.02, `proporção mantida (${(dims.w / dims.h).toFixed(3)} ≈ 1.487)`);

  const fonte = await page.evaluate(() => window.__fm?.fonte);
  const ini = await page.evaluate(() => window.__fm.ler());
  ok(ini.jogadores.length === 22, `22 jogadores no estado (${ini.jogadores.length})`);
  await page.screenshot({ path: join(shots, '01-inicial.png') });

  // geometria: pixels brancos nas marcas oficiais (escala igual à de src/ui/pitch.ts, dpr = 1)
  const brancos = await page.$eval('canvas#campo', (c) => {
    const ctx = c.getContext('2d');
    const w = c.width, h = c.height;
    const px = Math.min(w / 113, h / 76), ox = (w - 105 * px) / 2, oy = (h - 68 * px) / 2;
    const pontos = { 'marca pênalti esq (11,34)': [11, 34], 'marca pênalti dir (94,34)': [94, 34],
      'meio-campo (52.5,2)': [52.5, 2], 'canto (0,0)': [0, 0], 'grande área (16.5,20)': [16.5, 20],
      'pequena área (99.5,30)': [99.5, 30], 'círculo central (52.5+9.15,34)': [61.65, 34] };
    const r = {};
    for (const [nome, [x, y]] of Object.entries(pontos)) {
      const d = ctx.getImageData(Math.round(ox + x * px) - 1, Math.round(oy + y * px) - 1, 3, 3).data;
      let max = 0;
      for (let i = 0; i < d.length; i += 4) max = Math.max(max, Math.min(d[i], d[i + 1], d[i + 2]));
      r[nome] = max > 140; // grama: canal mínimo ~50; linha antisserrilhada: >140
    }
    return r;
  });
  for (const [nome, branco] of Object.entries(brancos)) ok(branco, `linha desenhada em ${nome}`);

  // redimensionamento
  await page.setViewportSize({ width: 800, height: 700 });
  await page.waitForTimeout(200);
  const dims2 = await page.$eval('canvas#campo', (c) => ({ w: c.clientWidth, h: c.clientHeight }));
  ok(dims2.w < dims.w && Math.abs(dims2.w / dims2.h - dims.w / dims.h) < 0.02, `redimensiona mantendo proporção (${dims2.w}x${dims2.h})`);
  await page.screenshot({ path: join(shots, '02-redimensionado.png') });
  await page.setViewportSize({ width: 1280, height: 820 });

  // animação
  await page.click('[data-testid=vel-4]');
  if (fonte === 'motor') {
    // o motor só movimenta em transições de posse (bola parada até a Fase 6)
    ok(await page.$('[data-testid=btn-posse]') !== null, '[motor] botão de troca de posse presente');
    await page.click('[data-testid=btn-posse]');
  }
  await page.click('[data-testid=btn-iniciar]');
  await page.waitForTimeout(2500);
  const depois = await page.evaluate(() => window.__fm.ler());
  ok(depois.segundos > ini.segundos + 5, `relógio avança com 4x (${ini.segundos.toFixed(1)}s → ${depois.segundos.toFixed(1)}s)`);
  const relogio = await page.textContent('[data-testid=relogio]');
  ok(/^\d{2}:\d{2}$/.test(relogio ?? ''), `cronômetro exibido (${relogio})`);
  if (fonte === 'motor') {
    let movidos = 0, maxDesloc = 0, foraDoCampo = 0;
    depois.jogadores.forEach((j, i) => {
      const d = Math.hypot(j.x - ini.jogadores[i].x, j.y - ini.jogadores[i].y);
      if (d > 0.05) movidos++;
      maxDesloc = Math.max(maxDesloc, d);
      if (j.x < -3 || j.x > 108 || j.y < -3 || j.y > 71 || !Number.isFinite(j.x + j.y)) foraDoCampo++;
    });
    const dtJogo = depois.segundos - ini.segundos;
    ok(movidos > 0, `[motor] jogadores se movem (${movidos}/22, deslocamento máx ${maxDesloc.toFixed(1)} m em ${dtJogo.toFixed(1)} s de jogo)`);
    ok(maxDesloc <= dtJogo * 10.5, `[motor] velocidade plausível (≤ ~10 m/s)`);
    ok(foraDoCampo === 0, `[motor] ninguém fora do campo/NaN (${foraDoCampo})`);
  } else {
    console.log('AVISO motor não conectado: teste de movimento pulado (fonte demo)');
  }
  // dica ao passar o mouse no camisa da casa mais próximo do centro
  if (fonte === 'motor') {
    const alvo = await page.$eval('canvas#campo', (c) => {
      const j = window.__fm.ler().jogadores.find((q) => q.lado === 0 && !q.goleiro);
      const r = c.getBoundingClientRect();
      const px = Math.min(r.width / 113, r.height / 76);
      return { x: r.left + (r.width - 105 * px) / 2 + j.x * px, y: r.top + (r.height - 68 * px) / 2 + j.y * px, nome: j.nome };
    });
    await page.mouse.move(alvo.x, alvo.y);
    const dica = await page.waitForSelector('[data-testid=dica]', { timeout: 2000 }).then((e) => e.textContent()).catch(() => null);
    ok(!!dica && !!alvo.nome && dica.includes(alvo.nome), `dica do jogador ao passar o mouse (${dica})`);
  }
  await page.screenshot({ path: join(shots, '03-rodando.png') });

  await page.click('[data-testid=btn-iniciar]'); // pausa
  const p1 = await page.evaluate(() => window.__fm.ler().segundos);
  await page.waitForTimeout(500);
  const p2 = await page.evaluate(() => window.__fm.ler().segundos);
  ok(p1 === p2, 'pausa congela o relógio');

  // partida curta (?tempo=6 → 2 tempos de 6 s): intervalo troca os lados e o jogo termina
  if (fonte === 'motor') {
    await page.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?tempo=6');
    await page.waitForSelector('canvas#campo');
    const gkCasaX0 = await page.evaluate(() => window.__fm.ler().jogadores.find((j) => j.lado === 0 && j.goleiro).x);
    await page.click('[data-testid=vel-4]');
    await page.click('[data-testid=btn-iniciar]');
    await page.waitForFunction(() => window.__fm.ler().periodo === 'fim', null, { timeout: 10000 }).catch(() => {});
    const fim = await page.evaluate(() => window.__fm.ler());
    ok(fim.periodo === 'fim', `[motor] partida termina (período=${fim.periodo}, relógio ${fim.segundos.toFixed(1)} s)`);
    const gkCasaX1 = fim.jogadores.find((j) => j.lado === 0 && j.goleiro).x;
    ok(gkCasaX0 < 52.5 && gkCasaX1 > 52.5, `[motor] 2º tempo com lados trocados (goleiro da casa x ${gkCasaX0.toFixed(1)} → ${gkCasaX1.toFixed(1)})`);
    ok((await page.textContent('.periodo')) === 'Fim de jogo', 'placar mostra "Fim de jogo"');
    ok(await page.$eval('[data-testid=btn-iniciar]', (b) => b.disabled), 'botão Iniciar desabilitado no fim');
    await page.screenshot({ path: join(shots, '04-fim-de-jogo.png') });
  }

  ok(erros.length === 0, `sem erros no console${erros.length ? ': ' + erros.join(' | ') : ''}`);
  console.log(`fonte: ${fonte}; capturas em ${shots}`);
} finally {
  await browser.close();
}
if (falhas.length) { console.log(`\n${falhas.length} falha(s)`); process.exit(1); }
console.log('\nSMOKE OK');
