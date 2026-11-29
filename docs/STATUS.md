
## MOTOR — sessão 2026-11-29

### O que foi feito (src/game-engine/) — contrato só com mudanças ADITIVAS
**Respostas do Ricardo (28/11) aplicadas**
- Profissionalismo: média simples dos 5 atributos — marcado como DEFINIDO (`attributes.ts`).
- Adequação à Função (`suitability.ts`, novo): `computeRoleSuitability(jogador, função, 'withBall'|'withoutBall'|undefined)` → 1–100 = atributos da função no contexto com/sem posse (grupos técnico/físico/mental com pesos) × fator de experiência na função. Novo `Player.roleExperience?` (0–100 por função; função = setor GK/DF/MF/FW por ora). Todos os pesos/listas em `SUITABILITY_PARAMS`/`ROLE_PROFILES` (PROVISÓRIOS). A escolha automática dos 11 passou a usar a adequação. Clubes demo ganharam experiência na função do perfil (gerador separado: atributos não mudaram).
- Recuperação de energia (`movement.ts`): fora do lance (andando/parado, ≤ 2,2 m/s) recupera conforme Capacidade de recuperação (0,01–0,04/s); envolvido (correndo, com a bola, destinatário do passe) gasta (basal + esforço por Resistência física). Novo `PlayerMatchState.involved`. Taxas em `MOVEMENT_PARAMS` (PROVISÓRIAS).

**Fase 4 — instruções táticas (`tactics.ts`, novo)**
- Coletivas (5.3/5.4): 27 com posse (25–51) + 12 sem posse (52–63), intensidade 0–10, chaves em `WITH_BALL_INSTRUCTION_KEYS`/`WITHOUT_BALL_INSTRUCTION_KEYS`, rótulos `INSTRUCTION_LABELS_PT`; `TeamSetup.instructions?`; `defaultCollectiveInstructions`, `withInstructions`, `validateCollectiveInstructions` (também dentro de `validateTeamSetup`), `setCollectiveInstructions` em jogo (com tempo de reação).
- Efeito nas posições-alvo (`applyCollectiveInstructions`; 5 = desenho estrutural): com posse 25 Amplitude do ataque, 26 Profundidade do ataque, 34/43 Apoio ofensivo, 35 Compactação do meio-campo, 44 Amplitude da defesa; sem posse 54 Altura do bloco, 56 Compactação, 58 Altura do meio-campo, 60 Altura da linha defensiva, 62 Amplitude da linha. Mantém linhas em ordem (defesa < meio < ataque, folga 4 m) e dentro do campo. Escalas em `TACTICS_PARAMS` (PROVISÓRIAS).
- Individuais (5.5): 22 com posse (64–85) + 15 sem posse (86–100); `TeamSetup.individualInstructions?` (chave presente = ativada, 0–10; só jogadores de linha), validação, `setIndividualInstructions` (time inteiro) e `setPlayerIndividualInstructions` (um jogador; pedido do VISUAL) em jogo. Efeito hoje: 76 Permanecer mais avançado e 88 Recuar para ajudar na defesa (±1,2 m/ponto, `INDIVIDUAL_PARAMS`).

**Fase 6 — início (`ball.ts`, novo)**
- Bola em movimento: rola desacelerando (0,9 m/s²), para na linha (reinícios = Fase 9). `BallState.carrierId?`/`intendedReceiverId?` (pedido do VISUAL), eventos `pass`/`reception` em PT.
- `giveBall(state, id)` e `shortPass(state, de, para)`: passe curto rasteiro (≤ 30 m) com erro de direção e força pelo atributo Passe curto; destinatário corre ao encontro da bola; domínio pelo mais próximo a ≤ 1 m se a bola não estiver rápida demais para o Domínio de bola dele; adversário no caminho intercepta e a posse muda sozinha.
- Condução: portador corre a 80–95% da velocidade máxima conforme Condução de bola. `BALL_PARAMS` PROVISÓRIOS.
- Desempenho: 90 min em passos de 0,1 s ≈ 3,5–4 s (antes 2,3 s).

### Testes (`node --import tsx --test tests/engine/*.test.ts`; `npx tsc -p .` limpo, inclusive src/ui)
```
# tests 47
# pass 47
# fail 0
```
Novos arquivos: `energy.test.ts` (recupera fora do lance, gasta envolvido, Capacidade de recuperação, teto 100), `suitability.test.ts` (faixa 1–100, função/contexto, experiência só na própria função, físicos/mentais influenciam, demo), `tactics.test.ts` (contagem 27/12 e 22/15 + rótulos, neutro = formação, bloco/linha/meio sobem e descem, compactação, amplitudes, profundidade leva o ataque além do meio-campo, plausibilidade em todas as formações × combinações extremas, efeito em partida e troca em jogo com reação, individuais), `ball.test.ts` (portador, física da bola ~20 m previstos, passe chega e é dominado, determinismo, Passe curto alto erra menos, regras do passe, interceptação, condução, 10 min de passes sem NaN/bola fora). Teste antigo de energia ajustado à regra nova (parado fica em 100). Corrigido bug relatado pelo VISUAL (02:45): `setPossession` com bola dominada deixava posse ≠ time do portador; agora a posse forçada entrega a bola ao jogador mais próximo do novo time (`null` solta a bola) — teste do invariante em `ball.test.ts`.
Medição extra: 400 passes curtos sem marcação (40 sementes) → 400 dominados pelo destinatário (sem defesa ativa ainda, é esperado).
Smoke do VISUAL rodado aqui após cada mudança de contrato: SMOKE OK (último: 47/47).

### TODO
- Instruções coletivas sem efeito ainda (pressão, circulação, verticalidade, cruzamentos, marcação, impedimento…) e individuais exceto 76/88: dependem das ações com bola/defesa (Fases 6–7).
- Fase 6: decisão automática de passar (quem/quando), bola livre sem ninguém indo buscar (só o destinatário corre até ela), passe longo, lançamento, cruzamento (z), dribles, proteção, desarmes, interceptação ativa (hoje só "estar no caminho").
- Experiência por função ainda não cresce durante as partidas (2.5); "função" = setor até haver lista de funções.
- Recuperação no intervalo; calibração de `MOVEMENT_PARAMS`/`TACTICS_PARAMS`/`BALL_PARAMS`/`SUITABILITY_PARAMS`; Agilidade, Equilíbrio, Mobilidade, Massa muscular sem efeito.
- Fase 9: reinícios (bola hoje para na linha), sorteio da saída, acréscimos, estatísticas no estado (`MatchState.stats`, pedido do VISUAL).

### Perguntas para o Ricardo
1. **Valor padrão das instruções coletivas**: quando o treinador não mexe, qual intensidade cada uma tem? (usei 5 = neutro, formação como desenhada.)
2. **"Definições aprovadas" de Altura do bloco/linha e Compactação** (Doc. Mestre 5.4 cita, mas não traz): quanto cada ponto muda, em metros? Hoje: bloco 2,5 m/ponto, linha defensiva e meio-campo 1,5 m/ponto, compactação 6%/ponto.
3. **Adequação à Função**: os atributos TÉCNICOS também entram (o Doc. Mestre diz "deriva dos atributos"; sua resposta citou físicos e mentais)? Hoje: técnico 40%, físico 30%, mental 30%; sem experiência perde 15%.
4. **Lista de funções**: "função" é o setor (goleiro/defesa/meio/ataque) ou funções mais finas (lateral, zagueiro, volante, ponta…)? A experiência é guardada por função.
5. **Quem está "envolvido no lance"** além de quem corre/tem a bola/vai receber: só os mais próximos da bola? (Fase 6 precisa disso para pressão e disputa.) E há recuperação no intervalo?
6. **Passe longo × lançamento × passe curto**: qual a diferença prática (distância? pelo alto? em profundidade?). Hoje passe curto = rasteiro até 30 m.

### Próximo passo
1. Fase 6: bola livre — quem vai buscar (o mais próximo de cada time?) — e primeira decisão simples de passe (para quem) com base em Visão de jogo/Tomada de decisão, depois do OK do Ricardo à pergunta 5/6.
2. Passe longo/lançamento (bola com z), recepção sob pressão, desarme/interceptação ativa.
3. Ligar as instruções de pressão/marcação quando houver Defending.

## VISUAL — sessão 2026-11-29

### O que foi feito (src/ui/, tests/ui/)
- **Fase 10, item 144 — `PainelPartida.tsx`** (abaixo do campo): barra de energia dos 22 jogadores (número, nome, `slotLabel`, valor 0–100; cores verde ≥ 70, amarelo ≥ 40, vermelho < 40 — só visual, limites provisórios), estatísticas "Posse de bola" (% do tempo, contado na interface a cada passo de 0,1 s) e "Energia média" por time, e os últimos 8 eventos do motor (`events[].text` em PT) com o minuto.
- **Fases 2–3, itens 116–120 — aba "Escalação" (`Escalacao.tsx`)**: para cada clube, formação com posse e sem posse (as 10 de `FORMATIONS`, mini-campo SVG com os números), 11 posições com troca titular/reserva e troca entre titulares (qualquer jogador em qualquer posição), troca de posições na formação sem posse (só entre os mesmos 11), redistribuição padrão por `withFormationWithoutBall`, lista de reservas, **Adequação à Função** por posição (`computeRoleSuitability`, com/sem posse) e **ficha individual** (`FichaJogador.tsx`: 57 atributos agrupados com `ATTRIBUTE_LABELS_PT`, 4 antropométricas, Profissionalismo). "Aplicar e reiniciar partida" valida com `validateTeamSetup` e recria a partida.
- **Fase 4, itens 121–122/125 + Fase 10, item 145 — aba "Tática" (`Tatica.tsx`)**: 27 instruções coletivas com posse e 12 sem posse, controles 0–10 com `INSTRUCTION_LABELS_PT`, agrupados Ataque/Meio-campo/Defesa (ordem do Doc. Mestre 5.3–5.4); dica da escala do Direcionamento da pressão (0 esquerda · 5 centro · 10 direita, Doc. Mestre). "Aplicar na partida" usa `validateCollectiveInstructions` + `setCollectiveInstructions` no jogo em andamento (alteração tática) e guarda para o reinício. Trocar de aba pausa a partida.
- **Fase 4, itens 123–124 — instruções individuais** (`InstrucoesIndividuais.tsx`, na aba Tática): escolhe um dos 10 jogadores de linha; 22 instruções com posse e 15 sem posse (`INDIVIDUAL_INSTRUCTION_LABELS_PT`), caixa de marcar = ativada (chave presente, 0–10), desmarcada = não ativada. Como o motor ainda não tem alteração individual em jogo, "Aplicar e reiniciar partida" grava em `TeamSetup.individualInstructions` (validado por `validateTeamSetup`) e recria a partida.
- **Fase 6 (integração)**: anel amarelo no portador (`ball.carrierId`); bola dominada desenhada encostada na borda do círculo do portador (deslocamento só visual, `posicaoBolaDesenho`); botão "Passe curto (teste)" (`giveBall` + `shortPass` ao companheiro mais próximo ≤ 30 m), pois o motor ainda não decide passes sozinho.
- Correção: o contorno do jogador era desenhado no caminho errado quando havia anel do portador (ordem dos `stroke`).
- Textos novos todos em `i18n.ts` (pt e en). Layout testado também a 800 px (colunas viram uma, sem rolagem horizontal).

### Testes e resultados (29/11, 02:46)
- `node tests/ui/smoke.mjs` → **SMOKE OK, 47/47** (antes 25). Inclui `npx tsx tests/ui/unit.ts` (novos: % de posse, faixas de energia, `escolherTitular`/`trocarSemPosse` sempre válidas em `validateTeamSetup`, posição de desenho da bola dominada, ativar/desativar instrução individual). Novas verificações no navegador: painel com 22 barras coerentes com os valores; estatísticas e eventos exibidos; energia cai com o esforço (média 99,91 após 10 s); passe curto move a bola 14,4 m, eventos "Passe curto"/"Domínio" listados, portador identificado; escalação com 11 posições, 12 reservas, 22 adequações 1–100, ficha com 57 atributos; troca para 3-5-2/5-3-2 com reserva em campo aplicada sem erros e a partida reinicia com ele; tática com 27/12 controles, aplicação sem erros; instruções individuais (22/15 controles, 10 jogadores de linha, "Permanecer mais avançado" = 9 aplicada e partida reiniciada) e **bloco da casa avança (x médio dos jogadores de linha 30,9 → 41,1 m em 12 s)** — conferido num script de controle direto no motor: sem instruções o x médio fica em 30,9 m; sem erros no console.
- `npx tsc -p .` limpo. Motor: `node --import tsx --test tests/engine/*.test.ts` → **45/45** (02:46).
- Simulação de 90 min (minha demo, troca de posse a cada 10 s): energia mínima 43,6, média 97,4. Com a escalação padrão e sem trocas, ninguém corre e a energia fica em 100 (coerente com a regra de recuperação).
- Capturas conferidas visualmente em `tests/ui/screenshots/`: 01-inicial, 02-redimensionado, 03-rodando (campo + dica + painel), 04-fim-de-jogo, 05-escalacao (mini-campos, adequação, ficha), 06-tatica, 07-tatica-aplicada, 08-passe, 09-instrucoes-individuais.
- **Melhor captura: `tests/ui/screenshots/08-passe.png`** (partida com o motor, portador com a bola após passe curto, eventos em PT e painel de energia/estatísticas). Para as telas novas: `05-escalacao.png`.

### Problemas conhecidos
- Motor: `setPossession` com bola dominada deixa `possession` de um lado e `carrierId` do outro (reportado ao MOTOR em COMUNICACAO.md, 02:45). Na interface acontece ao clicar "Trocar posse (teste)" depois de "Passe curto (teste)".
- "Posse de bola" é contada pela interface (TODO: ler do motor quando houver estatísticas, item 142).
- Botões "Trocar posse (teste)" e "Passe curto (teste)" são provisórios até o motor decidir passes/posse sozinho.
- Instruções individuais só entram reiniciando a partida (falta `setIndividualInstructions` no motor; o MOTOR ofereceu fazer).
- "Aplicar e reiniciar partida" na Escalação recomeça o jogo (substituições durante a partida não estão especificadas).
- Barra de energia mostra inteiros: quedas pequenas (ex.: 99,9) aparecem como 100.
- Sem `@types/react` (shim em `env.d.ts`); testado só no Chrome headless (1280×820 e 800 px), não no Electron.

### Perguntas para o Ricardo
1. **Estatísticas (itens 142/144):** o Documento Mestre não lista quais. Hoje: posse de bola (%) e energia média. Quais mais mostrar (finalizações, finalizações no gol, passes certos/errados, desarmes, escanteios, faltas, distância percorrida…)?
2. **Alterações durante a partida (item 145):** pode mudar instruções com o jogo rodando ou só pausado? (hoje: abrir a aba Tática pausa.) Haverá **substituições**? Quantas e quando?
3. **Velocidades da simulação:** 1x = tempo real (90 min); 2x e 4x são provisórias. Quais velocidades o jogo deve oferecer?
4. **Cores das barras** (energia: verde ≥ 70, amarelo ≥ 40, vermelho < 40; adequação: ≥ 70 / ≥ 50) estão boas? São só visuais.
5. **Escalação do adversário:** por enquanto o usuário pode editar os dois clubes (útil para testes). Quando a IA (Fase 8) existir, o clube adversário fica bloqueado?

### Próximo passo
1. Tirar os botões de teste quando o motor decidir passes/posse sozinho; mostrar a trajetória do passe (`intendedReceiverId`) e eventos novos (finalizações, gols) com destaque.
2. Estatísticas vindas do motor (item 142) assim que o Ricardo definir a lista; trocar a contagem de posse da interface pela do motor.
3. Instruções individuais em jogo quando o motor tiver `setIndividualInstructions`; substituições, se o Ricardo confirmar.
