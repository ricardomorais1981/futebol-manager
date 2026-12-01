
## MOTOR — sessão 2026-12-01 (madrugada) — calibração do chute pelo xG real (resp. do Ricardo de 01/12)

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

## VISUAL — sessão 2026-11-30 (noite)

### O que foi feito (src/ui/, tests/ui/) — respostas do Ricardo de 30/11 (RESPOSTAS.md)
- **Resp. 12 — velocidades 4x, 8x, 16x** (1x e 2x removidas; padrão 4x; `VELOCIDADES` em `App.tsx`). 16x = ~16 s de jogo por segundo, vários passos de 0,1 s por quadro (passo fixo em `fonte.avancar`). Medido no Chrome headless: 15,9 s/s e ~60 quadros/s.
- **Resp. 15 — botão "Modo análise"** (começa ligado): liga/desliga anel do portador, linha/anel da trajetória do passe e anel(éis) do(s) pressionador(es). Agora desenha TODOS os pressionadores (`ball.presserIds`, até 3 conforme a Intensidade da pressão) e marca todos no painel de energia.
- **Resp. 11 — tática só com o jogo pausado**: abrir Escalação/Tática pausa (os controles de jogo só existem na aba Partida, então nada aplica com o jogo rodando); aviso "Jogo pausado — alterações só com o jogo pausado" nas duas abas.
- **Resp. 11 — substituições em jogo** (`Substituicoes.tsx`, aba Escalação, só com a partida em andamento): Sai/Entra + "Substituir", contador **Trocas x/5 · Paradas y/3**; trocas na mesma pausa = mesma parada; **intervalo não conta** (até 1 s de jogo após o evento `halfTime`, `JANELA_INTERVALO`, PROVISÓRIO); limites recusados com mensagem; quem saiu aparece nas reservas como "substituído, não volta"; a Escalação passa a mostrar a escalação atual da partida (o reserva no mesmo índice nas duas formações). Usa `substitute(state, side, outId, inPlayer)` do motor — sem reiniciar. Reiniciar zera os contadores. Limites em `LIMITE_TROCAS`/`LIMITE_PARADAS` (`engineAdapter.ts`).
- **Resp. 10 — estatísticas** (painel central): posse, finalizações, finalizações no gol, passes certos/errados, acerto de passes (%), desarmes, interceptações, oportunidades criadas, escanteios, faltas, cartões amarelos/vermelhos, energia média. Fonte: `MatchState.stats` do motor (a posse também passa a vir do motor). Escanteios/faltas/cartões mostram "—" até a Fase 9 (`FASE9_PRONTA = false`; hoje o motor manda 0). Sem `stats` (motor antigo), contagem provisória pelos eventos e "—" no resto.
- **Resp. 14 — preparado, sem bloquear**: `adversarioBloqueado = false` em `src/ui/fontePadrao.ts`. Com `true` (ou `?bloq=1` na URL, só para teste), Escalação, Tática, Bola livre e Individuais do visitante ficam somente leitura (fieldset desabilitado + "Adversário: somente leitura"). Ligar quando a IA da Fase 8 existir.
- **Resp. 5 — "Bola livre"** na aba Tática (1–10, padrão 1; rótulo do motor), aplicada junto com "Aplicar na partida" via `setLooseBallChasers`; vale também no reinício.
- **Resp. 8 (extra)** — ficha do goleiro: os 8 atributos de goleiro substituem os técnicos de linha (+ envergadura no resumo).
- Resp. 13 (cores): nada a mudar.

### Testes (01/12, 00:02)
- `node tests/ui/smoke.mjs` → **SMOKE OK, 83/83** (antes 60). Novos: velocidades 4x/8x/16x com padrão 4x; 16x a 15,9 s de jogo/s e ~60 quadros/s; 12 linhas de estatísticas com números do motor e "—" na Fase 9; Modo análise começa ligado e apaga os destaques (269 → 0 px amarelos); Escalação/Tática pausam e mostram o aviso; substituição sem reiniciar (relógio igual), 1 troca/1 parada, 2ª troca na mesma parada não gasta parada, escalação atualizada, substituídos marcados; Bola livre 1–10 padrão 1; `?bloq=1` deixa Tática e Escalação do visitante só leitura e a da casa editável; ficha do goleiro; sem erros no console. Gol destacado agora com `?seed=2` (1º gol aos ~40 s; a semente 9 deixou de marcar cedo com a nova decisão de chute).
- `npx tsx tests/ui/unit.ts` → OK (roda no smoke). Novos: Bola livre (padrão 1, 3 aplicado, 0 recusado), 5 trocas / 3 paradas (4ª parada recusada, troca no intervalo não conta, 6ª troca recusada), estatísticas vindas do motor, reiniciar zera trocas. 90 min pela interface (semente 11): placar 3–4, 72 finalizações.
- `npx tsc -p .` limpo. Motor: `node --import tsx --test tests/engine/*.test.ts` → **83/83**.
- Capturas conferidas: 13-estatisticas, 14-substituicoes, 16-tatica-bola-livre, 12-gol.
- **Melhor captura: `tests/ui/screenshots/13-estatisticas.png`** (16x selecionado, Modo análise ligado com portador e trajetória do passe, painel completo de estatísticas com "—" na Fase 9). Outras: `14-substituicoes.png` (2/5 trocas, 1/3 paradas), `16-tatica-bola-livre.png`, `15-analise-desligado.png`.

### Problemas conhecidos
- Calibração (MOTOR): na unit da interface (semente 11, instruções padrão) 72 finalizações/jogo; energia mínima 0.
- A janela do "intervalo" para substituições depende de o usuário pausar logo após o `halfTime` (a partida não pausa sozinha no intervalo) — ver pergunta 1.
- Na smoke, a ficha da posição 9 mostrou 41 atributos (um jogador com atributos de goleiro numa posição de linha naquele momento do teste); aceito no teste, mas vale conferir no MOTOR se só os goleiros recebem `goalkeeping`.
- Sem `@types/react` (shim em `env.d.ts`); testado só no Chrome headless.

### Perguntas para o Ricardo
1. **Intervalo**: a partida deve **pausar sozinha no intervalo** (para trocas/tática que não contam como parada)? Hoje não pausa; vale como intervalo só se o usuário pausar até 1 s de jogo depois do apito.
2. **Substituições no adversário** (até a IA da Fase 8): o usuário pode substituir pelo visitante nos testes? (hoje pode, igual à escalação.)
3. **Goleiro substituído por jogador de linha**: permitido? (hoje sim — "qualquer jogador em qualquer posição".)
4. **"Aplicar e reiniciar partida"** na Escalação com o jogo em andamento: manter (útil para testes) ou bloquear e deixar só as substituições?

### Próximo passo
1. Pausa automática no intervalo (se o Ricardo aprovar) e trocas/tática do intervalo.
2. Mostrar o nome da posição detalhada (`DETAILED_POSITION_LABELS_PT`, lista enxuta de 10) na Escalação.
3. Trajetória do chute e reinícios (Fase 7/9) quando o motor tiver; ligar escanteios/faltas/cartões (`FASE9_PRONTA`).
4. Ligar `adversarioBloqueado` quando a IA da Fase 8 existir.
