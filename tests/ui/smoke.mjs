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

  // ?auto=0: jogo automático desligado → testes de controle determinísticos (botões de teste, bloco tático)
  await page.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?auto=0');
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
  // Fase 10 item 144: painel de energia e estatísticas
  const linhas = await page.$$eval('[data-testid=linha-energia]', (ls) => ls.length);
  ok(linhas === 22, `painel de energia com 22 jogadores (${linhas})`);
  const painel = await page.evaluate(() => {
    const vals = [...document.querySelectorAll('[data-testid=valor-energia]')].map((e) => Number(e.textContent));
    const larguras = [...document.querySelectorAll('[data-testid=linha-energia] .barra i')].map((e) => parseFloat(e.style.width));
    const st = window.__fm.ler();
    const media = st.jogadores.reduce((a, j) => a + (j.energia ?? 100), 0) / st.jogadores.length;
    return { vals, larguras, media, estat: document.querySelector('[data-testid=estatisticas]')?.textContent ?? '', eventos: document.querySelectorAll('[data-testid=eventos] li').length };
  });
  ok(painel.vals.every((v) => v >= 0 && v <= 100) && painel.larguras.every((w, i) => Math.abs(w - painel.vals[i]) <= 1),
    `barras de energia entre 0 e 100 e coerentes com o valor (mín ${Math.min(...painel.vals)})`);
  ok(/Posse de bola/.test(painel.estat) && /Energia média/.test(painel.estat), `estatísticas exibidas (${painel.estat.replace(/\s+/g, ' ')})`);
  if (fonte === 'motor') {
    ok(painel.media < 100, `[motor] energia cai com o esforço (média ${painel.media.toFixed(2)})`);
    ok(/\d+%.*Posse de bola.*\d+%/.test(painel.estat), '[motor] percentual de posse exibido');
    ok(painel.eventos >= 1, `[motor] lista de eventos exibida (${painel.eventos})`);
  }
  await page.screenshot({ path: join(shots, '03-rodando.png'), fullPage: true });

  await page.click('[data-testid=btn-iniciar]'); // pausa
  const p1 = await page.evaluate(() => window.__fm.ler().segundos);
  await page.waitForTimeout(500);
  const p2 = await page.evaluate(() => window.__fm.ler().segundos);
  ok(p1 === p2, 'pausa congela o relógio');

  // Fase 6 (teste): passe curto do motor, bola em movimento, portador e evento em PT
  if (fonte === 'motor' && await page.$('[data-testid=btn-passe]')) {
    const b0 = await page.evaluate(() => window.__fm.ler().bola);
    await page.click('[data-testid=btn-passe]');
    const comPortador = await page.evaluate(() => window.__fm.ler().portadorId ?? null);
    // trajetória do passe (bola livre a caminho do destinatário): linha tracejada amarela no campo
    const dest = await page.evaluate(() => window.__fm.ler().destinatarioId ?? null);
    ok(!!dest, `[motor] destinatário do passe em curso identificado (${dest})`);
    const amarelos = await page.$eval('canvas#campo', (c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 180 && d[i + 2] < 140) n++;
      return n;
    });
    ok(amarelos > 30, `[motor] trajetória do passe desenhada (${amarelos} px amarelos)`);
    const recentes = await page.$$eval('[data-testid=eventos] li.recente', (l) => l.length);
    ok(recentes >= 1, `[motor] evento recente destacado (${recentes})`);
    await page.screenshot({ path: join(shots, '10-trajetoria-passe.png'), fullPage: true });
    await page.click('[data-testid=btn-iniciar]');
    await page.waitForTimeout(1200);
    await page.click('[data-testid=btn-iniciar]');
    const st = await page.evaluate(() => window.__fm.ler());
    const mov = Math.hypot(st.bola.x - b0.x, st.bola.y - b0.y);
    const textoEv = await page.textContent('[data-testid=eventos]');
    ok(mov > 1 && Number.isFinite(mov), `[motor] bola se move após o passe (${mov.toFixed(1)} m)`);
    ok(/Passe curto/.test(textoEv ?? ''), `[motor] evento de passe na lista (${(textoEv ?? '').slice(0, 80)})`);
    ok(!!comPortador || !!st.portadorId, `[motor] portador identificado (${comPortador ?? st.portadorId})`);
    await page.screenshot({ path: join(shots, '08-passe.png'), fullPage: true });
  }

  // tela de escalação (Fases 2–3)
  if (fonte === 'motor') {
    await page.click('[data-testid=aba-escalacao]');
    await page.waitForSelector('[data-testid=tela-escalacao]');
    const slotsCom = await page.$$eval('[data-testid^=esc-com-]', (l) => l.length);
    ok(slotsCom === 11, `escalação: 11 posições na formação com posse (${slotsCom})`);
    const nRes = await page.$$eval('[data-testid=esc-reservas] li', (l) => l.length);
    ok(nRes === 12, `escalação: 12 reservas listados (elenco de 23) (${nRes})`);
    await page.selectOption('[data-testid=esc-form-com]', '3-5-2');
    await page.selectOption('[data-testid=esc-form-sem]', '5-3-2');
    // um reserva entra na posição 9
    const reservaId = await page.$eval('[data-testid=esc-com-9]', (sel) => [...sel.options].find((o) => o.textContent.includes('(reserva)')).value);
    await page.selectOption('[data-testid=esc-com-9]', reservaId);
    const adeq = await page.$$eval('[data-testid=esc-adequacao]', (l) => l.map((e) => Number(e.textContent)));
    ok(adeq.length === 22 && adeq.every((v) => v >= 1 && v <= 100), `escalação: Adequação à Função 1–100 em cada posição (${adeq.length})`);
    await page.click('[data-testid=esc-ficha-9]');
    await page.waitForSelector('[data-testid=ficha-jogador]');
    const ficha = await page.evaluate(() => ({
      n: document.querySelectorAll('[data-testid=ficha-atributo]').length,
      txt: document.querySelector('[data-testid=ficha-jogador]').textContent,
    }));
    ok(ficha.n === 57 && /Profissionalismo: \d+/.test(ficha.txt) && /Passe curto/.test(ficha.txt), `ficha do jogador com 57 atributos e Profissionalismo (${ficha.n})`);
    await page.screenshot({ path: join(shots, '05-escalacao.png'), fullPage: true });
    await page.click('[data-testid=esc-aplicar]');
    const aplicou = await page.$('[data-testid=esc-ok]');
    const errosEsc = await page.$('[data-testid=esc-erros]').then((e) => e?.textContent());
    ok(!!aplicou && !errosEsc, `escalação aplicada sem erros de validação${errosEsc ? ': ' + errosEsc : ''}`);
    await page.click('[data-testid=aba-partida]');
    await page.waitForSelector('canvas#campo');
    const st = await page.evaluate(() => window.__fm.ler());
    const ids = st.jogadores.filter((j) => j.lado === 0).map((j) => j.id);
    ok(ids.includes(reservaId) && st.segundos === 0, `[motor] partida reiniciada com o reserva em campo (${reservaId})`);
    const rot = st.jogadores.filter((j) => j.lado === 0).map((j) => j.rotulo);
    ok(rot.filter((r) => /^DEF/.test(r ?? '')).length === 3, `[motor] casa em 3-5-2 com posse (rótulos: ${rot.join(',')})`);
  }

  // tela tática (Fase 4 / item 145): instruções coletivas aplicadas na partida
  if (fonte === 'motor' && await page.$('[data-testid=aba-tatica]')) {
    const mediaX = () => page.evaluate(() => {
      const js = window.__fm.ler().jogadores.filter((j) => j.lado === 0 && !j.goleiro);
      return js.reduce((a, j) => a + j.x, 0) / js.length;
    });
    const x0 = await mediaX();
    await page.click('[data-testid=aba-tatica]');
    await page.waitForSelector('[data-testid=tela-tatica]');
    const nCom = await page.$$eval('[data-testid^=tat-com-]', (l) => l.length);
    const nSem = await page.$$eval('[data-testid^=tat-sem-]', (l) => l.length);
    ok(nCom === 27 && nSem === 12, `tática: 27 instruções com posse e 12 sem posse (${nCom}/${nSem})`);
    for (const id of ['tat-com-attackDepth', 'tat-com-midOffensiveSupport', 'tat-com-defOffensiveSupport', 'tat-sem-blockHeight', 'tat-sem-defensiveLineHeight']) {
      await page.$eval(`[data-testid=${id}]`, (el) => {
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        set.call(el, '10');
        el.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }
    const val = await page.$eval('[data-testid=tat-sem-blockHeight]', (el) => el.value);
    ok(val === '10', `tática: controle deslizante alterado (Altura do bloco = ${val})`);
    await page.screenshot({ path: join(shots, '06-tatica.png'), fullPage: true });
    await page.click('[data-testid=tat-aplicar]');
    const okTat = await page.$('[data-testid=tat-ok]');
    ok(!!okTat, 'tática: instruções aplicadas sem erro de validação');
    await page.click('[data-testid=aba-partida]');
    await page.waitForSelector('canvas#campo');
    await page.click('[data-testid=vel-4]');
    await page.click('[data-testid=btn-iniciar]');
    await page.waitForTimeout(3000);
    await page.click('[data-testid=btn-iniciar]');
    const x1 = await mediaX();
    await page.screenshot({ path: join(shots, '07-tatica-aplicada.png'), fullPage: true });
    ok(x1 > x0 + 2, `[motor] bloco da casa avança após as instruções (x médio ${x0.toFixed(1)} → ${x1.toFixed(1)} m)`);
  }

  // instruções individuais (itens 123–124)
  if (fonte === 'motor' && await page.$('[data-testid=aba-tatica]')) {
    await page.click('[data-testid=aba-tatica]');
    await page.waitForSelector('[data-testid=tela-individuais]');
    const nc = await page.$$eval('[data-testid^=ind-withBall-][data-testid$=-ativa]', (l) => l.length);
    const ns = await page.$$eval('[data-testid^=ind-withoutBall-][data-testid$=-ativa]', (l) => l.length);
    const nj = await page.$$eval('[data-testid=ind-jogador] option', (l) => l.length);
    ok(nc === 22 && ns === 15 && nj === 10, `instruções individuais: 22 com posse, 15 sem posse, 10 jogadores de linha (${nc}/${ns}/${nj})`);
    await page.click('[data-testid=ind-withBall-stayForward-ativa]');
    await page.$eval('[data-testid=ind-withBall-stayForward]', (el) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '9');
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const v = await page.$eval('[data-testid=ind-withBall-stayForward]', (el) => el.value);
    await page.screenshot({ path: join(shots, '09-instrucoes-individuais.png'), fullPage: true });
    const seg0 = await page.evaluate(() => window.__fm.ler().segundos);
    ok(await page.$('[data-testid=ind-aplicar]') === null, 'instruções individuais: sem botão de reiniciar (alteração em jogo)');
    // segundo jogador alterado antes de aplicar: os dois devem entrar
    const opcoes = await page.$$eval('[data-testid=ind-jogador] option', (l) => l.map((o) => o.value));
    await page.selectOption('[data-testid=ind-jogador]', opcoes[1]);
    await page.click('[data-testid^=ind-withoutBall-][data-testid$=-ativa]');
    await page.click('[data-testid=ind-aplicar-jogo]');
    const txtOk = await page.textContent('[data-testid=ind-ok]').catch(() => '');
    ok(/\(2\)/.test(txtOk ?? ''), `instruções individuais: os 2 jogadores alterados aplicados de uma vez (${txtOk})`);
    const okInd = await page.$('[data-testid=ind-ok]');
    const errInd = await page.$('[data-testid=ind-erros]').then((e) => e?.textContent());
    ok(v === '9' && !!okInd, `instrução individual ativada (Permanecer mais avançado = ${v}) e aplicada na partida sem erros${errInd ? ': ' + errInd : ''}`);
    await page.click('[data-testid=aba-partida]');
    const seg = await page.evaluate(() => window.__fm.ler().segundos);
    ok(seg > 0 && seg === seg0, `partida NÃO reinicia com a instrução individual em jogo (relógio ${seg0.toFixed(1)} → ${seg.toFixed(1)})`);
  }

  // jogo automático (autoPlay do motor, Fase 6): a partida joga sozinha e os botões de teste somem
  if (fonte === 'motor') {
    await page.goto(pathToFileURL(join(root, 'dist/index.html')).href); // padrão: jogo automático ligado
    await page.waitForSelector('canvas#campo');
    const txtAuto = await page.textContent('[data-testid=btn-auto]');
    const semTeste = (await page.$('[data-testid=btn-passe]')) === null && (await page.$('[data-testid=btn-posse]')) === null;
    ok(/ligado/.test(txtAuto ?? '') && semTeste, `[motor] jogo automático ligado e sem botões de teste (${txtAuto})`);
    const ini = await page.evaluate(() => window.__fm.ler());
    ok(!!ini.portadorId, `[motor] saída de bola com portador (${ini.portadorId})`);
    await page.click('[data-testid=vel-4]');
    await page.click('[data-testid=btn-iniciar]');
    await page.waitForTimeout(4000);
    await page.click('[data-testid=btn-iniciar]');
    const st = await page.evaluate(() => window.__fm.ler());
    const tipos = await page.$$eval('[data-testid=eventos] li', (l) => l.map((li) => li.dataset.tipo));
    const nPasses = st.eventos.filter((e) => e.tipo === 'pass').length;
    const bolaOk = Number.isFinite(st.bola.x) && st.bola.x >= -1 && st.bola.x <= 106 && st.bola.y >= -1 && st.bola.y <= 69;
    ok(nPasses >= 1 && bolaOk, `[motor] partida joga sozinha: ${nPasses} passes em ${st.segundos.toFixed(0)} s de jogo, bola em campo (tipos na lista: ${[...new Set(tipos)].join(',')})`);
    const posse = await page.textContent('[data-testid=estatisticas]');
    ok(/\d+%.*Posse de bola.*\d+%/.test(posse ?? ''), `[motor] posse contada no jogo automático (${(posse ?? '').replace(/\s+/g, ' ').slice(0, 40)})`);
    // procura um momento com pressão no portador (anel laranja tracejado)
    let pres = st.pressionadorId;
    for (let i = 0; i < 20 && !pres; i++) {
      await page.click('[data-testid=btn-iniciar]');
      await page.waitForTimeout(250);
      await page.click('[data-testid=btn-iniciar]');
      pres = await page.evaluate(() => window.__fm.ler().pressionadorId);
    }
    const laranjas = await page.$eval('canvas#campo', (c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] > 110 && d[i + 1] < 160 && d[i + 2] < 90) n++;
      return n;
    });
    const marcados = await page.$$eval('[data-testid=linha-energia].com-bola', (l) => l.length);
    const portAgora = await page.evaluate(() => window.__fm.ler().portadorId);
    ok(marcados === (portAgora ? 1 : 0), `[motor] portador marcado no painel de energia (${marcados})`);
    ok(!!pres && laranjas > 10, `[motor] pressionador do portador destacado (${pres}, ${laranjas} px laranja)`);
    await page.screenshot({ path: join(shots, '11-automatico.png'), fullPage: true });
    await page.click('[data-testid=btn-auto]');
    ok(await page.$('[data-testid=btn-passe]') !== null && /desligado/.test(await page.textContent('[data-testid=btn-auto]') ?? ''),
      '[motor] desligar o jogo automático traz de volta os botões de teste');
  }

  // Fase 7: gol destacado no placar e na lista (semente 9: o motor marca um gol aos ~23 s de jogo)
  if (fonte === 'motor') {
    await page.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?seed=9');
    await page.waitForSelector('canvas#campo');
    await page.click('[data-testid=vel-4]');
    await page.click('[data-testid=btn-iniciar]');
    const aviso = await page.waitForSelector('[data-testid=aviso-gol]', { timeout: 20000 }).catch(() => null);
    await page.click('[data-testid=btn-iniciar]');
    if (aviso) {
      const st = await page.evaluate(() => window.__fm.ler());
      const txt = await aviso.textContent();
      const golLista = await page.$$eval('[data-testid=eventos] li.ev-goal', (l) => l.map((li) => li.textContent));
      ok(st.placar[0] + st.placar[1] === 1 && /GOL!/.test(txt ?? '') && golLista.length === 1,
        `[motor] gol destacado no placar (${txt}, ${st.placar.join('–')}) e na lista (${golLista[0]})`);
      await page.screenshot({ path: join(shots, '12-gol.png'), fullPage: true });
    } else {
      ok(false, '[motor] gol não apareceu em 20 s com ?seed=9 (o motor mudou? atualizar a semente do teste)');
    }
  }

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
