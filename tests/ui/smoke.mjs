// Teste de fumaça da interface: build → abre dist/index.html no Chrome headless.
// Uso: node tests/ui/smoke.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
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
// lista de instruções com efeito lida junto com o build (o motor pode ser editado enquanto o teste roda)
const fonteDec = readFileSync(join(root, 'src/game-engine/decisions.ts'), 'utf8');
const comEfeito = (fonteDec.match(/INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT[^=]*=\s*\[([^\]]*)\]/)?.[1] ?? '').match(/'(\w+)'/g)?.map((x) => x.slice(1, -1)) ?? [];
// sementes escolhidas na hora, para o teste não quebrar a cada recalibração do motor
const sementes = JSON.parse(execFileSync(join(root, 'node_modules/.bin/tsx'), [join(root, 'tests/ui/sementes.ts')]).toString().trim());
console.log('sementes do teste:', JSON.stringify(sementes));

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--disable-sync', '--no-proxy-server', '--disable-background-networking', '--disable-features=SigninUi,Translate', '--no-first-run'] });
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

  const baseControles = await page.$eval('[data-testid=btn-iniciar]', (b) => b.getBoundingClientRect().bottom);
  ok(baseControles <= 820, `controles visíveis sem rolar a 1280x820 (base ${Math.round(baseControles)})`);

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
  // acessibilidade: cada barra é um medidor (role=meter) com nome e o mesmo valor exibido
  const medidores = await page.$$eval('[data-testid=linha-energia] .barra', (bs) => bs.map((b) => ({ role: b.getAttribute('role'), nome: b.getAttribute('aria-label') ?? '', v: Number(b.getAttribute('aria-valuenow')), txt: Number(b.parentElement.querySelector('[data-testid=valor-energia]').textContent) })));
  ok(medidores.length === 22 && medidores.every((m) => m.role === 'meter' && m.nome.length > 8 && m.v === m.txt), `barras de energia acessíveis (role=meter, nome e valor = número exibido)`);
  ok(/Posse de bola/.test(painel.estat) && /Energia média/.test(painel.estat), `estatísticas exibidas (${painel.estat.replace(/\s+/g, ' ')})`);
  if (fonte === 'motor') {
    // o motor suaviza o gasto de energia (27/12): nos primeiros segundos a média ainda pode ser 100; avança 5 min de jogo
    let mediaEnergia = painel.media;
    if (mediaEnergia >= 100) {
      mediaEnergia = await page.evaluate(() => { window.__fm.avancar(300); const q = window.__fm.ler(); return q.jogadores.reduce((a, j) => a + (j.energia ?? 100), 0) / q.jogadores.length; });
    }
    ok(mediaEnergia < 100, `[motor] energia cai com o esforço (média ${mediaEnergia.toFixed(2)})`);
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
    // resp. 4/A (30/11): nome da posição detalhada (lista enxuta de 10; mapeamento slot→posição do MOTOR)
    const posDet = await page.$$eval('[data-testid=esc-pos-detalhada]', (l) => l.map((e) => e.textContent));
    const esp352 = ['Goleiro', 'Zagueiro', 'Zagueiro', 'Zagueiro', 'Ponta direita', 'Meia', 'Volante', 'Meia', 'Ponta esquerda', 'Centroavante', 'Centroavante'];
    const esp532 = ['Goleiro', 'Lateral direito', 'Zagueiro', 'Zagueiro', 'Zagueiro', 'Lateral esquerdo', 'Meia', 'Volante', 'Meia', 'Centroavante', 'Centroavante'];
    ok(posDet.length === 22 && JSON.stringify(posDet) === JSON.stringify([...esp352, ...esp532]),
      `escalação: posição detalhada em cada slot (3-5-2 / 5-3-2): ${posDet.slice(0, 11).join(', ')} | ${posDet.slice(11).join(', ')}`);
    await page.click('[data-testid=esc-ficha-9]');
    await page.waitForSelector('[data-testid=ficha-jogador]');
    const ficha = await page.evaluate(() => ({
      n: document.querySelectorAll('[data-testid=ficha-atributo]').length,
      txt: document.querySelector('[data-testid=ficha-jogador]').textContent,
    }));
    // resp. 8 (30/11): goleiro (com atributos de goleiro) mostra 8 de goleiro no lugar dos 24 técnicos → 41
    const fichaOk = (ficha.n === 57 && /Passe curto/.test(ficha.txt)) || (ficha.n === 41 && /Reflexos/.test(ficha.txt));
    ok(fichaOk && /Profissionalismo: \d+/.test(ficha.txt), `ficha do jogador com 57 atributos (41 se goleiro) e Profissionalismo (${ficha.n})`);
    const nExp = await page.$$eval('[data-testid=ficha-exp-posicao]', (l) => l.length);
    ok(nExp === 10, `ficha mostra a experiência por posição (10 posições, positionExperience do motor): ${nExp}`);
    await page.screenshot({ path: join(shots, '20-ficha-experiencia.png'), fullPage: true });
    await page.click('[data-testid=ficha-fechar]');
    await page.click('[data-testid=esc-ficha-0]');
    const fichaGk = await page.evaluate(() => ({ n: document.querySelectorAll('[data-testid=ficha-atributo]').length, txt: document.querySelector('[data-testid=ficha-jogador]').textContent }));
    ok(/Reflexos/.test(fichaGk.txt) && /Elasticidade/.test(fichaGk.txt) && !/Finalização/.test(fichaGk.txt), `ficha do goleiro: atributos de goleiro no lugar dos técnicos (${fichaGk.n})`);
    await page.screenshot({ path: join(shots, '17-ficha-goleiro.png'), fullPage: true });
    await page.keyboard.press('Escape');
    ok((await page.$('[data-testid=ficha-jogador]')) === null, 'Esc fecha a ficha do jogador (teclado)');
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
    // 10/12: "(ainda sem efeito)" bate exatamente com INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT do motor (lida do código-fonte)
    const marcacao = await page.$$eval('.tat-linha.ind', (l) => l.map((el) => ({ k: el.querySelector('input[type=checkbox]').dataset.testid.replace(/^ind-(withBall|withoutBall)-|-ativa$/g, ''), sem: !!el.querySelector('[data-testid=sem-efeito-ind]') })));
    const divergentes = marcacao.filter((m) => m.sem === comEfeito.includes(m.k)).map((m) => m.k);
    ok(comEfeito.length > 0 && marcacao.length === 37 && divergentes.length === 0, `individuais: ${marcacao.filter((m) => !m.sem).length} de ${marcacao.length} sem a marca "(ainda sem efeito)", igual à lista do motor (${comEfeito.length})${divergentes.length ? ' divergentes: ' + divergentes.join(',') : ''}`);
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
    // semente com o 1º gol cedo (tests/ui/sementes.ts)
    await page.goto(pathToFileURL(join(root, 'dist/index.html')).href + `?seed=${sementes.gol}`);
    await page.waitForSelector('canvas#campo');
    await page.click('[data-testid=vel-4]');
    await page.click('[data-testid=btn-iniciar]');
    const aviso = await page.waitForSelector('[data-testid=aviso-gol]', { timeout: 40000 }).catch(() => null);
    await page.click('[data-testid=btn-iniciar]');
    if (aviso) {
      const st = await page.evaluate(() => window.__fm.ler());
      const txt = await aviso.textContent();
      const golLista = await page.$$eval('[data-testid=eventos] li.ev-goal', (l) => l.map((li) => li.textContent));
      ok(st.placar[0] + st.placar[1] === 1 && /GOL!/.test(txt ?? '') && golLista.length === 1,
        `[motor] gol destacado no placar (${txt}, ${st.placar.join('–')}) e na lista (${golLista[0]})`);
      // Fase 7: trajetória do chute (MatchState.lastShot) — só se o motor já a publica
      if (st.ultimoChute) {
        const c = st.ultimoChute;
        const dentroDoGol = (c.para.x <= 0.5 || c.para.x >= 104.5) && Math.abs(c.para.y - 34) <= 3.66 + 0.2;
        const dt = st.segundos - c.segundos;
        ok(c.resultado === 'goal' && dentroDoGol && dt >= 0 && dt < 5,
          `[motor] trajetória do chute do gol: (${c.de.x.toFixed(1)}, ${c.de.y.toFixed(1)}) → (${c.para.x.toFixed(1)}, ${c.para.y.toFixed(1)}), ${c.resultado}, há ${dt.toFixed(1)} s`);
      } else console.log('AVISO motor sem lastShot (trajetória do chute): nada a desenhar');
      await page.screenshot({ path: join(shots, '12-gol.png'), fullPage: true });
    } else {
      ok(false, `[motor] gol não apareceu em 40 s com ?seed=${sementes.gol}`);
    }
  }

  // Fase 7: trajetória de um chute que não foi gol (para fora / defesa / bloqueio), com o jogo pausado logo depois
  if (fonte === 'motor') {
    await page.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?seed=11');
    await page.waitForSelector('canvas#campo');
    await page.click('[data-testid=vel-4]');
    await page.click('[data-testid=btn-iniciar]');
    const achou = await page.waitForFunction(() => {
      const v = window.__fm.ler();
      const c = v.ultimoChute;
      return c && c.resultado !== 'goal' && v.segundos - c.segundos < 0.6 ? c.resultado : false;
    }, null, { timeout: 30000, polling: 16 }).then((h) => h.jsonValue()).catch(() => null);
    await page.click('[data-testid=btn-iniciar]');
    if (achou) {
      const st = await page.evaluate(() => window.__fm.ler());
      const evTipo = { wide: 'shotOffTarget', blocked: 'shotBlocked', saved: 'save' }[achou];
      const temEv = st.eventos.some((e) => e.tipo === evTipo && Math.abs(e.segundos - st.ultimoChute.segundos) < 0.01);
      ok(temEv, `[motor] trajetória de chute "${achou}" desenhada e evento ${evTipo} na lista (aos ${st.ultimoChute.segundos.toFixed(1)} s)`);
      await page.screenshot({ path: join(shots, '18-chute-trajetoria.png'), fullPage: true });
    } else console.log('AVISO nenhum chute (não gol) em 30 s com ?seed=11 — sem captura da trajetória');
  }

  // partida curta (?tempo=6 → 2 tempos de 6 s): intervalo troca os lados e o jogo termina
  if (fonte === 'motor') {
    await page.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?tempo=6');
    await page.waitForSelector('canvas#campo');
    const gkCasaX0 = await page.evaluate(() => window.__fm.ler().jogadores.find((j) => j.lado === 0 && j.goleiro).x);
    await page.click('[data-testid=vel-4]');
    await page.click('[data-testid=btn-iniciar]');
    // resp. 5 (01/12): pausa sozinho no intervalo
    await page.waitForFunction(() => window.__fm.ler().periodo === 'segundo' && !window.__fm.rodando(), null, { timeout: 10000 }).catch(() => {});
    const noInt = await page.evaluate(() => ({ p: window.__fm.ler().periodo, s: window.__fm.ler().segundos, r: window.__fm.rodando() }));
    ok(noInt.p === 'segundo' && !noInt.r && Math.abs(noInt.s - 6) < 0.3, `[motor] pausa sozinho no intervalo (relógio ${noInt.s.toFixed(2)} s, rodando=${noInt.r})`);
    ok(/Continuar/.test(await page.textContent('[data-testid=btn-iniciar]') ?? ''), 'botão vira "Continuar" no intervalo');
    // 08/12: o intervalo é indicado no placar e numa faixa com atalhos para trocas e tática
    ok((await page.textContent('.periodo')) === 'Intervalo' && (await page.locator('[data-testid=faixa-intervalo]').count()) === 1, 'placar mostra "Intervalo" e a faixa do intervalo aparece');
    await page.screenshot({ path: join(shots, '23-intervalo.png') });
    await page.click('[data-testid=int-subs]');
    const opSai = await page.$$eval('[data-testid=sub-sai] option', (l) => l.map((o) => o.textContent));
    const opEntra = await page.$$eval('[data-testid=sub-entra] option', (l) => l.map((o) => o.textContent));
    ok(opSai.length === 11 && opSai.every((x) => /Energia \d+/.test(x)) && opEntra.every((x) => /adeq\. \d+/.test(x)), 'substituição mostra energia de quem sai e adequação de quem entra');
    await page.click('[data-testid=aba-partida]');
    ok((await page.locator('[data-testid=int-continuar]').count()) === 1, 'faixa do intervalo tem o botão Continuar');
    await page.click('[data-testid=int-tatica]');
    const semEf = await page.locator('[data-testid=sem-efeito]').count();
    const { colet } = await page.evaluate(() => ({ colet: document.querySelectorAll('input[data-testid^=tat-com-], input[data-testid^=tat-sem-]').length }));
    ok(semEf > 0 && semEf < colet, `Tática marca as instruções ainda sem efeito (${semEf} de ${colet})`);
    await page.screenshot({ path: join(shots, '24-tatica-sem-efeito.png') });
    await page.click('[data-testid=aba-partida]');
    await page.click('[data-testid=btn-iniciar]');
    await page.waitForFunction(() => window.__fm.ler().periodo === 'fim', null, { timeout: 10000 }).catch(() => {});
    const fim = await page.evaluate(() => window.__fm.ler());
    ok(fim.periodo === 'fim', `[motor] partida termina (período=${fim.periodo}, relógio ${fim.segundos.toFixed(1)} s)`);
    const gkCasaX1 = fim.jogadores.find((j) => j.lado === 0 && j.goleiro).x;
    ok(gkCasaX0 < 52.5 && gkCasaX1 > 52.5, `[motor] 2º tempo com lados trocados (goleiro da casa x ${gkCasaX0.toFixed(1)} → ${gkCasaX1.toFixed(1)})`);
    ok((await page.textContent('.periodo')) === 'Fim de jogo', 'placar mostra "Fim de jogo"');
    ok(await page.$eval('[data-testid=btn-iniciar]', (b) => b.disabled), 'botão Iniciar desabilitado no fim');
    // resumo de fim de jogo (placar final + gols) e acessibilidade básica
    const resumo = await page.textContent('[data-testid=resumo-final]').catch(() => null);
    ok(resumo !== null && resumo.includes(`${fim.placar[0]} – ${fim.placar[1]}`), 'resumo de fim de jogo com o placar final');
    const nGolsResumo = await page.$$eval('[data-testid=resumo-gols] li:not(.vazio)', (l) => l.length);
    ok(nGolsResumo === fim.placar[0] + fim.placar[1], `resumo lista todos os gols (${nGolsResumo})`);
    ok(await page.evaluate(() => document.querySelector('[data-testid=resumo-final]').getBoundingClientRect().top < document.getElementById('campo').getBoundingClientRect().top), 'resumo de fim de jogo aparece acima do campo');
    ok((await page.getAttribute('[data-testid=eventos]', 'role')) === 'log' && (await page.getAttribute('[data-testid=gols]', 'aria-live')) === 'polite', 'eventos (role=log) e placar (aria-live) acessíveis');
    ok((await page.getAttribute('[data-testid=vel-4]', 'aria-pressed')) === 'true', 'velocidade ativa com aria-pressed');
    await page.screenshot({ path: join(shots, '04-fim-de-jogo.png'), fullPage: true });
  }

  // ===== sessão 30/11 noite: respostas 10, 11, 12, 14 e 15 do Ricardo =====
  if (fonte === 'motor') {
    const url = pathToFileURL(join(root, 'dist/index.html')).href;
    await page.goto(url + '?seed=11');
    await page.waitForSelector('canvas#campo');
    // resp. 12: velocidades 4x/8x/16x, padrão 4x
    const vels = await page.$$eval('[data-testid^=vel-]', (l) => l.map((b) => `${b.dataset.testid}${b.classList.contains('ativo') ? '*' : ''}`));
    ok(vels.join(',') === 'vel-4*,vel-8,vel-16', `velocidades 4x/8x/16x, padrão 4x (${vels.join(',')})`);
    // 16x fluido: quadros por segundo e relógio
    await page.click('[data-testid=vel-16]');
    const seg0 = await page.evaluate(() => window.__fm.ler().segundos);
    await page.evaluate(() => { window.__q = 0; const f = () => { window.__q++; if (window.__q < 100000) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    await page.click('[data-testid=btn-iniciar]');
    const t0 = Date.now();
    await page.waitForTimeout(3000);
    await page.click('[data-testid=btn-iniciar]');
    const real = (Date.now() - t0) / 1000;
    const q = await page.evaluate(() => window.__q);
    const seg1 = await page.evaluate(() => window.__fm.ler().segundos);
    const fps = q / real, ritmo = (seg1 - seg0) / real;
    ok(ritmo > 10, `16x: relógio avança ~16 s de jogo por segundo real (${ritmo.toFixed(1)} s/s)`);
    ok(fps >= 20, `16x fluido: ${fps.toFixed(0)} quadros/s no Chrome headless`);
    // resp. 10: painel de estatísticas
    const est = await page.$$eval('[data-testid^=estat-]', (l) => l.map((r) => r.textContent));
    const finRow = await page.textContent('[data-testid=estat-finalizacoes]');
    ok(est.filter((x) => /Passes|Finaliza|Chutes|Desarmes|Intercepta|Oportunidades|Escanteios|Faltas|Cartões|Acerto/.test(x ?? '')).length === 14,
      `estatísticas: 14 linhas (finalizações, chutes para fora e bloqueados, passes certos/errados/%, desarmes, interceptações, oportunidades, escanteios, faltas, cartões)`);
    ok(/^\d+Finalizações\d+$/.test((finRow ?? '').replace(/\s+/g, '')), `estatísticas: finalizações com números (${finRow})`);
    const desarmes = await page.textContent('[data-testid=estat-desarmes]');
    ok(/\d/.test(desarmes ?? ''), `estatísticas: desarmes (${desarmes})`);
    const origem = await page.$('[data-testid=estat-origem]');
    const certos = await page.textContent('[data-testid=estat-passesCertos]');
    ok(origem ? /—/.test(certos ?? '') : /\d/.test(certos ?? ''), `estatísticas: ${origem ? 'sem MatchState.stats → "—" nos passes certos' : 'MatchState.stats do motor'} (${certos})`);
    await page.screenshot({ path: join(shots, '13-estatisticas.png'), fullPage: true });
    // resp. 15: Modo análise (começa ligado; desligado some o destaque amarelo)
    let comPort = await page.evaluate(() => !!window.__fm.ler().portadorId);
    for (let i = 0; i < 30 && !comPort; i++) {
      await page.click('[data-testid=btn-iniciar]'); await page.waitForTimeout(80); await page.click('[data-testid=btn-iniciar]');
      comPort = await page.evaluate(() => !!window.__fm.ler().portadorId);
    }
    const amarelos = () => page.$eval('canvas#campo', (c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 245 && d[i + 1] > 215 && d[i + 1] < 235 && d[i + 2] > 60 && d[i + 2] < 100) n++; // #ffe14d exato (a camisa amarela dos sprites tem azul < 60)
      return n;
    });
    const btnA = await page.getAttribute('[data-testid=btn-analise]', 'aria-pressed');
    const am1 = await amarelos();
    await page.click('[data-testid=btn-analise]');
    const am2 = await amarelos();
    const btnB = await page.getAttribute('[data-testid=btn-analise]', 'aria-pressed');
    ok(btnA === 'true' && btnB === 'false', `Modo análise começa ligado e desliga (${btnA} → ${btnB})`);
    ok(am1 > 30 && am2 < am1 / 5, `Modo análise: destaques somem ao desligar (${am1} → ${am2} px amarelos)`);
    await page.screenshot({ path: join(shots, '15-analise-desligado.png'), fullPage: true });
    await page.click('[data-testid=btn-analise]');
    // resp. 11: substituições com o jogo pausado (aba Escalação pausa)
    const segAntes = await page.evaluate(() => window.__fm.ler().segundos);
    await page.click('[data-testid=btn-iniciar]');
    await page.click('[data-testid=aba-escalacao]');
    ok(await page.evaluate(() => !window.__fm.rodando()), 'abrir a Escalação pausa o jogo');
    ok(!!(await page.$('[data-testid=aviso-pausa]')), 'Escalação: aviso "alterações só com o jogo pausado"');
    const cont = await page.textContent('[data-testid=sub-contador]');
    ok(/0\/5.*0\/3/.test(cont ?? ''), `substituições: contador de trocas e paradas (${cont})`);
    const segPausa = await page.evaluate(() => window.__fm.ler().segundos);
    const disponivel = (await page.$('[data-testid=sub-indisponivel]')) === null;
    if (!disponivel) {
      ok(await page.$eval('[data-testid=sub-confirmar]', (b) => b.disabled), 'substituições: botão desabilitado até o motor ter substitute() (TODO)');
    } else {
      const opcSai = await page.$$eval('[data-testid=sub-sai] option', (l) => l.map((o) => o.textContent));
      ok(opcSai.length === 11 && opcSai.filter((x) => /\((Goleiro|Lateral|Zagueiro|Volante|Meia|Ponta|Centroavante)/.test(x)).length === 11,
        `substituições: "Sai" mostra a posição detalhada (${opcSai[0]} …)`);
      await page.selectOption('[data-testid=sub-sai]', { index: 5 });
      const sai = await page.$eval('[data-testid=sub-sai]', (s) => s.value);
      const entra = await page.$eval('[data-testid=sub-entra]', (s) => s.value);
      await page.click('[data-testid=sub-confirmar]');
      const st = await page.evaluate(() => window.__fm.ler());
      const ids = st.jogadores.map((j) => j.id);
      const cont2 = await page.textContent('[data-testid=sub-contador]');
      ok(ids.includes(entra) && !ids.includes(sai) && st.segundos === segPausa, `substituição em jogo sem reiniciar (${sai} → ${entra}, relógio ${st.segundos.toFixed(1)})`);
      ok(/1\/5.*1\/3/.test(cont2 ?? ''), `substituição: 1 troca, 1 parada (${cont2})`);
      const naEsc = await page.$$eval('[data-testid^=esc-com-]', (l) => l.map((x) => x.value));
      ok(naEsc.includes(entra) && !naEsc.includes(sai), 'Escalação mostra o reserva no lugar do titular (mesma posição)');
      // segunda troca na mesma parada não gasta parada
      await page.click('[data-testid=sub-confirmar]');
      const cont3 = await page.textContent('[data-testid=sub-contador]');
      ok(/2\/5.*1\/3/.test(cont3 ?? ''), `2ª troca na mesma parada não conta parada nova (${cont3})`);
      ok(await page.$$eval('[data-testid=esc-saiu]', (l) => l.length) === 2, 'reservas: os 2 substituídos marcados "não volta"');
    }
    await page.screenshot({ path: join(shots, '14-substituicoes.png'), fullPage: true });
    ok(segPausa >= segAntes, 'substituição: partida não reinicia ao abrir');
    await page.click('[data-testid=aba-tatica]');
    ok(!!(await page.$('[data-testid=tela-tatica] [data-testid=aviso-pausa]')) && await page.evaluate(() => !window.__fm.rodando()), 'Tática: jogo pausado e aviso exibido');
    const bl = await page.$eval('[data-testid=tat-bola-livre]', (i) => [i.min, i.max, i.value].join('/'));
    ok(bl === '1/10/1', `Tática: controle "Bola livre" 1–10, padrão 1 (${bl})`);
    await page.screenshot({ path: join(shots, '16-tatica-bola-livre.png'), fullPage: true });
    // resp. 14: adversário bloqueado (flag adversarioBloqueado; ?bloq=1 só para teste)
    await page.goto(url + '?bloq=1');
    await page.waitForSelector('canvas#campo');
    await page.click('[data-testid=aba-tatica]');
    await page.click('[data-testid=tat-lado-1]');
    const bloqT = await page.$eval('[data-testid=tat-aplicar]', (b) => b.disabled) && await page.$eval('[data-testid=tat-com-blockHeight], [data-testid^=tat-com-]', (i) => i.matches(':disabled'));
    await page.click('[data-testid=tat-lado-0]');
    const livreT = !(await page.$eval('[data-testid=tat-aplicar]', (b) => b.disabled));
    ok(bloqT && livreT, `adversarioBloqueado: tática do visitante só leitura, mandante editável`);
    await page.click('[data-testid=aba-escalacao]');
    await page.click('[data-testid=esc-lado-1]');
    const bloqE = await page.$eval('[data-testid=esc-aplicar]', (b) => b.disabled) && await page.$eval('[data-testid=esc-com-0]', (s) => s.matches(':disabled'));
    ok(bloqE && !!(await page.$('[data-testid=esc-bloqueado]')), 'adversarioBloqueado: escalação do visitante só leitura');
    // 16/12: "só vê" — no lado bloqueado a ficha abre e fecha, e dá para escolher o jogador e ler as individuais
    await page.click('[data-testid=esc-ficha-1]');
    const fichaBloq = !!(await page.$('[data-testid=ficha-jogador]'));
    if (fichaBloq) await page.click('[data-testid=ficha-fechar]');
    await page.click('[data-testid=esc-reservas] button >> nth=0');
    ok(fichaBloq && !!(await page.$('[data-testid=ficha-jogador]')), 'adversarioBloqueado: fichas do adversário (titular e reserva) abrem');
    const corAplicar = await page.$eval('[data-testid=esc-aplicar]', (b) => getComputedStyle(b).backgroundColor);
    ok(corAplicar === 'rgb(42, 51, 61)', `adversarioBloqueado: botão "Aplicar" desativado aparece apagado (${corAplicar})`);
    await page.screenshot({ path: join(shots, '35-bloqueado-ficha.png'), fullPage: true });
    await page.click('[data-testid=aba-tatica]');
    await page.click('[data-testid=tat-lado-1]');
    const seletorLivre = await page.$eval('[data-testid=ind-jogador]', (s) => !s.matches(':disabled'));
    await page.selectOption('[data-testid=ind-jogador]', { index: 3 });
    const travado = await page.$$eval('[data-testid=tela-individuais] input, [data-testid=ind-aplicar-jogo]', (els) => els.length > 30 && els.every((e) => e.matches(':disabled')));
    ok(seletorLivre && travado, 'adversarioBloqueado: individuais do adversário consultáveis, sem edição');
  }

  // Fase 9 (reinícios): rótulo na bola parada (lateral/escanteio/tiro de meta) vindo de ball.restart do motor
  if (fonte === 'motor') {
    await page.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?seed=11');
    await page.waitForSelector('canvas#campo');
    // passo manual (window.__fm.avancar): avança 0,1 s por vez até a bola ficar parada num reinício (sem depender do relógio)
    const visto = await page.evaluate(() => {
      for (let i = 0; i < 20000; i++) {
        window.__fm.avancar(0.1);
        const v = window.__fm.ler();
        if (v.reinicio && (v.reinicio.tipo === 'throwIn' || v.reinicio.tipo === 'corner')) return { ...v.reinicio, seg: v.segundos, bola: v.bola };
      }
      return null;
    });
    ok(!!visto, `reinício de bola parada alcançado por passo manual (${visto ? `${visto.tipo}, lado ${visto.lado}, aos ${visto.seg.toFixed(1)} s, bola (${visto.bola.x.toFixed(1)}; ${visto.bola.y.toFixed(1)})` : 'não achou'})`);
    if (visto) {
      await page.waitForTimeout(150);
      const rot = await page.evaluate(() => window.__fm.ler().reinicio);
      ok(!!rot, 'bola continua parada no quadro seguinte (rótulo de reinício visível)');
      await page.screenshot({ path: join(shots, '19-reinicio.png'), fullPage: true });
    }
    // resp. 5/8 (01/12): "Chutes para fora" e "Chutes bloqueados" nas estatísticas
    ok(!!(await page.$('[data-testid=estat-finalizacoesParaFora]')) && !!(await page.$('[data-testid=estat-finalizacoesBloqueadas]')), 'estatísticas: "Chutes para fora" e "Chutes bloqueados" presentes');
  }

  // resp. 9 (01/12): trajetória do chute só com o Modo análise; resp. 14: escalação do adversário vem da IA (aiTeamSetup)
  if (fonte === 'motor') {
    await page.goto(pathToFileURL(join(root, 'dist/index.html')).href + `?seed=${sementes.gol}`);
    await page.waitForSelector('canvas#campo');
    const t = await page.evaluate(() => { for (let i = 0; i < 3000; i++) { window.__fm.avancar(0.1); if (window.__fm.ler().ultimoChute?.resultado === 'goal') return window.__fm.ler().ultimoChute.segundos; } return null; });
    ok(t !== null, `chute alcançado por passo manual (aos ${t} s)`);
    const amarelo = () => page.$eval('canvas#campo', (c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 170 && d[i + 2] < 120) n++; // amarelo/dourado da trajetória do gol
      return n;
    });
    const comAnalise = await amarelo();
    await page.click('[data-testid=btn-analise]');
    const semAnalise = await amarelo();
    ok(comAnalise > semAnalise + 20, `trajetória do chute só com o Modo análise (px amarelos: ligado ${comAnalise}, desligado ${semAnalise})`);
    await page.click('[data-testid=btn-analise]');
    // adversário bloqueado: a escalação do visitante é a do aiTeamSetup do motor (confere em unit.ts); aqui só o visitante em campo
    await page.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?bloq=1');
    await page.waitForSelector('canvas#campo');
    const atual = await page.evaluate(() => window.__fm.ler().jogadores.filter((j) => j.lado === 1).length);
    ok(atual === 11, `visitante com 11 em campo na escalação da IA (bloq=1)`);
    // Fase 8: IA adaptativa do visitante — avança a partida (passo manual, ~2 horas simuladas no máx.) até a IA mexer; evento aparece na lista
    const nIA = await page.evaluate(() => { for (let i = 0; i < 90000; i++) { window.__fm.avancar(0.1); const l = window.__fm.ler(); if (l.eventos.some((e) => e.lado === 1 && (e.tipo === 'substitution' || e.tipo === 'tacticChange'))) return l.eventos.filter((e) => e.tipo === 'substitution' || e.tipo === 'tacticChange').length; if (l.periodo === 'fim') break; } return 0; });
    ok(nIA > 0, `IA do visitante (bloq=1) fez troca/mudança tática em jogo (${nIA} evento(s))`);
    await page.waitForTimeout(400);
    const naLista = await page.locator('[data-testid=eventos] li.ev-substitution, [data-testid=eventos] li.ev-tacticChange').count();
    ok(naLista > 0, `eventos da IA aparecem na lista (${naLista})`);
    const marcasIA = await page.locator('[data-testid=eventos] [data-testid=marca-ia]').count();
    ok(marcasIA > 0, `marcador "IA" nos eventos da IA (${marcasIA})`);
    await page.screenshot({ path: join(shots, '20-ia-adaptativa.png') });
    // painel da tática da IA (visitante somente leitura) com resumo e destaque do que mudou
    await page.click('[data-testid=aba-tatica]');
    await page.click('[data-testid=tat-lado-1]');
    const resumoIA = await page.textContent('[data-testid=ia-resumo]');
    const nDest = await page.locator('.tat-linha.mudou').count();
    ok(!!resumoIA && (nDest > 0) === /mudou \d+/.test(resumoIA), `painel da tática da IA: resumo coerente com o destaque (${nDest} linha(s) destacadas)`);
    await page.click('[data-testid=tat-lado-0]');
    ok((await page.locator('[data-testid=ia-resumo]').count()) === 0, 'painel da IA só no lado bloqueado');
    // semente em que a IA muda a tática em jogo -> linhas destacadas com o valor inicial
    await page.goto(pathToFileURL(join(root, 'dist/index.html')).href + `?bloq=1&seed=${sementes.tatica}`);
    await page.waitForSelector('canvas#campo');
    const mudouTat = await page.evaluate(() => { for (let i = 0; i < 90000; i++) { window.__fm.avancar(0.1); const l = window.__fm.ler(); if (l.eventos.some((e) => e.tipo === 'tacticChange')) return true; if (l.periodo === 'fim') break; } return false; });
    ok(mudouTat, `semente ${sementes.tatica} (bloq=1): IA mudou a tática em jogo`);
    await page.click('[data-testid=aba-tatica]');
    await page.click('[data-testid=tat-lado-1]');
    const nDest2 = await page.locator('.tat-linha.mudou').count();
    const resumo2 = await page.textContent('[data-testid=ia-resumo]');
    ok(nDest2 > 0 && /mudou \d+/.test(resumo2) && (await page.locator('.tat-linha.mudou .era').count()) === nDest2, `painel da IA destaca ${nDest2} instrução(ões) mudadas, com o valor inicial`);
    await page.screenshot({ path: join(shots, '21-ia-tatica.png') });
    // 16/12: a tabela de estatísticas diz de quem é cada coluna
    await page.click('[data-testid=aba-partida]');
    const cab = await page.evaluate(() => [0, 1].map((l) => document.querySelector(`[data-testid=estat-time-${l}]`)?.textContent === window.__fm.ler().clubes[l].nome));
    ok(cab.every(Boolean), 'estatísticas: cabeçalho com o nome de cada time');
    // celular (390 px): sem rolagem horizontal em nenhuma aba
    const vp = page.viewportSize();
    await page.setViewportSize({ width: 390, height: 800 });
    for (const aba of ['aba-tatica', 'aba-escalacao', 'aba-partida']) {
      await page.click(`[data-testid=${aba}]`);
      const larg = await page.evaluate(() => document.documentElement.scrollWidth);
      ok(larg <= 390, `390 px: sem rolagem horizontal na aba ${aba} (largura ${larg})`);
      if (aba === 'aba-partida') {
        const cv = await page.evaluate(() => { const r = document.getElementById('campo').getBoundingClientRect(); return { w: r.width, h: r.height }; });
        ok(cv.w >= 300 && cv.w <= 390 && cv.h >= 180, `390 px: campo cabe na tela (${Math.round(cv.w)}x${Math.round(cv.h)})`);
        // 10/12: nome do time no placar em no máximo 2 linhas, nome completo no title
        const nomes = await page.evaluate(() => ['nome-casa', 'nome-fora'].map((id) => { const el = document.querySelector(`[data-testid=${id}]`); const lh = parseFloat(getComputedStyle(el).lineHeight); return { linhas: Math.round(el.getBoundingClientRect().height / lh), title: el.title, texto: el.textContent }; }));
        for (const n of nomes) ok(n.linhas <= 2 && n.title === n.texto && n.texto.length > 0, `390 px: nome "${n.texto}" no placar em ${n.linhas} linha(s) (máx. 2), title completo`);
        await page.screenshot({ path: join(shots, '22-celular-partida.png'), fullPage: true });
      }
    }
    // contraste (WCAG AA 4,5:1) em todas as abas (Partida, Escalação, Tática)
    for (const aba of ['aba-partida', 'aba-escalacao', 'aba-tatica']) {
      await page.click(`[data-testid=${aba}]`);
      const cont = await page.evaluate(() => {
        const lum = (c) => { const [r, g, b] = c.match(/\d+/g).slice(0, 3).map((v) => { v = v / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
        const razao = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
        const pior = { r: 99, sel: '' };
        for (const el of document.querySelectorAll('main *, .painel section *, .controles *, .abas button')) {
          if (!el.offsetParent || el.tagName === 'CANVAS' || el.tagName === 'OPTION') continue;
          if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
          if (el.disabled || el.closest('[disabled]')) continue;
          let bg = el, fundo = 'rgba(0, 0, 0, 0)';
          while (bg && /rgba\(0, 0, 0, 0\)|transparent/.test(fundo)) { fundo = getComputedStyle(bg).backgroundColor; bg = bg.parentElement; }
          const r = razao(getComputedStyle(el).color, fundo);
          if (r < pior.r) { pior.r = r; pior.sel = (el.className || el.tagName) + ' "' + el.textContent.trim().slice(0, 24) + '"'; }
        }
        return pior;
      });
      ok(cont.r >= 4.5, `contraste mínimo do texto na aba ${aba} >= 4,5:1 (pior ${cont.r.toFixed(2)} em ${cont.sel})`);
    }
    await page.setViewportSize(vp);
    await page.click('[data-testid=aba-partida]');
    // atalho de teclado: Espaço inicia e pausa (fora de botões)
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.press('Space');
    await page.waitForTimeout(150);
    const r1 = await page.evaluate(() => window.__fm.rodando());
    await page.keyboard.press('Space');
    await page.waitForTimeout(150);
    const r2 = await page.evaluate(() => window.__fm.rodando());
    ok(r1 === true && r2 === false, `Espaço inicia e pausa a partida (${r1} -> ${r2})`);
  }

  // Doc. Mestre §1: "Interface que permita observar a partida e testar se decisões diferentes geram
  // comportamentos diferentes". Mesma semente, só muda pela tela a Frequência de finalizações do mandante
  // (0 = limite 100%, quase nunca chuta; 10 = limite 0%, resp. C de 30/11) -> finalizações diferentes no placar de estatísticas.
  if (fonte === 'motor') {
    const partidaCom = async (freq) => {
      await page.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?seed=7');
      await page.waitForSelector('canvas#campo');
      await page.click('[data-testid=aba-tatica]');
      await page.$eval('[data-testid=tat-com-shotFrequency]', (el, v) => {
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        set.call(el, String(v));
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }, freq);
      await page.click('[data-testid=tat-aplicar]');
      const aplicada = !!(await page.$('[data-testid=tat-ok]'));
      const r = await page.evaluate(() => {
        for (let i = 0; i < 90000; i++) { window.__fm.avancar(0.1); if (window.__fm.ler().periodo === 'fim') break; }
        const l = window.__fm.ler();
        return { fim: l.periodo === 'fim', chutes: l.estatisticas?.finalizacoes?.[0] ?? null, fora: l.estatisticas?.finalizacoes?.[1] ?? null };
      });
      await page.click('[data-testid=aba-partida]');
      // o painel de estatísticas da tela mostra o mesmo número
      const naTela = await page.$eval('[data-testid=estat-finalizacoes] td', (td) => Number(td.textContent));
      return { ...r, aplicada, naTela };
    };
    const f0 = await partidaCom(0);
    const f10 = await partidaCom(10);
    console.log(`  decisões diferentes (semente 7, 90 min, Frequência de finalizações do mandante): 0 -> ${f0.chutes} chutes (visitante ${f0.fora}); 10 -> ${f10.chutes} chutes (visitante ${f10.fora})`);
    ok(f0.aplicada && f10.aplicada && f0.fim && f10.fim, 'decisões diferentes: tática aplicada pela tela e partida inteira até o fim (2x)');
    ok(f0.chutes !== null && f10.chutes !== null && f10.chutes > f0.chutes, `decisões diferentes geram comportamentos diferentes: Frequência de finalizações 10 chuta mais que 0 (${f10.chutes} > ${f0.chutes})`);
    ok(f0.naTela === f0.chutes && f10.naTela === f10.chutes, `painel de estatísticas mostra as finalizações do motor (${f0.naTela}/${f10.naTela})`);
    await page.screenshot({ path: join(shots, '26-decisoes-diferentes.png'), fullPage: true });

    // Mesma ideia para uma instrução SEM posse: Altura da linha defensiva (60) do mandante muda onde a
    // defesa fica quando o visitante tem a bola (1º tempo, mandante ataca para a direita: x maior = mais alta).
    const linhaCom = async (altura) => {
      await page.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?seed=7');
      await page.waitForSelector('canvas#campo');
      await page.click('[data-testid=aba-tatica]');
      await page.$eval('[data-testid=tat-sem-defensiveLineHeight]', (el, v) => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(v));
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }, altura);
      await page.click('[data-testid=tat-aplicar]');
      await page.click('[data-testid=aba-partida]');
      return page.evaluate(() => {
        // defesa = os 4 jogadores de linha da casa mais recuados antes do apito inicial (4-3-3)
        const defesa = window.__fm.ler().jogadores.filter((j) => j.lado === 0 && !j.goleiro)
          .sort((a, b) => a.x - b.x).slice(0, 4).map((j) => j.id);
        let soma = 0, n = 0;
        for (let i = 1; i <= 40000; i++) {
          window.__fm.avancar(0.1);
          if (i % 10) continue;
          const l = window.__fm.ler();
          if (l.periodo !== 'primeiro') break;
          if (l.posse !== 1) continue;
          for (const j of l.jogadores) if (defesa.includes(j.id)) { soma += j.x; n++; }
        }
        return { x: n ? soma / n : null, amostras: n / 4 };
      });
    };
    const l0 = await linhaCom(0);
    await page.screenshot({ path: join(shots, '28-linha-defensiva-0.png') });
    const l10 = await linhaCom(10);
    await page.screenshot({ path: join(shots, '29-linha-defensiva-10.png') });
    console.log(`  decisões diferentes (semente 7, 1º tempo, Altura da linha defensiva): x médio da defesa sem a bola 0 -> ${l0.x?.toFixed(1)} m (${l0.amostras} s); 10 -> ${l10.x?.toFixed(1)} m (${l10.amostras} s)`);
    ok(l0.x !== null && l10.x !== null && l10.x > l0.x + 10, `decisões diferentes: Altura da linha defensiva 10 deixa a defesa mais de 10 m à frente da 0 (${l10.x?.toFixed(1)} x ${l0.x?.toFixed(1)} m)`);
  }

  // Saída de bola (MOTOR 12/12): mesmo com as linhas do mandante no 10, ninguém começa no campo adversário
  // (início, depois de cada gol e no 2º tempo), pela tela.
  if (fonte === 'motor') {
    await page.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?seed=5');
    await page.waitForSelector('canvas#campo');
    await page.click('[data-testid=aba-tatica]');
    for (const k of ['blockHeight', 'defensiveLineHeight', 'midfieldHeight']) {
      const el = await page.$(`[data-testid=tat-sem-${k}]`);
      if (el) await el.evaluate((e) => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, '10');
        e.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }
    await page.click('[data-testid=tat-aplicar]');
    await page.click('[data-testid=aba-partida]');
    await page.click('[data-testid=btn-reiniciar]');
    const saidas = await page.evaluate(() => {
      // mandante ataca para a direita no 1º tempo; lados trocados no 2º
      const foraDoCampoProprio = (l) => l.jogadores.filter((j) => ((j.lado === 0) === (l.periodo === 'primeiro') ? j.x > 52.6 : j.x < 52.4)).length;
      let l = window.__fm.ler(), gols = 0, periodo = l.periodo, n = 1, fora = foraDoCampoProprio(l);
      for (let i = 0; i < 60000; i++) {
        window.__fm.avancar(0.1);
        l = window.__fm.ler();
        if (l.periodo === 'fim') break;
        const g = l.placar[0] + l.placar[1];
        if (g > gols || l.periodo !== periodo) { gols = g; periodo = l.periodo; n++; fora += foraDoCampoProprio(l); }
      }
      return { n, fora, segundoTempo: periodo === 'segundo' };
    });
    ok(saidas.fora === 0 && saidas.segundoTempo, `saída de bola com as linhas no 10: ${saidas.n} saídas, ${saidas.fora} jogador(es) no campo adversário`);
  }

  // 13/12: celular (390 px) e individuais depois de substituição / troca de titular
  if (fonte === 'motor') {
    await page.setViewportSize({ width: 390, height: 780 });
    await page.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?seed=7');
    await page.waitForSelector('canvas#campo');
    // dica do jogador mais à direita abre para a esquerda (sem rolagem horizontal)
    const alvoDir = await page.evaluate(() => {
      const c = document.querySelector('canvas#campo').getBoundingClientRect();
      const j = [...window.__fm.ler().jogadores].sort((a, b) => b.x - a.x)[0];
      const px = Math.min(c.width / 113, c.height / 76);
      return { x: c.left + (c.width - 105 * px) / 2 + j.x * px, y: c.top + (c.height - 68 * px) / 2 + j.y * px };
    });
    await page.mouse.move(alvoDir.x, alvoDir.y);
    await page.waitForSelector('[data-testid=dica]');
    const d = await page.evaluate(() => { const r = document.querySelector('[data-testid=dica]').getBoundingClientRect(); return { esq: r.left, dir: r.right, larg: document.documentElement.scrollWidth }; });
    ok(d.esq >= 0 && d.dir <= 390 && d.larg <= 390, `celular: dica do jogador à direita cabe na tela (${Math.round(d.esq)}–${Math.round(d.dir)}, página ${d.larg})`);
    await page.screenshot({ path: join(shots, '30-celular-dica.png') });
    await page.mouse.move(0, 0);
    // ficha: aparece na tela, recebe o foco e devolve ao botão ao fechar; reservas abrem pelo teclado
    await page.click('[data-testid=aba-escalacao]');
    const naTela = () => page.evaluate(() => { const e = document.querySelector('[data-testid=ficha-jogador]'); const r = e.getBoundingClientRect(); return r.top >= -1 && r.top < innerHeight * 0.6 && document.activeElement === e; });
    await page.click('[data-testid=esc-ficha-1]');
    ok(await naTela(), 'celular: a ficha aberta pelo "i" aparece na tela e recebe o foco');
    await page.screenshot({ path: join(shots, '31-celular-ficha.png') });
    await page.keyboard.press('Escape');
    ok(await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'esc-ficha-1'), 'fechar a ficha devolve o foco ao botão que a abriu');
    await page.focus('[data-testid=esc-reservas] li button');
    await page.keyboard.press('Enter');
    ok((await page.$('[data-testid=ficha-jogador]')) !== null, 'teclado: Enter num reserva abre a ficha');
    await page.keyboard.press('Escape');
    // substituição: quem entrou aparece nas individuais (e aceita instrução); quem saiu, não
    await page.click('[data-testid=aba-partida]');
    await page.evaluate(() => window.__fm.avancar(60));
    await page.click('[data-testid=aba-escalacao]');
    await page.selectOption('[data-testid=sub-sai]', { index: 9 });
    const sai = await page.$eval('[data-testid=sub-sai]', (e) => e.value);
    const entra = await page.$eval('[data-testid=sub-entra]', (e) => e.value);
    await page.click('[data-testid=sub-confirmar]');
    await page.click('[data-testid=aba-tatica]');
    const ids = await page.$$eval('[data-testid=ind-jogador] option', (l) => l.map((o) => o.value));
    ok(ids.includes(entra) && !ids.includes(sai), `individuais depois da troca listam quem entrou (${entra}) e não quem saiu (${sai})`);
    await page.selectOption('[data-testid=ind-jogador]', entra);
    await page.click('[data-testid=ind-withBall-stayForward-ativa]');
    await page.click('[data-testid=ind-aplicar-jogo]');
    ok((await page.$('[data-testid=ind-ok]')) !== null, 'instrução individual aplicada em quem entrou');
    // 15/12: no celular, a barra das individuais (seletor + Aplicar) continua visível ao rolar a lista longa
    {
      const vpAntes = page.viewportSize();
      await page.setViewportSize({ width: 390, height: 780 });
      await page.evaluate(() => document.querySelector('[data-testid=ind-aplicar-jogo]').scrollIntoView({ block: 'start' }));
      await page.evaluate(() => window.scrollBy(0, 1500));
      const r = await page.$eval('[data-testid=ind-aplicar-jogo]', (e) => { const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, h: innerHeight }; });
      ok(r.top >= 0 && r.bottom <= r.h, `botão "Aplicar na partida" das individuais fica visível depois de rolar a lista (top ${Math.round(r.top)})`);
      await page.screenshot({ path: join(shots, '34-individuais-barra-fixa.png') });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.setViewportSize(vpAntes);
    }
    // reiniciar volta à escalação inicial, sem erro
    await page.click('[data-testid=aba-partida]');
    await page.click('[data-testid=btn-reiniciar]');
    // titular com instrução individual que vai para o banco: a escalação é aplicada sem erro
    await page.click('[data-testid=aba-tatica]');
    const titular = await page.$eval('[data-testid=ind-jogador]', (e) => e.value);
    await page.click('[data-testid=ind-withBall-stayForward-ativa]');
    await page.click('[data-testid=ind-aplicar-jogo]');
    await page.click('[data-testid=aba-escalacao]');
    const banco = await page.evaluate((id) => {
      const sel = [...document.querySelectorAll('[data-testid^=esc-com-]')].find((s) => s.value === id);
      const reserva = [...sel.options].find((o) => o.textContent.includes('(reserva)'));
      return { slot: sel.dataset.testid, reserva: reserva.value };
    }, titular);
    await page.selectOption(`[data-testid=${banco.slot}]`, banco.reserva);
    await page.click('[data-testid=esc-aplicar]');
    const errosEsc = await page.$eval('[data-testid=tela-escalacao]', (e) => e.querySelector('[data-testid=esc-erros]')?.textContent ?? '');
    ok((await page.$('[data-testid=esc-ok]')) !== null, `titular com instrução individual vai para o banco e a escalação é aplicada${errosEsc ? ': ' + errosEsc : ''}`);
    // acessibilidade: toda lista e todo controle deslizante/caixa tem nome próprio para leitor de tela
    for (const aba of ['escalacao', 'tatica']) {
      await page.click(`[data-testid=aba-${aba}]`);
      const semNome = await page.$$eval('select, input', (l) => l.filter((e) => !e.getAttribute('aria-label') && ![...(e.labels ?? [])].some((r) => r.querySelector('input, select') === e)).map((e) => e.dataset.testid));
      ok(semNome.length === 0, `aba ${aba}: controles com nome acessível${semNome.length ? ' (faltam: ' + semNome.slice(0, 5).join(', ') + ')' : ''}`);
    }
    // rascunhos: trocar de aba ou de time não descarta o que ainda não foi aplicado
    await page.click('[data-testid=aba-partida]');
    await page.click('[data-testid=btn-reiniciar]');
    await page.evaluate(() => window.__fm.avancar(30));
    await page.click('[data-testid=aba-tatica]');
    const novo = (await page.inputValue('[data-testid=tat-sem-blockHeight]')) === '9' ? '8' : '9';
    await page.fill('[data-testid=tat-sem-blockHeight]', novo);
    await page.click('[data-testid=ind-withBall-shieldBall-ativa]');
    await page.click('[data-testid=tat-lado-1]');
    await page.click('[data-testid=tat-lado-0]');
    await page.click('[data-testid=aba-partida]');
    await page.click('[data-testid=aba-tatica]');
    ok((await page.inputValue('[data-testid=tat-sem-blockHeight]')) === novo && await page.isChecked('[data-testid=ind-withBall-shieldBall-ativa]')
      && !!(await page.$('[data-testid=tat-pendente]')) && !!(await page.$('[data-testid=ind-pendente]')), 'Tática: alterações não aplicadas sobrevivem à troca de time e de aba, com aviso');
    await page.screenshot({ path: join(shots, '32-rascunho-tatica.png') });
    await page.click('[data-testid=tat-aplicar]');
    ok(!(await page.$('[data-testid=tat-pendente]')) && !!(await page.$('[data-testid=ind-pendente]')), 'Tática: aplicar a coletiva tira o aviso dela e mantém o das individuais');
    await page.click('[data-testid=ind-aplicar-jogo]');
    ok(!(await page.$('[data-testid=ind-pendente]')), 'Tática: aplicar as individuais tira o aviso');
    await page.click('[data-testid=aba-partida]');
    ok((await page.textContent('[data-testid=btn-iniciar]')).trim() === 'Continuar', 'aplicar tática em jogo não volta o botão para "Iniciar"');
    await page.click('[data-testid=aba-escalacao]');
    const reserva = await page.$eval('[data-testid=esc-com-9]', (s) => [...s.options].find((o) => o.textContent.includes('(reserva)')).value);
    await page.selectOption('[data-testid=esc-com-9]', reserva);
    await page.click('[data-testid=aba-partida]');
    await page.click('[data-testid=aba-escalacao]');
    ok((await page.inputValue('[data-testid=esc-com-9]')) === reserva && !!(await page.$('[data-testid=esc-pendente]')), 'Escalação: troca não aplicada sobrevive à troca de aba, com aviso');
    await page.click('[data-testid=sub-confirmar]');
    ok(!(await page.$('[data-testid=esc-pendente]')), 'Escalação: substituição em jogo descarta o rascunho antigo');
    // toque de verdade (celular): tocar perto do jogador (16 px ao lado) já mostra a dica dele
    {
      const toque = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
      const p2 = await toque.newPage();
      p2.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
      p2.on('pageerror', (e) => erros.push(String(e)));
      await p2.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?seed=7');
      await p2.waitForSelector('canvas#campo');
      const gk = await p2.evaluate(() => {
        const c = document.querySelector('canvas#campo').getBoundingClientRect();
        const j = [...window.__fm.ler().jogadores].sort((a, b) => a.x - b.x)[0];
        const px = Math.min(c.width / 113, c.height / 76);
        return { x: c.left + (c.width - 105 * px) / 2 + j.x * px, y: c.top + (c.height - 68 * px) / 2 + j.y * px, numero: j.numero };
      });
      await p2.touchscreen.tap(gk.x + 16, gk.y);
      const texto = await p2.textContent('[data-testid=dica] strong', { timeout: 3000 }).catch(() => '');
      ok(texto.startsWith(`${gk.numero} ·`), `toque: dica do jogador aparece tocando 16 px ao lado dele ("${texto}")`);
      await toque.close();
    }
    // celular 320x568: nome do clube no placar sem corte e sem rolagem horizontal
    {
      const c320 = await browser.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
      const p2 = await c320.newPage();
      p2.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
      p2.on('pageerror', (e) => erros.push(String(e)));
      await p2.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?seed=7');
      await p2.waitForSelector('canvas#campo');
      const cort = await p2.$$eval('.nome-time', (els) => els.filter((e) => e.scrollHeight > e.clientHeight + 1).length);
      ok(cort === 0, '320 px: nomes dos clubes no placar sem corte');
      ok((await p2.evaluate(() => document.documentElement.scrollWidth)) <= 320, '320 px: sem rolagem horizontal');
      await p2.screenshot({ path: join(shots, '38-celular-320-placar.png') });
      await c320.close();
    }
    // celular 360x640: controles deslizantes altos e de largura toda; "Aplicar" acompanha o rodapé; nomes sem corte
    {
      const cel = await browser.newContext({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
      const p3 = await cel.newPage();
      p3.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
      p3.on('pageerror', (e) => erros.push(String(e)));
      await p3.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?seed=7');
      await p3.waitForSelector('canvas#campo');
      const cortados = await p3.$$eval('.nome-time', (els) => els.filter((e) => e.scrollHeight > e.clientHeight + 1).length);
      ok(cortados === 0, '360 px: nomes dos clubes no placar sem corte');
      await p3.tap('[data-testid=btn-iniciar]');
      await p3.waitForTimeout(1500);
      await p3.tap('[data-testid=btn-iniciar]');
      const lance = await p3.evaluate(() => ({ texto: document.querySelector('[data-testid=ultimo-lance] .txt')?.textContent,
        motor: window.__fm.ler().eventos.at(-1)?.texto, base: document.querySelector('[data-testid=ultimo-lance]').getBoundingClientRect().bottom,
        centro: document.querySelector('.painel-centro').getBoundingClientRect().top, energia: document.querySelector('[data-testid=energia-0]').getBoundingClientRect().top }));
      ok(!!lance.texto && lance.texto === lance.motor && lance.base <= 640, `360 px: último lance visível abaixo do campo ("${lance.texto}")`);
      ok(lance.centro < lance.energia, '360 px: estatísticas e eventos antes das barras de energia');
      await p3.screenshot({ path: join(shots, '37-celular-360-partida.png') });
      // a linha do último lance tem altura fixa: os botões não pulam debaixo do dedo
      const alturas = await p3.evaluate(() => { const e = document.querySelector('[data-testid=ultimo-lance]'); const h1 = e.offsetHeight;
        const antes = e.innerHTML; e.textContent = 'x'; const h2 = e.offsetHeight; e.innerHTML = antes; return [h1, h2]; });
      ok(alturas[0] === alturas[1], `360 px: linha do último lance com altura fixa (${alturas.join(' / ')})`);
      await p3.tap('[data-testid=aba-tatica]');
      ok(!(await p3.$('[data-testid=tat-barra-aplicar]')), '360 px: sem barra de rodapé quando não há alteração pendente');
      const s = await p3.locator('[data-testid=tat-com-attackWidth]').boundingBox();
      ok(s.height >= 32 && s.width >= 240, `360 px: controle deslizante com alvo de toque grande (${Math.round(s.width)}x${Math.round(s.height)})`);
      ok(!(await p3.isVisible('[data-testid=ind-withBall-dribbling]')), '360 px: individual não ativada não mostra o controle');
      await p3.tap('[data-testid=ind-withBall-dribbling-ativa]');
      ok(await p3.isVisible('[data-testid=ind-withBall-dribbling]'), '360 px: ao ativar, o controle aparece');
      await p3.fill('[data-testid=tat-com-attackWidth]', '8');
      await p3.evaluate(() => window.scrollTo(0, 0));
      const b = await p3.locator('[data-testid=tat-aplicar-rodape]').boundingBox();
      ok(b.y + b.height <= 640 && b.y > 500, `360 px: "Aplicar" no rodapé da tela com alteração pendente (y ${Math.round(b.y)})`);
      await p3.screenshot({ path: join(shots, '36-celular-360-tatica.png') });
      await p3.tap('[data-testid=tat-aplicar-rodape]');
      ok(!(await p3.$('[data-testid=tat-barra-aplicar]')) && !!(await p3.$('[data-testid=tat-ok]')), '360 px: aplicar pelo rodapé aplica a tática');
      ok((await p3.evaluate(() => document.documentElement.scrollWidth)) <= 360, '360 px: sem rolagem horizontal');
      await cel.close();
    }
    // celular deitado (844x390): campo e botões da partida cabem na tela sem rolar
    await page.click('[data-testid=aba-partida]');
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(200);
    const deitado = await page.evaluate(() => {
      window.scrollTo(0, 0);
      return { campo: document.querySelector('canvas#campo').getBoundingClientRect().height,
        base: document.querySelector('[data-testid=btn-iniciar]').getBoundingClientRect().bottom, largura: document.documentElement.scrollWidth };
    });
    ok(deitado.base <= 390 && deitado.campo > 230 && deitado.largura <= 844, `celular deitado: campo (${Math.round(deitado.campo)} px) e controles (base ${Math.round(deitado.base)}) cabem em 844x390`);
    await page.screenshot({ path: join(shots, '33-celular-deitado.png') });
    await page.setViewportSize({ width: 1280, height: 820 });
  }

  // Fase 9 (25/12): faltas, cartões, expulsão e acréscimos na tela, com o motor
  if (fonte === 'motor') {
    await page.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?seed=5');
    await page.waitForSelector('canvas#campo');
    await page.evaluate(() => window.__fm.automatico?.definir?.(true));
    // A: avança até o acréscimo do 1º tempo e lê o relógio da tela
    await page.evaluate(() => { const f = window.__fm; for (let i = 0; i < 40000; i++) { f.avancar(0.1); const l = f.ler(); if (l.periodo === 'primeiro' && l.segundos > l.duracaoTempo + 20) break; } });
    await page.waitForTimeout(200);
    const acr1 = await page.$eval('[data-testid=relogio]', (e) => e.textContent);
    // B: avança até o 1º cartão amarelo (e a expulsão, se houver) e confere a lista
    const r9 = await page.evaluate(() => {
      const f = window.__fm;
      let expulso = null, vistos = { foul: 0, yellowCard: 0, redCard: 0 }, achou = false;
      for (let i = 0; i < 90000; i++) {
        f.avancar(0.1);
        const l = f.ler();
        for (const k of Object.keys(vistos)) vistos[k] = l.eventos.filter((e) => e.tipo === k).length;
        if (vistos.redCard > 0 && !expulso) expulso = { n: [0, 1].map((lado) => l.jogadores.filter((j) => j.lado === lado).length) };
        achou = l.eventos.slice(-8).some((e) => e.tipo === 'yellowCard');
        if (l.periodo === 'fim' || achou) break;
      }
      return { vistos, expulso, achou };
    });
    await page.waitForTimeout(200);
    console.log(`  Fase 9 na tela: relógio "${acr1}", ${JSON.stringify(r9)}`);
    ok(r9.vistos.foul > 0 && r9.vistos.yellowCard > 0, 'Fase 9: eventos de falta e cartão amarelo chegam à lista de eventos');
    ok(/^45:00 \+\d\d:\d\d$/.test(acr1), `Fase 9: relógio mostra o acréscimo do 1º tempo ("${acr1}")`);
    ok(!r9.expulso || Math.min(...r9.expulso.n) === 10, 'Fase 9: expulso sai do campo (time com 10 jogadores)');
    // a lista da tela mostra só os 8 últimos eventos: se os amarelos saíram antes (27/12, motor novo), vale a contagem dos eventos
    ok((await page.$$eval('[data-testid=eventos] li.ev-yellowCard', (l) => l.length)) > 0 || (!r9.achou && r9.vistos.yellowCard > 0), 'Fase 9: cartão amarelo aparece na lista de eventos da tela');
    const est = await page.$$eval('[data-testid^=estat-] td', (t) => t.map((x) => x.textContent));
    ok(!est.slice(-6).includes('—') , 'Fase 9: faltas/cartões no painel de estatísticas sem "—"');
    await page.screenshot({ path: join(shots, '40-fase9-cartoes.png') });
  }

  // tela acesa (Wake Lock): API simulada para observar pedido/liberação; e degradação sem suporte ou com recusa
  for (const modo of ['ok', 'recusa', 'ausente']) {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 640 } });
    await ctx.addInitScript((m) => {
      const reg = window.__trava = { pedidos: 0, ativas: 0, travas: [] };
      if (m === 'ausente') { delete Navigator.prototype.wakeLock; return; }
      Object.defineProperty(Navigator.prototype, 'wakeLock', { configurable: true, get: () => ({ request: async () => {
        reg.pedidos++;
        if (m === 'recusa') throw new DOMException('negado', 'NotAllowedError');
        const t = { released: false, release: async () => { if (!t.released) { t.released = true; reg.ativas--; } } };
        reg.ativas++; reg.travas.push(t);
        return t;
      } }) });
    }, modo);
    const p4 = await ctx.newPage();
    p4.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
    p4.on('pageerror', (e) => erros.push(String(e)));
    await p4.goto(pathToFileURL(join(root, 'dist/index.html')).href + '?seed=7');
    await p4.waitForSelector('canvas#campo');
    const ler = () => p4.evaluate(() => ({ pedidos: window.__trava.pedidos, ativas: window.__trava.ativas, t: window.__fm.ler().segundos }));
    const antes = await ler();
    await p4.click('[data-testid=btn-iniciar]');
    await p4.waitForTimeout(400);
    const rodando = await ler();
    if (modo === 'ok') {
      ok(antes.pedidos === 0 && rodando.ativas === 1, `tela acesa: trava pedida só ao iniciar (${rodando.ativas} ativa)`);
      // o sistema solta a trava ao esconder a página; na volta ela é pedida de novo
      await p4.evaluate(async () => { await window.__trava.travas.at(-1).release(); document.dispatchEvent(new Event('visibilitychange')); });
      const volta = await ler();
      ok(volta.pedidos === 2 && volta.ativas === 1, `tela acesa: trava refeita ao voltar para o jogo (${volta.pedidos} pedidos)`);
    }
    await p4.click('[data-testid=btn-iniciar]'); // pausa
    await p4.waitForTimeout(100);
    const pausado = await ler();
    if (modo === 'ok') ok(pausado.ativas === 0, 'tela acesa: trava liberada ao pausar');
    else ok(rodando.t > 0 && (modo === 'ausente' ? rodando.pedidos === 0 : rodando.pedidos === 1),
      `tela acesa: partida roda normalmente com a API ${modo === 'ausente' ? 'ausente' : 'recusando o pedido'}`);
    await ctx.close();
  }

  ok(erros.length === 0, `sem erros no console${erros.length ? ': ' + erros.join(' | ') : ''}`);
  console.log(`fonte: ${fonte}; capturas em ${shots}`);
} finally {
  await browser.close();
}
if (falhas.length) { console.log(`\n${falhas.length} falha(s)`); process.exit(1); }
console.log('\nSMOKE OK');
