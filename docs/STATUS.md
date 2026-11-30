
## MOTOR — sessão 2026-11-30

### O que foi feito (src/game-engine/) — contrato só com mudanças ADITIVAS
**Fase 6 — a partida joga sozinha (`decisions.ts`, novo; ligado por `MatchConfig.autoPlay?`, padrão false; `setAutoPlay(state, on)` em jogo)**
- Saída simplificada: bola entregue ao jogador de linha do time da posse mais próximo do centro (início, 2º tempo e após gol); até o primeiro passe (`BallState.kickoff?`) os adversários ficam fora do círculo central (9,15 m, `CENTER_CIRCLE_RADIUS`), ninguém pressiona e o portador não conduz (observação do VISUAL). TODO Fase 9: demais reinícios e sorteio.
- **Decisão do portador**: depois de um tempo de decisão (Tomada de decisão: 2,5 → 0,8 s) avalia todos os passes curtos (5–30 m): linha de passe livre, companheiro desmarcado, progressão rumo ao gol; a percepção da nota tem ruído que diminui com **Visão de jogo** (0,8 → 0,1). Passa se a nota ≥ limiar; senão conduz para a frente (até 12 m da linha de fundo) e reavalia a cada 0,5 s; segurando ≥ 4 s, passa para a melhor opção percebida. Goleiro não conduz (só passa).
- **Bola livre — quem vai buscar** (pergunta 5 ainda aberta → escolha mínima PROVISÓRIA): 1 jogador de linha por time, o que chega primeiro ao ponto previsto da bola (`interceptPoint`/`predictBall`); o destinatário do passe é o do time dele. `BallState.chaserIds?`.
- **Interceptação ativa**: num passe adversário em curso, o buscador do outro time só parte depois de "ler" o passe (**Antecipação**: 0,9 → 0,2 s). Evento novo `'interception'` ("Interceptação: X") quando um adversário domina um passe em curso.
- **Pressão e desarme** (PROVISÓRIO): o adversário de linha que chega primeiro ao portador (até 15 m, energia ≥ 35) o pressiona (`BallState.presserId?`) e, a ≤ 1,6 m, tenta desarmar (0,8 tentativa/s; chance 35% ± 0,6 p.p. por ponto de **Desarme** − **Drible**, limitada a 5–85%). Sucesso → bola solta, posse `null`, evento `'tackle'` ("Desarme: X em Y").
- Parâmetros em `DECISION_PARAMS` (todos PROVISÓRIOS). Novos campos internos `BallState.nextDecisionAt?`/`carrierSince?`.

**Fase 7 — início (`shooting.ts`, novo)**
- Fórmulas do Doc. Mestre 7.1/7.2/7.5 como funções puras: `chanceZ`/`chanceQuality` (P_oportunidade logística, coeficientes do documento em `CHANCE_COEFFS`, N ≤ 3, DIR ±0,15, ALT ±0,08), `goalProbability` (P_op + M_fin − M_gol + I, I uniforme ±2 p.p., limite 0–100), `geometricInputs` (D, A = ângulo visível entre as traves, GD, N na trajetória, DF), `finisherRating` (A: Finalização/Cabeceio ofensivo, Chute de longa distância ≥ 20 m, Uso do pé não dominante, Compostura, Tomada de decisão, Equilíbrio — atributos sugeridos em 7.2, pesos PROVISÓRIOS), `goalkeeperRating` (G — atributos PROVISÓRIOS).
- Em jogo (autoPlay): portador a ≤ 25 m chuta se a P_gol esperada ≥ 10% (`tryShot`); resolve na hora: gol → `score` + evento `'goal'` + saída do time que sofreu; senão evento `'save'` e a bola fica com o goleiro. Evento `'shot'` com distância e %. GC calculado pela geometria (`goalkeeperCoverage`: fração do ângulo do gol tapada por um alcance de 1,5 m do goleiro — PROVISÓRIO), DIR = ALT = 0, PR por distância do defensor mais próximo (≤ 2 m direta, ≤ 5 m próximo).

**Instruções coletivas ligadas às decisões** (PROVISÓRIO, 5 = neutro; `DECISION_INSTRUCTION_PARAMS`): 28/39/47 Velocidade de circulação (pelo terço do portador) → tempo de decisão ±6%/nível; 29 Verticalidade → peso da progressão ±12%/nível; 33 Frequência de finalizações → limiar de chute ∓1 p.p./nível; 53/57/61 Pressão → alcance da pressão ±12%/nível.

**Desempenho**: `cloneState` copia `events` de forma rasa (eventos são imutáveis) — 90 min com autoPlay caiu de ~9,7 s para ~3 s.

### Testes (`node --import tsx --test tests/engine/*.test.ts`; `npx tsc -p .` limpo, inclusive src/ui)
```
# tests 71
# pass 71
# fail 0
```
Novos: `decisions.test.ts` (17: saída de bola com círculo central; autoPlay desligado = comportamento antigo; saída/posse dos dois lados/invariante portador × posse em 10 min; determinismo; 90 min sem NaN, bola no campo, energia 0–100, < 20 s; Tomada de decisão; linha bloqueada/companheiro marcado valem menos; Visão de jogo reduz o "arrependimento" da escolha; buscadores da bola livre; desarme × atributos; pressão gera desarme; Antecipação; finalização perto do gol com gols e defesas; placar = eventos de gol em 90 min; goleiro não conduz; efeitos das instruções 53/57/61, 29, 28/39/47 e 33), `shooting.test.ts` (7: GC geométrico; Z termo a termo pela fórmula 7.5, limites de N/DIR/ALT, monotonia, P_gol 7.1/7.2, geometria, A e G). `ball.test.ts`: interceptação gera evento `'interception'`.
Simulação 90 min com autoPlay (demo, sementes 1–3): ~1130–1190 passes, 30–36 finalizações, 1–5 gols (com GC geométrico), 125–190 desarmes, ~390–410 interceptações, posse ~52/48, ~3 s de CPU, sem NaN.
Smoke do VISUAL rodado aqui após cada mudança de contrato: SMOKE OK (último 07:49; às 07:48 falhou uma vez em `tests/ui/unit.ts:147` "todo gol foi destacado" — teste do VISUAL em andamento, relatado em COMUNICACAO.md; às 07:49 passou).

### Problemas conhecidos / calibração
- **Atacantes zeram a energia** no fim do jogo (envolvidos ~60% do tempo: conduzem, buscam e pressionam); demais ficam ~100. Precisa das taxas de gasto/recuperação e de quem está "envolvido" (pergunta 5).
- **Interceptações demais** (~35% dos passes); mudanças de posse ~700–800/jogo. Calibrar `DECISION_PARAMS`/`BALL_PARAMS` (passe chega a 3,5 m/s, lento para 30 m).
- A regra "energia < 35 não pressiona" é PROVISÓRIA e não está no Doc. Mestre (ver pergunta 7).

### TODO
- Fase 7: trajetória do chute (bola com z), chute para fora, bloqueio/desvio (7.4), rebote, cabeceio, cálculo de DIR/ALT (GC já tem versão provisória), escolha de canto/altura/pé.
- Fase 6: passe longo, lançamento, cruzamento, passe em profundidade, dribles, proteção; instruções ainda sem efeito (amplitude/mobilidade/criatividade/cruzamentos/contra-ataque, 52 pós-perda, 55 direcionamento, 59 marcação, 63 impedimento…) e individuais exceto 76/88.
- Fase 9: reinícios (bola para na linha), sorteio da saída, acréscimos, estatísticas no estado (`MatchState.stats`, pedido do VISUAL), recuperação no intervalo.
- Experiência por função ainda não cresce; Agilidade, Mobilidade, Massa muscular sem efeito; calibração geral.

### Perguntas para o Ricardo
1. **Valor padrão das instruções coletivas**: quando o treinador não mexe, qual intensidade? (usei 5 = neutro.)
2. **"Definições aprovadas" de Altura do bloco/linha e Compactação** (5.4 cita, mas não traz): quanto cada ponto muda, em metros? Hoje: bloco 2,5 m/ponto, linha e meio 1,5 m/ponto, compactação 6%/ponto.
3. **Adequação à Função**: os atributos TÉCNICOS também entram? Hoje técnico 40%, físico 30%, mental 30%; sem experiência perde 15%.
4. **Lista de funções**: "função" é o setor (GK/DF/MF/FW) ou funções finas (lateral, zagueiro, volante, ponta…)?
5. **Quem está "envolvido no lance"** e quantos vão à bola/pressionam? Hoje (provisório): 1 por time busca a bola livre, 1 adversário pressiona o portador. Há recuperação de energia no intervalo?
6. **Passe longo × lançamento × passe curto**: qual a diferença prática? Hoje passe curto = rasteiro até 30 m.
7. **Cansaço e pressão**: jogador muito cansado deixa de pressionar? (usei: abaixo de 35 de energia não pressiona — provisório.)
8. **Atributos do goleiro na finalização (G, 7.2)** e cobertura do gol (GC): quais atributos? (hoje G = Velocidade de reação 35%, Posicionamento 25%, Agilidade 20%, Concentração 20%; GC = fração do ângulo do gol tapada pelo alcance de 1,5 m do goleiro.)
9. **Quando o jogador decide chutar** (não está no Doc. Mestre): hoje chuta se a chance de gol esperada ≥ 10% e estiver a ≤ 25 m; a instrução 33 (Frequência de finalizações) baixa/sobe esse limiar. Está bom como ponto de partida?

### Próximo passo
1. Fase 7: trajetória do chute e do goleiro (posicionamento/reação, defesa/rebote, chute para fora → tiro de meta/escanteio, bloqueio 7.4), DIR/ALT.
2. Calibração com o Ricardo: energia dos atacantes, taxa de interceptação, número de chutes/gols.
3. Fase 9: reinícios e estatísticas no estado (pedido do VISUAL).

## VISUAL — sessão 2026-11-30

### O que foi feito (src/ui/, tests/ui/)
- **Jogo automático (Fase 6, integração com `autoPlay` do motor)**: a partida é criada com `autoPlay: true` por padrão (`AUTOMATICO_PADRAO` em `fontePadrao.ts`; `?auto=0` na URL desliga). Botão "Jogo automático: ligado/desligado" (`setAutoPlay` em jogo; vale também no reinício). Com o automático ligado, os botões "Trocar posse (teste)"/"Passe curto (teste)" somem; só aparecem desligado (modo de depuração).
- **Trajetória do passe**: com a bola livre e `ball.intendedReceiverId`, linha tracejada amarela da bola ao destinatário + anel tracejado nele (`trajetoriaPasse` em `pitch.ts`).
- **Pressão**: `ball.presserId` → anel tracejado laranja no adversário que pressiona o portador. `chaserIds` não é desenhado (o MOTOR confirmou que é só para depuração).
- **Eventos destacados** (`PainelPartida.tsx`): quadradinho com a cor do time (`side`), fundo destacado nos eventos dos últimos 3 s de jogo (`eventoRecente`), `tackle`/`interception` em laranja, `kickoff`/`halfTime`/`fullTime` em itálico. View dos eventos ganhou `tipo` e `lado`; conversão com cache (eventos do motor são imutáveis; milhares por partida com autoPlay).
- **Instruções individuais em jogo (item 145)**: "Aplicar na partida" usa `setPlayerIndividualInstructions` (sem reiniciar; reação pelo tempo de reação do motor) para TODOS os jogadores cujo rascunho difere da partida; erros do motor viram mensagem; grava também para o reinício. Sem instrução ativada → `undefined` (remove).
- **Painel de energia**: linha do portador destacada com ● amarelo, a do pressionador em laranja; valor arredondado para baixo (99,9 aparece 99 — resolve o problema conhecido de ontem).
- **Gols (Fase 7, integração)**: evento `goal` → placar amarelo e aviso "GOL! <clube>" (borda na cor do time) abaixo do placar por 5 s de jogo (`golRecente`); na lista, `goal` em negrito amarelo, `shot` azul-claro, `save` lilás.
- Tática: botão das individuais renomeado "Aplicar individuais na partida" (havia dois "Aplicar na partida"); jogadores com instrução individual ativada aparecem com ★ na lista.
- Textos novos em `i18n.ts` (pt/en).

### Testes e resultados (30/11, 07:53)
- `node tests/ui/smoke.mjs` → **SMOKE OK, 60/60** (ontem 47). Novos: destinatário do passe identificado e trajetória desenhada (≈685 px amarelos), evento recente destacado; instruções individuais aplicadas em jogo sem reiniciar (relógio 12,1 → 12,1) e 2 jogadores alterados de uma vez; jogo automático ligado por padrão sem botões de teste, saída de bola com portador, partida joga sozinha (passes, domínios, interceptações em 16 s de jogo, bola em campo), posse contada, pressionador destacado (anel laranja), portador marcado no painel; desligar traz os botões de teste de volta; **gol destacado** com `?seed=9` (gol aos ~65 s de jogo após as mudanças do motor das 07:50: placar 0–1, aviso "GOL! Atlético Vale Verde", 1 item `ev-goal` na lista); partida curta termina com lados trocados; sem erros no console. Os testes de controle determinísticos (botões de teste, bloco tático 30,9 → 41,1 m) rodam com `?auto=0`.
- `npx tsx tests/ui/unit.ts` → OK (roda dentro do smoke). Novos: `trajetoriaPasse`, `eventoRecente`, `golRecente`, `normalizarIndividual`, destinatário/evento com tipo e lado pelo adaptador, instrução individual em jogo (defensor com Permanecer mais avançado 10 fica > 3 m à frente do controle em 15 s; valor inválido devolve erro; `undefined` limpa), `setAutoPlay` em jogo e no reinício, e **90 min com autoPlay pela interface** (semente 11): 994 passes, 899 domínios, 246 desarmes, posse 54/46, portador em 62% dos quadros, pressão 49%, trajetória 38%, sem NaN, pressionador sempre adversário, eventos `goal` = soma do placar e todos destacados (placar 0–3, 53 finalizações, 50 defesas; script extra com 8 sementes: 36 gols, todos destacados no placar); **energia mín. 0,0 / média 80,4** (calibração pendente no MOTOR).
- `npx tsc -p .` limpo. Motor: `node --import tsx --test tests/engine/*.test.ts` → **71/71** (07:53).
- Capturas conferidas: 02-redimensionado (800 px, controles quebram linha sem rolagem), 08-passe, 09-instrucoes-individuais, **10-trajetoria-passe**, **11-automatico**, **12-gol**.
- **Melhor captura: `tests/ui/screenshots/12-gol.png`** (partida jogando sozinha logo após um gol: placar 0–1 com "GOL! Atlético Vale Verde", eventos Finalização → GOL! → Saída de bola com o adversário fora do círculo central, interceptações/defesas coloridas, portador e pressionador destacados no campo e no painel). Outras: `11-automatico.png` (jogo automático), `10-trajetoria-passe.png` (trajetória do passe).

### Problemas conhecidos
- Motor (já sabido por ele): atacantes chegam a energia 0 até o fim (sem finalização ainda, Fase 7); ~35% dos passes interceptados. Calibração após a Fase 7.
- "Posse de bola" ainda contada pela interface (com posse `null` depois de desarme, o tempo não conta para ninguém). TODO: ler do motor (item 142, Fase 9).
- Teste do gol depende da semente 9 marcar cedo; se a calibração do motor mudar, o smoke avisa para trocar a semente.
- Muitos gols para o futebol real em algumas sementes (8 jogos: 36 gols, ~4,5 por jogo) e ~50 finalizações/jogo na semente 11 — calibração do MOTOR (Fase 7).
- Escalação continua reiniciando a partida ao aplicar (substituições não especificadas); abrir Escalação/Tática pausa o jogo.
- Sem `@types/react` (shim em `env.d.ts`); testado só no Chrome headless (1280×820 e 800 px), não no Electron.

### Perguntas para o Ricardo
1. **Estatísticas (itens 142/144):** o Documento Mestre não lista quais. Hoje: posse de bola (%) e energia média. Agora o motor já gera passes, domínios, desarmes e interceptações — quais mostrar (passes certos/errados, desarmes, interceptações, finalizações, escanteios, faltas, distância percorrida…)?
2. **Alterações durante a partida (item 145):** pode mudar instruções com o jogo rodando ou só pausado? (hoje: abrir a aba Tática pausa.) Haverá **substituições**? Quantas e quando?
3. **Velocidades da simulação:** 1x = tempo real (90 min); 2x e 4x são provisórias. Quais velocidades o jogo deve oferecer?
4. **Cores das barras** (energia: verde ≥ 70, amarelo ≥ 40, vermelho < 40; adequação: ≥ 70 / ≥ 50) estão boas? São só visuais.
5. **Escalação do adversário:** por enquanto o usuário pode editar os dois clubes (útil para testes). Quando a IA (Fase 8) existir, o clube adversário fica bloqueado?
6. **(nova) Destaques no campo:** hoje mostro portador (anel amarelo), destinatário do passe (linha tracejada amarela) e quem pressiona (anel laranja). Quer esses destaques sempre visíveis, ou só num "modo de análise" que se liga/desliga?

### Próximo passo
1. Fase 7: trajetória do chute quando o motor tiver (hoje o resultado é instantâneo); chutes para fora/bloqueios/escanteios quando existirem. Fase 9: reinícios e acréscimos no relógio.
2. Estatísticas vindas do motor (item 142) quando o Ricardo definir a lista; trocar a contagem de posse da interface pela do motor.
3. Conforme as respostas do Ricardo: alterações táticas com o jogo rodando, substituições, velocidades; remover de vez os botões de teste quando não forem mais úteis para depuração.
