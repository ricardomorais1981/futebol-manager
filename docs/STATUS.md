
## MOTOR — sessão 2026-11-28 (05:45–06:25)

### O que foi feito (src/game-engine/)
- `types.ts` — contrato com o VISUAL: Player (57 atributos em `technical`/`physical`/`mental`, chaves camelCase em **inglês**, rótulos PT em `ATTRIBUTE_LABELS_PT`; 4 antropométricas; `professionalism`), Club, Formation/TeamSetup, MatchState (tempo, período, placar, posse, 22 jogadores com pos/vel/alvo/energia/reação/`isGoalkeeper`/`slotLabel`, bola com z, eventos, `roster` somente leitura, `rngState`). Campo 105×68 m, origem no canto inferior esquerdo, casa ataca para +x no 1º tempo.
- `rng.ts` — gerador determinístico (mulberry32).
- `attributes.ts` — rótulos PT e Profissionalismo (média simples dos 5 atributos do Doc. Mestre 2.5).
- `clubs.ts` — `createDemoClubs(seed)`: 2 clubes fictícios (E.C. Serra Azul, Atlético Vale Verde), 23 jogadores cada, nomes brasileiros fictícios, geração determinística.
- `formations.ts` — as 10 formações aprovadas (5.1), `autoSelectLineup`/`autoTeamSetup` (escolha automática dos 11), `validateTeamSetup` (mesmos 11 nas duas formações), `withFormationWithoutBall` (distribui os mesmos 11 na formação sem posse pela proximidade).
- `movement.ts` — movimento até a posição-alvo: velocidade máxima e aceleração pelos atributos, tempo de reação nas transições (Velocidade de reação), Mudança de direção, % de gordura e peso (IMC) influenciando, gasto de energia (basal + esforço, modulado por Resistência física; velocidade cai com energia). Todos os números em `MOVEMENT_PARAMS` (PROVISÓRIOS).
- `match.ts` / `index.ts` — `createMatch`, `step` (puro, determinístico, subpassos de 0,1 s; intervalo aos 45 min com troca de lado, fim aos 90), `setPossession` (transição com/sem posse), `targetFor`.
- Desempenho: 90 min em passos de 0,1 s ≈ 2,3 s (0,04 ms por step).

### Testes (`node --import tsx --test tests/engine/*.test.ts`; `npx tsc -p .` sem erros)
```
# tests 19
# pass 19
# fail 0
```
Cobrem: 57 atributos/rótulos, elencos e faixas de valores, determinismo da geração, Profissionalismo, 10 formações, escolha automática e validação, transição com tempo de reação, pureza/determinismo do step, limite de velocidade, efeito dos atributos (velocidade, aceleração, reação, mudança de direção, gordura, peso), energia, relógio/intervalo, forma coletiva (linhas em ordem, sem sobreposição) e plausibilidade física (pico 5–10 m/s, sem teletransporte).

### TODO (não especificado no Documento Mestre ou de fases seguintes)
- Pesos do Profissionalismo (hoje pesos iguais) e Adequação à Função/experiência por função (item 164 pendente; a escolha automática usa nota provisória por setor).
- Coordenadas das formações são um desenho genérico provisório; ajuste com/sem posse por instruções coletivas (altura do bloco etc.) = Fase 4.
- Calibração de `MOVEMENT_PARAMS`; Agilidade, Equilíbrio, Mobilidade, Massa muscular ainda sem efeito; recuperação de energia (Capacidade de recuperação, intervalo) sem regra definida.
- Bola parada no centro (Fase 6); posse só muda por `setPossession`; sorteio de saída, acréscimos (Fase 9); desvio entre jogadores.

### Próximo passo (amanhã)
1. Fase 4: modelar as instruções coletivas (com/sem posse) e fazer as posições-alvo reagirem a elas (altura do bloco, amplitude, profundidade, compactação).
2. Perguntar ao usuário sobre pesos do Profissionalismo/Adequação e regra de recuperação de energia.
3. Depois, Fase 6: bola com movimento e primeira ação (passe curto).

## VISUAL — sessão 2026-11-28 (05:45–06:25)

### O que foi feito (src/ui/, index.html, scripts/build.mjs, tests/ui/, tsconfig.json)
- `tsconfig.json` (strict, moduleResolution bundler, jsx react-jsx, noEmit), também usado pelo MOTOR. `src/ui/env.d.ts`: tipos mínimos do React (não há `@types/react` offline).
- `scripts/build.mjs` (API do esbuild, IIFE para abrir via `file://`) → `dist/` com `index.html`, `main.js`, `styles.css`. Rodar: `node scripts/build.mjs`.
- `pitch.ts` + `FootballField.tsx`: campo 105×68 m em escala no Canvas 2D com faixas de grama, linhas oficiais (laterais/fundo, meio-campo, círculo central 9,15 m, grandes áreas 16,5×40,32, pequenas áreas 5,5×18,32, marcas de pênalti a 11 m, arcos da área, arcos de escanteio, gols), redimensionável mantendo a proporção (ResizeObserver + devicePixelRatio).
- 22 jogadores como círculos com número nas cores do clube (goleiros com cor própria; contorno branco quando a camisa se confunde com a grama) e a bola (com sombra para z futuro). Dica ao passar o mouse: número, nome, posição estrutural (`slotLabel`) e energia.
- `App.tsx`: placar (clubes, gols, indicador de posse), cronômetro e período; laço `requestAnimationFrame` com Iniciar/Pausar/Continuar, Reiniciar e velocidade 1x/2x/4x (1x = tempo real); botão "Trocar posse (teste)" que chama `setPossession` para ver as transições (Fase 5).
- `engineAdapter.ts`: liga o motor (`createDemoClubs`, `createMatch`, `step` em passo fixo de 0,1 s, interpolação visual entre passos); converte y do motor (origem embaixo) para a tela (`68 − y`). Demo com formações diferentes com/sem posse (casa 4-3-3/4-4-2, visitante 4-2-3-1/4-5-1) via `withFormationWithoutBall`. Parâmetros de teste na URL: `?seed=7&tempo=60` (duração de cada tempo em s).
- `i18n.ts`: todos os textos da interface (pt e en; ativo: pt).

### Como foi testado
- `node tests/ui/smoke.mjs` → **SMOKE OK, 25/25 verificações** (roda antes `npx tsx tests/ui/unit.ts`: relógio, contraste, escala, interpolação, inversão do eixo y do adaptador). Verifica: canvas e proporção; 22 jogadores; pixels brancos nas marcas oficiais (pênaltis, meio-campo, canto, grande/pequena área, círculo central); redimensionamento; relógio a 4x; com o motor, 12/22 jogadores se movem após trocar a posse (máx 17,6 m em 10 s de jogo), velocidade ≤ ~10 m/s, ninguém fora do campo nem NaN; dica do mouse; pausa congela; partida curta (`?tempo=6`) troca os lados no intervalo e termina com "Fim de jogo" e botão desabilitado; nenhum erro no console. `npx tsc -p .` limpo.
- Capturas conferidas visualmente: `tests/ui/screenshots/01-inicial.png`, `02-redimensionado.png`, `03-rodando.png` (melhor: motor rodando, transição e dica), `04-fim-de-jogo.png`.

### Problemas conhecidos
- Sem `@types/react`: o React fica com tipos `any` (shim em `env.d.ts`); nosso código continua strict.
- Bola parada no centro e posse só muda pelo botão de teste (motor ainda na Fase 5; Fase 6 pendente).
- Formações do motor ficam todas no próprio campo (x ≤ 49 m), mesmo com posse — intencional até a Fase 4 (instruções coletivas), segundo o MOTOR.
- Cronômetro mostra o tempo corrido; sem acréscimos nem tela de intervalo (Fase 9). 1x = tempo real (90 min); velocidades maiores ainda não definidas no Documento Mestre.
- Testado só no Chrome headless em 1280×820 e 800×700; não testado no Electron.

### Próximo passo (amanhã)
1. Fase 10, item 144: indicadores de energia (barra por jogador/lista lateral) e estatísticas básicas, quando o motor tiver eventos.
2. Desenhar a bola em movimento e o portador assim que o motor entregar a Fase 6; mostrar a linha de eventos (`events`) em português.
3. Começar as telas de elenco/escalação (Fases 2–3) usando `FORMATIONS` e `validateTeamSetup`.
