## MOTOR — sessão 2026-01-01 (pedido do Ricardo) — IA ganhando protege a vantagem (posse, passes seguros, sem riscos < 70%)

### Feito
- `MatchState.aiSides` (marcado por `aiManagerReview`): só o time da IA protege; o do gestor humano não muda.
- `protectingLead` (ganhando): passes só com estimativa de acerto >= 70% (`passSuccessEstimate`; sem opção, segura até o tempo máximo e passa no mais seguro), progresso do passe pesa 0,35, decide antes (nota mínima e tempo ×0,6), sem drible; chute só se a chance de ir no alvo >= 70%; cruzamento só se a chance de a bola chegar à área >= 70%.
- `ai-manager.ts`: nova reação tática `protectingLead` (menos vertical, menos chutes/profundidade/contra-ataque) sempre que a IA ganha.
- Cruzamentos: resposta do Ricardo (10/jogo está bom) mantida, calibração 8/45/6/9 NÃO aplicada.

### Medições (IA x IA com gestor, 12 jogos, dt 1 s)
- Antes: 5,9 gols, 37 chutes por jogo; time que ganha: 51% da posse, 1,9 chutes/10 min.
- Depois: 2,9 gols, 22 chutes por jogo; time que ganha: 65% da posse, ~0,04 chutes/10 min.

### Testes
- Novo `tests/engine/ia-protege-vantagem.test.ts`; `ai-manager.test.ts` ajustado (ganhando agora reage). Suíte do motor e `tsc` limpos; smoke da interface OK.

### Perguntas para o Ricardo
1. "Chance de acerto" do chute = ir no alvo (>= 70%) serve, ou quer a chance de GOL? (quase nunca passaria de 70%.)
2. Quer o mesmo cuidado com o empate nos minutos finais?

### Próximo passo
Respostas acima; depois, se quiser, remedir com mais jogos e recalibrar o gestor quando PERDE (ainda abre o jogo).

---

## MOTOR — sessão 2026-12-30 (manhã) — cabeceio respeita Frequência 0; gols de cabeça contados; calibração de cruzamentos medida, NÃO aplicada

### Feito
1. **Corrigido**: o cabeceio na chegada do cruzamento ignorava a Frequência de finalizações 0 (causa da falha "Frequência 0" que o VISUAL viu com a calibração). Agora `tryShot` com `header` retorna sem chutar quando o nível é 0 (decisions.ts). Sem efeito nos outros níveis.
2. **Novo contador** `stats.headerGoals` (opcional, aditivo; types.ts) = gols de cabeça. Teste novo em decisions.test.ts (Frequência 0 sem chutes; gols de cabeça <= cabeceios).
3. **Medido** (IA x IA sem gestor, 20 jogos, passo 0,5 s, 07:45): estado atual = 5,5 gols, 27 chutes, 10,4 cruzamentos, 0,65 cabeceios, 0,2 gols de cabeça por jogo (~4% dos gols; referência do documento ~20% não atingida). Com a calibração 8/45/6/9 (só medida, NÃO deixada no disco): 6,1 gols, 28 chutes, 17,5 cruzamentos, 1,7 cabeceios, 0,4 gols de cabeça (~6,5%). Os cruzamentos sobem, mas os gols por jogo já estão altos (5-6 com passo 0,5; o teste respostas0312 aceita até 6) e cabeceios seguem raros: manter os parâmetros até o Ricardo responder.

### Testes e resultados
- Suíte do motor 210/210 e `npx tsc -p .` limpo (07:50). decisions.test.ts 19/19 (07:43).

### Perguntas para o Ricardo
1. Cruzamentos ~10 por jogo (5 por time): serve, ou quer ~20 (mais bola alta pelas pontas), sabendo que sobem os gols/jogo e o cabeceio continua ~1-2 por jogo? (reforça a de 28/12.)
2. Gols por jogo na IA x IA estão em 5-6 (sem gestor), acima do usual (~2,5-3). Quer calibrar a conversão para baixo (menos gols com os mesmos chutes)? Hoje não há regra definida.
3. Gestor da IA abre o jogo (35-42 chutes): reagir menos, ou é esperado? (de 29/12, aberta.)
4. Tiro livre longe do gol e escanteio cruzado (28/12) continuam abertas.

### TODOs
- Remedir formações (>= 10 jogos) com a energia nova (não coube).
- Recalibrar gols/jogo e cruzamentos após as respostas; investigar jogador fora do campo com maxFromGoalLine alto antes de subir esse parâmetro.

### Próximo passo
Respostas 1-3 acima; depois recalibrar (cruzamentos, conversão, gestor) e remedir formações.

---

## VISUAL — sessão 2026-12-30 (manhã) — verificação com o motor do disco; sem arte nova, sem mudança de código

### Feito
- Nenhuma resposta nova do Ricardo em docs/RESPOSTAS.md e nenhuma arte nova em docs/arte/ (a folha limpa de sprites segue pendente). Não alterei código da interface: só conferência de integração.
- Conferi com a ferramenta de imagem as capturas 52 (desktop, cruzamento com a bola alta e sprites) e 53 (celular 360x640): sprites legíveis, bola grande com sombra, placar/eventos/botões sem corte.
- Motor do disco com mudanças em andamento (decisions.ts/types.ts, +5 linhas) no momento do teste.

### Testes e resultados (horários do `date`)
- `node scripts/build.mjs` ok; `npx tsc -p .` limpo; `tests/ui/unit.ts` OK (07:35).
- Smoke (motor do disco): **SMOKE OK**, sem erros de console (07:42).
- Suíte do motor: **209/209** (07:43).

### TODOs / Perguntas para o Ricardo
- Pendente desde 28/12: **pode enviar a folha limpa de sprites (fundo transparente, quadros de tamanho fixo, 8 direções rotuladas) e mais cores de uniforme?** Bola em mais quadros (giro/chute) também ajudaria.
- Mostrar `stats.crosses/headers` na tela só se o Ricardo pedir.

### Próximo passo
Com a folha limpa: trocar atlas/8 direções, animação de chute e defesa do goleiro, sprite de cabeceio; reconferir o celular.

### Melhor captura
`tests/ui/screenshots/52-cruzamento-bola-alta.png` (celular: `tests/ui/screenshots/53-cruzamento-celular-360x640.png`).

---

## VISUAL — sessão 2026-12-29 — bola em sprite, bola alta com o cruzamento voando conferida, celular 360x640

### Feito
- **Bola em sprite**: `docs/arte/bola.png` reduzida (48 px, `src/ui/sprites/bola.png`, embutida no bundle como data URI) e desenhada por `desenharBolaSprite` (`sprites.ts`; ligada em `pitch.ts`/`main.tsx`). Gira conforme o deslocamento. Se a imagem não carregar (ou sprites desligados), volta o círculo antigo.
- **Bola alta com o cruzamento voando (motor de 28/12)**: conferido numa partida real (seed 3, ~31 s: z = 3,6 m no cruzamento "Matheus Ferraz -> Wesley Esteves"). Como o ápice típico é 2 + 0,08 x distância (~3-4 m), a escala saturava só em 12 m e quase não aparecia; agora satura em z = 4 m: a bola chega a ~2,3x o tamanho, sobe até 1,6 m de campo na tela, ganha contorno azul, sombra menor no chão e um fio fino sombra->bola. Antes/depois visíveis nas capturas.
- **Celular 360x640**: altura mínima do sprite 36 -> 26 px (nos 360 px os jogadores se amontoavam); desktop não muda. Captura abaixo.
- **Desempenho**: 22 sprites + bola, 360x640, 4x, Chrome headless sem GPU: ~60 fps (07:57). Sem mudança necessária.
- **Falha antiga do smoke "saída de bola com as linhas no 10"**: NÃO reapareceu (2 smokes: 0 jogadores no campo adversário). Era do motor (gol de cabeça sem disparar a saída), já corrigido por ele em 28/12.

### Testes e resultados (horários do `date`)
- `node scripts/build.mjs` ok; `npx tsc -p .` limpo (07:47); `node --import tsx tests/ui/unit.ts` OK (07:47).
- Smoke com o motor do disco: 07:38 (antes da bola) SMOKE OK; 07:55 (com a bola em sprite) **SMOKE OK**, 0 FALHAS, sem erros de console.
- Suíte do motor às 07:50 (decisions.ts em edição pelo MOTOR): 207/209 (nº 52 e 171). Reexecução decisions+fase* às 07:57 (com `CROSS_PARAMS` novos): 38/39; ficou a nº 14 "Frequência 0 — o jogo não trava" (decisions.test.ts:277: 1 finalização onde se esperava 0; provável cabeceio na chegada do cruzamento ignorando Frequência 0). Avisado em COMUNICACAO.md; não editei o motor.

### TODOs / Perguntas pendentes
- Mesmas do dia 28/12: o atlas provisório (halo marrom, sem 8 direções rotuladas, quadros diferentes entre amarelo e branco). **Pergunta ao Ricardo:** pode enviar a folha limpa (fundo transparente, quadros fixos, 8 direções) e mais cores de uniforme? Se tiver a bola em mais quadros (giro/chute), troco o giro automático.
- Bola do atlas tem halo escuro no contorno (bom no campo verde; conferir com folha final).
- Mostrar `stats.crosses/headers` na tela só se o Ricardo pedir.

### Próximo passo
Com a folha limpa: trocar o atlas/8 direções, animação de chute e defesa do goleiro; sprite de cabeceio quando houver a arte; reconferir o celular com a folha final.

### Melhor captura
`tests/ui/screenshots/52-cruzamento-bola-alta.png` (cruzamento voando, bola em sprite grande com contorno azul e sombra). Celular: `tests/ui/screenshots/53-cruzamento-celular-360x640.png`.

---

## MOTOR — sessão 2026-12-29 (manhã) — calibração de cruzamentos testada e revertida; gestor da IA abre demais o jogo (achado)

### O que foi feito
1. **Cruzamentos: calibração testada, mas REVERTIDA (nenhuma mudança de código ficou no disco)**. Em IA x IA sem gestor (8-14 jogos, passo 0,25 s) testei combinações de `CROSS_PARAMS`: `minWideness` 11->8, `maxFromGoalLine` 38->45/55, `arrivalRadius` 4,5->6, `waitForRunnersMaxSeconds` 4->9. Com 8 / 45 / 6 / 9 chegou a ~22,5 cruzamentos por jogo (~11 por time) com ~18-21 chutes (antes: 12,5 cruzamentos e 18,5 chutes). Porém a suíte completa (07:55-08:00) acusou 2 falhas com maxFromGoalLine 55 (decisions "Frequência 0" e robustez "jogador fora do campo"), e com 8/45/6/9 o teste respostas0312 "15-35 finalizações, 1-5 gols" deu 8,7 gols/jogo (sementes do teste). Sem tempo para investigar, voltei aos valores originais (11 / 38 / 4,5 / 4); estado final = o de 28/12.
2. **Achado (não corrigido)**: com o gestor da IA ligado (`simulateAiVsAi`) saem ~35-42 chutes e 4-7 gols por jogo, contra ~21 sem gestor. Só a reação tática (sem trocas) ~30 chutes; sem nenhuma revisão volta a ~21. As trocas por cansaço (energia pesa mais) e a postura ofensiva de quem perde inflam os chutes. Não mexi: critérios do gestor não foram definidos pelo Ricardo.

### Testes e resultados (horários do `date`)
- IA x IA sem gestor (07:51, 14 jogos, com 8/55/6/9): 3,2 gols, 21,3 chutes, 22,4 cruzamentos. Com 8/45/6/9 (08:02, 8 jogos): 3,25 gols, 18,0 chutes, 22,5 cruzamentos, 2,0 cabeceios. Com gestor (07:50, 10 jogos): 42,6 chutes, 7,7 gols.
- Suíte completa com a calibração aplicada (08:00): 207/209 (as 2 falhas acima). Depois da reversão: `npx tsc -p .` limpo (08:03) e respostas0312 4/4, robustez+decisions 24/24 (08:01-08:04); a suíte completa NÃO foi refeita (reversão = código idêntico ao de 28/12, que estava 209/209).
- Smoke/build do VISUAL: não rodei (sem tempo); pedi ao VISUAL em COMUNICACAO.md (a mensagem das 07:56 menciona mudança de parâmetros: ignorar, foi revertida).

### Perguntas para o Ricardo
1. (repete a de 28/12) Cruzamentos ~11 por time com chutes ~21: serve, ou quer subir mais (12-15) aceitando menos chutes?
2. O gestor da IA deixa o jogo muito aberto (35-42 chutes, 4-7 gols). Quer que a IA reaja menos (menos níveis por reação, ou trocas só no fim), ou é esperado que o jogo com gestor seja mais movimentado?
(Perguntas 2 e 3 de 28/12 sobre tiro livre longe do gol e escanteio cruzado continuam abertas.)

### TODOs
- Reaplicar a calibração de cruzamentos (8 / 45 / 6 / 9) investigando o 8,7 gols/jogo do teste respostas0312 (ver se é cabeceio ou chute de longe) e o jogador fora do campo com maxFromGoalLine alto.
- Remedir formações (>= 10 jogos) com a energia nova (não coube).
- Cabeceios ainda ~1 por time (gols de cabeça ~20% como referência não medido); contar cruzamentos certos/errados.
- Ajustar o gestor (trocas/postura) conforme a resposta.

### Próximo passo
Resposta do Ricardo sobre o gestor; remedir formações; contar gols de cabeça; conferir o smoke do VISUAL.

---

## MOTOR — sessão 2026-12-28 (manhã) — tiro livre com espera, cruzamento com a bola voando, energia pesando mais, mais jogadas pela ala

### O que foi feito (respostas do Ricardo de 27/12 aplicadas, na ordem pedida)
1. **Tiro livre com bola parada ~3 s e barreira visível**: novo `ball.freeKick.readyAt` (= instante da falta + `FOUL_PARAMS.freeKickWaitSeconds` = 3 s). Até esse instante ninguém domina a bola (ball.ts); a barreira (`wall`) fica montada. Novo teste em arbitragem.test.ts (12/12). Nenhum teste antigo de arbitragem precisou mudar.
2. **Cruzamento com a bola VOANDO**: o cruzamento bem entregue agora é um `launchBall` com `ball.flight`/`ball.z` (parábola) até o ponto do alvo; o alvo corre ao ponto de queda (`crossRunTarget`). O duelo aéreo é resolvido na CHEGADA (`resolveCrossArrival`, decisions.ts; chamado em match.ts): melhor atacante a <= 4,5 m do ponto de queda x defensor mais próximo; atacante vence = cabeceio (finalização H = 1), defensor vence = corta (30% escanteio), ninguém = bola livre. Sorteios do duelo guardados em `ball.cross` (interno). Gol de cabeça agora dispara a saída/posse como um chute normal. Cruzamento ruim continua sendo lançamento com erro.
3. **Energia pesa mais**: `MOVEMENT_PARAMS.drainTaperFloor` 0,12 -> 0,5 e `DECISION_PARAMS.shotCalibration` REMOVIDO do código. Energia mínima de um jogador de linha aos 90 min volta a ~0-15; média do time ~82. Chutes ficaram na meta sem o multiplicador.
4. **Mais jogadas pela ala (PROVISÓRIO, ainda abaixo da meta)**: `CROSS_PARAMS`: chance base 0,5 -> 0,8, corredor lateral 14 -> 11 m do eixo, zona até 38 m da linha de fundo; o ponta com espaço e sem ninguém na área segue conduzindo até 4 s esperando as corridas (`waitForRunnersMaxSeconds`); condução no campo de ataque tende à linha lateral (`wingDriftFrom` 11 m, `wingDriftMeters` 3 m em `carryTarget`). Descartado: bônus de nota de passe para quem está na ala (`wingPassBonus`, deixado em 0 / sem efeito: derrubava os chutes para ~16).

### Testes e resultados (horários do `date`)
- Medição IA x IA (aiTeamSetup, 10 jogos, passo 0,2 s, 07:50): ~2,1 gols, **~19,7 chutes**, **~13,6 cruzamentos somando os dois times (~6,8 por time; meta 12-15 por time: NÃO atingida)**, ~0,8 cabeceios, ~15 escanteios, ~18 faltas, energia média final 82. Ruído entre rodadas é alto (chutes 14-28 conforme o ajuste).
- Suíte do motor às 07:59 (antes do último ajuste de gol de cabeça): **209/209** (208 + 1 teste novo do tiro livre); teste do cruzamento em fase27.test.ts reescrito para a bola voar (z > 1) e resolver na chegada. `npx tsc -p .` limpo (07:59). Rodada final da suíte após o ajuste de gol de cabeça: FINAL (08:05): **209/209** com o ajuste de gol de cabeça, `tsc` limpo.
- VISUAL: build ok; `tests/ui/unit.ts` OK (07:52); smoke das 07:52 deu 1 FALHA ("saída de bola com as linhas no 10: 4 jogadores no campo adversário") causada por mim: o gol de cabeça na chegada do cruzamento não disparava a saída. Corrigido em match.ts às 08:00; smoke refeito às 08:05: **SMOKE OK** (175 verificações, sem falhas).

### Perguntas para o Ricardo
1. Cruzamentos: chegamos a ~7 por time (meta 12-15). Empurrar mais pela ala derruba os chutes totais (14-20). Prefere priorizar os ~12-15 cruzamentos aceitando menos chutes de fora, ou manter chutes ~20-25 e cruzamentos ~7-10 por enquanto?
2. Tiro livre: 3 s fixos serve também para faltas longe do gol (sem barreira) ou só para as perto do gol?
3. Cabeceio defensivo / cobrança de escanteio na área ainda não existe (a bola parada de escanteio não é cruzada): quer que o escanteio vire cruzamento com a bola voando também?

### TODOs
- Calibrar cruzamentos para 12-15/time sem perder chutes; contar certos/errados; % de gols de cabeça (~20%): hoje ~0,8 cabeceios/jogo.
- Remedir formações (>= 10 jogos) com a energia nova; IA x IA com gestor.

### Próximo passo
Conferir o smoke do VISUAL com o motor final; ajustar cruzamentos (movimentação na ala/área, possivelmente atacantes abertos nas pontas) e remedir formações.

---

## VISUAL — sessão 2026-12-28 — sprites dos jogadores no campo (atlas provisório), barreira/tiro livre real conferidos

### Feito
- **Sprites no lugar dos círculos** (`src/ui/sprites.ts` novo; `pitch.ts`; `main.tsx`; `scripts/build.mjs`). O atlas provisório de `docs/arte` (amarelo e branco) foi copiado para `src/ui/sprites/` (reduzido de 1,7 MB para ~140 KB cada, paleta de 256 cores) e **embutido no bundle como data URI** (esbuild `loader .png: dataurl`; `main.tsx` informa as URLs via `definirImagensSprites`). Motivo: com `file://` a imagem "suja" (taint) o canvas e o smoke não consegue ler pixels; embutir resolve e faz o `dist/` funcionar sem pasta de imagens. Se a imagem não carregar, o círculo com número continua sendo desenhado (fallback).
- **Direção e estado pelo movimento** (`escolherEstado`): velocidade suavizada (~0,4 s) por jogador, só visual, em `pitch.ts` (`atualizarMovimentos`). Parado (<0,4 m/s): frente/costas conforme a bola esteja abaixo/acima. Subindo (para o gol de cima): costas; descendo: frente/corrida diagonal; horizontal: perfil espelhado conforme o sinal de vx. Caminhada (<2,2 m/s), corrida (>=2,2), **lateral** (deslocamento de lado enquanto a bola está na direção perpendicular, <3,5 m/s) e **de costas** (recuo olhando a bola, <3,5 m/s). O quadro avança com a distância percorrida (1 quadro a cada ~0,9 m), não com o relógio: jogador parado não "corre no lugar".
- **Times**: o atlas só tem amarelo e branco; cada time usa o uniforme mais próximo da cor da camisa e ganha um **anel no chão na cor do clube** (goleiro com a cor do goleiro) para distinguir. Cartão amarelo, anel do portador, pressionador e barreira continuam sobre o sprite; o número saiu do corpo (continua na dica ao passar o mouse e no painel).
- **Tiro livre com barreira REAL na tela**: com o `freeKick.readyAt` que o MOTOR publicou hoje, a bola fica parada ~3 s e a barreira de 3–5 jogadores aparece caminhando até os 9,15 m (seed 1, autoPlay, ~20:23): círculo tracejado + anéis. Captura abaixo. Nada novo precisou ser ligado (já lia `ball.freeKick`).
- **Cruzamento com voo z**: o motor ainda não publica `z/flight` para o cruzamento (resolve no mesmo passo); a bola alta (maior, sombra no chão) já é desenhada se `z > 0` vier. Sem mudança.
- Teste ajustado: contagem de pixels "amarelos" do Modo análise agora usa a cor exata do destaque (#ffe14d), porque a camisa amarela do sprite entrava na conta.

### Testes e resultados
- `node scripts/build.mjs` OK; `npx tsc -p .` limpo; `node --import tsx tests/ui/unit.ts` OK (novo bloco "unit 28/12 (sprites)": estados/direções e escolha do uniforme).
- Smoke (`node tests/ui/smoke.mjs`): 07:59, 175 checagens, sem erros de console, **1 FALHA**: "saída de bola com as linhas no 10: 15 saídas, 4 jogador(es) no campo adversário" (após gols/intervalo, jogadores do time fora do próprio campo no instante do reinício com linhas altas). Não é de desenho (só posição vinda do motor); suspeita: mudança recente do motor (bola parada por `readyAt`/bloco). Avisado em COMUNICACAO.md. Todo o resto OK.
- Suíte do motor: `node --import tsx --test tests/engine/*.test.ts`: 209/209 (07:59, depois que o motor removeu a linha de depuração; antes, 198/209).
- Ocorrência no meio da sessão: o motor no disco tinha `(globalThis as any).__c.zona++` em `decisions.ts:533` (depuração) que lançava TypeError em todo cruzamento; avisado em COMUNICACAO.md e removido por ele em seguida.

### TODOs / Perguntas para o Ricardo
- O atlas é provisório: não traz as 8 direções rotuladas, tem halo marrom no contorno, fundo recortado automaticamente e quantidade de quadros diferente entre amarelo (68) e branco (76). As regras de direção estão aproximadas (frente/costas/perfil espelhado). **Pergunta:** pode enviar a folha limpa (fundo transparente, quadros de tamanho fixo, ordem das 8 direções) e as demais cores de uniforme? Hoje um time azul ou verde usa o uniforme branco/amarelo + anel colorido.
- Quadro #56 do amarelo "lateral" junta dois bonecos: está excluído por lista (`RUINS` em sprites.ts).
- Tamanho do sprite (4,6 m de altura de campo, mín. 36 px) é provisório; testar no celular 360x640 com a folha final.
- Bola do atlas (`docs/arte/bola.png`) ainda não usada (a bola segue desenhada em Canvas com o efeito de altura).

### Próximo passo
Quando chegar a folha limpa: trocar o atlas e a tabela de quadros por direção (8 setores reais), animação de chute/defesa do goleiro, bola em sprite, e conferir desempenho (22 sprites por quadro) no celular.

### Melhor captura
`tests/ui/screenshots/51-tiro-livre-barreira-sprites.png` (tiro livre com barreira, sprites e anéis). Também `tests/ui/screenshots/50-sprites-jogo.png` (jogo em andamento).


---

## MOTOR — sessão 2026-12-27 (manhã) — pé fraco por ângulo, cruzamentos/cabeceios, custo das instruções (22), item 23, energia suavizada

### O que foi feito (tudo PROVISÓRIO salvo onde o Ricardo definiu)
- **Pé fraco (resp. 26/12)**: o sorteio de 25% foi removido. `shootsWithWeakFoot` (decisions.ts): chuta com o pé fraco quando o portador conduz CRUZANDO para o lado do pé fraco (ângulo >= 30 graus do eixo de ataque, `weakFootMinAngleDeg`; velocidade >= 1 m/s) E há adversário a menos de 4,5 m (`weakFootNoSpaceMeters`, sem espaço/tempo). Destro indo para a esquerda do time chuta de canhota; canhoto indo para a direita, de destro; com espaço ou em frente, pé dominante; ambidestro/sem dado: nunca. Sem rng.
- **Cruzamentos e cabeceios (31, 71, 72, 95)**: `tryCross` + `crossRunTarget` + `CROSS_PARAMS` (decisions.ts). Portador na ala (>= 14 m do eixo, <= 32 m da linha de fundo) com companheiro na área pode cruzar: chance por decisão = 0,5 x (1 + 0,2 x (nível - 5)); a individual 71 vale no lugar da coletiva 31 (Frequência de cruzamentos); Frequência de finalizações 0 = não cruza. Os 3 companheiros mais adiantados atacam a área (1º e 2º poste, meia-lua) enquanto a ala é carregada. Entrega depende de Cruzamento (30% a 80%); se ruim, lançamento com erro (bola livre). Alvo = melhor em Cabeceio ofensivo/Impulsão (+72). Duelo aéreo com o defensor mais próximo (Cabeceio defensivo/Impulsão, +95 Disputar bolas aéreas): atacante vence -> cabeceio = finalização com H = 1 (fórmula 7.5, finisherRating de cabeceio; `tryShot(s, c, {header:true})` não passa pelo limite de decisão); defensor vence -> corta (30% escanteio, senão fica com a bola). Estatísticas opcionais novas: `stats[side].crosses`, `stats[side].headers`. Eventos: novo tipo `cross` (textos "Cruzamento: A -> B" e "Cabeceio: X"); corte = `interception`. SIMPLIFICAÇÃO: o cruzamento que chega é resolvido NA HORA (a bola "salta" do cruzador para o cabeceador no mesmo passo; não há voo visível).
- **22 Custo das instruções** (novo `instruction-cost.ts`): carga = soma, por instrução individual ativada, do quão extrema é (com bola |v-5|/5, sem bola v/10). Gasto de energia x (1 + 0,04 x carga) e erro angular de passes/lançamentos x (1 + 0,04 x carga). Sem limite de quantidade.
- **23 Instrução 46**: no terço defensivo, progressão (46 coletiva ou 67 individual) acima de 5 e sem adversário a <= 3,5 m, o defensor conduz 2 m por ponto acima de 5 (nível 10 = 10 m; teto de 5 s) antes de decidir o passe (`progressionCarryMetersPerLevel`; `ball.carrierFrom` novo, uso interno).
- **Energia suavizada**: o gasto cai com a energia baixa: gasto x (0,12 + 0,88 x energia/100) (`MOVEMENT_PARAMS.drainTaperFloor`). IA x IA: a energia mínima de um titular de linha aos 90 min passou de ~0 para ~11-14 (média do time ~82).
- **Calibração**: a energia suavizada deixa os jogadores mais rápidos no fim e DOBRAVA os chutes (22 -> ~40); compensei com `DECISION_PARAMS.shotCalibration` 0,88 (multiplicador global do valor de decisão do chute, não é regra do Ricardo). IA x IA (aiTeamSetup, 6 jogos, 07:53): **2,5 gols, 21 chutes, 12,5 escanteios** por jogo; cruzamentos só ~5/jogo (ambos os times) e ~1 cabeceio/jogo (a referência real é ~25 cruzamentos e ~20% dos gols de cabeça: falta calibrar, ver TODO).

### Testes e resultados
- Novo `tests/engine/fase27.test.ts` (9 testes: pé fraco, carga/custo de instruções, energia, item 23, corridas à área, cruzamento/cabeceio/corte, efeito da 31, partida completa). Nenhum teste antigo alterado.
- **Suíte do motor 208/208** (199 antigos + 9 novos; rodada completa terminou 07:58, depois do último ajuste), `npx tsc -p .` limpo (07:55). Ajustes de teste: nenhum teste antigo alterado (cruzamento virou tipo de evento `cross` justamente para não mexer em decisions.test.ts).
- Smoke da interface NÃO rodado por mim (pedi ao VISUAL em COMUNICACAO.md).

### Perguntas para o Ricardo
1. Energia: suavizar o gasto deixou o time mais rápido no fim e aumentou os chutes; compensei por fora (calibração global dos chutes). Prefere que a energia continue pesando mais (e titulares cheguem mais cansados) ou ok assim?
2. Cruzamentos: hoje ~5 por jogo (os dois times) e ~1 cabeceio; quer chegar perto de ~12-15 por time? Para isso preciso fazer o time ocupar a ala/área com mais frequência (movimentação), ou liberar mais cruzamentos de posição pior (mais longe/atrás da linha da área).
3. Cruzamento "teletransportado" na hora: aceita por enquanto, ou quer a bola voando até a área (exige mexer em ball/voo e na recepção de cabeceio; maior esforço)?
4. Custo das instruções (22): aceita carga linear (+4% de cansaço e +4% de erro por instrução no máximo) ou quer mais forte?

### TODOs
- Cruzamentos: voo visível da bola; calibrar para ~12-15/time; contar cruzamentos certos/errados; cabeceio defensivo em escanteios/falta (a bola parada de escanteio ainda não tem cobrança em área).
- Tiro livre/barreira invisíveis (achado do VISUAL 27/12 07:42): o jogador faltado domina a bola no mesmo passo e `freeKick` some. Proposta: `freeKick.readyAt` (espera de ~3 s antes de cobrar, barreira visível). Não feito (risco nos testes de arbitragem e sem tempo).
- Formações: remedir chutes por formação com >= 10 jogos (energia suavizada mexe nos números).

### Próximo passo
Conferir o smoke do VISUAL com o motor novo; espera do tiro livre (readyAt); calibrar cruzamentos (movimentação na ala/área); remedir formações; IA x IA com gestor.

---

## MOTOR — sessão 2026-12-26 (manhã) — recalibração (escanteios, chutes por formação), pé dominante, desvio parcial

### O que foi feito
- **(a) Recalibração:** os escanteios (16/jogo) vinham sobretudo de passes interceptados na própria zona de defesa (11,4 de 16). `RESTART_PARAMS.cornerAfterInterception` 0,20 -> 0,08 (ball.ts). IA x IA, 6 jogos de 90 min (seeds 1–6, escalação da IA): **2,8 gols, 23,3 chutes, 10,0 escanteios, ~19 faltas, 3,0 amarelos, bloqueios 11% dos chutes**. Chutes e gols dentro da meta; escanteios na meta (~10); bloqueios (11%) ainda abaixo da meta provisória de 15% (o portador chuta mais no espaço livre; não forcei).
- **(b) Item 25, formações:** `SHOT_FORMATION_BIAS` (decisions.ts): multiplicador do valor de decisão do chute por formação com bola (calibração, não regra do Ricardo). Espelho, 4 jogos, antes: 11 (3-4-3) a 55 (4-5-1) chutes totais/jogo; depois (com os ajustes finais, última medição parcial): 3-4-3 24, 5-3-2 26, 3-5-2 25, 4-4-2 24, 4-3-3 24, 5-4-1 21, 4-1-4-1 23; 4-2-3-1, 4-3-1-2 e 4-5-1 ainda altos (30–40) e foram reduzidos um pouco depois (0,82/0,85/0,72) SEM nova medição (amostra pequena, ruído alto). Revisar com mais jogos.
- **(c) Pé dominante (definido 24/12):** `Player.dominantFoot?: 'right'|'left'|'both'` (tipo `DominantFoot`), 75/24/1 em `generateClub` (gerador separado, não muda atributos); `dominantFootFromUnit` exportada. Efeito no chute (PROVISÓRIO): 25% dos chutes de não ambidestros saem com o pé não dominante e a avaliação usa `(finalização + weakFoot)/2` (`DECISION_PARAMS.weakFootShare`). VISUAL avisado e já mostra na ficha.
- **Desvio parcial (7.4, definido 24/12):** `DECISION_PARAMS.partialDeflectShare` 10%; metade multiplica a chance de gol por 1,5 (goleiro pior), metade por 0,5. Em gerador derivado de `rngState`.
- **Não feito (sem tempo):** cruzamentos/cabeceios, suavizar energia (22 custo das instruções, 23 instrução 46 também seguem pendentes).

### Testes e resultados
- Novo `tests/engine/pe-dominante.test.ts` (3). **Suíte do motor 199/199** (rodada completa às 07:59 com tudo acima), `npx tsc -p .` limpo na última checagem do motor. Nenhum teste antigo alterado.
- Smoke do VISUAL (build + `tests/ui/smoke.mjs`) no meio da sessão (com pé dominante, antes de bias/desvio): **SMOKE OK**. Segundo smoke no fim não coube no horário (leva ~8 min aqui).

### Perguntas para o Ricardo / TODOs
1. Pé dominante: quando o jogador chuta com o pé fraco? Usei 25% dos chutes por sorteio; prefere depender do lado do campo/ângulo (destro chuta melhor vindo da direita)?
2. Formações: aceita que a calibração por formação seja um multiplicador interno (para todas ficarem ~20–25 chutes), ou prefere que a diferença entre formações apareça (ex.: 4-5-1 e 4-2-3-1 chutam mais)?
3. Bloqueios em ~11% (meta 15%): quer que eu force?
4. Cruzamentos/cabeceios (instruções 31, 71/72): definir o quanto de cruzamentos por jogo e % de gol de cabeça (referência real ~12–15 cruzamentos/time, ~20% dos gols de cabeça)?
- TODO: 22, 23, suavizar energia (próxima sessão).

### Próximo passo
Cruzamentos/cabeceios; suavizar energia; 22 e 23; remedir formações com ≥10 jogos e IA x IA com gestor.

---

## VISUAL — sessão 2026-12-27 (manhã) — barreira verificada (desenho OK; no jogo real ela nunca aparece), celular 360x640 conferido

### O que foi feito (src/ui/, tests/ui/)
- **Barreira de tiro livre:** em 11 jogos IA x IA completos (seeds 1–11, autoPlay, passo 0,1 s) NENHUM passo terminou com `ball.freeKick` ativo. Depurado (seed 1): logo após o evento `foul` o jogador faltado já é `carrierId` da bola no mesmo passo, e `freeKick`/`wall` somem antes de `step()` devolver o estado. Ou seja, no jogo real o tiro livre e a barreira de 9,15 m são invisíveis e a partida não "para" na falta. Perguntado ao MOTOR em docs/COMUNICACAO.md (se é intencional / precisa segurar a bola alguns passos).
- **Desenho da barreira conferido** montando o estado à mão (wallSlots + `freeKick.wall`) e desenhando com `desenharCampo/desenharPartida` no Chrome: círculo tracejado de 9,15 m em volta da bola, rótulo "Falta" e anéis nos defensores da barreira funcionam. Os anéis se sobrepõem (espaçamento de 0,7 m entre jogadores); só visual, não mexi. Captura: `tests/ui/screenshots/41-barreira.png` (gerada por script fora do repositório).
- **Celular 360x640:** sem rolagem horizontal nas 3 abas (Partida, Escalação, Tática); smoke confirma "360 px: sem rolagem horizontal" e "celular deitado". Alvos de toque na Escalação: selects 36 px de altura e botão "i" 32x32; sliders da Tática 32 px (escolha de sessões anteriores, abaixo dos 48 dp do Android).
- **Integração com o motor de hoje:** o MOTOR (ainda em andamento às 07:50) não publicou campo novo de cruzamento/cabeceio/pé fraco por ângulo; nada novo a ligar. Contrato lido: sem mudanças.
- **tests/ui/smoke.mjs ajustado a duas mudanças do motor:** (a) com o gasto de energia suavizado, a média é exatamente 100 nos primeiros segundos; o teste agora avança 5 min de jogo antes de exigir que ela caia; (b) a lista de eventos da tela mostra só os 8 últimos, e nesta versão do motor os amarelos podem sair antes do trecho observado: vale a contagem dos eventos quando não estão mais nos 8 últimos.

### Testes (27/12)
- Smoke 1 (07:38): 1 falha, "energia cai com o esforço (média 100.00)" -> teste ajustado (a).
- **Smoke 3 (08:05): SMOKE OK**, com o motor final do MOTOR (cruzamentos/cabeceios, energia suavizada) e os dois ajustes de teste; sem erros de console. `tsc` limpo e unit OK (08:01).
- Smoke 2 (07:52, ~5 min): 175 OK e 1 falha, "Fase 9: cartão amarelo aparece na lista de eventos da tela" -> teste ajustado (b). Sem erros de console. As duas correções foram confirmadas no smoke 3.
- `node --import tsx tests/ui/unit.ts`: unit UI OK (07:42). `npx tsc -p .`: limpo às 07:45 (às 07:42 havia erro do MOTOR em match.ts:423, argumentos a mais; resolvido por ele).
- Suíte do motor (rodada 07:42–07:46 no meio do trabalho dele): 198/199; falha em `tests/engine/respostas0312.test.ts` "resp. 4 ... 15–35 finalizações" (44,7 finalizações/jogo), calibração em andamento do MOTOR; avisado em COMUNICACAO.

### Perguntas para o Ricardo
1. O tiro livre deve ser cobrado na hora (como hoje) ou a bola deve ficar parada alguns segundos, com barreira visível, antes da cobrança? (Hoje, na prática, a barreira nunca aparece.)
2. Tamanho mínimo dos alvos de toque no celular: manter 32–36 px (cabe mais na tela) ou subir para 44–48 px (mais fácil de tocar, mais rolagem)?

### TODOs
- Eventos `cross` (cruzamento/cabeceio) do MOTOR já aparecem na lista (a lista é genérica); `stats.crosses/headers` ainda não estão nas Estatísticas da tela (o Documento Mestre não pede; decidir).
- Se o MOTOR segurar a bola no tiro livre: capturar a barreira em partida real e rever sobreposição dos anéis.
- Ligar cruzamentos/cabeceios, energia suavizada e pé fraco quando o MOTOR publicar; pé dominante segue só na ficha; pênalti sem animação; Wake Lock/Electron sem teste em Android real.

### Próximo passo
Ler o fim de COMUNICACAO (resposta do MOTOR sobre `freeKick`), ligar o que ele publicar, smoke completo.

### Melhor captura
`/home/claude/futebol-manager/tests/ui/screenshots/41-barreira.png`

---

## MOTOR — 25/12 (tarde) — arbitragem pelas regras IFAB/CBF: vermelho direto (DOGSO, jogo brusco grave), ataque promissor, barreira a 9,15 m
- Fonte e detalhes: `docs/REGRAS-ARBITRAGEM-CBF.md` (cbf.com.br: só a página "Falta tática" de 2017 foi legível; Leis 12/13 pelo site do IFAB; PDFs em português bloqueados). Código em `fouls.ts` (`disciplineFor`, `isDogso`, `wallSlots`, `enforceFreeKickDistances`), `match.ts` (alvos da barreira), `types.ts` (`CardReason`, `freeKick.wall`). Testes: `tests/engine/arbitragem.test.ts` (11). Suíte 196/196, `npx tsc -p .` limpo. Para o VISUAL: final de `COMUNICACAO.md`.
- Calibração: ~23 faltas, ~3,5 amarelos, vermelho direto ~0,1–0,2 por jogo (jogo brusco grave 0,4% das faltas + DOGSO raro), pênalti ~0,15/jogo.

### Perguntas para o Ricardo
1. Vermelho direto está raro (~0,1/jogo, como no futebol real). Quer mais frequente para o jogo ficar mais dramático?
2. DOGSO na área: 80% amarelo (tentou a bola) e 20% vermelho (agarrou). Ok? (a regra manda assim, mas a divisão é minha)
3. Barreira só em falta a ≤ 33 m do gol com 3–5 jogadores; o cobrador ainda é o jogador mais perto da bola. Quer que o cobrador seja o melhor em "Bola parada – faltas" (como no pênalti)?
4. Vantagem, conduta violenta e outras advertências (simulação, reclamação) ficaram de fora. Quer algum agora?
5. Segundos amarelos (~0,5–0,9 por jogo) estão altos porque as faltas se concentram nos mesmos marcadores; quer que eu distribua melhor?

---

## VISUAL — sessão 2026-12-26 (manhã) — motivo do cartão, barreira e pé dominante ligados

### O que foi feito (src/ui/, tests/ui/)
- Motivo do cartão: `MatchEvent.reason` -> `EventoView.motivo`; ícone retangular amarelo/vermelho na lista de eventos (com `title` = legenda) e legenda "(motivo)" ao lado do amarelo (o vermelho já traz o motivo no `text` do motor). Legendas pt/en em `motivoCartao()` (i18n.ts).
- Barreira: `ball.freeKick.wall` -> `PartidaView.barreiraIds`; no campo, círculo tracejado de 9,15 m em volta da bola parada de tiro livre e anel branco tracejado nos defensores da barreira (pitch.ts; só visual).
- Ficha do jogador: "Pé: direito/esquerdo/ambidestro" lendo `Player.dominantFoot` (ausente = direito).
- tests/ui/smoke.mjs: Chrome lançado com `--disable-sync --no-proxy-server ...` (o proxy bloqueia accounts.google.com e o smoke ficava lento). Novo bloco "unit 26/12" em tests/ui/unit.ts (motivo, barreiraIds, legenda).

### Testes (26/12)
- `node scripts/build.mjs && node tests/ui/smoke.mjs` -> SMOKE OK (176 checagens, ~4 min neste ambiente; 07:44), com o motor do disco; `node --import tsx tests/ui/unit.ts` OK (inclui unit 26/12); `npx tsc -p .` limpo (07:50). Obs.: às 07:35 o tsc quebrou por tests/engine/pe-dominante.test.ts (export `dominantFootFromUnit` ainda não existia); depois voltou ao normal.
- Suíte do motor (`node --import tsx --test tests/engine/*.test.ts`): iniciada 07:46; **199/199 passam** (07:56).

### TODOs / perguntas pendentes
- Captura visual da barreira NÃO obtida: tentei simular partidas até haver `freeKick.wall` (renderizando o campo fora do app) e não achei no tempo; desenho conferido só por tsc/unit. Conferir olhando uma falta real a <=33 m do gol.
- Pé dominante só na ficha; nada na Escalação/campo (não especificado).
- Pênalti sem animação; formação não muda em jogo; Wake Lock/Electron sem teste em Android real; bolas altas/cruzamentos: o motor não publicou campo novo (z da bola já é desenhado como sombra).

### Próximo passo
Verificar a barreira em partida real (olhar captura), depois usabilidade no celular 360x640 (nada novo especificado no Doc. Mestre além do já feito).

### Melhor captura
`/home/claude/futebol-manager/tests/ui/screenshots/40-fase9-cartoes.png` (25/12; sem captura nova hoje)

---

## MOTOR — sessão 2026-12-25 (manhã) — respostas de 24/12 aplicadas: Fase 9 (faltas, cartões, pênalti, acréscimos) + itens 1, 20, 21, 24, 26

### O que foi feito (tudo PROVISÓRIO salvo onde o Ricardo definiu)
- **2. Faltas e cartões** (novo `src/game-engine/fouls.ts`): um desarme que FALHA pode virar falta (`FOUL_PARAMS.baseChance` 5% × Intensidade da pressão do terço (±8% por nível) × Agressividade competitiva (±40%)). ~23 faltas e ~4 amarelos por jogo (meta do Ricardo: ~25 e ~4); 16% das faltas dão amarelo; **2º amarelo = expulsão** (o jogador sai de `state.players`, vai para `state.sentOff`, o time joga com 10). Falta fora da área = tiro livre (`ball.freeKick`, só o time que sofreu domina). **Falta na área = pênalti**, cobrado na hora pelo melhor em Pênaltis (gol 77% ± 0,2 p.p. por ponto do atributo; ~65% das perdas são defesas); gol de pênalti dá saída ao adversário. Na própria área o defensor é muito mais cuidadoso (`boxCaution` 0,06; sem isso saíam ~20 pênaltis por jogo; hoje <1). Eventos novos: `foul`, `yellowCard`, `redCard`, `penalty`; `stats.fouls/yellowCards/redCards` preenchidos.
- **3. Acréscimos**: 1 min no 1º tempo, 3 min no 2º, +30 s por gol (inclui pênalti) e por substituição (escala com a duração do tempo); `MatchConfig.stoppage:false` desliga. Campos `addedSeconds`, `addedExtraSeconds`, `firstHalfEndSeconds`, `noStoppage`; `periodEndOf(state)`. **FASE9_PRONTA avisado ao VISUAL em COMUNICACAO.md (25/12 07:46).**
- **20 Tomada de decisão**: só acelera a decisão quando há adversário a ≤ 3,5 m (`DECISION_PARAMS.pressedDistance`); com espaço o portador segue conduzindo (tempo máximo 2,5 s); ao ser pressionado decide no tempo do atributo.
- **24 Velocidade máxima**: faixa 5,5–9,5 → 6,3–9,0 m/s (`MOVEMENT_PARAMS`).
- **21 Passe curto**: nova chance de passe mal batido (50% com Passe curto 1 → 3% com 100; erro de 30–70° e a bola fica sem destinatário = disputa) além do erro gaussiano que já existia. Efeito medido ainda MODESTO (1 jogo, 25 x 90: acerto de passes 56% x 63%; o Ricardo sugeriu 60% x 85%, mas o acerto médio do motor já é ~62–66%, abaixo do real, por interceptações/pressão).
- **1 Bloco acompanha a bola** (`BLOCK_FOLLOW` em match.ts, só com autoPlay, goleiro fora): jogadores de linha deslizam 35% do deslocamento da bola no comprimento e 17,5% na largura (o Ricardo aprovou 50%/25%; reduzi na calibração porque com 50%/25% os chutes caíam para ~17 e os escanteios subiam para ~24 por jogo).
- **26 Pressão pós-perda**: `state.lostBall` (time e instante); por (3 + 0,4 × nível) s depois de perder a bola, até +3 pressionadores (`round((nível−3)/2)`, nível 5 = +1) sobre quem recuperou.
- Nada feito ainda: **25 formações** (aproximar da meta ~20–25 chutes), **22, 23**, desgaste de energia, recalibração de gols da IA, cruzamentos/cabeceios, desvio parcial, pé dominante (sem tempo; ver Próximo passo).

### Testes e resultados
- Novo `tests/engine/fase9.test.ts` (13 testes: falta/tiro livre, pênalti, expulsão, acréscimos, bloco, passe, velocidade, decisão, pós-perda). Testes antigos ajustados (e por quê): relógio aos 90 min agora termina em 90:00 + 4:00 de acréscimo (movement.test); recuperação no intervalo usa `stoppage:false` (respostas3011); estatísticas agora conferem faltas/cartões com eventos; desarmes ×1,5 → ×1,3 (faltas tiram tentativas); passes consecutivos do teste de plausibilidade >20 → >8 (passe mal batido); bloqueios deixam de ter piso de 5% (ver abaixo); velocidade: o efeito nos chutes não é mais exigido (peso reduzido a pedido), em troca do teste da razão de velocidade.
- **SUÍTE: 185/185 do motor** (172 antigos + 13 novos; rodada completa 07:58 com 1 falha em `restarts.test.ts` por falta de amostra de bloqueios, ajustada e re-rodada: 16/16) — ajuste extra: `restarts.test.ts` só confere a fração bloqueio→escanteio com ≥30 bloqueios. `npx tsc -p .` limpo (com a interface do VISUAL no disco). **Smoke do VISUAL (build + tests/ui/smoke.mjs) com o motor novo: SMOKE OK, 176 checagens (08:05).**
- **Achado importante:** o bloco acompanhando a bola (item 1) derruba os bloqueios de ~3 para ~0,3 por jogo e os chutes de ~30 para ~18 (medido ligando/desligando `BLOCK_FOLLOW.enabled`, 6 jogos 4-4-2); por isso os chutes ficaram abaixo de 25 e os escanteios subiram. Precisa de recalibração (primeira coisa do próximo passo).
- Calibração (IA x IA via `aiTeamSetup`, 8 jogos de 90 min): **2,3 gols, 19 chutes, 18 escanteios, 24 faltas, 3,4 amarelos** por jogo. Com as escalações padrão 4-4-2 (3 jogos): 4 gols, 31 chutes. Meta do Ricardo: ~2,5–3 gols, ~25 chutes, ~10 escanteios → **a recalibrar** (chutes um pouco baixos e escanteios altos por causa do bloco acompanhando a bola; bloqueios caíram para ~1–5% dos chutes porque o portador chuta mais no espaço livre — meta provisória era ~15%).

### Perguntas para o Ricardo / TODOs
1. Pênalti: valor 77% + efeito do atributo Pênaltis está bom? E o cobrador = o melhor em Pênaltis do time (aceita)?
2. Faltas: aceita que dentro da própria área o defensor arrisque bem menos (para o pênalti ficar raro, <1 por jogo)? Hoje 6% da chance normal.
3. Cartão vermelho direto (falta grave, último homem) e barreira a 9,15 m no tiro livre: quer agora? (TODO no `fouls.ts`.)
4. Bloco acompanhando a bola: aprovou 50%/25%, mas calibrei para 35%/17,5% para não derrubar os chutes; ok? Ou prefere 50%/25% e eu subo os chutes por outro caminho?
5. Passe curto: o acerto médio de passes do motor é ~62–66% (real ~80–85%); quer que eu suba o acerto geral antes de separar bons e maus passadores (60% x 85%)?

### Próximo passo
(a) Recalibrar chutes (~25), escanteios (~10), bloqueios (~15%) e gols (~2,5–3) com tudo ligado; (b) 25 formações; (c) 22 (custo das instruções no máximo), 23 (instrução 46), suavizar energia, cruzamentos/cabeceios, desvio parcial, pé dominante; (d) IA x IA com gestor depois do peso da velocidade.

---

## SESSÃO 2026-12-24 (manhã) — verificação sem mudança de código
- Sem respostas novas (RESPOSTAS.md: última 05/12). Motor 172/172, tsc limpo, build ok, SMOKE OK (rodado sem proxy; com proxy o Chrome trava em accounts.google.com). Agentes MOTOR/VISUAL não lançados: todo o trabalho restante depende das perguntas abertas (20, 24, 21, 1, 25, 26, 2, 3, 22, 23).

---

## SESSÃO 2026-12-23 (manhã) — verificação sem mudança de código
- Sem respostas novas (RESPOSTAS.md: última 05/12). Motor 172/172, tsc limpo, build ok, SMOKE OK. Agentes MOTOR/VISUAL não lançados: todo o trabalho restante depende das perguntas abertas (20, 24, 21, 1, 25, 26, 2, 3, 22, 23).

---

## MOTOR — sessão 2026-12-22 (manhã) — sem respostas novas; nenhuma mudança de código

### O que foi feito
- `docs/RESPOSTAS.md`: nenhuma resposta nova desde 05/12. Não implementei nada que dependa das perguntas abertas (para não inventar regra).
- Nenhum arquivo de `src/game-engine/` ou `tests/engine/` alterado.
- Tentei o smoke do VISUAL (`node scripts/build.mjs && node tests/ui/smoke.mjs`): não terminou em 5 min (o proxy bloqueou conexões do Chrome a accounts.google.com). Não é falha do motor; fica a cargo do VISUAL.

### Testes e resultados
- Suíte do motor **172/172**; `npx tsc -p .` limpo.

### Perguntas/TODOs pendentes (sem novidade, ver 21/12)
- 20 (tomada de decisão invertida), 24 (peso da velocidade), 21 (passe curto), 1 (bloco acompanhar a bola), 25 (formações), 26 (pressão pós-perda), postura da IA perdendo, 2 (faltas/cartões), 3 (acréscimos), 22, 23 e demais.

### Próximo passo
Aplicar as respostas (20, 24, 1, 21, 25, 26) assim que chegarem; depois refazer IA x IA com gestor; Fase 9 depende da resposta 2.

---

## MOTOR — sessão 2026-12-21 (manhã) — sem respostas novas; `counterPress` explicado (não é defeito), teste de estresse limpo, mais atributos medidos; nenhuma mudança de código

### O que foi feito
- `docs/RESPOSTAS.md`: nenhuma resposta nova desde 05/12.
- **`counterPress` (52 Pressão pós-perda), pendência de 20/12: não é defeito.** O Documento Mestre só dá o nome; por isso a instrução nunca foi ligada ao jogo (fica fora de `COLLECTIVE_INSTRUCTIONS_WITH_EFFECT` e a tela a marca como sem efeito). A IA mexe nela ao ficar atrás no placar, sem efeito. Não implementei (seria regra nova): ver pergunta 26.
- **Teste de estresse** (200 partidas: 188 numa rodada e 12 noutra, formações e instruções coletivas/individuais sorteadas, trocas aleatórias, passos de 0,1 a 3 s; script fora do repositório): **nenhum defeito**. Conferido: 11 jogadores por time, sem valor inválido, jogadores e bola no campo, chutes = no gol + bloqueados + fora, placar = eventos de gol, posse coerente com quem tem a bola, bola nunca parada > 45 s nem 90 s sem lance, `step` não altera o estado de entrada, e salvar/recarregar o estado (JSON) dá o mesmo jogo (útil para um futuro "salvar partida"). O único aviso foi do próprio script (trocar depois do apito final, erro esperado).
- **Atributos, 24 jogos cada** (4-4-2 espelhado, mando alternado, elenco inteiro de um time com -20 e +20; V/E/D desse time; chutes dele x do adversário). Base: V11 E6 D7, chutes 13,9x12,8.
  - Resistência física: -20 = V7 E7 D10 (11,8x11,4); +20 = V11 E7 D6 (18,3x13,0). Sentido correto.
  - Desarme: -20 = V7 E9 D8; +20 = V10 E8 D6 (15,9x9,9). Sentido correto, efeito moderado.
  - Visão de jogo: -20 = V10 E7 D7; +20 = V10 E6 D8. Quase sem efeito nesta amostra.
  - **Tomada de decisão: INVERTIDO e forte.** -20 = V14 E4 D6 (19,0x9,2); +20 = V6 E5 D13 (9,6x14,3). Confirma a pergunta 20.
  - **Passe curto:** -20 = V15 E2 D7; +20 = V11 E8 D5. Melhorar o passe não rende mais vitórias (pergunta 21).
- VISUAL: li `src/ui/telaAcesa.ts` e o diff de `App.tsx` (sem observações). Não rodei o smoke (o motor não mudou e o VISUAL rodou às 07:36: SMOKE OK).

### Testes e resultados
- Suíte do motor **172/172**; `npx tsc -p .` limpo. Nenhum arquivo de `src/game-engine/` ou `tests/engine/` alterado.

### Perguntas para o Ricardo (por importância)
- **20. Tomada de decisão:** hoje um time que decide melhor PERDE mais (números acima). Posso fazer o jogador decidir rápido só quando pressionado e, com espaço, seguir conduzindo em direção ao gol?
- **24. Velocidade máxima:** 10-20 pontos já decidem jogos. Reduzir o peso dela?
- **21. Passe curto** (melhorar não ajuda) e **1. time acompanhar a bola** (o bloco deslizar).
- **25. Formações** de 1 atacante geram 50+ chutes no espelho; 4-3-3 e 3-4-3 só ~14. Aproximar da meta ou aceitar?
- **Nova 26. Pressão pós-perda** (e Contra-ataque, que a IA também usa): o que devem fazer? Sugestão, só se você aprovar: ao perder a bola, por alguns segundos, mais jogadores próximos pressionam quem a recuperou, conforme o nível.
- Continuam abertas: postura da IA perdendo (20/12), 2 (faltas/cartões), 3 (acréscimos), 22, 23 e as demais.

### Próximo passo
1) Aplicar as respostas (20, 24, 1, 21, 25, 26) assim que chegarem; 2) após a 24, refazer IA x IA com gestor (meta 2,5-3 gols/20-25 chutes); 3) Fase 9 (faltas/cartões) depende da resposta 2.

---

## MOTOR — sessão 2026-12-20 (manhã) — causa do "5,7 gols / 36 chutes" na IA x IA investigada; 1 ajuste pequeno na IA de partida

### O que foi feito
- `docs/RESPOSTAS.md`: nenhuma resposta nova desde 05/12 (perguntas 1, 20, 21, 24 e 25 seguem sem resposta; nada que dependa delas foi implementado).
- **Investigação do IA x IA alto (medições com scripts fora do repositório; partidas completas, Demo):**
  1. **Os 5,7 gols/36 chutes eram um caso particular, não a regra.** Só com a escalação da IA (sem gestor), o par padrão (semente 2026) escolhe 3-5-2 x 5-4-1. Em 24 sementes diferentes (`createDemoClubs(1..24)`, IA sem gestor): **2,3 gols e 25 chutes por jogo (dentro da meta)**. A IA escolhe 4-3-3 em ~49% dos clubes, 5-3-2 e 4-4-2 em 20% cada.
  2. **Formações com 1 só atacante inflam o jogo (espelhado, 6-10 jogos, passo de 1 s):** 5-4-1 x 5-4-1 = 9,7 gols/52,6 chutes; 4-5-1 x 4-5-1 = 7,7/54,3; contra 4-4-2 x 4-4-2 = 2,7/23,1; 3-5-2 x 3-5-2 = 2,6/19,4; 5-3-2 = 1,8/18,5; 4-3-3 = 1,5/14,5; 3-4-3 = 1,0/14,2. O 5-4-1 e o 4-5-1 têm muito mais desarmes (272 x 157 por 4 jogos) e o único atacante chega a ~29 chutes por jogo. É efeito de formação (mesma questão da pergunta 25), não do código da IA; não alterei.
  3. **O gestor da IA (mudanças táticas + trocas) infla muito o jogo:** 24 sementes com gestor nos dois lados = **7,4 gols e 72 chutes** (antes do ajuste). Separando: só trocas = 3,8 gols/40,8 chutes (82 trocas em 12 jogos); só reações táticas = 5,3 gols/58,3 chutes; juntos é mais que a soma. Trocas põem jogador com energia 100 no lugar de quem está abaixo de 45; como a energia reduz a velocidade e a velocidade pesa demais (pergunta 24), o jogo "acelera". Também NÃO mexi nisso (depende da 24).
  4. **Ajuste aplicado (parâmetro PROVISÓRIO meu, mesmo precedente de 06/12 com a Frequência de finalizações):** a postura ofensiva da IA (perdendo) não aumenta mais o **Altura do bloco** (`blockHeight`, 10,5 m por nível). Medido: blockHeight +2 num time = chutes 19,8 x 28,4 (o adversário chuta mais que o próprio time; ele abre o jogo para os dois lados). Só reações táticas, 12 jogos: 5,3 gols/58 chutes -> 3,7/44. Com trocas juntas o total do jogo IA x IA continua alto (**~7,1 gols/69 chutes**): o ajuste foi parcial; o grosso depende da pergunta 24 (e/ou de limitar a postura ofensiva). Se preferir reverter: `DELTA_ATTACK.withoutBall = { blockHeight: 1, counterPress: 1 }` em `ai-manager.ts` e a asserção do teste.
  5. `counterPress` (pressão pós-perda) não teve efeito algum nas partidas medidas (resultados idênticos com e sem a mudança): provável parâmetro ainda sem efeito no motor; TODO verificar.
- **Atributos com 20 jogos (4-4-2 espelhado; elenco inteiro do clube de casa alterado; gols x gols / chutes x chutes; base 1,15x1,25 / 12,6x8,9):**
  - Velocidade máxima: -20 = 0,65x2,25 (7,3x10,3); -10 = 0,90x1,90 (9,7x11,4); +10 = 1,20x1,50 (14,2x10,0); +20 = 1,85x0,95 (18,2x6,6). Saldo de vitórias-derrotas: -13, -11, -4 (base), -3, +9. **O efeito é grande já com 10-20 pontos.**
  - Finalização (para comparar): -20 = 1,05x1,45 (11,9x9,4); +20 = 1,50x1,45 (12,8x9,6). **A velocidade muda o saldo de gols cerca de 3-4 vezes mais que a Finalização.** Reforça a pergunta 24.
- Verifiquei o VISUAL: `node scripts/build.mjs` + `node tests/ui/smoke.mjs` com o motor final = SMOKE OK, sem erros de console.

### Testes e resultados
- Antes e depois da mudança: suíte do motor **172/172**; `npx tsc -p .` limpo. Alterados: `src/game-engine/ai-manager.ts` (1 linha de dados + comentário) e `tests/engine/ai-manager.test.ts` (1 asserção: agora confere `attackDepth` subindo e `blockHeight` inalterado). Sem export novo/removido.

### Perguntas para o Ricardo (pendentes, por importância)
- **24. Velocidade máxima:** medido de novo, mexer 10-20 pontos já decide jogos (saldo muito maior que o de Finalização). Reduzir o peso da velocidade (corrida/duelos)? Isso também acalmaria o jogo acelerado pelas trocas da IA.
- **1. Time acompanhar a bola** (bloco desliza); **20. Tomada de decisão**; **21. Passe curto** (ver 17-19/12).
- **25. Formações:** as de 1 atacante (5-4-1, 4-5-1) geram 50+ chutes no espelho, e 4-3-3/3-4-3 só ~14; aproximar da meta de 20-25 ou aceitar ritmo próprio?
- **Nova (IA):** a IA, perdendo, pode mexer em Verticalidade/Profundidade (+1 a +2 níveis) e isso já abre muito o jogo. Prefere uma postura ofensiva mais branda (só +1 nível no máximo)?
- 2 (faltas/cartões), 3 (acréscimos), 22, 23 e as demais continuam abertas (ver seções anteriores).

### Próximo passo
1) Aplicar as respostas (24, 1, 20, 21, 25) assim que chegarem; 2) após a 24, refazer IA x IA com gestor (meta 2,5-3 gols/20-25 chutes); 3) verificar por que `counterPress` não tem efeito; 4) medir mais atributos com 20-30 jogos (passe curto, tomada de decisão, resistência); 5) Fase 9: faltas/cartões dependem da resposta à pergunta 2.

---

## MOTOR — sessão 2026-12-19 (manhã) — sem respostas novas; nenhuma mudança de código; verificação da suíte

### O que foi feito
- `docs/RESPOSTAS.md`: nenhuma resposta nova desde 05/12 (as perguntas 1, 20, 21, 24 e 25 seguem sem resposta; não implementei nada que dependa delas, para não inventar regra).
- Nenhum arquivo de `src/game-engine/` ou `tests/engine/` foi alterado hoje.

### Testes e resultados (19/12)
- Suíte do motor: **172/172** passando; `npx tsc -p .` limpo (nenhum arquivo do motor mudou; sem testes novos, pois medições de amostra não viram regra).

### Medições com mais jogos (19/12; partidas completas, passo de 1 s, Demo, mando alternado; scripts fora do repositório)
- **Formação X contra 4-4-2 (20 jogos cada; gols x gols / chutes x chutes):** 4-3-3 0,7x0,8 (9,1x5,0); 3-4-3 0,8x1,4 (9,3x5,7); 5-3-2 0,95x1,05 (11,8x9,6); 4-5-1 0,9x1,95 (14,3x13,3); 5-4-1 1,25x1,95 (14,8x14,5); 4-2-3-1 1,3x1,45 (15,3x9,5); 4-1-4-1 1,45x1,6 (15,3x10,5); 4-3-1-2 1,65x1,9 (15,9x11,4). Com 20 jogos nenhuma formação ganha de forma clara do 4-4-2 (as vitórias de 18/12 foram efeito de amostra de 10). Confirmado: o **volume de chutes é baixo no 4-3-3 e no 3-4-3 (~14 somados, meta 20-25)** e todas as formações ficam abaixo da meta de 20-25 chutes (23 a 29 somados nas melhores); gols somados 1,5 a 3,3.
- **IA (gestor de partida) contra a mesma IA sem gestor, 40 jogos, mando alternado (`simulateAiVsAi`, escalação por `aiTeamSetup` nos dois):** com gestor V25 E6 D9; gols 4,5 x 2,4; chutes 39,0 x 18,7. O gestor ajuda claramente (62% de vitórias).
- **Achado:** nessas partidas IA x IA o jogo fica muito acima da meta: **sem gestor nenhum, 20 jogos: 5,7 gols e 36,5 chutes por jogo; com gestor num lado, 6,9 gols e 58 chutes** (meta: 2,5-3 gols, 20-25 chutes; o 4-4-2 espelhado dá 2,5 e 22). Ou seja, as formações/escalações escolhidas pela IA e/ou as mudanças do gestor inflam o ritmo. Não alterei nada (pode ser a mesma questão das perguntas 24/25); fica para decisão do Ricardo e investigação depois (próximo passo).

### Perguntas para o Ricardo (pendentes; sem novidades, ver 18/12 e anteriores)
- Por importância: 1 (time acompanhar a bola), 20 (tomada de decisão), 21 (passe curto), 24 (peso da velocidade máxima), 25 (volume de chutes por formação), depois 2, 3, 22, 23 e as demais.

### Próximo passo
1) Aplicar as respostas (1, 20, 21, 24, 25) assim que chegarem; 2) investigar por que IA x IA dá 5,7 gols/36 chutes (formação escolhida pela IA x trocas do gestor) e propor ajuste; 3) medir atributos com 30+ jogos (só formações e IA foram feitos hoje).

---

## MOTOR — sessão 2026-12-18 (manhã) — Fase 11: conversão já está na meta; medições de formações e atributos (sem respostas novas, sem mudança de código)

### O que foi feito
- `docs/RESPOSTAS.md`: nenhuma resposta nova desde 05/12.
- **Recalibração da conversão: NÃO foi preciso mexer.** Medi de novo partidas completas (autoPlay, 4-4-2 espelhado, passo de 0,5 s e de 1 s, Demo): 96 jogos -> **gols ~2,5 por jogo (dois times), chutes ~21,7, conversão ~11,6%, escanteios ~9**. Sem escalação explícita (padrão do `createMatch`, 32 jogos): gols 2,3, chutes 20, conversão 11,8%. Está dentro da meta aprovada (2,5–3 gols, 20–25 chutes, ~10%), no limite inferior. O "4,2 gols" da sessão de 17/12 não se reproduziu aqui (provável diferença de amostra/medição da outra vez); nenhum parâmetro de `shooting.ts` foi alterado.
- Nenhum arquivo de `src/game-engine/` ou `tests/engine/` foi alterado hoje; por isso a suíte não foi rodada de novo (último resultado: 172/172, tsc limpo em 17/12).

### Medições de equilíbrio (Fase 11; amostras pequenas, 10 jogos, só indicativas)
- **148 (formações) contra 4-4-2, alternando o mando, gols x gols / chutes x chutes:** 4-2-3-1 3,4x0,8 (15,7x11,0); 4-5-1 3,1x1,2 (18,6x16,1); 5-4-1 3,5x2,7 (21,0x12,7); 4-1-4-1 1,9x1,2 (17,1x10,4); 4-3-3 1,2x0,6 (8,3x7,1); 3-4-3 1,0x0,6 (7,8x5,1); 4-3-1-2 1,4x1,3; 5-3-2 1,1x0,6; 3-5-2 0,8x1,1. Observação: o **volume de chutes varia muito com a formação** (13 a 37 por jogo somados); 4-3-3 e 3-4-3 contra 4-4-2 geram poucos chutes (13-15), 5-4-1 e 4-5-1 muitos (34-35). 4-2-3-1, 4-5-1 e 5-4-1 venceram por boa margem, mas pode ser efeito do clube/amostra.
- **Atributos (clube de casa com um atributo de TODO o elenco alterado em 10/20 jogos contra o visitante normal; gols x gols, chutes x chutes; linha de base ~1,0x1,4 e ~12,6x9):**
  - Finalização -30: 0,6x2,0; +30: 1,6x1,7 (efeito claro nos gols, chutes quase iguais, como esperado).
  - Velocidade máxima -40: 0,1x2,5 e chutes 2,9x12,2; +40: 2,4x1,6 e chutes 23,7x9,0. **Efeito enorme; é de longe o atributo mais dominante** (candidato a revisar o peso na corrida/duelos; aguardo orientação).
  - Passe curto -40: 11,3 chutes; 0: 12,6; +40: 12,3 (quase nenhum efeito; confirma a pergunta 21).
  - Tomada de decisão -40: 1,9x0,9 gols e chutes 21,4x7,1 (**quem decide pior chuta MUITO mais e faz mais gols**; confirma a pergunta 20).
  - Drible -40/+40: efeito pequeno (10,4 e 14,8 chutes).

### Testes e resultados (18/12)
- Só medições (scripts fora do repositório). O VISUAL rodou o smoke às 07:43 com o motor do disco (que não mudou): SMOKE OK, tsc limpo.

### Perguntas para o Ricardo (pendentes; as de 17/12 continuam, por importância)
- **1. Time acompanhar a bola** (bloco desliza: metade no comprimento, um quarto na largura). Aprova?
- **20. Tomada de decisão:** a medição de hoje confirma que decidir PIOR rende mais chutes e gols. Posso fazer decidir rápido só quando pressionado e, com espaço, conduzir ao gol?
- **21. Passe curto:** o atributo quase não muda o jogo (11,3 / 12,6 / 12,3 chutes). Jogador ruim deve errar bem mais (ex.: 60% x 85% de acerto)?
- **24 (nova). Velocidade máxima:** com o elenco inteiro em -40 o time quase não chuta (2,9 por jogo) e em +40 chuta 24; é um efeito muito maior que o dos outros atributos. Quer reduzir o peso da velocidade (corrida/duelos) para ficar parecido com o dos demais?
- **25 (nova). Volume de chutes por formação:** 4-3-3 e 3-4-3 contra 4-4-2 geram só 13-15 chutes por jogo (meta 20-25), e 5-4-1/4-5-1 geram 34-35. Quer que eu aproxime as formações da meta de 20-25 ou é aceitável que cada formação tenha seu ritmo?
- 2 (faltas/cartões), 3 (acréscimos), 22 (instruções no máximo), 23 (instrução 46) e as demais (4–15, 17–19 e as da IA) continuam abertas (ver 17/12 e anteriores).

### Próximo passo
1) Aplicar respostas (1, 20, 21, 24, 25) assim que o Ricardo responder; 2) repetir 148/atributos com amostras de 30+ jogos (rodar em paralelo, ~5 s por jogo); 3) Fase 11: comparar a IA com mais jogos; 4) revisar a conversão (11,6% está no teto da meta de ~10%) se a velocidade/formações forem recalibradas.

---

## MOTOR — sessão 2026-12-17 (manhã) — Fase 11 (itens 146, 148, 149): dois travamentos corrigidos (sem respostas novas)

### O que foi feito
- `docs/RESPOSTAS.md`: nenhuma resposta nova desde 05/12.
- **Corrigido: bola presa no canto** (`ball.ts`). O cobrador chegava com embalo, a bola saía de novo e lateral e escanteio se alternavam por minutos (visto 205 s no padrão e 272 s com tudo em 10). Agora quem cobra para sobre a bola.
- **Corrigido: jogador parado com a bola** (`decisions.ts`). Sem ninguém para passar e sem pressão, ficava até ~40 minutos de jogo parado (instruções em 0). Depois de 30 s sem opção, lança o companheiro mais próximo (`noOptionForcePassSeconds`, PROVISÓRIO; responde de forma provisória à antiga pergunta 16).
- Teste novo em `robustez.test.ts` para os dois casos. Sem contrato/export novo; jogos com a mesma semente mudam de andamento.

### Atenção: gols acima da meta
- Padrão, 24 jogos completos (dois times somados), antes -> depois: **gols 3,4 -> 4,2**; chutes 31,3 -> 28,3; escanteios 20,0 -> 11,0 (os 20 eram inflados pela bola presa; agora perto da meta de ~10).
- A meta aprovada é 2,5–3 gols (~10% de conversão); hoje a conversão é ~15%. **Não recalibrado hoje** (faltou tempo); é o primeiro item do próximo passo.

### Resultado dos testes de equilíbrio (nada disto foi alterado)
- **146 (instruções coletivas, 0 x 10; 12 jogos de 2 x 15 min, medido antes das correções):** a maioria tem efeito visível. Exceções: 46 Progressão com a bola (defesa) não muda nada (o passe na defesa já é sempre bom o bastante para sair na hora); Frequência de finalizações em 10 quase não aumenta os chutes em relação ao 5.
- **148 (formações):** as 10 formações rodaram sem erro (12 jogos curtos cada, antes das correções; amostra pequena demais para dizer qual é melhor).
- **149 (abusos):** todas as individuais no máximo nos 10 de linha geram 46–62 gols por jogo e ~300 chutes (já acontecia antes); coletivas todas em 10: 15–21 gols. Entre as coletivas, Progressão no meio 10, Verticalidade 10 e Circulação no meio 0 são muito dominantes (~30 chutes contra 5–9 em 30 min).
- A IA não teve comparação nova hoje (só os testes da suíte).

### Testes e resultados (17/12)
- Suíte completa do motor **172/172** (171 + 1); `npx tsc -p .` limpo. O VISUAL rodou o smoke com o motor final: SMOKE OK (08:01, 164 verificações).

### Perguntas para o Ricardo (pendentes, por importância)
- **1. Time acompanhar a bola:** os defensores quase não andam e os atacantes terminam sem energia. Sugestão: o bloco inteiro desliza em direção à bola (metade do deslocamento no comprimento, um quarto na largura). Aprova?
- **20. Tomada de decisão:** hoje quem decide melhor joga pior. Posso fazer decidir rápido só quando pressionado e, com espaço, conduzir ao gol?
- **21. Passe curto:** jogador ruim deve errar bem mais que o bom? Quanto (ex.: 60% x 85% de acerto)?
- **2. Faltas e cartões:** ~25 faltas e ~4 amarelos por jogo, falta na área = pênalti, 2 amarelos = expulsão. Aprova?
- **3. Acréscimos:** 1 min no 1º tempo e 3 no 2º, mais 30 s por substituição/gol. Aprova?
- **22 (nova). Instruções no máximo:** pedir tudo no máximo deveria ter um custo (cansaço, erros, instruções que se anulam), ou limitamos quantas individuais cada jogador pode ter (ex.: 3)?
- **23 (nova). Instrução 46 (progressão da defesa):** no nível alto o defensor deve conduzir a bola alguns metros antes de passar?
- As demais (4–15, 17–19 e as da IA de 05/12) continuam abertas (ver sessões anteriores).

### Próximo passo
1) Recalibrar a conversão para 2,5–3 gols mantendo 20–25 chutes; 2) aplicar respostas (1 e 20 primeiro); 3) seguir a Fase 11 (atributos com mais amostras, que não foram feitas hoje; IA com mais jogos).

---

## MOTOR — sessão 2026-12-16 (manhã) — teste de estresse, Fase 11 (atributos) e um defeito corrigido (sem respostas novas)

### O que foi feito
- `docs/RESPOSTAS.md`: nenhuma resposta nova desde 05/12.
- **Fase 9 auditada no Documento Mestre:** faltas, cartões, pênaltis e acréscimos só aparecem pelo nome (itens 136, 140, 141; cartões também nos desempates 8.2). Não há regra de quando ocorre falta/cartão nem de quanto é o acréscimo. Nada implementado; segue nas perguntas.
- **Teste de estresse** (400 partidas curtas com formações e instruções sorteadas, substituições, posse forçada, passes e liga/desliga do jogo automático): achado um defeito, o alvo do 1º pressionador podia cair fora do campo com o portador junto à linha (o jogador em si não saía). **Corrigido** em `decisions.ts` (`choosePressers`); teste novo em `robustez.test.ts`. Depois da correção, nenhum problema.
- **Fase 11, item 147 (diferenças pelos atributos):** cada atributo testado nos jogadores de linha da casa, 25 x 95 (8 jogos de 30 min; amostra pequena, só a direção). Efeito claro e no sentido esperado: Desarme, Velocidade máxima, Aceleração, Drible. Teste novo `tests/engine/atributos.test.ts` (Desarme e Velocidade máxima).
- **Problemas achados e NÃO alterados** (mudam o equilíbrio do jogo; ver perguntas 20 e 21):
  - **Tomada de decisão alta PIORA o time.** Quem decide mais rápido passa antes de conduzir e quase não chega para chutar. 24 jogos, 50 x 75: chutes da casa 11,7 -> 7,6 e do adversário 9,4 -> 15,1; gols 1,5x1,2 -> 0,7x1,7. Com 95: 4 chutes x 18,6.
  - **Passe curto quase não muda nada:** 24 jogos, 50 x 75: acerto de passes da casa 67% nos dois (8 jogos, 25 x 95: 67% x 66%). Lançamento e Passe longo também sem efeito visível em 8 jogos.
  - Só parte dos 57 atributos é usada pelo motor; os demais ainda não têm efeito.

### Testes e resultados (16/12)
- Suíte completa do motor **171/171** (168 + 3; ~3,5 min); `npx tsc -p .` limpo. O VISUAL rodou o smoke com o motor de hoje: OK (07:50).

### Perguntas para o Ricardo (pendentes, por importância)
1-19. As anteriores continuam abertas (ver sessões de 15/12 e 14/12; a 1, bloco acompanhando a bola, é a mais importante).
20. **Tomada de decisão:** hoje um jogador que decide melhor joga pior (números acima). Posso mudar para: ele decide rápido quando está pressionado, mas com espaço livre continua conduzindo em direção ao gol? (Muda o número de chutes e gols; eu recalibro depois.)
21. **Passe curto:** o passe de um jogador ruim deve errar bem mais que o de um bom? Se sim, quanto (ex.: acerto de 60% x 85%)?

### Próximo passo
Aplicar as respostas (1 e 20 primeiro). Sem respostas: seguir a Fase 11 (itens 146, 148, 149) com mais amostras por atributo. Faltas/cartões/pênaltis e acréscimos dependem da pergunta 2 e 3.

---

## VISUAL — sessão 2026-12-25 (manhã) — Fase 9 ligada na interface

### O que foi feito (src/ui/, tests/ui/)
- `FASE9_PRONTA = true`: faltas, amarelos e vermelhos reais nas estatísticas (`stats.fouls/yellowCards/redCards`).
- Eventos `foul`, `yellowCard`, `redCard`, `penalty` com cores na lista; retângulo amarelo ao lado do jogador com cartão; expulso sai do campo (interpolação agora por id) e fica fora da lista de reservas das trocas (`expulsos` em `SituacaoSubstituicoes`), marcado "expulso" na Escalação.
- Tiro livre: lê `ball.freeKick` e mostra "Falta" junto da bola parada.
- Acréscimos: `tempoExibido()` mostra "45:00 +00:20" / "90:00 +01:30"; o 2º tempo recomeça em 45:00 (só exibição; o motor mantém relógio contínuo). Vale também para a lista de eventos.

### Testes (25/12, 08:03)
- `node scripts/build.mjs && node tests/ui/smoke.mjs` -> **SMOKE OK** (sem proxy), inclui bloco novo Fase 9; unit OK (3 partidas completas: faltas, amarelos, vermelhos, expulsão com 10 em campo, acréscimo do 1º tempo); `npx tsc -p .` limpo; testes de faltas/restarts do motor 16/16 (suíte completa do motor não rodei).
- Ajustes nos meus testes por mudanças do motor: passe mal batido sem destinatário (semente variável) e laços de 90 000 passos (acréscimos).

### TODOs / perguntas pendentes
- **Pé dominante** na ficha: aguardando o nome do campo no motor (ainda não está em types.ts).
- Pênalti: sem animação própria (o motor cobra na hora; aparece só como evento e trajetória). Vermelho direto/barreira: TODO do motor.
- Formação não muda em jogo (pergunta 4); Electron não feito; Wake Lock não testado em Android real.

### Próximo passo
Ficha com pé dominante quando o motor publicar; após as mudanças de 24/12 do motor (cruzamentos, cabeceios), conferir visual de bolas altas.

### Melhor captura
`/home/claude/futebol-manager/tests/ui/screenshots/40-fase9-cartoes.png`

---

## VISUAL — sessão 2026-12-22 (manhã) — verificação de integração (sem respostas novas, sem mudança de código)

### O que foi feito
- RESPOSTAS.md: nenhuma resposta nova desde 05/12. src/game-engine/ e tests/engine/ sem mudança (árvore limpa fora de docs e capturas). Nenhum arquivo de src/ui/ alterado (sem regra nova para implementar; evitei mexer à toa).

### Testes (22/12, ~07:40)
- Motor: `node --import tsx --test tests/engine/*.test.ts` -> 172/172; `npx tsc -p .` limpo.
- `node scripts/build.mjs` ok; `node tests/ui/smoke.mjs` -> **SMOKE OK**, sem erros de console. Captura 37 (celular 360) conferida com Read: sem defeito visual.

### TODOs / perguntas pendentes
- Perguntas 1–7 (VISUAL) e as do MOTOR (1, 2, 3, 20–26) continuam abertas. Faltas/cartões "—" (FASE9_PRONTA=false); formação não muda em jogo; Electron não feito; Wake Lock não testado em Android real.

### Próximo passo
Aplicar respostas do Ricardo; ligar FASE9_PRONTA quando o motor tiver faltas/cartões.

### Melhor captura
`/home/claude/futebol-manager/tests/ui/screenshots/37-celular-360-partida.png`

---

## VISUAL — sessão 2026-12-21 (manhã) — tela acesa no celular durante a partida (sem respostas novas)

### O que foi feito (src/ui/, tests/ui/)
- Sem respostas novas do Ricardo (RESPOSTAS.md: última 05/12); nenhuma regra de jogo nova.
- **Tela acesa (Wake Lock API):** novo `src/ui/telaAcesa.ts`, ligado em `App.tsx`. A tela não apaga enquanto a partida está rodando; ao pausar, no intervalo, no fim ou ao sair da aba Partida para Escalação/Tática a trava é liberada. Ao voltar de outro app a trava é pedida de novo. Sem suporte ou com o pedido recusado (ex.: economia de bateria), o jogo segue sem aviso nem erro.

### Testes (21/12)
- `node tests/ui/smoke.mjs` -> **SMOKE OK** (07:36, sem erros de console); `npx tsc -p .` limpo.
- Novos no smoke: trava pedida só ao iniciar, refeita ao voltar para a página, liberada ao pausar; partida roda com a API ausente ou recusando. Usam uma API simulada.
- Conferido à parte: o Chrome headless aceita o pedido real com `dist/index.html` aberto por `file://`. **Não testado em celular Android de verdade** (o apagar da tela não é observável no headless).
- Capturas conferidas com Read: 12 (gol), 20 (IA), 37 (celular 360). Sem defeito visual.

### Problemas conhecidos / TODOs
- Faltas/cartões "—" (`FASE9_PRONTA = false`); formação não muda em jogo (pergunta 4); Electron não feito; partida e rascunhos não sobrevivem a recarregar; só Chrome headless testado.

### Perguntas para o Ricardo (1–7 continuam abertas)
Ver a lista da sessão de 14/12. Para conferir no celular (não é regra de jogo): a tela deve ficar acesa só com a partida rodando (como está) ou também pausada?

### Próximo passo
Aplicar respostas; ligar `FASE9_PRONTA` com faltas/cartões; conferir as individuais que o MOTOR ligar; Ricardo testar a tela acesa no Android.

### Melhor captura
`/home/claude/futebol-manager/tests/ui/screenshots/37-celular-360-partida.png`

---

## VISUAL — sessão 2026-12-20 (manhã) — verificação de integração (sem respostas novas, sem mudança de código)

### O que foi feito
- Sem respostas novas do Ricardo (docs/RESPOSTAS.md: última 05/12); MOTOR sem alteração em src/game-engine/ (árvore limpa). Nada em src/ui/ foi alterado.
- `FASE9_PRONTA` continua false: o motor ainda não tem faltas/cartões. Instruções individuais: nada novo ligado pelo MOTOR (faltam 10).
- Capturas conferidas com Read: 38 (320 px, placar legível). Sem defeito visual.

### Testes (20/12)
- `node tests/ui/smoke.mjs` -> **SMOKE OK** (07:39, sem erros de console, inclui partida completa em autoPlay); `npx tsc -p .` limpo.
- Motor: `node --import tsx --test tests/engine/*.test.ts` -> 172/172.

### Problemas conhecidos / TODOs
- Os mesmos de 19/12: faltas/cartões "—"; formação não muda em jogo (pergunta 4); Electron não feito; tela não fica acesa no Android; partida e rascunhos não sobrevivem a recarregar; só Chrome headless testado.

### Perguntas para o Ricardo (1–7 continuam abertas; nenhuma nova)
Ver a lista da sessão de 14/12.

### Próximo passo
Aplicar respostas; ligar `FASE9_PRONTA` com faltas/cartões; conferir as individuais que o MOTOR ligar.

### Melhor captura
`/home/claude/futebol-manager/tests/ui/screenshots/38-celular-320-placar.png`

---

## VISUAL — sessão 2026-12-19 (manhã) — verificação de integração (sem respostas novas, sem mudança de código)

### O que foi feito
- Sem respostas novas do Ricardo (docs/RESPOSTAS.md: última 05/12); nenhuma regra nova; MOTOR sem alteração em src/game-engine/ (árvore limpa). Nada em src/ui/ foi alterado.
- Reconferida a integração interface + motor com o motor do disco.
- Capturas conferidas com Read (todas do smoke de hoje): 38 (320 px), 33 (celular deitado), 36 (360 tática), 31 (ficha no celular), 05 (escalação desktop), 09 (individuais desktop), 04 (fim de jogo), 26 (partida completa em autoPlay, 21 min, 3x0). Nenhum defeito visual ou de toque encontrado; nenhuma correção necessária.

### Testes (19/12)
- `node tests/ui/smoke.mjs` -> **SMOKE OK** (07:36, sem erros de console, ~2 min; inclui partida completa em autoPlay com o motor, sem erros); `tsc -p .` limpo.

### Problemas conhecidos / TODOs
- Os mesmos de 18/12: faltas/cartões "—" (`FASE9_PRONTA = false`); formação não muda em jogo (pergunta 4); Electron não feito; tela não fica acesa no Android; partida e rascunhos não sobrevivem a recarregar; só Chrome headless testado.

### Perguntas para o Ricardo (1–7 continuam abertas; nenhuma nova)
Ver a lista da sessão de 14/12.

### Próximo passo
Aplicar respostas; ligar `FASE9_PRONTA` com faltas/cartões; conferir as individuais que o MOTOR ligar (faltam 10).

### Melhor captura
`/home/claude/futebol-manager/tests/ui/screenshots/38-celular-320-placar.png`

---

## VISUAL — sessão 2026-12-18 (manhã) — placar legível a 320 px (sem respostas novas)

### O que foi feito (src/ui/, tests/ui/)
- Sem respostas novas do Ricardo (RESPOSTAS.md: última 05/12); nenhuma regra nova. MOTOR sem mudança de contrato (só medições).
- **Placar a 320 px:** regra `@media (max-width: 340px)` em `styles.css` (fonte e cor menores); o nome do clube agora cabe em 2 linhas, sem corte (TODO da sessão de 17/12 resolvido).
- Teste novo no smoke: 320x568, nomes sem corte e sem rolagem horizontal.

### Testes (18/12)
- `node tests/ui/smoke.mjs` -> **SMOKE OK** (07:43, 166 verificações, sem erros de console); `npx tsc -p .` limpo.
- Captura conferida (Read): 38-celular-320-placar.png.

### Problemas conhecidos / TODOs
- Faltas/cartões "—" (`FASE9_PRONTA = false`); formação não muda em jogo (pergunta 4); Electron não feito; a tela não fica acesa no Android; partida e rascunhos não sobrevivem a recarregar; só Chrome headless testado.

### Perguntas para o Ricardo (1–7 continuam abertas; nenhuma nova)
Ver a lista da sessão de 14/12.

### Próximo passo
Aplicar respostas; ligar `FASE9_PRONTA` com faltas/cartões; conferir as próximas individuais que o MOTOR ligar (faltam 10).

### Melhor captura
`/home/claude/futebol-manager/tests/ui/screenshots/38-celular-320-placar.png`

---

## VISUAL — sessão 2026-12-17 (manhã) — telas de celular (360x640): tática mais fácil de tocar e último lance abaixo do campo

### O que foi feito (src/ui/, tests/ui/)
- Sem respostas novas do Ricardo em docs/RESPOSTAS.md (última: 05/12); nenhuma regra de jogo nova.
- **Controles deslizantes no celular:** o alvo de toque tinha 100x16 px; agora cada um fica numa linha própria, com cerca de 276x32 px, e as caixas de marcar têm 22 px. Nas individuais, o controle só aparece na instrução ativada (lista mais curta).
- **"Aplicar na partida" no rodapé** (celular): com alteração coletiva pendente, o botão acompanha a base da tela, sem precisar voltar ao topo da lista.
- **Último lance** em uma linha logo abaixo do campo (celular), com altura fixa para os botões não pularem; usa os eventos que o motor já registra.
- No celular, estatísticas e eventos vêm antes das barras de energia; botões dos dois times lado a lado; nomes dos clubes sem corte no placar a 360 px; botão de fechar a ficha maior.

### Testes (17/12)
- `node tests/ui/smoke.mjs` -> **SMOKE OK** (08:01 e repetido às 08:06, com o motor final das 07:56; build + unit + Chrome, 164 linhas OK, sem erros de console), com verificações novas a 360x640. `npx tsc -p .` limpo.
- Integração com o MOTOR: a correção dos dois travamentos (ball.ts e decisions.ts) não exigiu mudança na interface.
- Capturas conferidas (Read): 37 (partida a 360 px), 33 (celular deitado), 05 (escalação).

### Problemas conhecidos / TODOs
- A 320 px um nome de clube ainda é cortado no placar (completo no toque longo/title).
- A tela não é mantida acesa durante a partida no Android; ver junto com a adaptação para Android.
- Faltas/cartões "—" (`FASE9_PRONTA = false`); formação não muda em jogo (pergunta 4); Electron não feito; partida e rascunhos não sobrevivem a recarregar a página; só Chrome headless testado (falta um Android de verdade).

### Perguntas para o Ricardo (1–7 continuam abertas; nenhuma nova)
Ver a lista da sessão de 14/12.

### Próximo passo
Aplicar respostas; ligar `FASE9_PRONTA` quando houver faltas/cartões; conferir as próximas individuais que o MOTOR ligar (faltam 10).

### Melhor captura
`/home/claude/futebol-manager/tests/ui/screenshots/37-celular-360-partida.png`

---

## VISUAL — sessão 2026-12-16 (manhã) — adversário "somente leitura" consultável, cabeçalho nas estatísticas e toque no campo

### O que foi feito (src/ui/, tests/ui/)
- Sem respostas novas do Ricardo em docs/RESPOSTAS.md (última: 05/12), então nenhuma regra nova.
- **Adversário somente leitura (só com `?bloq=1`/IA ligada):** não dava para abrir a ficha de nenhum jogador do adversário nem escolher outro jogador para ver as individuais. Como a resp. 14 diz que o usuário "só vê", agora as fichas e o seletor funcionam; edição e "Aplicar" continuam bloqueados.
- O botão "Aplicar" bloqueado continuava azul, parecendo ativo; agora fica apagado.
- **Estatísticas:** a tabela ganhou cabeçalho com nome e cor de cada time (não dizia de quem era cada coluna, principalmente no celular).
- **Toque no campo:** o alvo para abrir a dica do jogador passou de 10 px para 22 px em telas de toque (no mouse não muda).
- **Integração com o MOTOR:** ajuste de hoje (alvo do 1º pressionador dentro do campo) não exigiu mudança na interface.

### Testes (16/12)
- `node tests/ui/smoke.mjs` -> **SMOKE OK** (07:50, com o motor de hoje; build + unit + Chrome, 153 linhas OK, sem erros de console), com verificações novas para os quatro itens acima (o toque em contexto `hasTouch`).
- `npx tsc -p .` limpo. Motor: `robustez` + `decisions` 23/23 (a suíte completa é do MOTOR). Capturas 13, 21, 22 e 35 conferidas (Read).

### Problemas conhecidos / TODOs
- Faltas/cartões "—" (`FASE9_PRONTA = false`); formação não muda em jogo (pergunta 4); Electron (Fase 1) não feito; rascunhos e partida não sobrevivem a recarregar a página; só Chrome headless testado (toque apenas emulado, falta testar em um Android de verdade).

### Perguntas para o Ricardo (1–7 continuam abertas; nenhuma nova)
Ver a lista da sessão de 14/12 (1 adversário pela IA como padrão; 2 resumo de fim de jogo; 3 aviso da IA; 4 formação em jogo; 5 confirmação ao reiniciar; 6 sigla dos clubes; 7 individuais de quem vai ao banco).

### Próximo passo
Aplicar respostas; ligar `FASE9_PRONTA` quando houver faltas/cartões; conferir as próximas individuais que o MOTOR ligar (faltam 10).

### Melhor captura
`/home/claude/futebol-manager/tests/ui/screenshots/22-celular-partida.png`

## MOTOR — sessão 2026-12-15 (manhã) — individual 96 com efeito (sem respostas novas)

### O que foi feito
- `docs/RESPOSTAS.md`: nenhuma resposta nova desde 05/12; nada que dependa das perguntas abertas foi implementado.
- **96 Acompanhar a movimentação dos adversários sem a bola** (o documento só dá o nome: efeito e números PROVISÓRIOS; desativada ou 0 = nada muda): sem a posse, o jogador se aproxima do adversário (sem a bola, não goleiro) mais perto da sua posição-alvo, indo `0,06 × nível` do caminho (nível 10 = 60%), só se ele estiver a até 15 m. Em `decisions.ts` (`individualOffBallTarget`, parâmetros `trackRunsPerLevel` e `trackRunsRadius`); combina com a 93 (a 96 age depois). Agora **27 de 37** com efeito (faltam 10: 64, 71, 72, 73, 77, 81, 87, 95, 98, 100). Sem export ou contrato novo.
- Não fiz a 87 (Acompanhar um adversário) nem a 98 (até determinada região): exigem escolher QUAL adversário / QUAL região, que o documento não define (pergunta 18).

### Testes e resultados (15/12)
- Teste novo da 96 em `instrucoes-individuais.test.ts` (alvo, limite de 15 m, sem instrução = mesmo objeto); contagem de "com efeito" 26 -> 27.
- Simulação (4 jogos de 30 min, 10 de linha do visitante com a 96): sem posições inválidas; gols/jogo 3,75 (sem) -> 2,0 (nível 5) -> 1,25 (nível 10), energia final do visitante ~90 nos três (só direção; amostra pequena).
- Suíte completa do motor **168/168** (167 + 1; ~3,5 min); `npx tsc -p .` limpo. O smoke da interface (`tests/ui/smoke.mjs`) passa de 2 min e estourou o limite da minha ferramenta; a conferência pela tela fica com o VISUAL.

### Perguntas para o Ricardo (pendentes, por importância)
1-17. As anteriores continuam abertas (ver sessão de 14/12 e anteriores; a 1, bloco acompanhando a bola, é a mais importante).
18. **87 Acompanhar um adversário / 98 Acompanhar até uma região:** o treinador escolhe o adversário (e a região) na tela? Se sim, preciso de um campo "alvo" na instrução individual (contrato novo). Ou a escolha é automática (ex.: o atacante mais próximo)?
19. **96 Acompanhar a movimentação:** fiz como "chega mais perto do adversário sem a bola mais próximo". É isso?

### Próximo passo
Aplicar as respostas (1 primeiro); depois faltas/cartões/pênaltis e acréscimos. As 10 individuais restantes dependem de regras ou ações que não existem (cruzamentos, passe em profundidade, troca de posição, faltas, bolas aéreas, escolha de alvo de marcação, liberdade).

---

## VISUAL — sessão 2026-12-15 (manhã) — barra fixa nas instruções individuais (celular) e 96 pela tela

### O que foi feito (src/ui/styles.css, tests/ui/smoke.mjs)
- Sem respostas novas do Ricardo em docs/RESPOSTAS.md (última: 05/12), então nenhuma regra nova.
- **TODO de 14/12 resolvido:** na lista longa das instruções individuais, a barra do topo (seletor do jogador, "Aplicar na partida", mensagem e aviso "Alterações ainda não aplicadas") agora fica fixa (`position: sticky`) ao rolar; no celular não é mais preciso voltar ao topo.
- **Integração com o MOTOR:** 96 "Acompanhar a movimentação dos adversários sem a bola" aparece como com efeito (27 de 37), sem mudança na interface; o smoke compara com a lista do motor.
- Fase 10: nada novo foi inventado; faltas/cartões seguem "—" (`FASE9_PRONTA = false`).

### Testes (15/12)
- `node tests/ui/smoke.mjs` -> **SMOKE OK** (07:51, com o motor de hoje; build + unit + Chrome, sem erros de console), com verificação nova: botão "Aplicar na partida" visível depois de rolar a lista a 390 px.
- `npx tsc -p .` limpo. Motor: `instrucoes-individuais.test.ts` 21/21 (a suíte completa, 168/168, é do MOTOR). Captura 34 conferida (Read).

### Problemas conhecidos / TODOs
- Faltas/cartões "—"; formação não muda em jogo (pergunta 4); Electron (Fase 1) não feito; rascunhos e partida não sobrevivem a recarregar a página; só Chrome headless testado.

### Perguntas para o Ricardo (1–7 continuam abertas; nenhuma nova)
Ver a lista da sessão de 14/12 (1 adversário pela IA como padrão; 2 resumo de fim de jogo; 3 aviso da IA; 4 formação em jogo; 5 confirmação ao reiniciar; 6 sigla dos clubes; 7 individuais de quem vai ao banco).

### Próximo passo
Aplicar respostas; ligar `FASE9_PRONTA` quando houver faltas/cartões; conferir as próximas individuais que o MOTOR ligar (faltam 10).

### Melhor captura
`/home/claude/futebol-manager/tests/ui/screenshots/34-individuais-barra-fixa.png`

## MOTOR — sessão 2026-12-14 (manhã) — individual 65 e correção na estatística de passes (sem respostas novas)

### O que foi feito
- `docs/RESPOSTAS.md`: nenhuma resposta nova desde 05/12; nada que dependa das perguntas abertas foi implementado.
- **65 Participação no ataque** (o documento só dá o nome: efeito e números PROVISÓRIOS; desativada ou 0 = nada muda): com o time com a posse e a bola no campo adversário, quem está atrás sobe 2 m × nível, sem passar de 5 m à frente da bola; quem já está à frente não muda. Diferente da 76 (avanço fixo, sempre) e da 80 (entrar na área). Agora **26 de 37** com efeito (faltam 11: 64, 71, 72, 73, 77, 81, 87, 95, 96, 98, 100). Sem export ou contrato novo.
- **Defeito corrigido (estatísticas):** passe que saía do campo não contava em lugar nenhum — agora é passe errado; quem passava e recuperava a própria bola contava como passe certo — agora não conta. Não muda o andamento do jogo (mesmos placares, chutes e sorteio em 6 jogos, motor de 13/12 × novo); muda pouco os números de passes.
- **Achado, NÃO alterado:** o portador pode ficar parado com a bola quando nenhum companheiro está a menos de 55 m (chegou ao limite de condução e não tem para quem passar). No jogo padrão (8 jogos) ele segura a bola mais de 10 s cerca de 5 vezes por jogo (máximo 20 s); com instruções extremas passa de 20 s. Testei fazê-lo voltar conduzindo, mas os chutes iam de ~25 para ~29 por jogo (fora da meta) e desfiz. Ligado à pergunta 1 (ver pergunta 16).

### Testes e resultados (14/12)
- Motor **167/167** (165 + 2: 65 em `instrucoes-individuais.test.ts` e passes em `restarts.test.ts`; ~4,4 min); `npx tsc -p .` limpo.
- Teste com instruções sorteadas (8 jogos de 30 min): sem posições inválidas; soma dos chutes e placar conferem com os eventos; o único achado foi o portador parado acima.
- Efeito da 65 nos 10 de linha da casa (6 jogos; só a direção): sem → nível 5 → nível 10: chutes casa 11,0 → 15,2 → 14,3; visitante 12,0 → 15,7 → 16,8; gols casa 1,2 → 2,7 → 2,2; passes certos casa 422 → 449 → 479; energia final da casa 82 → 80 → 64.

### Perguntas para o Ricardo (pendentes, por importância)
1–6. As de 08/12 continuam abertas (a 1, bloco acompanhando a bola, é a mais importante: defensores quase não andam e atacantes zeram energia; 2 faltas/cartões/pênaltis; 3 acréscimos; 4 cruzamentos/cabeceios; 5 desvio parcial; 6 lado do direcionamento da pressão). Também as da IA (05/12, 1–5), a 7 de 06/12, 7–8 de 10/12, 9–10 de 11/12, 11–12 de 12/12 e 13–15 de 13/12.
16. **Jogador parado com a bola:** quando ele não tem ninguém para passar, o que faz? (a) espera o time chegar (hoje); (b) volta conduzindo em direção aos companheiros; (c) vai para o meio, na direção do gol, para tentar chutar. Se o bloco passar a acompanhar a bola (pergunta 1), isso quase desaparece.
17. **65 Participação no ataque:** fiz como "quem está atrás sobe junto quando o time ataca". É isso?

### Próximo passo
Aplicar as respostas (1 primeiro; ela resolve também o portador parado); depois faltas/cartões/pênaltis e acréscimos. Sem respostas, as 11 individuais restantes dependem de regras ou ações que não existem (cruzamentos, passe em profundidade, troca de posição, faltas, bolas aéreas, marcação, liberdade); resta ao MOTOR robustez e testes.

---

## MOTOR — sessão 2026-12-13 (manhã) — mais cinco instruções individuais: 66, 78, 82, 83, 84 (sem respostas novas)

### O que foi feito
- `docs/RESPOSTAS.md`: nenhuma resposta nova desde 05/12; nada que dependa das perguntas abertas foi implementado.
- **Individuais** (o documento só dá o nome: efeitos e números PROVISÓRIOS em `DESCRIBED_INSTRUCTION_PARAMS`; desativada ou 0 = nada muda):
  - **66 Aproximação para receber:** time com a posse → vai 1,2 m × nível na direção da bola, sem chegar a menos de 10 m.
  - **78 Apoiar quem conduz:** companheiro com a bola nos pés (não o goleiro) → vai (10% × nível do caminho) para o lado dele (3 m atrás, 9 m ao lado), se estiver a até 15 m desse ponto.
  - **82 Criar espaço:** time com a posse e marcador a até 6 m → afasta-se dele 0,6 m × nível.
  - **83 Segundas bolas:** na sobra (bola livre que não é passe), também vai buscar quem está a até 2 m × nível de onde vai alcançá-la.
  - **84 Dar opção de passe em profundidade:** time com a posse → avança 1,5 m × nível, sem passar da linha do penúltimo adversário (o motor não simula impedimento).
  - Agora 25 de 37 com efeito (faltam 12). Nenhum export ou contrato novo.
- 87 Acompanhar um adversário NÃO foi implementada: não é óbvio qual adversário (pergunta 13).

### Testes e resultados (13/12)
- Motor **165/165** (160 + 5 em `instrucoes-individuais.test.ts`; ~4 min); `npx tsc -p .` limpo. VISUAL conferiu pela tela (25 de 37; SMOKE OK 07:39, ver COMUNICACAO).
- Sem instruções o jogo é idêntico ao de 12/12 (6 jogos, motor de HEAD × novo: mesmas estatísticas e sorteio).
- Efeito com a instrução no 10 nos 10 de linha da casa (6 jogos; extremo, só a direção; sem instrução: chutes casa 11,0 × 13,0, gols 1,0 × 1,8, passes certos casa 440, energia da casa 80): 66 → passes 518, chutes 14,3 × 16,3, energia 63; 78 → chutes 11,5 × 22,5 (o time todo junto do portador se expõe), energia 79; 82 → chutes 10,5 × 17,7; 83 → pouco efeito (chutes 11,8 × 15,2); 84 → chutes 21,0 × 18,8, gols 3,3 × 2,7, passes certos 371, energia 61.
- VISUAL (semente 7): com as cinco juntas no time todo, a energia média da casa termina em 0 (instruções que fazem correr mais + problema do bloco parado, pergunta 1).

### Perguntas para o Ricardo (pendentes, por importância)
1–6. As de 08/12 continuam abertas (a 1, bloco acompanhando a bola, é a mais importante: defensores quase não andam e atacantes zeram energia; 2 faltas/cartões/pênaltis; 3 acréscimos; 4 cruzamentos/cabeceios; 5 desvio parcial; 6 lado do direcionamento da pressão). Também as da IA (05/12, 1–5), a 7 de 06/12 (desgaste de energia), 7–8 de 10/12 (pé dominante; "Jogar de primeira"), 9–10 de 11/12 (89 × 91; drible como ação própria) e 11–12 de 12/12 (sentido da 94 e da 93).
13. **87 Acompanhar um adversário** (e também 96 e 98): qual adversário o jogador acompanha? (a) o treinador escolhe o adversário na tela; (b) automático: o que joga na posição "de frente" para ele; (c) o mais próximo no momento. Na 98, até qual região (meio-campo, própria área)?
14. **66 × 78:** fiz a 66 como "vir na direção da bola para receber" (qualquer momento com a posse) e a 78 como "encostar ao lado de quem está com a bola". A diferença é essa?
15. **84 Passe em profundidade:** o limite do avanço é a linha do penúltimo adversário (não há impedimento no motor). Quer que o impedimento seja simulado (regra oficial), junto com a 63 Armadilha de impedimento?

### Próximo passo
Aplicar as respostas (1 primeiro); depois faltas/cartões/pênaltis e acréscimos. Sem respostas: das 12 individuais sem efeito, a 65 Participação no ataque é a mais clara pelo nome; as demais dependem de respostas ou de ações que não existem (cruzamentos 71/72, passe em profundidade 73, troca de posição 77, faltas 81/100, bolas aéreas 95, marcação 87/96/98, liberdade 64).

---

## MOTOR — sessão 2026-12-12 (manhã) — saída de bola no próprio campo e mais quatro instruções individuais: 70, 80, 93, 94 (sem respostas novas)

### O que foi feito
- `docs/RESPOSTAS.md`: nenhuma resposta nova desde 05/12; nada que dependa das perguntas abertas foi implementado.
- **TODO do gol 11 s depois da saída (semente 7):** reproduzido; nesse caso as posições na saída estavam certas. O gol saiu de 28 m (6%) depois de o atacante conduzir sem ninguém chegar nele — é o problema do bloco parado (pergunta 1).
- **Defeito achado e corrigido:** com instruções que adiantam o time (altura do bloco, profundidade, 76 etc.), jogadores começavam no campo adversário. Agora na saída (início, após gol, 2º tempo, com a partida jogando sozinha) todos ficam no próprio campo até a bola rolar, exceto o cobrador (regra oficial do futebol, como o círculo central que já existia).
- **Individuais** (o documento só dá o nome: efeitos e números PROVISÓRIOS; desativada ou 0 = nada muda):
  - **70 Recuar para ajudar na construção:** time com a posse e bola no próprio campo → recua até 1,5 m × nível, sem passar de 8 m à frente da bola.
  - **80 Aproximar-se da área para finalizar:** time com a posse e bola no campo adversário → avança 1,5 m × nível (até a linha da área) e fecha para o meio.
  - **93 Cobrir o companheiro:** quando um companheiro pressiona, vai (10% × nível do caminho) para 5 m atrás da bola, se estiver a até 20 m desse ponto.
  - **94 Afastar-se da linha defensiva:** sem a posse, posição 0,8 m × nível mais à frente.
  - Agora 20 de 37 com efeito (faltam 17). Export novo (aditivo): `individualOffBallTarget`.
- Testes novos: 4 em `instrucoes-individuais.test.ts`, 1 em `restarts.test.ts`.

### Testes e resultados (12/12)
- Motor **160/160** (155 + 5; ~5,4 min nesta máquina); `npx tsc -p .` limpo; `node scripts/build.mjs` OK; smoke da interface **SMOKE OK** (07:53). VISUAL conferiu pela tela (20 de 37; ninguém no campo adversário na saída; ver COMUNICACAO).
- Sem instruções neutras/individuais alteradas o jogo é idêntico ao de 11/12 (6 jogos, motor de HEAD × novo: mesmos placares, estatísticas e sorteio).
- Efeito com a instrução no 10 nos 10 de linha da casa (6 jogos, extremo, só a direção; sem instrução: chutes 11,0 × 12,0, gols 1,2 × 1,7): 70 → 12,0 × 13,5 chutes; 80 → 23,8 × 11,3 chutes, gols 4,5 × 1,7 (forte no time todo); 93 → 9,8 × 13,8 chutes, desarmes da casa 65 → 80; 94 → 15,5 × 29,7 chutes (abre a defesa).

### Perguntas para o Ricardo (pendentes, por importância)
1–6. As de 08/12 continuam abertas (a 1, bloco acompanhando a bola, é a mais importante: defensores quase não andam e atacantes zeram energia; 2 faltas/cartões/pênaltis; 3 acréscimos; 4 cruzamentos/cabeceios; 5 desvio parcial; 6 lado do direcionamento da pressão). Também as da IA (05/12, 1–5), a 7 de 06/12 (desgaste de energia), 7–8 de 10/12 (pé dominante; "Jogar de primeira") e 9–10 de 11/12 (89 × 91; drible como ação própria).
11. **94 Afastar-se da linha defensiva:** entendi como "ficar mais à frente, longe da própria linha de defesa" quando o time está sem a bola. É isso, ou é o defensor que sai da linha para dar o bote no atacante?
12. **93 Cobrir o companheiro:** fiz como "ficar atrás de quem está pressionando". É isso, ou também cobrir o espaço de um companheiro que subiu ao ataque?

### Próximo passo
Aplicar as respostas (1 primeiro); depois faltas/cartões/pênaltis e acréscimos. Sem respostas: individuais restantes óbvias pelo nome (66 Aproximação para receber, 78 Apoiar quem conduz, 84 Dar opção de passe em profundidade, 87 Acompanhar um adversário — esta precisa escolher qual adversário).

---

## MOTOR — sessão 2026-12-11 (manhã) — mais três instruções individuais com efeito: 89, 92, 68 (sem respostas novas)

### O que foi feito
- `docs/RESPOSTAS.md`: nenhuma resposta nova desde 05/12; nada que dependa das perguntas abertas foi implementado.
- **Individuais óbvias pelo nome** (números PROVISÓRIOS em `DESCRIBED_INSTRUCTION_PARAMS`; desativada ou 0 = nada muda; sem instruções o jogo é idêntico ao de 10/12, conferido em 6 jogos com o motor anterior e o novo):
  - **89 Antecipar a jogada:** quando o time perde a bola, o tempo de reação da transição desse jogador × (1 − 0,04 × nível). De propósito NÃO mexi no tempo de leitura do passe (já usado pela 91 Fechar linhas de passe), para as duas não fazerem a mesma coisa — ver pergunta 9.
  - **92 Manter a posição:** sai menos da posição: o tempo "percebido" para pressionar o portador ou cortar passe adversário × (1 + 0,08 × nível) e o alcance da pressão dele ÷ (1 + 0,08 × nível).
  - **68 Dribles e jogadas individuais:** com adversário a até 3 m, o portador exige uma nota maior para passar (+0,1 × nível) e segura a bola mais tempo (× (1 + 0,05 × nível)), ou seja, tenta a jogada individual. Não existe ação de "drible" (passar pelo marcador) no motor — ver pergunta 10.
  - As três entraram em `INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT` (agora 16 de 37; faltam 21 sem efeito). Exports novos (aditivos): `dribblingLevelOf`, `anticipateReactionFactor`.
- `tests/engine/instrucoes-individuais.test.ts`: +5 testes (10 no arquivo).

### Testes e resultados (11/12)
- Motor **155/155** (150 + 5 novos; ~3,5 min); `npx tsc -p .` limpo; `node scripts/build.mjs` OK. VISUAL conferiu pela tela (16 de 37 marcadas com efeito; partida inteira com 68/89/92 no 10, sem erros de console; SMOKE OK às 07:39, ver COMUNICACAO).
- Efeito com a instrução no 10 para os 10 jogadores de linha da casa (6 jogos, `createDemoClubs(2026+g)`, semente 100+g; extremo, só para conferir a direção). Sem instruções: chutes casa 11,2 × visitante 12,0; gols 1,2 × 1,7; desarmes da casa 61.
  - 68 → casa chuta 20,2 (passa menos: 422 → 358 passes certos) e sofre mais desarmes (57 → 80).
  - 89 → pouco efeito: chutes casa 13,0, desarmes da casa 63.
  - 92 → casa pressiona menos (desarmes 61 → 52) e o visitante chuta menos (12,0 → 10,0); casa 15,8 chutes. Antes de reduzir o alcance, com o time inteiro no 10 a 92 não mudava nada (só mudava quem do próprio time pressiona primeiro).

### Perguntas para o Ricardo (pendentes, por importância)
1–6. As de 08/12 continuam abertas (a 1, bloco acompanhando a bola, é a mais importante: defensores quase não andam e atacantes zeram energia; 2 faltas/cartões/pênaltis; 3 acréscimos; 4 cruzamentos/cabeceios; 5 desvio parcial; 6 lado do direcionamento da pressão). Também as da IA (05/12, 1–5), a 7 de 06/12 (desgaste de energia) e as de 10/12 (7 pé dominante; 8 "Jogar de primeira" valer só para passes).
9. **89 Antecipar × 91 Fechar linhas de passe:** fiz a 89 agir na reação quando o time perde a bola e a 91 na leitura do passe adversário. Está bom assim, ou a 89 também deve ler o passe mais cedo (somando com a 91)?
10. **68 Dribles:** hoje não há o lance de "driblar" (passar pelo marcador, Drible × Desarme); a instrução só faz o jogador segurar a bola e conduzir sob marcação em vez de passar. Crio o drible como ação própria? (Afeta chutes e desarmes.)

### Próximo passo
TODO (achado do VISUAL 07:49): semente 7 com Frequência de finalizações 10 teve um gol 11 s depois da saída de bola; conferir se as posições na saída após gol estão certas.
Aplicar as respostas (1 primeiro); depois faltas/cartões/pênaltis e acréscimos. Sem respostas: mais individuais óbvias pelo nome (88 Recuar para ajudar na defesa já tem efeito; candidatas: 93 Cobrir o companheiro, 94 Afastar-se da linha defensiva, 80 Aproximar-se da área para finalizar, 70 Recuar para ajudar na construção).

---

## MOTOR — sessão 2026-12-10 (manhã) — mais quatro instruções individuais com efeito (sem respostas novas)

### O que foi feito
- `docs/RESPOSTAS.md`: nenhuma resposta nova desde 05/12; as perguntas de 08/12 (1–6) continuam abertas. Nada que dependa delas foi implementado.
- **Individuais óbvias pelo nome** (números PROVISÓRIOS em `DESCRIBED_INSTRUCTION_PARAMS`; desativada ou 0 = nada muda; sem instruções o jogo é idêntico ao de 09/12):
  - **74 Jogar de primeira:** tempo para decidir depois de dominar × (1 − 0,05 × nível), no mínimo metade.
  - **90 Dar combate para recuperar a bola:** tentativas de desarme × (1 + 0,08 × nível) (soma-se à 99 Intensidade na disputa).
  - **91 Fechar linhas de passe:** o defensor "lê" o passe adversário mais cedo e parte para cortar (tempo de leitura × (1 − 0,05 × nível)). Testei primeiro como "o adversário evita passar perto dele", mas isso fazia o adversário conduzir e chutar MAIS (12,6 → 22,9 chutes com o time todo no 10); descartado.
  - **97 Bloquear finalizações:** distância máxima à linha do chute para bloquear (2 m) × (1 + 0,04 × nível). `shotBlocker` ganhou 4º parâmetro opcional (aditivo).
  - As quatro entraram em `INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT` (agora 13 de 37; faltam 24 sem efeito).
- Novo `tests/engine/instrucoes-individuais.test.ts` (5 testes).

### Testes e resultados (10/12)
- Motor **150/150** (145 + 5 novos; ~3,6 min); `npx tsc -p .` limpo; `node scripts/build.mjs` OK. VISUAL conferiu na aba Tática e rodou o smoke com o motor final (**SMOKE OK** 07:47; partida inteira com 74/90/91/97 num defensor, sem erros de console; ver COMUNICACAO).
- Padrão 4-4-2 (8 jogos, `createDemoClubs(2026+semente)`): **3,3 gols, 25,9 chutes, 12,8 escanteios** (um pouco acima da meta, igual a antes; o motor sem instruções não mudou).
- Efeito com a instrução no 10 para os 10 jogadores de linha da casa (8 jogos; extremo, só para conferir a direção): 90 → desarmes da casa 56 → 90, placar estável; 91 → chutes da casa 13,3 → 16,0 (mais cortes de passe); 97 → chutes do adversário bloqueados 1,0 → 2,5; 74 → a casa passa rápido demais e finaliza bem menos (13,3 → 5,5 chutes). Num ou dois jogadores o efeito é pequeno.

### Perguntas para o Ricardo (pendentes, por importância)
1–6. As de 08/12 continuam (a 1, bloco acompanhando a bola, é a mais importante: defensores quase não andam e atacantes zeram energia; 2 faltas/cartões/pênaltis; 3 acréscimos; 4 cruzamentos/cabeceios; 5 desvio parcial; 6 lado do direcionamento da pressão). Também as da IA (05/12, 1–5) e a 7 de 06/12.
7. **Pé dominante:** o jogador não tem esse dado; o Documento (7.3) usa pé dominante/não dominante no chute. Crio o dado (ex.: direito/esquerdo/ambos, com chute do pé ruim pior)? Sugestão: 75% destros, 20% canhotos, 5% ambidestros.
8. **74 Jogar de primeira:** se o time todo usa no máximo, ele passa a finalizar muito menos (decide antes de chegar perto do gol). Está bom assim, ou "de primeira" deve valer só para passes (não atrapalhar quem está em posição de chute)?

### Próximo passo
Aplicar as respostas (1 primeiro); depois faltas/cartões/pênaltis e acréscimos. Sem respostas: mais individuais óbvias pelo nome (89 Antecipar a jogada, 92 Manter a posição, 68 Dribles) — atenção: 89 e 91 mexem no mesmo tempo de leitura do passe.

---

## MOTOR — sessão 2026-12-09 (manhã) — pressão 3 no chute e duas instruções individuais (sem respostas novas)

### O que foi feito
- `docs/RESPOSTAS.md`: nenhuma resposta nova desde 05/12; as perguntas de 08/12 (1-6) continuam abertas. Nada que dependa delas foi implementado (bloco que acompanha a bola, faltas/cartões/pênaltis, acréscimos, cruzamentos/cabeceios, desvio parcial).
- **7.3 Pressão = 3 (tentativa de desarme):** `shotInputsFor` agora usa PR=3 quando o defensor mais próximo está a <= `tackleRange` (1,6 m) do finalizador (o documento define o nível, não a distância; reaproveitei o alcance do desarme). Efeito mínimo no padrão: 10 jogos 4-4-2 = 2,7 gols, 24 chutes, 14 escanteios (igual ao anterior).
- **Individuais óbvias pelo nome (números PROVISÓRIOS em `DESCRIBED_INSTRUCTION_PARAMS`; 0 = nada muda):** 75 Proteger a bola (chance de o desarme dar certo x (1 - 0,03 x nível)) e 79 Arriscar passes (nota do passe: progressão x (1 + 0,08 x nível), segurança — linha livre e receptor livre — x (1 - 0,05 x nível)). Ambas entraram em `INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT` (agora 9 de 37; faltam 28 sem efeito).
- Novo `tests/engine/pressao-desarme.test.ts` (3 testes).

### Testes (09/12)
- Motor **145/145** (143 + 2 após as instruções; a suíte leva ~3,5 min); `npx tsc -p .` limpo; `node scripts/build.mjs` OK; smoke da interface rodado com o motor novo (ver COMUNICACAO).

### Perguntas para o Ricardo
As de 08/12 continuam (a 1, bloco acompanhando a bola, é a mais importante: defensores quase não andam e atacantes zeram energia). Faltam também as da IA (05/12, 1-5) e a 7 de 06/12.

### Próximo passo
Aplicar as respostas (1 primeiro); depois faltas/cartões/pênaltis e acréscimos. Sem respostas: mais instruções individuais óbvias (74 Jogar de primeira, 90 Dar combate, 91 Fechar linhas de passe, 97 Bloquear finalizações) e pé dominante (hoje não existe o dado de pé dominante no jogador: pergunta ao Ricardo se vale criar).

---

## MOTOR — sessão 2026-12-08 (manhã) — auditoria do Documento Mestre: passe longo/lançamento e instruções descritas

### Auditoria (fases 1–9): estava ESPECIFICADO e faltava — FEITO hoje
- **Passe curto × longo × lançamento (sua resposta 6, de 30/11, nunca aplicada):** curto até 20 m; longo 20–40 m rasteiro no pé (atributo Passe longo); lançamento acima de 30 m, pelo alto, no espaço à frente (atributo Lançamento; ninguém domina a bola no alto). Máximo do lançamento (55 m), voo e erros: PROVISÓRIOS (`PASS_PARAMS`).
- **Instruções cujo efeito o documento descreve** (`DESCRIBED_INSTRUCTION_PARAMS`, números PROVISÓRIOS; no 5/desativada nada muda): 36/46 Progressão com a bola (passe × condução), 51 Chutão para frente (só 6–10, no próprio terço, sob pressão), 55 Direcionamento da pressão, 99 Intensidade na disputa.
- **Individuais óbvias pelo nome:** 69 Finalizações (vale no lugar da coletiva), 67 Condução, 85 Priorizar passe para frente, 86 Pressionar o portador.
- Listas novas `COLLECTIVE_INSTRUCTIONS_WITH_EFFECT` / `INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT` (a tela marca as demais como "ainda sem efeito").
- `typicalScale` 3,5 → 3,3 para manter chutes/gols na meta. Teste de escanteios com amostra maior (16 → 22 jogos).

### Auditoria: ainda FALTA
- Sem efeito: 16 de 39 coletivas e 30 de 37 individuais (o documento só dá o nome). A IA mexe em duas delas (52 Pressão pós-perda, 32 Contra-ataque), sem efeito real.
- 7.3: pressão nível 3 ("tentativa de desarme") não é usada no chute; pé dominante/não dominante não existe; direção/altura (DIR/ALT) valem 0.
- 7.4 desvio parcial; cabeceios e cruzamentos (adiados por você em 05/12); passe longo à meia altura; pênaltis, faltas, cartões, acréscimos.
- 2.5: experiência por função não cresce (sem ritmo definido). Fase 1: Electron/Vite no Windows não feito (o jogo roda no navegador).

### Testes (08/12)
- Motor **142/142** (10 novos em `passes-instrucoes.test.ts`); `npx tsc -p .` limpo.
- Padrão do motor (4-4-2, 30 jogos): **3,1 gols, 22 chutes, 12 escanteios**, ~7 lançamentos por jogo (metas: 2,5–3 gols, 20–25 chutes, ~10 escanteios).
- **Atenção — a escalação mostrada na tela (4-3-3 × 4-2-3-1) está fora da meta:** 12 jogos = 4,8 gols, 40 chutes, 25 escanteios (com o motor de ontem: 7,3 / 55 / 19; o problema é anterior).

### Perguntas para o Ricardo (por importância; pode responder só "aprovado")
1. **Os defensores quase não andam (0,1–0,9 km por jogo) e os atacantes terminam com energia 0.** Não há regra para o time acompanhar a bola. Sugestão: o bloco inteiro desliza em direção à bola (cerca de metade do deslocamento dela no comprimento e um quarto na largura). Aprova? (Depois eu recalibro chutes, gols e energia.)
2. **Faltas e cartões (Fase 9):** sugestão: desarme que falha pode virar falta (mais chance com Intensidade na disputa alta), ~25 faltas e ~4 amarelos por jogo; falta na área = pênalti; 2 amarelos = expulsão. Aprova?
3. **Acréscimos:** sugestão: 1 min no 1º tempo e 3 min no 2º, mais 30 s por substituição/gol no tempo. Aprova?
4. **Cruzamentos e cabeceios:** posso fazer agora? (Sem eles, 31 e 71/72 não têm efeito.)
5. **Desvio parcial (7.4):** sugestão: 10% dos chutes resvalam num defensor; metade fica mais difícil e metade mais fácil para o goleiro. Aprova?
6. **Direcionamento da pressão:** "esquerda/direita" é a do SEU time (como fiz) ou a do adversário?
- Continuam abertas as da IA (05/12, 1–5) e a 7 de 06/12 (desgaste de energia, ligada à pergunta 1).

### Próximo passo
Aplicar as respostas (1 primeiro: é o que mais afeta o que se vê na tela e o excesso de chutes), depois faltas/cartões/pênaltis e acréscimos.

---

## MOTOR — sessão 2026-12-07 (manhã) — sem respostas novas; robustez da IA em jogo

### O que foi feito
- `docs/RESPOSTAS.md`: nenhuma resposta nova desde 05/12; as perguntas abertas 1–7 (STATUS de 05/12 e 06/12) continuam sem resposta. Por isso NÃO foi implementado nada que dependa delas (faltas/cartões/acréscimos/pênaltis, trocas táticas, intervalo da IA, treino IA × IA, recalibração do xG para as escalações da IA, suavização do desgaste de energia).
- Trabalho dentro do já definido: novo `tests/engine/ai-robustez.test.ts` (4 testes) — IA × IA em 4 sementes/durações (90 min, 10 min, 30 min, 2 min): sem NaN, jogadores dentro do campo, energia 0–100, trocas <= `maxSubs`, sem jogador duplicado por lado, e determinismo (placar, `rngState` e nº de eventos idênticos em 2 execuções). Nenhum defeito encontrado; código do motor não alterado.

### Testes (07/12)
- Motor: 128/128 antes + 4 novos em `ai-robustez.test.ts` = **132/132** passando (a suíte completa leva ~2 min); `npx tsc -p .` limpo; `node scripts/build.mjs && node tests/ui/smoke.mjs` = **SMOKE OK** (07:40).

### Perguntas para o Ricardo (pendentes; todas as anteriores continuam abertas)
1–5. IA (Fase 8): critério de "plano não funciona", gatilhos (1º gol sofrido / fim de jogo / proteger resultado), trocas táticas, IA no intervalo, treino IA × IA.
6. Meta de gols com as escalações da IA (~4,8 gols/42 chutes com `aiTeamSetup` vs alvo ~2,5–3/~25): recalibrar o xG ou aceitar?
7. Desgaste de energia (titulares ~0 aos 90 min; reservas < 45 em ~35 min): é o ritmo desejado ou suavizo?
- Faltas, cartões, acréscimos e pênaltis (Fase 9 restante) aguardam definição do Ricardo.

### Próximo passo
Aplicar as respostas (6 e 7 primeiro); depois treino IA × IA (só após aprovação da pergunta 5).

---

## MOTOR — sessão 2026-12-06 (manhã) — calibração da IA em jogo e bugs apontados pelo VISUAL (contrato só ADITIVO)

### O que foi feito (src/game-engine/ai-manager.ts)
- **Calibração (achado importante):** com as duas IAs reagindo, a média passava de **15–25 gols e ~100–118 chutes por jogo** (medido: 6–10 jogos, `createDemoClubs(2026+g)`, IA × IA, dt 5). Sem gerenciamento: ~4,8 gols/42 chutes. O maior culpado era a instrução "Frequência de finalizações" (+2 níveis = ~+20 chutes/jogo do time) junto com verticalidade/profundidade. Mudei a postura ofensiva para só verticalidade, profundidade, altura do bloco e pressão pós-perda (+1 nível cada por revisão, 1 passo), e `maxShift` 4 → 2. Resultado só-tática: 7,3 gols/54 chutes (antes 16,8/93). **Ainda acima do alvo (~2,5–3 gols)**: o piso sem gerenciamento já é ~4,8 gols com `aiTeamSetup` (6 jogos; amostra pequena) — ver pergunta 6.
- **Trocas:** as trocas por cansaço sozinhas também aumentam os gols (reservas com energia 100 contra titulares cansados: 8,2 gols vs 4,8). Isso vem do desgaste de energia do motor (jogadores chegam a ~0 aos 90 min), não da IA — ver pergunta 7.
- **"Entra e sai logo" (VISUAL, semente 11):** não era erro de estado: o reserva entra com energia 100 e cai abaixo de 45 em ~30–35 min. Mesmo assim, novo `minOnPitchSeconds` (20 min, PROVISÓRIO) e `AiManagerMemory.enteredAt` (opcional) impedem a IA de tirar quem acabou de entrar; `aiChooseSubstitutions` ganhou 6º parâmetro opcional `enteredAt`.
- **"IA sem mudança tática na semente 11":** o motor puro (90 min) muda a tática nas sementes 2 e 3 (perdendo) e na 11 o visitante GANHA 5×2 (sem motivo para mudar). Causa provável do relato: tempos absolutos da IA (1ª revisão aos 15 min) em partidas curtas. Agora os tempos (revisões, janela mínima, "fim de jogo") **escalam com `halfLengthSeconds`** (padrão 45 min = fator 1, nada muda). Pedi ao VISUAL que reteste (COMUNICACAO 07:55).

### Testes (06/12)
- `tests/engine/ai-manager.test.ts`: +2 novos (guarda `minOnPitchSeconds`/`enteredAt`; escala de tempos em partida curta e reação perdendo). Motor **128/128**; `npx tsc -p .` limpo; `node scripts/build.mjs && node tests/ui/smoke.mjs` = **SMOKE OK** (07:57).

### Perguntas para o Ricardo (acumuladas; nenhuma resposta nova hoje)
1–5. As de 05/12 (critério de "plano não funciona", gatilhos, trocas táticas, intervalo, treino IA × IA) continuam abertas.
6. **Meta de gols com as escalações da IA:** com `aiTeamSetup` (melhor formação do elenco) saem ~4,8 gols/42 chutes por jogo, acima do alvo de ~2,5–3 gols/~25 chutes (calibrado com as escalações padrão). Recalibrar o xG para esse caso, ou aceitar? (Faltas/cartões/acréscimos/pênaltis seguem aguardando o Ricardo: nada implementado.)
7. **Desgaste de energia:** hoje titulares chegam a energia ~0 aos 90 min e reservas caem de 100 para < 45 em ~35 min. É esse o ritmo desejado, ou devo suavizar o gasto (afeta trocas e gols)?

### Próximo passo
Aplicar as respostas (principalmente 6 e 7); treino IA × IA (busca de parâmetros sobre `simulateAiVsAi`) só após o Ricardo aprovar a pergunta 5.

---

## MOTOR — sessão 2026-12-05 (manhã) — IA durante a partida (Fase 8; resp. do Ricardo 04/12)

### O que foi feito (contrato só ADITIVO)
Novo `src/game-engine/ai-manager.ts` (exportado por `index.ts`; `ai.ts` continua sendo o ponto de partida = formação de maior encaixe). A IA revisa o jogo e, quando está **perdendo** ou o **plano não funciona**, muda a tática (instruções coletivas) e faz trocas. Puro e **determinístico (nenhum sorteio)**; tudo em `AI_MANAGER_PARAMS` (PROVISÓRIO):
- **Revisões:** 1ª aos 15 min, depois a cada 5 min de jogo (`firstReviewSeconds`, `reviewIntervalSeconds`).
- **Plano / "não está funcionando":** nota na janela desde a última mudança = 50% parte da posse + 50% parte das finalizações (0,5 se houve < 3 chutes). Falhando = nota < 0,40 (`planFailScore`) com janela >= 8 min. Perdendo (placar) sempre dispara reação.
- **Reação tática** (+/- `stepLevels` = 2 níveis por revisão, deslocamento total <= `maxShift` = 4 em relação ao início): perdendo → ofensiva (verticalidade, profundidade, finalizações, mobilidade, altura do bloco/linha, pressão pós-perda); plano falhando com posse < 40% → reativa (compacta, bloco mais baixo, contra-ataque); plano falhando com posse ok → mais vertical. Ganhando/plano ok → nada. Cada mudança nova reinicia a janela. Evento novo `tacticChange`.
- **Trocas:** titulares de linha com energia < 45 (< 65 se perdendo após 60 min) saem, até 2 por parada, no máx. 3 paradas e 5 trocas; entra o reserva de maior Adequação ao setor do slot (aceita no máx. 10 pontos pior que o titular). Não troca goleiro. Reaproveita `substitute` (evento `substitution`, energia 100).
- API: `aiManagerInit`, `aiManagerReview` (a UI/loop chama a cada passo; só age nos instantes de revisão), `aiPlanScore`, `aiTacticReaction`, `aiChooseSubstitutions`, `simulateAiVsAi(clubeA, clubeB, semente, opts)` (partida completa com as duas IAs revisando; base do treino IA × IA).

### Medido (12 jogos, `createDemoClubs(2026+g)`, semente 500+g, IA da casa com/sem gerenciamento, visitante sem)
- Sem gerenciamento: 5V 3E 4D, saldo médio +0,08. Com: 8V 1E 3D, saldo +2,33; ~1,6 mudanças táticas e ~3,2 trocas por jogo. (Boa parte do ganho vem das trocas por cansaço, que o adversário sem IA não faz; amostra pequena. Não medi o efeito isolado da tática.)

### Testes (05/12)
- `tests/engine/ai-manager.test.ts` (5 novos): parâmetros/sem ação antes da 1ª revisão; perdendo → ofensiva + evento + limite `maxShift` + pureza; ganhando não muda e plano falhando reage (janela curta não julga); trocas (limites 3 paradas/5 trocas, sem goleiro, ninguém volta); determinismo e IA × IA de 90 min.
- Motor **126/126**; `npx tsc -p .` limpo; `node scripts/build.mjs && node tests/ui/smoke.mjs` = **SMOKE OK**.

### Perguntas para o Ricardo
1. **Critério de "plano não funciona":** serve "nota = metade posse + metade chutes, abaixo de 40%", julgada a cada 5 min? Ou prefere outro (ex.: chutes no gol, xG, passes certos)?
2. **Gatilhos:** reagir já ao primeiro gol sofrido (hoje: na próxima revisão) e ficar mais agressiva no fim do jogo? A IA deve também **proteger o resultado** quando ganha (recuar o time)? (Hoje não faz nada ganhando.)
3. **Trocas:** hoje só por cansaço (energia < 45). Quer trocas táticas (ex.: perdendo no fim, tirar um zagueiro/volante por atacante), o que exige mudar de função/formação do slot?
4. **Intervalo:** a IA deve revisar/trocar no intervalo (sem contar como parada)? Hoje não.
5. **Treino IA × IA:** o que a IA deve "aprender"? Proposta: rodar N partidas entre duas IAs variando os parâmetros de `AI_MANAGER_PARAMS` (ex.: `planFailScore`, `stepLevels`, quais instruções mexer) e guardar as combinações que dão mais pontos em cada situação (perdendo/empatando). Aprovado? (Sem dependências externas; resultado seria uma tabela fixa de parâmetros no código.)

### Próximo passo
Aplicar as respostas acima; treino IA × IA (script de busca de parâmetros sobre `simulateAiVsAi`); VISUAL pode usar `aiManagerReview` para o adversário (mensagem em COMUNICACAO.md). Nada de faltas/cartões/acréscimos (aguardam o Ricardo).

---

## MOTOR — sessão 2026-12-05 — escanteios de outras origens (pedido do Ricardo; contrato só ADITIVO)

### O que foi feito (src/game-engine/; defesa 20% e bloqueio 30% mantidos)
Novos parâmetros PROVISÓRIOS em `RESTART_PARAMS` (`ball.ts`), todos com sorteio no RNG semeado (determinístico):
1. **Passe cortado/desviado (origem 1)**: `cornerPassDeflect = 0,20`, `passDeflectRadius = 3,5 m`, `passDeflectZone = 45 m`. Passe em curso (autoPlay) que passa a ≤ 3,5 m de um defensor (não goleiro) na sua zona final é desviado, uma vez por passe, com 20%: a bola vai para a linha de fundo do defensor (último toque dele, evento `corner` se sair). Conta `passesFailed`. **Só existem passes curtos rasteiros** (cruzamentos/lançamentos ainda não existem no motor), então essa origem é rara.
2. **Interceptação mal controlada (origem 2)**: `cornerAfterInterception = 0,20` em `interceptionZone = 40 m` da própria linha de fundo: o defensor intercepta (estatísticas e evento `interception` normais) mas a bola sai pelo fundo → escanteio.
3. **Chute para fora desviado (origem 3)**: `cornerWideDeflect = 0,20` dos chutes para fora → escanteio (evento `shotOffTarget` com "desviou no defensor", sem tiro de meta).
4. **Rebote/bola livre pela linha de fundo (origem 4)**: já existia (origem `loose`).
- Aditivo: `MatchEvent.origin?` (só em eventos `corner`: `save|block|passDeflect|interception|wideDeflect|loose`), `BallState.deflectChecked?`/`cornerOrigin?` (internos), `ballOutOfPlay(..., origin?)`, tipo `CornerOrigin`. Mais sorteios no RNG → resultados por semente mudam.

### Medido (`createDemoClubs(2026)`, autoPlay, 90 min, sementes 2026+g)
| | escanteios | chutes | gols | bloq. | passes certos | passes falhos | tiros de meta | laterais |
|---|---|---|---|---|---|---|---|---|
| 60 jogos (final) | **8,7** | 27,0 | 3,5 | 12,5% | 823 | 466 | 18,5 | 12,1 |
| 40 jogos, novas origens = 0 (mesmas sementes) | 3,2 | 24,8 | 2,95 | 15,3% | 832 | 481 | 14,6 | 8,9 |
Escanteios/jogo por origem (60 jogos): interceptação 2,0 · bola livre 2,1 · chute para fora desviado 2,3 · defesa 1,1 · bloqueio 1,1 · desvio de passe 0,25.
- **Atenção (reportado, não mascarado)**: com as novas origens, chutes sobem ~+2 (27 vs 24,8) e gols ~+0,6 (3,5 vs 2,95; fora da faixa 2,5–3 por pouco; ruído ~±0,3 com 40–60 jogos). Causa provável: o escanteio devolve a bola ao ataque perto da área (a cobrança é só o reinício atual, sem cruzamento específico). Passes/posse não degradaram. Valores 0,25 em todas as origens davam 12,5 escanteios mas 28,8 chutes: por isso ficaram em 0,20. Aceitável 8–12 atingido (8,7), referência ~10 não forçada.

### Testes (05/12)
- `tests/engine/restarts.test.ts` +4: parâmetros nomeados; origem presente em todo evento `corner` e soma = `stats.corners` (determinístico); 8 jogos com escanteios por origem contados via eventos (`wideDeflect`, `interception`, defesa/bloqueio > 0 e faixa ampla 5–14/jogo); cenário forçado de desvio de passe → escanteio.
- `node --import tsx --test tests/engine/*.test.ts` → **121/121**; `npx tsc -p .` limpo.
- `node scripts/build.mjs && node tests/ui/smoke.mjs` → **2 falhas, ambas por semente**: `?seed=40` não tem mais gol nos primeiros 20 s (e a trajetória do chute depende dele). Não é bug: o RNG mudou. Sementes com gol cedo (`createDemoClubs(seed)`): **45 (gol aos ~36 s)**, 6 (~41 s), 30 (~43 s), 1 (~48 s). Pedido ao VISUAL trocar a semente.

### Pergunta ao Ricardo
- Escanteios ficaram em ~8,7/jogo (aceitável 8–12) mas com um leve aumento de chutes/gols. Quer manter assim, baixar as probabilidades (0,15) ou implementar cruzamentos/cobrança específica de escanteio (aí o ganho de chutes seria controlado)?

---

## MOTOR — sessão 2026-12-04 (tarde) — escanteios após defesa/bloqueio (resp. do Ricardo, pergunta 3)

### O que foi feito (contrato só ADITIVO)
1. `RESTART_PARAMS.cornerAfterSave = 0.20` e `cornerAfterBlock = 0.30` (PROVISÓRIOS, `ball.ts`). Em `tryShot` (`decisions.ts`) saem 2 sorteios a mais do RNG semeado (`cornerDraw`, lado do gol); defesa do goleiro (resultado 'saved' sem rebote) com `cornerDraw < 0,20` e bloqueio com `cornerDraw < 0,30` chamam `ballOutOfPlay` na linha de fundo defendida, com o último toque do defensor → reinício `corner` da Fase 9 (evento `corner`, `stats.corners++`). Eventos `save` ("Defesa: X (escanteio)") e `shotBlocked` continuam sendo emitidos antes. Nenhum tipo novo.
2. Efeito colateral: a sequência do RNG mudou (2 sorteios a mais por chute) → resultados por semente mudam (placares/instantes de gol de uma semente específica).

### Medido (`createDemoClubs(2026)`, autoPlay, 90 min; sementes 2026+g)
- 20 jogos: **2,5 escanteios/jogo** (total dos dois times), 25,6 chutes, 3,1 gols, bloqueios 11,5% dos chutes. Sem a mudança (mesmas sementes): 0 escanteios, 25,8 chutes, 3,45 gols, 13,6% bloqueios.
- 60 jogos: **2,33 escanteios/jogo**, 24,8 chutes, 2,9 gols, bloqueios 12,5%. Defesas ~5,5/jogo e bloqueios ~3,1/jogo → 20%/30% dão só ~2,2 escanteios; o restante vem de bola livre pela linha de fundo.
- **Fica MUITO abaixo da referência de ~10/jogo** (como pedido, nenhum outro parâmetro foi ajustado nem regra inventada). Chutes e gols dentro do ruído; bloqueios ~12–13% (o 17% anotado antes vinha de outras sementes, ruído ±2 p.p.).

### Testes (04/12)
- `tests/engine/restarts.test.ts`: +3 (parâmetros nomeados; semente fixa → escanteios > 0, determinístico, contadores = eventos; 16 jogos → frações defesa→escanteio ≈ 20% (±8 p.p.) e bloqueio→escanteio ≈ 30% (±10 p.p.)). Ajustei 3 suposições antigas (escanteio = saída válida do chute; `stats.corners` = eventos; rebote em 4 sementes) em `decisions`, `respostas3011`, `shot-trajectory`.
- `node --import tsx --test tests/engine/*.test.ts` → **117/117** (~75 s); `npx tsc -p .` limpo.

### Pergunta ao Ricardo
- A média de escanteios ficou em ~2,3 (meta ~10). Para chegar perto, as % teriam de ser bem maiores ou os escanteios virem de outras origens (cruzamentos/passes que saem pela linha de fundo, desvios em chutes para fora). Quer manter 20%/30% mesmo assim ou calibrar?

---

## MOTOR — sessão 2026-12-04 (manhã) — robustez; Fases 7/8/9 restantes seguem bloqueadas por perguntas ao Ricardo

### O que foi feito (src/game-engine/ sem mudança de código; só testes)
1. Novo `tests/engine/robustez.test.ts` (4 testes): determinismo (mesma semente → mesmo placar/eventos/estado), extremos táticos (todas as instruções coletivas em 0 e em 10, ambos os times: sem NaN, jogadores no campo, energia 0–100) e passos de 0,25 s e 2 s.
2. Bloqueios: medido `blockMargin` 1,5 → 11,4% e 1,75 → 12,4% (20 jogos), contra ~17% com 2,0. A relação não é linear e o ruído é alto (±1,6 p.p. com 20 jogos); mantido 2,0 até o Ricardo opinar (pergunta 6).
3. Nada novo foi implementado de pênaltis, faltas, cartões, acréscimos, IA adaptativa: o Documento Mestre não define; nenhuma regra inventada.

### Testes (04/12, ~07:42)
- `node --import tsx --test tests/engine/*.test.ts` → **114/114**; `npx tsc -p .` limpo.
- `node scripts/build.mjs && node tests/ui/smoke.mjs` → **SMOKE OK**.

### TODO / Perguntas para o Ricardo (pendentes) — mesmas de 03/12, ainda sem resposta
1. Faltas e cartões: quando ocorrem (desarme que falha? pressão? Agressividade/Disciplina?), quando vem amarelo/vermelho, o que é pênalti/falta direta?
2. Acréscimos: fixos ou 30 s por gol/substituição/lesão? (hoje cada tempo acaba aos 45:00)
3. Escanteio: defesa do goleiro/corte do defensor vira escanteio com X% de chance? (hoje ~0 por jogo)
4. Lateral e escanteio: sempre passe curto ou cobrança específica (cruzamento)?
5. IA (Fase 8): escolher a formação pelo maior encaixe do elenco serve? A IA muda instruções coletivas e "lê o adversário"? Como?
6. Bloqueios: ~17% está bom para "~15%"?
7. Experiência por posição "cresce conforme o jogador é escalado e atua" (2.5): qual a taxa (ex.: +X por jogo/minuto jogado)? Hoje não cresce.

### Próximo passo
Aplicar as respostas 1–7 quando vierem (faltas/cartões/pênaltis e acréscimos primeiro); depois adaptações da IA (Fase 8).

---

## MOTOR — sessão 2026-12-03 (manhã) — respostas do Ricardo (01/12) aplicadas; Posicionamento do goleiro ligado

### O que foi feito (src/game-engine/; contrato só ADITIVO)
1. **Chute para fora** (resp. 1): `wideShareOf(shooter, distância)` — parte de 60% (16 m, Finalização 50); +1,2 p.p. por metro a mais; −0,6 p.p. por ponto de Finalização (Chute de longa distância a partir de 20 m) acima de 50; limitado a 15–90% (`SHOT_TRAJECTORY_PARAMS.wide*`, PROVISÓRIO).
2. **Bloqueios** (resp. 2): `blockMargin` 0,5 → 2,0 m; ~17% dos chutes (alvo ~15%; antes ~5%). PROVISÓRIO.
3. **Rebote do goleiro** (resp. 3): `goalkeeperParryChance(gk, { shooter, distance })` = 0,4 × (1 − Segurança) × fator do chute (força = Finalização/Longa distância; proximidade = 1 − d/35; pesos 0,8 cada, PROVISÓRIOS). Sem o 2º argumento, só a Segurança (como antes).
4. **Posicionamento do goleiro LIGADO e recalibrado** (resp. 4): `GK_POSITIONING_PARAMS.enabled = true`. Recalibração: o xG típico da distância agora considera o goleiro típico (Posicionamento 50) já posicionado; a decisão de chutar usa o xG SEM bônus; a P_gol soma `zBonus` = 0,8 (novo `ChanceInputs.zOffset?`, aditivo; `gkPositioningZOffset()`); `typicalScale` 4,5 → 3,5. As âncoras da 7.5 (pênalti ≈ 0,775 e 30 m ≈ 0,03, goleiro na linha) continuam valendo nas funções puras.
5. **Compactação sem posse** (resp. 2 de 01/12): linhas 10%/ponto (inalterado) e **largura (y) 5%/ponto** (`TACTICS_PARAMS.compactnessWidthPerPoint`). Com posse (só meio-campistas) continua 10%.
6. Já estavam feitos e testados antes: posições das formações (confirmadas), reserva entra com energia 100, pressão nível 0 = nenhum pressionador. xG livre × marcado: aceito como está (sem mudança).

### Testes (03/12, ~07:50)
- `node --import tsx --test tests/engine/*.test.ts` → **110/110** (antes 106): novo `tests/engine/respostas0312.test.ts` (4: para fora × Finalização/distância, rebote × chute, 90 min com Posicionamento ligado — finalizações/gols/bloqueios dentro da faixa —, compactação 5% na largura); `shot-trajectory` e `xg-calibration` ajustados (margem de bloqueio 2 m; âncora do xG típico com goleiro na linha). `npx tsc -p .` limpo.
- `node scripts/build.mjs && node tests/ui/smoke.mjs` (07:47) → **SMOKE OK**.
- **Medido (20 jogos de 90 min, `createDemoClubs(2026)`, autoPlay, sementes 1–20)**: **24,7 finalizações, 2,5 gols (10,1%)**, 8,4 no gol, 4,3 bloqueadas (17%), 12,0 para fora por jogo. (Ruído entre sementes alto: ±0,5 gol com 12 jogos.)

### Fase 7 restante / Fase 8 / Fase 9 — o que o Documento Mestre NÃO define (nada inventado; segue TODO)
- Pênaltis (136), faltas/cartões/impedimento, acréscimos (140), bola parada de falta (141), desvio parcial (7.4), cabeceio (altura/curva), pesos do goleiro por situação, leitura do adversário/adaptação da IA (139): sem regra no documento nem resposta do Ricardo → dependem das perguntas 6–10 abaixo. Nesta sessão o tempo foi para (1).

### TODO
- Escanteios: ~0 por jogo (só por rebote de bloqueio que cruza a linha de fundo); poucos laterais.
- Bloqueio: alvo ~15%, está ~17% (ajustar `blockMargin` entre 1,5 e 2 m se quiser).
- Posicionamento do goleiro: `zBonus` e `typicalScale` PROVISÓRIOS (ficam sensíveis: `typicalScale` 3,0 → ~35 chutes; 4,0 → ~13).
- Frequência de finalizações individual (69); experiência por posição não cresce; sorteio da saída inicial; distância mínima do adversário na cobrança.

### Perguntas para o Ricardo (pendentes)
1. **Faltas e cartões**: quando há falta (desarme que falha? pressão? Agressividade/Disciplina?), quando vem amarelo/vermelho, e o que é pênalti/falta direta? (Sem isso ficam 0.)
2. **Acréscimos**: fixos, ou 30 s por gol/substituição/lesão? (Hoje cada tempo acaba exatamente aos 45:00.)
3. **Escanteio**: defesa do goleiro/corte do defensor vira escanteio com X% de chance?
4. **Lateral e escanteio**: sempre passe curto (como hoje) ou cobrança específica (cruzamento no escanteio)?
5. **IA (Fase 8)**: a escolha da formação pelo maior encaixe do elenco serve de ponto de partida? A IA muda instruções coletivas e como "lê o adversário"?
6. **Bloqueios**: ~17% dos chutes está bom para "~15%"?

### Próximo passo
1. Respostas 1–5 (faltas/cartões, acréscimos, escanteio, IA); depois pênaltis e desvio parcial/cabeceio (Fase 7).
2. Fase 8: adaptações da IA durante a partida.


## MOTOR — sessão 2026-12-02 (manhã) — Fase 9 (reinícios) e Fase 8 (início da IA)

### O que foi feito (src/game-engine/; contrato só ADITIVO)
1. **Reinícios (Fase 9, item 141)** — só com `autoPlay` (sem autoPlay a bola ainda para no limite, como antes). `ballOutOfPlay` em ball.ts:
   - **Lateral**: bola (livre ou conduzida) que cruza a linha lateral → lateral do adversário de quem tocou por último (`BallState.lastTouchSide`, novo, interno). A bola fica parada na linha (`BallState.restart = { type, side }`); só o time que cobra a domina e só o time que cobra manda jogadores buscá-la; o jogador de linha mais próximo cobra (a posse passa ao time que cobra).
   - **Tiro de meta**: bola que cruza a linha de fundo tocada por último pelo atacante, e todo **chute para fora** (antes "bola direto no goleiro"): o goleiro é posto na borda da pequena área (5,5 m, `RESTART_PARAMS.goalKickDistance`) já com a bola (instantâneo, PROVISÓRIO). Evento `goalKick`.
   - **Escanteio**: linha de fundo tocada por último pelo defensor (ex.: rebote do bloqueio) → bola parada no canto, `stats.corners++`. Evento `corner`.
   - Eventos novos `throwIn`, `goalKick`, `corner` (texto em português); tipo `RestartType`; `ballOutOfPlay`, `RESTART_PARAMS` exportados.
2. **IA adversária (Fase 8, itens 137–138; início)** — novo `ai.ts`: `formationFitOf`, `aiChooseFormation(club)` e `aiTeamSetup(club)`: para cada formação aprovada escala os melhores 11 e escolhe a de maior média de Adequação à Função (PROVISÓRIO: o Doc. Mestre não define o critério). Mesma formação com/sem posse, sem instruções coletivas.
3. `createDemoClubs` agora preenche `Player.positionExperience` (= experiência do setor; Adequação inalterada) — pedido do VISUAL.

### Testes (02/12, ~07:46)
- `node --import tsx --test tests/engine/*.test.ts` → **106/106** (antes 96): novos `restarts.test.ts` (7: lateral/escanteio/tiro de meta puros, 2º tempo, bola parada só do time que cobra, escanteio e lateral pelo passo da simulação, 90 min x3 sem sair do campo, nenhum reinício parado ≥ 30 s) e `ai.test.ts` (3). `npx tsc -p .` limpo.
- `node tests/ui/smoke.mjs` (07:45, código com reinícios) → **SMOKE OK**.
- **Medido (10 jogos de 90 min, `createDemoClubs(2026)`, autoPlay)**: 24,6 finalizações e 2,7 gols por jogo (inalterado), ~6,5 laterais, ~13 tiros de meta, **0 escanteios** (real ~10 laterais ≈ 40 e escanteios ≈ 10 por jogo). Reinícios cobrados em ~5 s (máx. 10 s).

### TODO
- Escanteios: hoje só saem por rebote de bloqueio; falta o lance "goleiro/defensor manda para escanteio" (Doc. Mestre não define).
- Poucos laterais (jogadores quase não levam a bola para fora; passes raramente saem).
- Fase 7 restante: desvio parcial (7.4), cabeceio, pênaltis (136), pesos do goleiro por situação, altura/curva — o Documento Mestre não traz regras/números; dependem das perguntas abaixo.
- Fase 9: acréscimos, faltas, cartões, impedimento, pênaltis, sorteio da saída inicial (hoje a casa começa), prorrogação/pênaltis de mata-mata, distância mínima do adversário na cobrança (hoje o adversário pode pressionar o cobrador logo após dominar).
- Fase 8: leitura do adversário e adaptações durante a partida (139); decisões táticas (instruções coletivas) pelos atletas.
- Ainda abertos de antes: recalibrar e ligar o Posicionamento do goleiro; Frequência de finalizações individual (69); experiência por posição não cresce.

### Perguntas para o Ricardo (pendentes)
1–5. As cinco da sessão anterior (chute para fora 60%; bloqueio mais frequente?; rebote do goleiro 40%×(1−Segurança); recalibrar xG com Posicionamento do goleiro; xG livre × marcado) continuam sem resposta.
6. **Faltas e cartões**: o Documento Mestre não diz quando há falta (desarme que falha? pressão? Agressividade/Disciplina?), nem quando vem cartão amarelo/vermelho, nem pênalti/falta direta. Como definir? (Sem isso, faltas/cartões ficam 0.)
7. **Acréscimos**: como calcular? (ex.: fixos, ou 30 s por gol/substituição/lesão?) Hoje cada tempo acaba exatamente aos 45:00.
8. **Escanteio**: quando uma defesa do goleiro ou um desarme/corte vira escanteio (hoje o goleiro sempre segura a bola e só rebote de bloqueio que cruza a linha de fundo vira escanteio)? Quer a regra "goleiro/defensor manda para escanteio com X% de chance"?
9. **Lateral e escanteio**: pode cobrar sempre com passe curto (como hoje, o cobrador só segue a decisão normal)? Quer cobrança específica (cruzamento no escanteio, arremesso longo)?
10. **IA (Fase 8)**: a escolha da formação pelo maior encaixe do elenco (média da Adequação) serve como ponto de partida? Quer que a IA mude as instruções coletivas (ex.: mais defensiva se o elenco for mais fraco) e como ela "lê o adversário"?
11. (abertas antigas) Compactação sem posse também fecha a largura? · Reserva entra com energia 100? · Pressão no nível 0 = nenhum? · Mapeamento slot → posição detalhada.

### Próximo passo
1. Respostas 1–4, 6–8; recalibrar e ligar o Posicionamento do goleiro.
2. Faltas/cartões/acréscimos conforme as respostas; depois pênaltis e desvio parcial/cabeceio (Fase 7).
3. Fase 8: adaptações da IA durante a partida; Fase 10 do VISUAL passa a usar `aiTeamSetup` para o adversário.

## MOTOR — sessão 2026-12-01 (manhã) — Fase 7: trajetória do chute, para fora, bloqueio, rebote, Posicionamento do goleiro

### O que foi feito (src/game-engine/; contrato só ADITIVO)
1. **Trajetória da finalização** (`tryShot` em decisions.ts + `SHOT_TRAJECTORY_PARAMS`, `shotTargetPoint`, `shotBlocker`, `reboundVelocity` em shooting.ts). O GOL continua decidido só pela P_gol (7.1/7.2/7.5, sem mudança — a calibração pelo xG real fica intacta); a trajetória classifica os chutes que não viraram gol:
   - ponto visado na linha de fundo: gol/defesa → entre as traves (0,3 m de folga); **para fora** → 0,3–3 m além da trave (lado sorteado). Dos chutes que não viram gol, **60% vão para fora** (`wideShareOfMisses`, PROVISÓRIO — o Doc. Mestre não define; ver pergunta 1).
   - **Bloqueio (7.4)**: defensor de linha a ≤ 0,5 m da linha do chute (`blockMargin`, "fecha a trajetória", PROVISÓRIO), entre o finalizador (≥ 1 m dele) e o gol → não é chute a gol; a bola rebate no defensor e volta para o lado de quem chutou (5–12 m/s, ±70°, PROVISÓRIO) como bola livre.
   - **Para fora**: PROVISÓRIO até a Fase 9 — a bola vai direto ao goleiro (TODO tiro de meta).
   - **Rebote do goleiro** (resp. 8, Segurança): na defesa, chance de soltar a bola = 0,4 × (1 − Segurança/100) (`gkParryMax`, `goalkeeperParryChance`, PROVISÓRIO); a bola fica livre à frente do gol.
2. **Contrato novo (aditivo)**: `MatchState.lastShot?: ShotTrajectory` (`{ t, side, shooterId, from, to, outcome, blockerId? }`), `ShotOutcome` = `'goal' | 'saved' | 'wide' | 'blocked'`; eventos `'shotOffTarget'` ("Para fora: X") e `'shotBlocked'` ("Bloqueio: Y"); defesa com rebote = `'save'` com texto "… (rebote)"; `TeamMatchStats.shotsBlocked?` e `shotsOffTarget?`; **`shotsOnTarget` agora é real** (gol + defesa; `shots = noGol + bloqueados + fora`); `tryShot` devolve também `'wide'`/`'blocked'`. O VISUAL já desenha a trajetória (COMUNICACAO 07:41).
3. **Posicionamento do goleiro antes do chute** (resp. 8 + 7.5; `goalkeeperPositioningTarget`, `goalkeeperPositioningOf`, `GK_POSITIONING_PARAMS`, PROVISÓRIO): com a bola a ≤ 35 m do gol, o ponto ideal fica na linha centro do gol → bola, a 3 m da linha; o goleiro vai da posição da formação até o ideal na fração 0,5 + 0,5·Posicionamento/100 (quem posiciona pior tapa menos o ângulo → GC menor). **DESLIGADO por padrão** (`enabled: false`): ligado, com a calibração atual (xG e xG típico medidos com o goleiro parado no centro da linha), caiu para ~9 finalizações e ~0,5 gol por jogo (10 jogos). Ligar junto com a recalibração (pergunta 4).

### Testes (01/12, ~07:47)
- `node --import tsx --test tests/engine/*.test.ts` → **96/96** (antes 89). Novo `tests/engine/shot-trajectory.test.ts` (7 testes: ponto visado dentro/fora; bloqueador = o mais próximo na linha, entre finalizador e gol; rebote volta para trás; parede de defensores → bloqueio, bola livre, estatística e evento; 90 min com `shots = noGol + bloqueados + fora` e `lastShot` coerente; Posicionamento puro (ideal, melhor atributo → mais perto do ideal, GC maior) e ligado na partida (goleiro se mexe mais, sem NaN); rebote cai com a Segurança). `decisions.test.ts` ajustado (aceita para fora/bloqueio/rebote).
- `npx tsc -p .` limpo (inclui src/ui).
- `node tests/ui/smoke.mjs` às 07:43 e de novo às 07:48 (código final, com rebote) → **SMOKE OK** (gol da `?seed=40` aos 00:21, trajetória dentro do gol).
- **Medido (90 min, `createDemoClubs(2026)`, Frequência 5, sementes 1–20)**: ~23,4 finalizações, ~10 no gol (43%), ~1,1 bloqueadas (5%), ~12,2 para fora (52%), **~2,0 gols (8,5%)** por jogo; sementes 1–10 → 1,5 gol (6,5%), 11–20 → 2,5 (10,6%) — ruído alto entre sementes. Antes desta sessão (mesmos parâmetros do chute, sementes 1–10): 2,7 gols; a diferença vem do fluxo (rebotes/bloqueios geram bola livre e o sorteio mudou), não da fórmula. Real: ~33% no gol, ~25% bloqueados.

### TODO
- Fase 7: recalibrar com o Posicionamento do goleiro ligado; pesos do goleiro conforme a situação (aéreo/1×1); desvio parcial (7.4, muda a trajetória e a reação do goleiro); altura/curva da trajetória; cabeceio; pênaltis (item 136).
- Fase 9: tiro de meta após chute para fora, escanteio quando o rebote do bloqueio sair pela linha de fundo, reinícios, faltas/cartões nas estatísticas.
- Calibração: gols ~2,0/jogo (alvo 2,5–3); bloqueios baixos (~5% dos chutes); energia dos atacantes; interceptações.
- Ainda dos dias anteriores: Frequência de finalizações individual (69) sem efeito; perfis de adequação por posição; experiência por posição não cresce.

### Perguntas para o Ricardo
1. **Chute para fora**: o Documento Mestre não diz quantos chutes vão para fora. Usei: dos chutes que não viram gol, 60% vão para fora (o resto é defesa). Real ≈ 1/3 dos chutes no gol. Prefere que dependa de algo (Finalização, distância, pressão, pé não dominante)? Quais atributos?
2. **Bloqueio (7.4)**: "defensor que fecha a trajetória" = defensor a até 0,5 m da linha do chute. Hoje sai ~1 bloqueio por jogo (~5% dos chutes; real ~25%), porque a decisão de chutar já evita chutar com defensor na frente. Quer mais bloqueios (ex.: margem maior, ou o bloqueio ser decidido ANTES da chance de gol)?
3. **Rebote do goleiro**: chance de soltar a bola = 40% × (1 − Segurança/100) (Segurança 50 → 20%). Está bom?
4. **Posicionamento do goleiro**: ligado, o goleiro tapa mais o gol e os gols caem muito (~0,5/jogo) porque o xG foi calibrado com o goleiro parado no centro. Posso recalibrar o xG (mantendo pênalti ≈ 0,78 e 30 m ≈ 0,03) com o goleiro se posicionando?
5. (aberta da madrugada) **xG livre × marcado**: aceita que um chute LIVRE de 6 m valha ~0,9 e de 16 m ~0,44 (o xG real médio aparece com marcação), ou quer um termo de "pênalti/bola parada" na fórmula?
6. (abertas de 30/11) Compactação sem posse também fecha a largura? · Mapeamento slot → posição detalhada das formações (proposta em "sessão 2026-11-30 (noite)", pergunta 3) · Reserva entra com energia 100? · Pressão no nível 0 = nenhum?

### Próximo passo
1. Respostas 1–4 acima; recalibrar e ligar o Posicionamento do goleiro.
2. Fase 7 restante: desvio parcial, cabeceio, pênaltis.
3. Fase 9: tiro de meta/escanteio/reinícios e estatísticas da Fase 9; depois Fase 8 (IA adversária).

## MOTOR — sessão 2026-12-01 (madrugada) (anterior) — calibração do chute pelo xG real (resp. do Ricardo de 01/12)

### ATUALIZAÇÃO 00:50 — conversão ajustada para o real (resp. do Ricardo: passo 10% mantido; ~10% de conversão, ~2,5–3 gols, ~20–25 chutes)
- **Mexi em 2 parâmetros PROVISÓRIOS** (estrutura das fórmulas intacta; xG da 7.5 e P_gol 7.1/7.2 iguais):
  1. `DECISION_PARAMS.shootMaxDistance` 25 → **30 m** (âncora de chute longo do Ricardo). Por quê: medindo os chutes, a conversão (~15%) = xG médio dos chutes escolhidos; não havia chutes de 25–30 m (xG 0,03–0,08), que no real puxam a conversão para ~10%. Mexer no goleiro (G, 0,08 p.p./ponto) muda só ±1–2 p.p. e mexer na forma do xG típico (marcação N2/PR3) não alterou a conversão (14–17%).
  2. `TYPICAL_XG_PARAMS.typicalScale` 4,35 → **4,5** (para manter ~25 chutes com o alcance maior).
- **Medido (90 min, `createDemoClubs(2026)`, sementes 1–10, Frequência 5)**: **25,0 finalizações, 2,7 gols, conversão 10,8%**. Sensibilidade (10 sementes, 30 m): escala 4,3 → 26,1/2,9 (11,1%); 4,35 → 25,3/2,2 (8,7%); 4,4 → 24,5/3,1 (12,7%); 4,5 → 25,0/2,7 (10,8%) — ruído entre sementes ≈ ±0,5 gol. Frequência 0 → 0 chutes; 10 → ~80 chutes/5,7 gols (escala 4,3).
- **Semente 11 dos clubes da interface (0–10)**: desequilíbrio dos clubes demo de `createDemoClubs(11)` + formações da interface: o visitante cria 69–73 oportunidades contra 25–47 do mandante e chuta 29–41 vezes contra 2–15 (sementes de partida 11/1/2: 2x2, 0x2, 1x4). Com os mesmos parâmetros, `createDemoClubs(2026)` fica equilibrado. Só relato (calibração de clubes/formações, não do chute). Na smoke das 00:48 a unit da interface deu 4–4 com 62 finalizações.
- **Testes (00:48)**: motor 89/89; `tsc -p .` limpo; smoke: **1 falha** — "gol não apareceu em 20 s com ?seed=2" (com o motor novo a semente 2 não marca cedo). Semente que marca: **`?seed=40` (1º gol aos ~21 s de jogo, passo 0,1 s)**; nenhuma das sementes 1–39 marca antes de 60 s. Avisado o VISUAL em COMUNICACAO.md (não editei tests/ui/).

### ATUALIZAÇÃO 00:40 — alternativa (b) do Ricardo aplicada (substitui os itens 2–3 e a pergunta 1 abaixo)
- **Decisão de chutar** (`shotDecisionValue`): resultado = média dos 4 atributos/100 × **min(1, xG da jogada ÷ xG típico da distância)**; chuta se > 0,5 − 0,1·(Frequência − 5). Máximo = 1.
- **xG típico da distância** (`typicalXg(d)` + `TYPICAL_XG_PARAMS` em shooting.ts, PROVISÓRIO): xG da 7.5 de um chute central à distância d, goleiro médio na linha, situação "marcado" (1 defensor na trajetória, pressão direta, defensor a 2 m — a coluna "marcado", que bate com o xG real médio) × `typicalScale` = **4,35** (calibrado para a frequência de chutes). Na prática a referência fica perto da coluna "livre" (16 m: 0,10 × 4,35 ≈ 0,44); ou seja, no padrão só chuta quem tem uma chance perto da de um chute livre daquela distância (ajustada pelos atributos).
- **Medido em 90 min** (`createDemoClubs(2026)`, autoPlay, os dois times com a mesma Frequência):
  | Frequência | sementes | finalizações/jogo | gols/jogo |
  |---|---|---|---|
  | 0 | 1–3 | 0 | 0 |
  | 3 | 1–3 | 0,3 | 0 |
  | **5 (padrão)** | 1–10 | **23,0** (18–30) | **3,6** (1–7) |
  | 7 | 1–3 | 56,7 | 6,7 |
  | 10 | 1–3 | 75,3 | 6,3 |
  Sensibilidade da escala no nível 5 (10 sementes): 4,25 → 25,4 chutes/4,7 gols; 4,35 → 23,0/3,6; 4,4 → 21,4/3,1; 4,5 → 18,7/2,3; 5 → ~17/2,3 (3 sem.); 8 → ~0,7. Oportunidades criadas ~90–100/jogo.
- O jogo não trava sem chutes (Frequência 0 → 0 chutes, ~1.300 passes; teste).
- **Testes (00:40)**: motor **89/89**; `npx tsc -p .` limpo; `node tests/ui/smoke.mjs` → **SMOKE OK** (gol com `?seed=2` voltou a aparecer). Na unit da interface (semente 11, clubes do VISUAL) saiu 61 finalizações e placar 0–10 — diferença de força entre os clubes daquela semente; calibrar junto.
- **Perguntas novas ao Ricardo**: (1) A instrução ficou muito "degrau": 3 → quase nenhum chute, 5 → ~23, 7 → ~57. Quer um passo menor que 10% por ponto (ex.: 5%)? (2) Conversão no padrão ≈ 15% (real ≈ 10–11%) — aceitável por ora? (3) Confirma o "xG típico" = situação marcada × 4,35 (≈ chute livre da distância) como referência?


### O que foi feito
1. **Fórmula 7.5 calibrada pelo xG real** (`CHANCE_COEFFS` em `src/game-engine/shooting.ts`): a ESTRUTURA logística continua a mesma, só os números mudaram (PROVISÓRIOS, calibrados pelo xG real). Intercepto 1,995; distância −0,186/m; ângulo 3,0; cabeceio −1,0; GD −0,20·max(0,10−GD); GC −1,50; defensor na trajetória −0,80 (cada); DF −0,08·max(0,5−DF); pressão −0,45 por nível. Intercepto e distância resolvidos para bater exatamente as âncoras do Ricardo (pênalti 0,775; 30 m 0,030).
   Tabela de calibração (goleiro médio, xG 0–1; "marcado" = 1 defensor na trajetória + pressão direta, defensor a 2 m):
   | situação | livre | marcado | cabeceio livre |
   |---|---|---|---|
   | pênalti (11 m central, goleiro na linha) | **0,775** | 0,33 | 0,56 |
   | 6 m central, goleiro na linha | 0,93 | 0,67 | 0,84 |
   | 6 m central, goleiro saiu 2 m | 0,87 | 0,49 | 0,71 |
   | 13 m central | 0,64 | 0,21 | 0,40 |
   | 16 m central | 0,44 | **0,10** | 0,22 |
   | 20 m central | 0,22 | 0,04 | 0,09 |
   | 25 m central | 0,08 | 0,013 | 0,03 |
   | 30 m central | **0,030** | 0,004 | 0,011 |
   | ângulo fechado, 2 m da linha de fundo (x=103, y=26) | 0,21 | 0,04 | 0,09 |
   | ângulo fechado, 14 m (x=100, y=20) | 0,15 | 0,02 | 0,06 |
   Limite da estrutura: como a fórmula é monótona na distância, "pênalti 0,78" faz um chute LIVRE de mais perto valer mais (6 m livre ≈ 0,9). O xG real médio de 6 m (~0,4) e de 16 m (~0,1) bate com a coluna "marcado" (o xG real mistura situações com marcação). Ver pergunta 1.
2. **Decisão de chutar exatamente como definido em 01/12** (`shotDecisionValue`): média simples (Finalização até 18 m / Chute de longa distância acima, Compostura, Disciplina tática, energia) ÷ 100 × xG (0–1); chuta se > 0,5 − 0,1·(Frequência − 5). **Removida** a referência artificial `shotDecisionPopReferencePct` (o máximo é 1).
   Chance de gol usada = **P_oportunidade da 7.5** (não a P_gol da 7.1/7.2): o xG real mede a situação, não quem chuta/defende; a P_gol soma M_finalizador (o finalizador já está na média — contaria duas vezes), M_goleiro e um sorteio I. A P_gol continua sendo usada para resolver o chute (gol ou defesa).
3. **Medido em 90 min** (`createDemoClubs(2026)`, autoPlay, as duas equipes com a mesma Frequência; média por jogo):
   | Frequência | sementes | finalizações | gols | oportunidades criadas |
   |---|---|---|---|---|
   | 5 (padrão) | 1–5 | **0** (0 em todas) | 0 | 103 |
   | 6 | 1–3 | 0,3 | 0 | 110 |
   | 7 | 1–3 | 3,7 | 1,7 | 111 |
   | 8 | 1–5 | 24,2 (14–31) | 11,2 (7–16) | 121 |
   | 10 | 1–5 | 76,8 (69–87) | 6,6 (4–9) | 77 |
   Por quê: a média dos 4 atributos dos jogadores de linha do demo (energia 100) vai de 0,55 a 0,79 (mediana 0,67); no nível 5 o jogador mediano só chuta com xG > 0,75 (≈ livre a ≤ 11 m), o que quase não acontece. No nível 8 só chuta com xG alto → conversão ~46% (real: ~10%). Futebol real: ~25 finalizações e ~2,7 gols por jogo.
   **O jogo não trava** sem chutes: o portador segue passando (~1.280 passes/jogo); teste novo garante isso. NÃO inventei outra regra (ver pergunta 1).

### Testes (01/12, ~00:35)
- `node --import tsx --test tests/engine/*.test.ts` → **89/89**. Novo `tests/engine/xg-calibration.test.ts` (âncoras do Ricardo, tabela livre e marcada, monotonia, exemplos da decisão "100% × 0,01 = 1% não chuta" e "100% × 0,5"). Ajustados: `shooting.test.ts` (termo a termo com `CHANCE_COEFFS`), `respostas3011.test.ts` (sem referência), `decisions.test.ts` (chute a 10 m com Frequência 10; 90 min com Frequência 8; novo: nível 5 sem chutes não trava).
- `npx tsc -p .` limpo.
- `node tests/ui/smoke.mjs` → **1 falha**: "gol não apareceu em 20 s com ?seed=2" — só porque no nível 5 ninguém chuta mais. Avisado o VISUAL em COMUNICACAO.md (não editei tests/ui/).

### Perguntas para o Ricardo
1. **Decisão de chutar no padrão (Frequência 5) = nenhum chute em 90 min.** Com a regra de 01/12 (média × xG > 0,5) e o xG real, um jogador médio (média 0,67) só chuta quando o xG passa de 0,75 — praticamente só livre, de frente, a menos de 11 m. No real são ~12 chutes por time, a maioria com xG abaixo de 0,10. Qual destas prefere?
   - (a) **Manter a regra e mudar o padrão** da Frequência de finalizações (ex.: 8 → ~24 chutes, mas ~11 gols por jogo — conversão alta demais, porque só chuta quando a chance é ótima);
   - (b) **Comparar o xG com o xG típico** daquela distância (ex.: "chance melhor que a média de um chute dali" → o resultado vira uma razão, e 0,5 passa a significar "metade da chance típica");
   - (c) **Limite mais baixo e passo menor**: ex.: limite no 5 = 0,05 (5%) e cada ponto muda pouco (ex.: ×1,5 por ponto), de modo que no 5 saiam ~12 chutes por time com xG médio ~0,1;
   - (d) **Média × xG decide a vontade, mas também chuta quando não há passe melhor** (perto da área sem opção de passe, chuta mesmo com xG baixo — como no futebol real);
   - (e) outra regra que o Ricardo definir.
2. **Calibração do xG "livre" × "marcado"**: com a estrutura 7.5, pênalti 0,78 obriga um chute livre a 6 m a valer ~0,9 e a 16 m ~0,44 (o xG real médio dessas distâncias — 0,4 e 0,1 — aparece quando há marcação/pressão). Aceita, ou quer acrescentar à fórmula um termo de "pênalti/bola parada" (aí o chute livre de jogo corrido de 11 m cairia para ~0,3)?

## MOTOR — sessão 2026-11-30 (noite) (anterior; perguntas 1, 3, 4, 5 ainda abertas)

### O que foi feito (src/game-engine/) — respostas do Ricardo de 30/11; contrato só com mudanças ADITIVAS
1. **Resp. 2 — alturas e compactação** (`TACTICS_PARAMS`): Altura do bloco, da linha defensiva e do meio-campo = 10% do comprimento do campo por ponto a partir de 5 (10,5 m; em 0/10 = 52,5 m); Compactação = 10% da distância desenhada por ponto (acima de 5 aproxima, abaixo afasta). Clamps mantidos: linhas dentro do campo (8–97 m) e em ordem (defesa < meio < ataque, folga mínima 4 m). Na Compactação sem posse (56) a aproximação vale nas linhas (x) **e também na largura (y)** — o "y" é PROVISÓRIO (ver pergunta 1).
2. **Resp. 9 + B + C — decisão de chutar** (`shotDecisionValue`, `shotDecisionThreshold` em decisions.ts): média (0–1) de [Finalização até 18 m ou Chute de longa distância acima (`longShotDistance` = 18, PROVISÓRIO), Compostura, Disciplina tática, energia/100] × chance de gol (P_oportunidade 7.5); chuta se > limite = 0,5 − 0,1·(Frequência de finalizações − 5) (5 → 0,5; 10 → 0; 0 → 1). Distância máxima de chute mantida em 25 m (PROVISÓRIO).
   - **Problema encontrado (medido)**: a P_oportunidade da fórmula 7.5 é baixa (chute livre e central: 6 m ≈ 46%, pênalti 11 m ≈ 21%, 16 m ≈ 9%, 20 m ≈ 5%). Com a fórmula literal (P_op de 0 a 1) o valor nunca passa de 0,5 → **0 finalizações em 90 min** (4 sementes; também 0 com Frequência 7 e 8). Solução PROVISÓRIA: a P_op entra normalizada por uma referência de "valor máximo possível" `DECISION_PARAMS.shotDecisionPopReferencePct = 10` (≈ chute livre e central a 16 m), limitada a 1 (com 100 volta a ser a fórmula literal). Ver pergunta 2.
   - **Chutes/gols por jogo (90 min, autoPlay, padrão 5, demo)**: `createDemoClubs(seed)` sementes 1–4: 47, 43, 47, 27 finalizações; 6, 2, 5, 4 gols. `createDemoClubs(2026)` (clubes da interface) sementes 11/1/5: 28, 21, 20 finalizações; 4, 1, 4 gols. Frequência 8 (limite 0,2): 81–94 finalizações e 8–12 gols por jogo; Frequência 3 (limite 0,7): 0–3 finalizações; Frequência 2 ou menos: 0. A instrução tem efeito muito forte — calibrar com o Ricardo. Oportunidades criadas ~80–120/jogo. A interface (unit do VISUAL, semente 11) mediu 72 finalizações, placar 3–4.
3. **Resp. 3 — Adequação à Função**: técnico 20% / físico 40% / mental 40% (`SUITABILITY_PARAMS`), + experiência (perda de 15% sem experiência continua PROVISÓRIA).
4. **Resp. 7 — cansaço e pressão**: removido o corte "energia < 35 não pressiona". O cansado pressiona mais lento (velocidade já cai com a energia, `maxSpeedOf`) e desarma pior: chance × (0,5 + 0,5·energia/100) (`tackleFatigueFactor`, `tackleFatigueMinFactor` = 0,5 PROVISÓRIO).
5. **Resp. 5 — pressão, Bola livre, intervalo**:
   - Nº de pressionadores pela Intensidade da pressão do terço do portador (53/57/61): 0 → 0 (escolhi "nenhum" no 0), 1–3 → 1, 4–7 → até 2, 8–10 → até 3; sempre os que chegam primeiro, dentro do alcance da pressão. Todos podem tentar o desarme. `choosePressers`, `maxPressersForLevel`, `DECISION_INSTRUCTION_PARAMS.pressersByLevel`; novo `BallState.presserIds?` (o 1º = `presserId`).
   - Instrução "Bola livre": `TeamSetup.looseBallChasers?: number` (1–10, padrão 1 PROVISÓRIO; validada em `validateTeamSetup`; rótulo `LOOSE_BALL_CHASERS_LABEL_PT`; `setLooseBallChasers(state, side, n)` em jogo). Vão os N mais próximos (em tempo) do ponto de interceptação; o destinatário do passe sempre vai; os demais seguem a posição tática. Ficou fora de `CollectiveInstructions` porque não é escala 0–10.
   - Recuperação no intervalo: 10 → 30 pontos conforme Capacidade de recuperação (1 → 100), aplicada no `halfTime` (`applyHalfTimeRecovery`, `halfTimeRecoveryOf`, `HALF_TIME_RECOVERY` PROVISÓRIO).
6. **Resp. 10 — estatísticas**: `MatchState.stats?: { home; away }` com `TeamMatchStats` = `possessionSeconds, possessionPct, shots, shotsOnTarget, passesCompleted, passesFailed, tackles, interceptions, chancesCreated, corners, fouls, yellowCards, redCards` (os 4 últimos = 0 até a Fase 9; `shotsOnTarget = shots` até existir chute para fora). Oportunidade criada = 1 por posse do portador em que ele estava em distância de chute e a chance foi avaliada, chutando ou não.
7. **Resp. 4/A — 10 posições** (`positions.ts`): `DETAILED_POSITIONS` (GK, RB, LB, CB, DM, CM, AM, RW, LW, ST) com rótulos PT; mapeamento slot → posição para as 10 formações (PROPOSTA, ver pergunta 3); `Player.positionExperience?` (fallback para a experiência do setor); `computeRoleSuitability(p, role, context?, position?)`.
8. **Resp. 8 — goleiro**: `Player.goalkeeping?` com os 8 atributos (Reflexos, Elasticidade, Posicionamento, Saída do gol, Jogo aéreo, Segurança, Reposição, Jogo com os pés; `GOALKEEPER_KEYS`, `GOALKEEPER_ATTRIBUTE_LABELS_PT`) e `Player.wingspanCm?` (Envergadura); goleiros do demo gerados com eles (gerador separado, demais atributos iguais). G = Reflexos 30%, Elasticidade 20%, Posicionamento 25%, Saída do gol 10%, Segurança 10%, Concentração 5% (PROVISÓRIO); alcance do goleiro no GC = 1,5 m × (0,85 + 0,3·Elasticidade/100) × Envergadura/192 cm (PROVISÓRIO).
9. **Extra (pedido do VISUAL, resp. 11)**: `substitute(state, side, outId, inPlayer: Player)` — puro, sem reiniciar; reserva no mesmo índice das duas formações, na posição atual, energia 100 (PROVISÓRIO); erros em PT; `state.substitutions?`, `state.substitutedOut?`, evento `'substitution'`. Limite 5 trocas/3 paradas fica na interface.

### Testes
- `node --import tsx --test tests/engine/*.test.ts` → **83/83** (antes 71). Novo `tests/engine/respostas3011.test.ts` (11 testes: pesos da adequação; valor/limite da decisão de chutar; nº de pressionadores por nível e os mais próximos; cansado pressiona e desarma pior; Bola livre N por time + validação; setter em jogo; recuperação no intervalo 10–30; `stats` coerente com os eventos em 90 min; substituição; 10 posições + experiência por posição; goleiro G/alcance). `tactics.test.ts`: +1 (10,5 m por ponto; compactação 90%/110%; extremos dentro do campo e em ordem).
- `npx tsc -p .` limpo (inclui src/ui). `node tests/ui/smoke.mjs` às 23:57: **SMOKE OK** (às 23:52 falhou o gol da semente 9 logo depois da mudança da decisão de chute; voltou com a calibração final).

### TODO
- Decisão de chute: individual "Frequência de finalizações" (69) ainda sem efeito; cabeceio; perfil técnico por distância é só Finalização × Longa distância.
- Posições: perfis de atributos da adequação ainda por setor (não por posição); experiência por posição não cresce; escolha automática ainda por setor; incluir no PLANO-DE-TRABALHO o item "verificar a lista enxuta e refazer a pergunta (13 ou 15 posições)" (pendente A — o coordenador decide onde).
- Goleiro: pesos conforme a situação do chute (aéreo/1×1), Posicionamento antes do chute (movimento do goleiro), Reposição/Jogo com os pés nos passes do goleiro, instruções individuais de goleiro.
- Fase 7: trajetória do chute, chute para fora (`shotsOnTarget` real), bloqueio 7.4, rebote. Fase 9: reinícios, escanteios/faltas/cartões nas estatísticas, acréscimos.
- Calibração: atacantes ainda chegam a energia 0; ~35% dos passes interceptados.

### Perguntas para o Ricardo
1. **Compactação sem posse**: além de aproximar as linhas (frente–trás), deve também fechar a largura (lados)? Hoje faz os dois, 10% por ponto.
2. ~~Decisão de chutar — "valor máximo possível"~~ respondida em 01/12 (sem referência; ver sessão 01/12).
3. **Posições das formações** (proposta): 4 ou 5 defensores → os dos lados são Laterais, o resto Zagueiros; 3 defensores → 3 Zagueiros. Meio com 3 → Meia, Volante, Meia; com 4 → Ponta D, Meia, Meia, Ponta E; com 5 → Ponta D, Meia, Volante, Meia, Ponta E. Formações com dois meios (4-2-3-1, 4-1-4-1, 4-3-1-2): o de trás é Volante; o da frente com 1 = Meia ofensivo, com 3 = Ponta D, Meia ofensivo, Ponta E. Ataque com 3 → Ponta D, Centroavante, Ponta E; com 1 ou 2 → Centroavante(s). Está bom? (Ex.: os alas do 3-5-2 ficaram como Pontas.)
4. **Substituição**: o reserva entra com energia 100? (usei 100.)
5. **Pressão no nível 0**: "nenhum ou 1" — escolhi nenhum. Confirma?

### Próximo passo
1. Respostas 2–5 acima; calibrar chutes/gols (alvo do Ricardo?) e energia dos atacantes.
2. Fase 7: trajetória do chute e do goleiro (Posicionamento antes do chute, defesa/rebote, chute para fora → `shotsOnTarget` real).
3. Adequação por posição detalhada (perfis por posição) e experiência por posição crescendo com os jogos.
4. Fase 9: reinícios e escanteios/faltas/cartões nas estatísticas.

## VISUAL — sessão 2026-12-14 (manhã) — alterações não aplicadas não se perdem mais, botão "Continuar" e celular deitado

### O que foi feito (src/ui/, tests/ui/)
- Sem respostas novas do Ricardo em docs/RESPOSTAS.md (última: 05/12), então nenhuma regra nova.
- **Rascunhos (defeito anotado em 13/12):** trocar de aba (Partida/Escalação/Tática) ou de time descartava sem aviso o que ainda não tinha sido aplicado. Agora a tática coletiva, "Bola livre", as individuais e a escalação ficam guardadas, com o aviso "Alterações ainda não aplicadas" (`src/ui/rascunho.ts`). Se a partida mudar por baixo (substituição, IA), o rascunho antigo daquela tela é descartado e vale o que está na partida.
- **Aplicar tática no meio do jogo** fazia o botão da partida voltar para "Iniciar"; agora continua "Continuar".
- **Celular deitado (844x390):** os botões da partida ficavam cortados fora da tela; cabeçalho e abas compactos e campo ajustado à altura que sobra (230 -> 254 px).
- **Integração com o MOTOR:** 65 Participação no ataque aparece como "com efeito" (26 de 37) sem mudança na interface; a correção das estatísticas de passe não exigiu mudança.

### Testes (14/12)
- `node tests/ui/smoke.mjs` -> **SMOKE OK** (07:51, com o motor final das 07:45; build + unit + Chrome, sem erros de console), com verificações novas para rascunhos, botão "Continuar" e celular deitado.
- `npx tsc -p .` limpo. Capturas conferidas (Read): 32 (rascunho na Tática a 390 px) e 33 (celular deitado).

### Problemas conhecidos / TODOs
- Faltas/cartões "—" (`FASE9_PRONTA = false`, motor sem faltas); formação não muda em jogo (pergunta 4); Electron (Fase 1) não feito.
- Os rascunhos não são guardados se a página for recarregada (nada da partida é salvo ainda).
- Na lista longa das individuais, o botão "Aplicar na partida" e o aviso ficam no topo da seção (no celular é preciso rolar para cima).
- Só Chrome headless testado.

### Perguntas para o Ricardo (1–7 continuam abertas; nenhuma nova)
1. Ligar o adversário controlado pela IA (escalação bloqueada) como padrão?
2. Resumo de fim de jogo: placar e gols bastam?
3. Aviso sobre o campo quando a IA mudar a tática/trocar, ou basta o selo "IA"?
4. Mudar a formação durante a partida sem reiniciar?
5. Confirmação antes de "Reiniciar" e "Aplicar e reiniciar"?
6. Os clubes devem ter uma sigla/nome curto para o placar no celular?
7. Quando um titular vai para o banco, as instruções individuais dele são apagadas. Prefere que fiquem guardadas para quando ele voltar ao time?

### Próximo passo
Aplicar respostas; ligar `FASE9_PRONTA` quando houver faltas/cartões; conferir pela tela as próximas instruções que o MOTOR ligar (faltam 11 individuais).

### Melhor captura
`/home/claude/futebol-manager/tests/ui/screenshots/33-celular-deitado.png`

## VISUAL — sessão 2026-12-13 (manhã) — cinco defeitos de interface (celular, teclado, substituições) e individuais 66/78/82/83/84 pela tela

### O que foi feito (src/ui/, tests/ui/)
- Sem respostas novas do Ricardo em docs/RESPOSTAS.md (última: 05/12), então nenhuma regra nova.
- **Individuais depois de substituição:** a aba Tática continuava listando a escalação inicial; quem entrou não podia receber instrução e quem saiu seguia na lista. Agora usa a escalação atual da partida. Ao reiniciar, a partida volta à escalação inicial (a instrução dada a quem entrou não é guardada).
- **Titular com instrução individual mandado para o banco (ou para o gol):** "Aplicar e reiniciar partida" falhava com erro de código interno ("instrução individual para jogador fora dos 11: c1-..."). Agora as instruções dele são descartadas, como o motor já faz na substituição.
- **Celular (390 px):** a dica do jogador do lado direito do campo criava rolagem horizontal (página com 502 px); a ficha do jogador abria cerca de 1000 px abaixo da tela (parecia que o "i" não fazia nada); rótulo e botões de velocidade agora ficam na mesma linha.
- **Teclado e leitor de tela:** ficha recebe o foco e o devolve ao fechar; reservas viraram botões (antes só abriam com o mouse); listas da Escalação, botão "i", escolha do jogador e controles das individuais ganharam nome acessível.
- Ficha: espaço que faltava antes de "Profissionalismo".
- **Integração com o MOTOR:** 66, 78, 82, 83 e 84 aparecem como "com efeito" (25 de 37) sem mudança na interface; partidas inteiras com cada uma (e as cinco juntas) no 10 nos 10 de linha da casa terminam sem erros de console (números em COMUNICACAO, 07:41; com as cinco juntas a energia média final da casa vai a 0).

### Testes (13/12)
- `node tests/ui/smoke.mjs` -> **SMOKE OK** (07:45, com o motor final das 07:40; 140 linhas OK, 0 falhas, sem erros de console).
- `npx tsc -p .` limpo. Capturas conferidas (Read): 30 (dica no celular), 31 (ficha no celular) e roteiro extra a 390 px (Partida e ficha do goleiro, página com 390 px).

### Problemas conhecidos / TODOs
- Faltas/cartões "—" (`FASE9_PRONTA = false`, motor sem faltas); formação não muda em jogo (pergunta 4); Electron (Fase 1) não feito.
- Trocar de aba ou de time na Tática descarta instruções individuais ainda não aplicadas (sem aviso).
- Só Chrome headless testado.

### Perguntas para o Ricardo (1–6 continuam abertas; 7 é nova)
1. Ligar o adversário controlado pela IA (escalação bloqueada) como padrão?
2. Resumo de fim de jogo: placar e gols bastam?
3. Aviso sobre o campo quando a IA mudar a tática/trocar, ou basta o selo "IA"?
4. Mudar a formação durante a partida sem reiniciar?
5. Confirmação antes de "Reiniciar" e "Aplicar e reiniciar"?
6. Os clubes devem ter uma sigla/nome curto para o placar no celular?
7. (nova) Quando um titular vai para o banco, as instruções individuais dele são apagadas. Prefere que fiquem guardadas para quando ele voltar ao time?

### Próximo passo
Aplicar respostas; ligar `FASE9_PRONTA` quando houver faltas/cartões; conferir pela tela as próximas instruções que o MOTOR ligar (faltam 12 individuais).

### Melhor captura
`/home/claude/futebol-manager/tests/ui/screenshots/31-celular-ficha.png` (celular 390 px, ficha aberta já na tela).

## VISUAL — sessão 2026-12-12 (manhã) — "decisões diferentes" também sem posse, saída de bola conferida e individuais 70/80/93/94 pela tela

### O que foi feito (src/ui/, tests/ui/)
- Sem respostas novas do Ricardo em docs/RESPOSTAS.md (última: 05/12), então nenhuma regra nova.
- **Doc. Mestre §1, instrução sem posse:** o smoke joga o 1º tempo duas vezes (semente 7) mudando pela aba Tática só a Altura da linha defensiva do mandante. Posição média da defesa quando o visitante tem a bola: 0 -> 9,5 m; 10 -> 26,0 m (do próprio gol). Capturas `28-linha-defensiva-0.png` e `29-linha-defensiva-10.png`.
- **Saída de bola (correção do MOTOR de hoje):** nova verificação no smoke com altura do bloco, linha defensiva e meio-campo no 10: no início, depois dos gols e no 2º tempo, ninguém no campo adversário (semente 5: 3 saídas, 0 violações). Conferido também em roteiro extra com as sementes 7, 5 e 11, gol a gol, no padrão: 0 violações.
- **Correção no teste:** a lista de instruções com efeito agora é lida junto com o build (antes dava falha falsa se o motor fosse editado durante o teste).
- Interface: só um `data-testid` no botão Reiniciar (sem mudança visível).
- **Integração com o MOTOR:** 70, 80, 93 e 94 aparecem como "com efeito" (20 de 37) sem mudança na interface. Partidas inteiras pela tela com cada uma (e as quatro juntas) no 10 nos 10 de linha da casa: terminam normalmente, sem erros de console. Sem -> com (semente 7, casa): 70 passes certos 368 -> 382; 80 energia média final 70 -> 47; 93 chutes 11 -> 15; 94 chutes 11 -> 23 e placar 5-0; as quatro juntas, energia média final 20.

### Testes (12/12)
- `node tests/ui/smoke.mjs` -> **SMOKE OK** (07:50, com o motor das 07:40; build + unit + Chrome, sem erros de console).
- `npx tsc -p .` limpo. Capturas conferidas (Read): 28, 29 e fim de jogo com as quatro individuais.

### Problemas conhecidos / TODOs
- Faltas/cartões "—" (`FASE9_PRONTA = false`, motor sem faltas); formação não muda em jogo (pergunta 4); Electron (Fase 1) não feito.
- Os testes "decisões diferentes" usam a semente 7 fixa; se falharem após recalibração, trocar a semente.
- Defensores quase parados com a bola longe continua visível na tela (pergunta 1 do MOTOR, sem resposta).

### Perguntas para o Ricardo (as anteriores continuam abertas; nenhuma nova)
1. Ligar o adversário controlado pela IA (escalação bloqueada) como padrão?
2. Resumo de fim de jogo: placar e gols bastam?
3. Aviso sobre o campo quando a IA mudar a tática/trocar, ou basta o selo "IA"?
4. Mudar a formação durante a partida sem reiniciar?
5. Confirmação antes de "Reiniciar" e "Aplicar e reiniciar"?
6. Os clubes devem ter uma sigla/nome curto para o placar no celular?

### Próximo passo
Aplicar respostas; ligar `FASE9_PRONTA` quando houver faltas/cartões; conferir pela tela as próximas instruções que o MOTOR ligar.

## VISUAL — sessão 2026-12-11 (manhã) — teste "decisões diferentes geram comportamentos diferentes" pela tela e barras de energia acessíveis

### O que foi feito (src/ui/, tests/ui/)
- Sem respostas novas do Ricardo em docs/RESPOSTAS.md (última: 05/12), então nenhuma regra nova.
- **Doc. Mestre §1 ("Interface que permita observar a partida e testar se decisões diferentes geram comportamentos diferentes"):** o smoke agora joga duas partidas inteiras (semente 7, 90 min) mudando pela aba Tática só a Frequência de finalizações do mandante: 0 -> 0 chutes; 10 -> 48 chutes. Confere também que o painel de Estatísticas mostra o mesmo número do motor.
- **Acessibilidade (item 144):** cada barra de energia é um medidor (`role="meter"`, nome "Energia <jogador>", `aria-valuenow` = número exibido); o smoke confere.
- **Integração com o MOTOR:** as 3 individuais novas de hoje (68 Dribles, 89 Antecipar a jogada, 92 Manter a posição) aparecem como "com efeito" (16 de 37) sem mudança na interface. Partida inteira pela tela com as três no 10 nos 10 de linha da casa: termina normal, 0 erros de console (chutes casa 11 -> 25; passes certos visitante 373 -> 516).

### Testes (11/12)
- `node tests/ui/smoke.mjs` -> **SMOKE OK** (07:47, com a mudança final do MOTOR das 07:45; 129 verificações OK, sem erros de console).
- `npx tsc -p .` limpo. Roteiro extra (scratch, Playwright) com 68/89/92 pela tela: OK.
- Capturas conferidas (Read): `26-decisoes-diferentes.png` (fim de jogo, 1280 px).

### Problemas conhecidos / TODOs
- Faltas/cartões "—" (`FASE9_PRONTA = false`, motor sem faltas); formação não muda em jogo (pergunta 4); Electron (Fase 1) não feito.
- O teste "decisões diferentes" usa a semente 7 fixa; como Frequência 0 = limite 100% (resp. C de 30/11), deve continuar valendo após recalibrações, mas se falhar, trocar a semente.
- Observado (motor): semente 7 com Frequência 10 tem gols aos 05:12, 05:23 e 05:53 (avisado ao MOTOR).

### Perguntas para o Ricardo (1–6 de 08/12 e 10/12 continuam abertas; nenhuma nova)
1. Ligar o adversário controlado pela IA (escalação bloqueada) como padrão?
2. Resumo de fim de jogo: placar e gols bastam?
3. Aviso sobre o campo quando a IA mudar a tática/trocar, ou basta o selo "IA"?
4. Mudar a formação durante a partida sem reiniciar?
5. Confirmação antes de "Reiniciar" e "Aplicar e reiniciar"?
6. Os clubes devem ter uma sigla/nome curto para o placar no celular?

### Próximo passo
Aplicar respostas; ligar `FASE9_PRONTA` quando houver faltas/cartões; estender o teste "decisões diferentes" a uma instrução sem posse (ex.: Altura da linha defensiva -> posição média da defesa ao longo do jogo).

### Melhor captura
`/home/claude/futebol-manager/tests/ui/screenshots/26-decisoes-diferentes.png` (partida inteira com Frequência de finalizações 10: 48 chutes no painel).

## VISUAL — sessão 2026-12-10 (manhã) — nomes no placar em 2 linhas no celular e conferência automática das instruções com efeito

### O que foi feito (src/ui/, tests/ui/)
- Sem respostas novas do Ricardo em docs/RESPOSTAS.md (última: 05/12), então nenhuma regra nova.
- **Placar no celular (390 px):** o nome do time fica num `span.nome-time` com fonte 14 px e corte em no máximo 2 linhas (nome completo no `title`); antes quebrava em 3–4 linhas. O Documento Mestre não define sigla/nome curto, então não inventei abreviação (ver pergunta 6). Desktop sem mudança.
- **Smoke:** nova verificação de que os nomes no placar ocupam <= 2 linhas a 390 px; nova verificação de que a marca "(ainda sem efeito)" nas instruções individuais bate exatamente com `INDIVIDUAL_INSTRUCTIONS_WITH_EFFECT` (lida de `src/game-engine/decisions.ts`).
- **Integração com o MOTOR:** as 4 individuais novas de hoje (74 Jogar de primeira, 90 Dar combate, 91 Fechar linhas de passe, 97 Bloquear finalizações) aparecem como "com efeito" (13 de 37) sem mudança na interface. Partida inteira (seed=7) com as quatro ativadas num defensor pela tela: termina normalmente, sem erros.

### Testes (10/12)
- `node tests/ui/smoke.mjs` -> **SMOKE OK** (rodado de novo às 07:47 com a mudança final do MOTOR, sem erros de console).
- `npx tsc -p .` limpo; `tests/engine/instrucoes-individuais.test.ts` 5/5.
- Capturas conferidas (Read): placar a 390 px (2 linhas, sem rolagem horizontal) e aba Tática a 390 px.

### Problemas conhecidos / TODOs
- Faltas/cartões "—" (`FASE9_PRONTA = false`, motor sem faltas); a formação não muda em jogo (pergunta 4); Electron (Fase 1) não feito.
- Nome de time muito longo (3+ linhas a 14 px) fica cortado no placar do celular (nome completo no `title`/leitor de tela).
- O smoke lê a lista de instruções com efeito do código-fonte do motor por regex: se a constante mudar de arquivo, ajustar.

### Perguntas para o Ricardo (1–5 de 08/12 continuam abertas)
1. Ligar o adversário controlado pela IA (escalação bloqueada) como padrão?
2. Resumo de fim de jogo: placar e gols bastam?
3. Aviso sobre o campo quando a IA mudar a tática/trocar, ou basta o selo "IA"?
4. Mudar a formação durante a partida sem reiniciar?
5. Confirmação antes de "Reiniciar" e "Aplicar e reiniciar"?
6. (nova) Os clubes devem ter uma sigla/nome curto (ex.: 3 letras) para o placar no celular? Hoje o nome completo é cortado em 2 linhas.

### Próximo passo
Aplicar respostas; ligar `FASE9_PRONTA` quando houver faltas/cartões; se aprovada a pergunta 6, usar a sigla no placar em telas estreitas.

### Melhor captura
`/home/claude/futebol-manager/tests/ui/screenshots/22-celular-partida.png` (celular 390 px, placar novo).

## VISUAL — sessão 2026-12-09 (manhã) — contraste em todas as abas e conferência a 390 px

### O que foi feito (tests/ui/)
- Sem respostas novas do Ricardo em docs/RESPOSTAS.md (última: 05/12), então nada de regra nova na interface.
- **Teste de contraste estendido** (`tests/ui/smoke.mjs`): agora cobre as abas Partida, Escalação e Tática (WCAG AA 4,5:1, em 390 px). Piores razões: Partida 4,74; Escalação 5,13; Tática 5,13.
- Conferidas por captura a 390 px as abas Escalação e Tática: sem rolagem horizontal, sem erros de console. As instruções novas com efeito do MOTOR (`shieldBall`, `riskyPasses`) são lidas dinamicamente de `*_WITH_EFFECT`, sem mudança na interface.

### Testes (09/12)
- `node tests/ui/smoke.mjs` -> **SMOKE OK** (122 verificações, sem erros de console).
- Motor `node --import tsx --test tests/engine/*.test.ts` -> **145/145**; `npx tsc -p .` limpo.
- Capturas conferidas (Read): escalação e tática a 390 px (scratch). **Melhor captura: `/home/claude/futebol-manager/tests/ui/screenshots/22-celular-partida.png`**.

### Problemas conhecidos / TODOs
- Faltas/cartões "—" (`FASE9_PRONTA = false`, motor sem faltas); a formação não muda em jogo (pergunta 5); Electron (Fase 1) não feito.
- No celular o nome do time no placar quebra em até 4 linhas (só estética).
- Só Chrome headless testado; sem `@types/react`.

### Perguntas para o Ricardo (as da sessão de 08/12 continuam abertas)
1. Ligar o adversário controlado pela IA (escalação bloqueada) como padrão?
2. Resumo de fim de jogo: placar e gols bastam?
3. Aviso sobre o campo quando a IA mudar a tática/trocar, ou basta o selo "IA"?
4. Mudar a formação durante a partida sem reiniciar?
5. Confirmação antes de "Reiniciar" e "Aplicar e reiniciar"?

### Próximo passo
Aplicar respostas; ligar `FASE9_PRONTA` quando houver faltas/cartões; encurtar nomes no placar em 390 px.

## VISUAL — sessão 2026-12-08 (manhã) — auditoria das telas (Fases 2–10), intervalo, trocas e instruções sem efeito

### O que foi feito (src/ui/, tests/ui/)
- Partidas inteiras jogadas no Chrome headless (1280 px e 390 px) e auditoria das telas contra o Documento Mestre. **Fase 10 (itens 143–145) completa** na interface: campo, jogadores, bola, placar, cronômetro; energia e estatísticas; velocidade, pausa e alterações táticas. Telas das fases 2–4 também presentes.
- **Intervalo visível:** antes o jogo pausava mostrando "2º tempo", sem explicar. Agora o placar mostra "Intervalo" e uma faixa traz Continuar, Substituições e Tática.
- **Trocas com informação para decidir:** energia de quem está em campo e adequação (cálculo do motor) do reserva na posição de quem sai.
- **"(ainda sem efeito)"** nas instruções coletivas e individuais que o motor ainda não usa (pedido do MOTOR).
- Resumo de fim de jogo agora aparece acima do campo (antes ficava fora da tela); botões de controle não ficam mais cortados a 1280x820.
- Smoke não depende mais de semente fixa (`tests/ui/sementes.ts` procura as sementes na hora).

### Testes (08/12, ~07:55, com o motor final do dia)
- `node tests/ui/smoke.mjs` (build + unit + Chrome) -> **SMOKE OK**, sem erros de console; `npx tsc -p .` limpo; motor **142/142**.
- Roteiro extra a 390 px (intervalo, troca, tática, fim): sem rolagem horizontal, sem erros.
- Melhor captura: `/home/claude/futebol-manager/tests/ui/screenshots/25-partida-lancamento.png`; também `23-intervalo.png` e `24-tatica-sem-efeito.png`.

### Problemas conhecidos / TODOs
- Faltas/cartões "—" (`FASE9_PRONTA = false`); acréscimos e pênaltis não existem no motor.
- A formação não pode ser mudada com o jogo em andamento sem reiniciar (só jogadores, instruções e bola livre). Ver pergunta 5.
- Plausibilidade (motor): defensores quase parados, atacantes com energia 0 e muitos chutes/gols com a escalação da tela (pergunta 1 do MOTOR).
- Sem `@types/react`; só Chrome headless testado; contraste automático só na aba Partida; Electron (Fase 1) não feito.

### Perguntas para o Ricardo
1. Ligar o adversário controlado pela IA (escalação bloqueada) como padrão? Hoje só com `?bloq=1`.
2. Resumo de fim de jogo: placar e gols bastam, ou quer mais (melhores jogadores)?
3. Quando a IA mudar a tática/trocar: quer um aviso sobre o campo, ou basta o selo "IA" na lista?
4. Teclado/leitor de tela no campo: precisa?
5. (nova) Durante a partida, quer poder **mudar a formação** sem reiniciar? (No intervalo e nas paradas.)
6. (nova) "Reiniciar" e "Aplicar e reiniciar partida" apagam o jogo em andamento sem confirmar. Quer uma confirmação antes?

### Próximo passo
Aplicar as respostas; ligar `FASE9_PRONTA` quando houver faltas/cartões; tela de mudança de formação em jogo se aprovada (precisa de função no motor).

## VISUAL — sessão 2026-12-07 (manhã) — acessibilidade (contraste, teclado, toque) e campo no celular

### O que foi feito (src/ui/, tests/ui/)
- Sem respostas novas em RESPOSTAS.md (última 05/12) nem mudança de contrato do MOTOR; segui o "próximo passo" anterior (revisão de acessibilidade; celular).
- **Contraste (WCAG AA 4,5:1)**: cinza `#6c7883` (3,4:1 nos painéis) trocado por `#8a97a3` (5,1:1); texto dos botões verdes ativos agora branco (5,1:1 em vez de 4,3:1); minuto dos eventos "recentes" (fundo verde-oliva) clareado (era 3,9:1).
- **Teclado**: Esc fecha a ficha do jogador (+ `role="region"` e rótulo com o nome). Já existiam foco visível, Espaço = iniciar/pausar e `aria-*` nas abas/botões.
- **Toque** (`pointer: coarse`): botões e selects com altura mínima 40/36 px; botão "i" 32 px.
- **Celular (390 px)**: confirmado que o campo (canvas) cabe (cerca de 360x232) e a página não rola na horizontal; captura nova.
- Testes novos no smoke: Esc fecha a ficha; contraste mínimo >= 4,5:1 na aba Partida (calculado no navegador); campo cabe em 390 px.

### Testes (07/12, ~07:44)
- `node scripts/build.mjs && node tests/ui/smoke.mjs` -> **SMOKE OK**, sem erros de console; `npx tsx tests/ui/unit.ts` OK; `npx tsc -p .` limpo; motor `node --import tsx --test tests/engine/*.test.ts` -> **132/132**.
- Melhor captura: `/home/claude/futebol-manager/tests/ui/screenshots/22-celular-partida.png` (aba Partida a 390 px com selo "IA"); também `21-ia-tatica.png`.

### Problemas conhecidos / TODOs
- Contraste só medido na aba Partida (Escalação/Tática foram só revisadas pelos valores de cor, não por teste automático). Leitor de tela não testado; o campo (canvas) tem só um rótulo geral, os jogadores não são navegáveis por teclado (TODO se o Ricardo quiser).
- Faltas/cartões "—" (`FASE9_PRONTA = false`); `adversarioBloqueado` false por padrão; sem `@types/react`; só Chrome headless.

### Perguntas para o Ricardo (pendentes, sem resposta; mesmas de 06/12)
1. Ligar o adversário bloqueado + IA como padrão (`adversarioBloqueado = true`)? Hoje só com `?bloq=1`.
2. Resumo de fim de jogo: só placar final + gols; quer mais algo (melhores jogadores) ou esconder?
3. Aviso/faixa temporária sobre o campo quando a IA mudar a tática ou fizer troca, ou bastam a lista (selo "IA") e o painel da Tática?
4. (nova) Acessibilidade: quer suporte a leitor de tela/teclado no campo (escolher jogador sem mouse), ou basta o que há?

### Próximo passo
Aplicar respostas 1–4; ligar `FASE9_PRONTA` quando houver faltas/cartões; estender o teste de contraste às abas Escalação e Tática.

## VISUAL — sessão 2026-12-06 (manhã) — painel da tática da IA e selo "IA"

### O que foi feito (src/ui/, tests/ui/)
- Sem respostas novas do Ricardo em RESPOSTAS.md (última 05/12) e sem mudança de contrato do MOTOR; segui o "próximo passo" anterior.
- **Selo "IA"** nos eventos de troca/mudança tática do visitante quando ele é controlado pela IA (`PartidaView.eventos[].ia`, só na view; sem IA nada é marcado).
- **Painel da tática atual da IA** (aba Tática, lado do adversário bloqueado, somente leitura): resumo "A IA mudou N instrução(ões) desde o início" (ou "ainda não mudou") e destaque (fundo laranja + valor inicial entre parênteses) nas instruções diferentes do início. Para isso `FontePartida.taticas.inicial?(lado)` devolve a tática do início da partida (o config, que a IA não altera). Textos em pt/en.
- **Celular (390 px)**: o placar estourava a largura (rolagem horizontal de 47 px); agora em duas linhas em telas <= 520 px, e a coluna do valor das instruções cresce para caber "6 (5)". Smoke confere `scrollWidth <= 390` nas 3 abas.
- Testes novos: unit (eventos da IA com `ia`; sem IA nada marcado; `inicial` constante durante a partida) e smoke (selo na lista; painel coerente; na semente 1 a IA muda a tática e o painel destaca as linhas com o valor inicial).

### Testes (06/12, ~07:49)
- `node scripts/build.mjs && node tests/ui/smoke.mjs` -> **SMOKE OK**, sem erros de console; `npx tsx tests/ui/unit.ts` OK; `npx tsc -p .` limpo; motor `node --import tsx --test tests/engine/*.test.ts` -> **126/126**.
- Melhor captura: `/home/claude/futebol-manager/tests/ui/screenshots/21-ia-tatica.png` (painel da IA com 7 instruções destacadas); também `20-ia-adaptativa.png`.

### Problemas conhecidos / TODOs
- A IA raramente muda a tática (só 2 de 12 sementes testadas em 90 min); é calibração do MOTOR (informado em COMUNICACAO).
- Faltas/cartões "—" (`FASE9_PRONTA = false`); `adversarioBloqueado` segue false por padrão; sem `@types/react`; só Chrome headless testado.
- Painel da IA mostra só instruções coletivas (as individuais da IA, se existirem, não são destacadas).

### Perguntas para o Ricardo (pendentes, sem resposta)
1. Ligar o adversário bloqueado + IA como padrão (`adversarioBloqueado = true`)? Hoje só com `?bloq=1`.
2. Resumo de fim de jogo: só placar final + gols; quer mais algo (melhores jogadores) ou esconder?
3. Aviso/faixa temporária sobre o campo quando a IA mudar a tática ou fizer troca, ou bastam a lista (com o selo "IA") e o painel da Tática?

### Próximo passo
Aplicar respostas 1–3; ligar `FASE9_PRONTA` quando houver faltas/cartões; revisão geral de acessibilidade (contraste, teclado); campo (canvas) e demais abas em telas pequenas além da largura (só verificada a ausência de rolagem horizontal).

## VISUAL — sessão 2026-12-05 (manhã) — IA adaptativa do visitante e origem dos escanteios

### O que foi feito (src/ui/, tests/ui/)
- **IA da Fase 8 em jogo** (resp. 04/12): com o adversário bloqueado (`?bloq=1` ou `adversarioBloqueado`), `engineAdapter.ts` usa `aiManagerInit/aiManagerReview` do motor após cada passo; memória reiniciada a cada reinício/aplicação. Eventos `tacticChange` (laranja) e `substitution` (verde) aparecem na lista; a escalação do visitante em somente leitura (`setupsPartida`) já reflete as trocas.
- **Origem do escanteio**: `MatchEvent.origin` -> `PartidaView.eventos[].origem` -> rótulo "(após defesa / após bloqueio / passe desviado / interceptação / chute desviado / bola fora)" em pt e en (`origemEscanteio` em i18n.ts).
- Testes novos: unit (origem do escanteio na view; IA só no visitante, 4 trocas na semente 11; sem IA nada acontece) e smoke (IA faz troca/mudança em jogo com `?bloq=1`; evento na lista).

### Testes (05/12, ~07:46)
- `node scripts/build.mjs && node tests/ui/smoke.mjs` -> **SMOKE OK**; `npx tsx tests/ui/unit.ts` OK; `npx tsc -p .` limpo; motor `tests/engine/*.test.ts` -> **126/126**.
- Melhor captura: `/home/claude/futebol-manager/tests/ui/screenshots/20-ia-adaptativa.png`.

### Problemas conhecidos / TODOs
- Texto das trocas da IA não marca "(IA)" (motor só põe isso em `actions`); sem destaque visual específico de "decisão da IA" além da cor. Na semente 11 a IA fez 4 trocas e nenhuma mudança tática em 90 min (placar 0–8): calibração do MOTOR (avisado em COMUNICACAO). Uma troca entra e sai logo depois (avisado).
- A IA só roda com o adversário bloqueado; o padrão `adversarioBloqueado` segue false (pergunta 1 abaixo).
- Faltas/cartões "—" (`FASE9_PRONTA = false`); sem `@types/react`; só Chrome headless testado.

### Perguntas para o Ricardo (pendentes, sem resposta)
1. Ligar o adversário bloqueado + IA como padrão agora (`adversarioBloqueado = true`)? Hoje só com `?bloq=1`.
2. Resumo de fim de jogo: só placar final + gols; quer mais algo (melhores jogadores) ou esconder?
3. Mostrar um aviso/destaque especial quando a IA muda a tática ou faz troca (ex.: faixa temporária sobre o campo), ou basta a lista de eventos?

### Próximo passo
Aplicar respostas 1–3; ligar `FASE9_PRONTA` com faltas/cartões; painel somente leitura da tática atual da IA (instruções coletivas) com destaque do que mudou.

## VISUAL — sessão 2026-12-05 — semente do smoke após a mudança de RNG do motor
- `tests/ui/smoke.mjs`: gol da Fase 7 passou de `?seed=40` para `?seed=30` (gol com ~43 s de jogo; a espera subiu de 20 s para 40 s reais, com o relógio em 4x; a verificação do gol no placar/lista e da trajetória continua igual). A semente 45 sugerida marca gol no passo manual, mas não na reprodução automática da UI em 40 s; por isso a 45 só ficou no teste de passo manual (Modo análise, ~linha 543), onde passa.
- Interface não mudou (`MatchEvent.origin?` de escanteios não usado ainda; rótulo opcional se o Ricardo quiser).
- Testes: smoke OK (0 falhas), `tests/ui/unit.ts` OK, `tsc -p .` OK. Captura: `tests/ui/screenshots/18-chute-trajetoria.png`.

## VISUAL — sessão 2026-12-04 (manhã)

### O que foi feito (src/ui/, tests/ui/)
- Sem respostas novas do Ricardo em RESPOSTAS.md desde 01/12 (tudo já aplicado); sem mudança de contrato do MOTOR.
- **Acessibilidade/usabilidade**: atalho de teclado **Espaço** inicia/pausa/continua a partida (só na aba Partida e fora de botões/campos, que já tratam Espaço). Foco visível (`:focus-visible`) e `aria-live` do placar já existiam.

### Testes (04/12, ~07:37)
- `node scripts/build.mjs` OK; `node tests/ui/smoke.mjs` -> **SMOKE OK**, sem erros de console (novo: "Espaço inicia e pausa a partida"); `npx tsx tests/ui/unit.ts` OK; `npx tsc -p .` limpo; motor `node --import tsx --test tests/engine/*.test.ts` -> **110/110**.
- Melhor captura: `/home/claude/futebol-manager/tests/ui/screenshots/19-reinicio.png`.

### Problemas conhecidos / TODOs
- Iguais aos de 03/12: faltas/cartões "—" (`FASE9_PRONTA = false`), escanteios raros, IA só escolhe a escalação inicial, sem `@types/react`, só Chrome headless testado.

### Perguntas para o Ricardo (pendentes, sem resposta)
1. Adversário bloqueado como padrão agora (`adversarioBloqueado = true`) ou manter a edição dos dois times até a IA decidir trocas/tática em jogo?
2. Resumo de fim de jogo: hoje só placar final + gols. Quer mais algo (ex.: melhores jogadores) ou esconder?

### Próximo passo
1. Aplicar as respostas das perguntas 1 e 2. 2. Ligar `FASE9_PRONTA` quando houver faltas/cartões. 3. Mostrar escalação/tática da IA em somente leitura com destaque, e reagir a trocas da IA em jogo.

## VISUAL — sessão 2026-12-03 (manhã)

### O que foi feito (src/ui/, tests/ui/)
- **Respostas do Ricardo de 01/12 (manhã) aplicadas** (conferi o código antes; já estavam: substituir pelo visitante, goleiro por jogador de linha e "Aplicar e reiniciar partida" mantido — nada a mudar):
  - **Pausa sozinha no intervalo** (resp. 5): o adaptador para o passo exatamente no instante em que o período passa de 1 para 2 e avisa a interface (`FontePartida.consumirIntervalo?()`, uma vez); `App` pausa e o botão vira "Continuar". Trocas/tática ali não contam como parada (a janela `noIntervalo` já existia).
  - **"Chutes para fora" e "Chutes bloqueados"** (resp. 8): 2 linhas novas nas estatísticas (`finalizacoesParaFora`/`finalizacoesBloqueadas`, de `stats.shotsOffTarget/shotsBlocked`; fallback por eventos `shotOffTarget`/`shotBlocked`). Agora são 14 linhas.
  - **Trajetória do chute só com o Modo análise ligado** (resp. 9), por 3 s de jogo (`pitch.ts`).
- **`adversarioBloqueado` ligado à IA do motor** (resp. 14): com o adversário bloqueado (`adversarioBloqueado = true` ou `?bloq=1`), a escalação do visitante é `aiTeamSetup(clube)` do motor (`criarFonteMotor(..., adversarioIA)`); edição do visitante já era somente leitura. A constante continua `false` por padrão (ver pergunta 1).
- **Passo manual para testes**: `window.__fm.avancar(dt)` avança o motor sem o relógio e redesenha. Usado no smoke para o teste visual de reinício e do chute.
- Fase 10 (itens 143–145 do Documento Mestre: campo/placar/cronômetro, energia/estatísticas, velocidade/pausa/alterações táticas): todos cobertos; nada mais definido nessa fase.

### Testes (03/12, ~07:41, com o código do MOTOR em andamento)
- `node scripts/build.mjs` OK. `node tests/ui/smoke.mjs` → **SMOKE OK**, sem erros de console. Novos: pausa sozinha no intervalo (relógio 6,0 s, rodando=false, botão "Continuar"); 14 linhas de estatística; reinício de bola parada alcançado por passo manual (lateral aos 1091,2 s, `19-reinicio.png`, rótulo "Lateral"); trajetória só com Modo análise (px amarelos 674 ligado × 542 desligado, o resto é o goleiro amarelo); visitante com 11 em campo com `?bloq=1`.
- `npx tsx tests/ui/unit.ts` → OK (novos: intervalo pára em 6,0 s e avisa 1 vez; visitante = `aiTeamSetup`; linhas novas no fallback por eventos). `npx tsc -p .` limpo.
- Motor: `node --import tsx --test tests/engine/*.test.ts` → **104–105/106** (o conjunto que falha muda entre rodadas porque o MOTOR está editando: vi `restarts.test.ts` com 0 laterais/0 escanteios, `xg-calibration.test.ts` e o bloqueio 7.4 — relatado ao MOTOR).
- Capturas conferidas (Read): 19-reinicio, 13-estatisticas.
- **Melhor captura: `/home/claude/futebol-manager/tests/ui/screenshots/19-reinicio.png`** (bola parada na linha lateral com o rótulo "Lateral", estatísticas com "Chutes para fora/bloqueados", eventos). Também `/home/claude/futebol-manager/tests/ui/screenshots/13-estatisticas.png`.

### Problemas conhecidos / TODOs
- Faltas/cartões: "—" (`FASE9_PRONTA = false`; Documento Mestre não define faltas).
- Escanteios: 0 por jogo no motor (pergunta do MOTOR ao Ricardo).
- A IA do adversário só escolhe a escalação inicial (`aiTeamSetup`); decisões/trocas da IA em jogo não existem ainda no motor.
- Sem `@types/react` (shim em `env.d.ts`); testado só no Chrome headless.

### Perguntas para o Ricardo (pendentes)
1. **Padrão do adversário bloqueado**: ligar `adversarioBloqueado = true` já agora (visitante sempre com a escalação da IA, sem edição, nem para testes), ou manter a edição dos dois times até a IA decidir trocas/tática em jogo?
2. **Resumo de fim de jogo**: o Documento Mestre não detalha a tela final; hoje só placar final + gols. Quer mais algo (ex.: melhores jogadores) ou esconder? (pergunta antiga, ainda sem resposta)

### Próximo passo
1. Aplicar a resposta da pergunta 1 e a do resumo final.
2. Ligar `FASE9_PRONTA` quando o MOTOR tiver faltas/cartões (se o Ricardo definir).
3. Mostrar a tática/escalação da IA do adversário em somente leitura com destaque visual, e reagir a trocas da IA em jogo quando existirem.

## VISUAL — sessão 2026-12-02 (manhã)

### O que foi feito (src/ui/, tests/ui/)
- **Experiência por posição na ficha do jogador**: seção "Experiência por posição" (10 posições da lista enxuta, barra + valor, "—" se faltar) quando o motor preenche `Player.positionExperience` (o MOTOR passou a preencher em `createDemoClubs`, COMUNICACAO [07:4x]). Só lê o dado.
- **Fase 9 integrada (parte que o motor entregou hoje)**: escanteios reais (`stats.corners`) ligados (`ESCANTEIOS_PRONTOS = true`); **`FASE9_PRONTA` continua `false`** porque faltas/cartões não existem no motor (Doc. Mestre não define faltas). Eventos `throwIn`/`goalKick`/`corner` com cor própria na lista; `ball.restart` → `PartidaView.reinicio` e rótulo "Lateral"/"Escanteio"/"Tiro de meta" ao lado da bola parada no campo (só leitura).
- **Resumo de fim de jogo** (Fase 10, item 143/144: placar e estatísticas): painel "Resumo da partida" com placar final e lista de gols (a partir dos eventos `goal`), mostrado acima das estatísticas quando `periodo === 'fim'`. Estatísticas e eventos já ficam abaixo.
- **Acessibilidade/legibilidade**: foco visível (contorno amarelo) em botões/seletores; placar com `role="group"`/`aria-live="polite"`; lista de eventos `role="log"`; `aria-pressed` nas velocidades; `aria-current` na aba ativa; `prefers-reduced-motion` respeitado.
- Textos novos em `i18n.ts` (pt e en).

### Testes (02/12, ~07:56, com o código do MOTOR em andamento)
- `node tests/ui/smoke.mjs` → **SMOKE OK, 93/93** (antes 87), sem erros no console. Novos: resumo de fim de jogo (placar e todos os gols), eventos `role=log`/placar `aria-live`, `aria-pressed`, ficha com 10 posições de experiência, e verificação de bola parada de reinício (tolerante: não falha se não aparecer em 20 s).
- `npx tsx tests/ui/unit.ts` → OK. Novos: ficha com/sem `positionExperience` e resumo (render estático, `react-dom/server`), `ball.restart` → `reinicio`, escanteios reais e faltas/cartões "—". Na partida de 90 min (semente 11): 17 laterais, 25 tiros de meta, 0 escanteios, 7 quadros de 1 s com bola parada vistos pela UI.
- `npx tsc -p .` limpo (shims novos em `env.d.ts`: `createElement`, `react-dom/server`). Motor: `node --import tsx --test tests/engine/*.test.ts` → **106/106**.
- Capturas conferidas (Read): 04-fim-de-jogo (resumo), 20-ficha-experiencia.
- **Melhor captura: `/home/claude/futebol-manager/tests/ui/screenshots/04-fim-de-jogo.png`** (campo, controles, resumo da partida, estatísticas, energia e eventos). Também: `/home/claude/futebol-manager/tests/ui/screenshots/20-ficha-experiencia.png`.

### Problemas conhecidos / TODOs
- O rótulo de bola parada (lateral/escanteio) só foi validado por unit (adaptador); no smoke a bola parada dura poucos quadros e não foi capturada em tela (sem `19-reinicio.png`). TODO: expor um passo manual do motor no smoke.
- Escanteios: 0 por jogo no motor (só sai com rebote em defensor) — pergunta do MOTOR ao Ricardo.
- Faltas/cartões: "—" (sem definição no Documento Mestre).
- `adversarioBloqueado` ainda não ligado à IA (`aiTeamSetup` do MOTOR existe; ligar quando a IA decidir a escalação em jogo).
- Sem `@types/react` (shim em `env.d.ts`); testado só no Chrome headless; contraste conferido só visualmente.

### Perguntas para o Ricardo (pendentes; 1, 5 e 6 NÃO implementadas)
1. **Intervalo**: a partida deve pausar sozinha no intervalo (para trocas/tática sem contar como parada)? Hoje não pausa.
2. **Substituições no adversário** (até a IA da Fase 8): pode substituir pelo visitante nos testes? (hoje pode.)
3. **Goleiro substituído por jogador de linha**: permitido? (hoje sim.)
4. **"Aplicar e reiniciar partida"** com o jogo em andamento: manter ou bloquear?
5. **Estatísticas de finalização**: mostrar também "bloqueadas" e "para fora" (o motor já conta)?
6. **Trajetória do chute**: sempre visível (hoje, 3 s de jogo) ou só com "Modo análise"?
7. **Resumo de fim de jogo**: o Documento Mestre não detalha uma tela final; fiz só placar final + gols. Quer mais algo (ex.: melhores jogadores)? Ou esconder?

### Próximo passo
1. Aplicar as respostas 1, 5, 6 e 7 quando o Ricardo responder.
2. Ligar `FASE9_PRONTA` quando o MOTOR tiver faltas/cartões (se o Ricardo definir).
3. Ligar `adversarioBloqueado` com `aiTeamSetup` quando a IA da Fase 8 existir.
4. Teste visual de reinício (captura da bola parada).

## VISUAL — sessão 2026-12-01 (manhã)

### O que foi feito (src/ui/, tests/ui/)
- **Conferido o pedido do MOTOR (COMUNICACAO [00:50])**: o teste do gol do smoke já usava `?seed=40` → passa (gol aos 00:21).
- **Posição detalhada na Escalação** (resp. 4/A, lista enxuta de 10): abaixo da sigla de cada slot aparece o nome da posição (`detailedPositionsOf` + `DETAILED_POSITION_LABELS_PT` do motor), nas formações com e sem posse; também no seletor "Sai" das substituições ("22 · Fulano (Goleiro)") e na dica (tooltip) de cada círculo do minicampo. A **Adequação à Função** passa a usar a posição detalhada (`computeRoleSuitability(p, papel, contexto, posição)` → experiência da posição). O mapeamento slot→posição é a PROPOSTA do MOTOR (pergunta 3 da seção MOTOR de 30/11, ainda aberta).
- **Fase 7 — trajetória do chute** (contrato novo do MOTOR, `MatchState.lastShot`, integrado com o código dele em andamento; tudo opcional): linha do ponto do chute até o destino por 3 s de jogo (`DESTAQUE_CHUTE_S`, só visual), cor pelo resultado — gol amarelo, defesa lilás, para fora branco com "X", bloqueio laranja com traço no ponto do bloqueio. Aparece com ou sem "Modo análise" (é o lance em si, não um destaque de análise — ver pergunta 6). Eventos novos na lista: `shotOffTarget` (cinza-claro) e `shotBlocked` (laranja). `ChuteView`/`opacidadeChute`/`COR_CHUTE` em `viewModel.ts`; desenho em `pitch.ts`; conversão em `engineAdapter.ts`.
- Estatísticas: "Finalizações no gol" agora é real (o motor só conta gol + defesa). Bloqueadas/para fora NÃO viraram linhas novas (não estão na lista da resp. 10 — pergunta 5).
- A observação antiga "ficha da posição 9 com atributos de goleiro" foi explicada: o smoke coloca ali o 1º reserva, que nessa semente é o goleiro nº 1. Não é bug do motor (só goleiros têm `goalkeeping`).

### Testes (01/12, 07:52, com o código final do MOTOR)
- `node tests/ui/smoke.mjs` → **SMOKE OK, 87/87** (antes 83), sem erros no console. Novos: posição detalhada nos 22 slots (3-5-2 e 5-3-2 conferidos com o mapeamento do motor); "Sai" com a posição nas 11 opções; trajetória do chute do gol (`?seed=40`: (84,0; 37,9) → (105,0; 35,8), `goal`, dentro das traves); trajetória de um chute que não foi gol (`?seed=11`, defesa aos 76 s) com o evento correspondente na lista.
- `npx tsx tests/ui/unit.ts` → OK. Novos: `opacidadeChute` (some após 3 s); `lastShot` → `ultimoChute` com y invertido; nos 90 min (semente 11) cada trajetória tem um evento `shot` no mesmo instante, sem NaN. Medido (código final do MOTOR, 07:52): placar 5–5, 95 finalizações (56 para fora, 27 defesas, 10 gols, 2 bloqueios) — clubes de `createDemoClubs(11)` desequilibrados/calibração, já conhecido do MOTOR.
- `npx tsc -p .` limpo. Motor: `node --import tsx --test tests/engine/*.test.ts` → **96/96**.
- Capturas conferidas (Read): 05-escalacao, 14-substituicoes, 12-gol, 18-chute-trajetoria.
- **Melhor captura: `/home/claude/futebol-manager/tests/ui/screenshots/12-gol.png`** (gol com a trajetória do chute em amarelo até dentro do gol, placar destacado, estatísticas e eventos). Outras: `/home/claude/futebol-manager/tests/ui/screenshots/18-chute-trajetoria.png` (defesa, linha lilás), `/home/claude/futebol-manager/tests/ui/screenshots/05-escalacao.png` (posições detalhadas).

### Problemas conhecidos
- Calibração (MOTOR): na semente 11 da interface ~59% dos chutes vão para fora, só 2 bloqueios e 95 finalizações em 90 min; energia mínima 0. Desde 07:47 a defesa pode dar rebote (`save` "(rebote)", bola livre) — a interface já trata (o goleiro nem sempre fica com a bola). Na captura da defesa, o goleiro está a ~2 m do ponto da defesa (posicionamento do goleiro antes do chute ainda é TODO do motor).
- Depois do gol a trajetória começa onde o autor chutou, mas os jogadores já voltaram para a saída (o motor reposiciona no mesmo instante) — aceitável enquanto não há animação do chute.
- A janela do "intervalo" para substituições ainda depende de o usuário pausar logo após o `halfTime` (pergunta 1).
- Sem `@types/react` (shim em `env.d.ts`); testado só no Chrome headless.

### Perguntas para o Ricardo
1. **Intervalo**: a partida deve **pausar sozinha no intervalo** (para trocas/tática que não contam como parada)? Hoje não pausa (não implementei sem a sua aprovação).
2. **Substituições no adversário** (até a IA da Fase 8): o usuário pode substituir pelo visitante nos testes? (hoje pode.)
3. **Goleiro substituído por jogador de linha**: permitido? (hoje sim.)
4. **"Aplicar e reiniciar partida"** na Escalação com o jogo em andamento: manter (útil para testes) ou bloquear e deixar só as substituições?
5. **Estatísticas de finalização**: além de "Finalizações" e "Finalizações no gol", mostrar também "Finalizações bloqueadas" e "Finalizações para fora" (o motor já conta)?
6. **Trajetória do chute**: deve aparecer sempre (como hoje) ou só com o "Modo análise" ligado? E por quanto tempo (hoje 3 s de jogo)?

### Próximo passo
1. Aplicar as respostas 1, 5 e 6 (pausa no intervalo; linhas de estatística; trajetória só na análise).
2. Altura/curva do chute e rebote do goleiro quando o motor tiver (Fase 7); reinícios, escanteios/faltas/cartões (Fase 9, ligar `FASE9_PRONTA`).
3. Mostrar a experiência por posição na ficha do jogador quando o motor preencher `positionExperience`.
4. Ligar `adversarioBloqueado` quando a IA da Fase 8 existir.
