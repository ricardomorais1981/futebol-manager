# Respostas do Ricardo

Escreva aqui as respostas às perguntas listadas em docs/STATUS.md. O agente MOTOR aplica na sessão seguinte.

## 28/11/2026 — respostas do Ricardo

1. **Profissionalismo:** manter a média simples dos 5 atributos (Determinação, Disciplina tática, Consistência, Capacidade de adaptação e Tomada de decisão). DEFINIDO.
2. **Adequação à Função:** combina (a) a experiência do jogador na função, ou seja, se ele já atuou nela, e (b) as características físicas e mentais dele. DEFINIDO em linhas gerais. Os pesos exatos continuam PROVISÓRIOS e devem ficar em parâmetros fáceis de calibrar.
3. **Recuperação de energia:** o jogador recupera energia quando não está envolvido na jogada. Nessa situação ele anda ou fica parado, posicionado na região do campo em que atua. Quem está envolvido no lance (com a bola, disputando, pressionando, correndo para a jogada) gasta energia; quem está fora do lance anda ou se posiciona e recupera. DEFINIDO. As taxas de gasto e de recuperação são PROVISÓRIAS.

## 30/11/2026 — respostas do Ricardo (pelo chat, uma por vez)

1. **Valor padrão das instruções coletivas:** todas em 5 (neutro — o time joga como a formação foi desenhada) quando o treinador não mexe. DEFINIDO.
2. **Altura do bloco, Altura da linha defensiva e Altura do meio-campo:** calcular em percentual do tamanho do campo. Cada ponto acima ou abaixo de 5 desloca a linha 10% do comprimento do campo (≈ 10,5 m num campo de 105 m) a partir da posição desenhada pela formação; em 0 ou 10 o deslocamento é de 50% (metade do campo). DEFINIDO.
   **Compactação:** igual às alturas, a partir do 5 — cada ponto acima de 5 aproxima as linhas 10% (da distância desenhada pela formação) e cada ponto abaixo de 5 afasta 10%; no 5 fica como a formação. DEFINIDO.
3. **Adequação à Função — atributos técnicos:** entram, com pesos técnico 20%, físico 40%, mental 40% (mais a experiência na função). DEFINIDO. (A perda de 15% sem experiência continua PROVISÓRIA.)
4. **Lista de funções:** posições detalhadas E com lado (ex.: goleiro, lateral direito, lateral esquerdo, zagueiro, volante, meia, ponta direita, ponta esquerda, centroavante…); a experiência na função é guardada por essa posição detalhada. DEFINIDO. (A lista exata de posições ainda deve ser proposta pelo MOTOR com base no Doc. Mestre/formações e confirmada pelo Ricardo.)
5. **Quantos pressionam o portador adversário:** depende da instrução de Intensidade da pressão — 0–3: nenhum ou 1; 4–7: até 2; 8–10: até 3. DEFINIDO (limites de faixa podem ser calibrados).
   **Bola livre (nova instrução tática do time):** criar na Tática uma opção "Bola livre" em que o treinador escolhe quantos jogadores vão buscar a bola (1, ou o número que ele definir); os demais defendem/marcam os outros jogadores no campo. Quem vai é sempre o(s) mais perto(s) da bola. DEFINIDO (padrão provisório: 1).
   **Recuperação no intervalo:** sim, conforme o atributo Capacidade de recuperação (faixa provisória: de 10 a 30 pontos de energia). DEFINIDO (faixa PROVISÓRIA).
6. **Passe curto × passe longo × lançamento (distância + altura):** passe curto = rasteiro até ~20 m; passe longo = rasteiro ou meia altura, 20–40 m, no pé do companheiro; lançamento = pelo alto, acima de ~30 m, no espaço à frente do companheiro. DEFINIDO (substitui a escolha "só distância", que o Ricardo reviu).
7. **Jogador cansado e pressão:** continua pressionando, mas mais lento e com menos chance de desarme quanto mais cansado (efeito proporcional à energia, parâmetro PROVISÓRIO). Remover o corte "abaixo de 35 não pressiona". DEFINIDO.
8. **Atributos do goleiro / nota G (7.2):** o goleiro passa a ser o único jogador com atributos específicos próprios. Lista aprovada: Reflexos, Elasticidade, Posicionamento, Saída do gol (fechar o ângulo / um contra um), Jogo aéreo (saída em cruzamentos), Segurança (segurar sem dar rebote), Reposição (com as mãos / tiro de meta), Jogo com os pés; e, como atributos físicos relevantes, Altura e Envergadura. A nota G é calculada a partir desses atributos conforme a situação do chute (pesos PROVISÓRIOS, a calibrar). DEFINIDO.
   **Goleiro e atributos gerais:** mantém os atributos mentais e físicos gerais; os técnicos de jogador de linha (Drible, Finalização etc.) são substituídos pelos atributos específicos de goleiro. DEFINIDO.
   **Cobertura do gol (GC, 7.5):** geometria (ângulo do gol que o goleiro tapa a partir de onde está) + atributos (alcance cresce com Elasticidade, Altura e Envergadura) + Posicionamento (o goleiro se coloca melhor antes do chute). Pesos PROVISÓRIOS. DEFINIDO.
9. **Quando o jogador decide chutar:** "Faça o cálculo de acordo com a capacidade técnica, a confiança, a disciplina tática e o fôlego. Some esses resultados e calcule a média. Multiplique a média pela chance de gol (fórmula 7.5)." (palavras do Ricardo). DEFINIDO em linhas gerais. Para o MOTOR: propor o mapeamento (sugestão: capacidade técnica = Finalização/Chute de longa distância conforme a distância; confiança = Compostura; disciplina tática = Disciplina tática; fôlego = energia atual), normalizar a média para 0–1 e decidir pelo resultado (limite de decisão e efeito da instrução Frequência de finalizações PROVISÓRIOS); listar o mapeamento em STATUS.md para o Ricardo confirmar.
   **Limite de decisão do chute:** se o resultado (média × chance de gol) for maior que 50% do valor máximo possível, o jogador chuta, de acordo com a instrução do treinador (Frequência de finalizações). DEFINIDO. (Como a instrução entra exatamente — ex.: deslocar esse limite de 50% — fica PROVISÓRIO no MOTOR, para o Ricardo confirmar.)
10. **Estatísticas da partida na tela:** posse de bola; finalizações (total e no gol); passes (certos/errados e % de acerto); desarmes e interceptações; escanteios, faltas e cartões (quando o motor tiver a Fase 9); e **oportunidades criadas** = lances que geraram a chance de um chute direto, mesmo que o jogador não tenha chutado. DEFINIDO. (MOTOR: contar no estado da partida; VISUAL: exibir.)
11. **Mudar a tática durante a partida:** só com o jogo pausado (como hoje: abrir a aba Tática pausa). DEFINIDO.
   **Substituições:** sim — até 5 trocas, em no máximo 3 paradas (mais o intervalo), como a regra atual do futebol. DEFINIDO.
12. **Velocidades de simulação:** 4x, 8x e 16x (tirar 1x e 2x). DEFINIDO.
13. **Cores das barras:** estão boas — energia verde ≥ 70, amarelo ≥ 40, vermelho < 40; adequação verde ≥ 70, amarelo ≥ 50. DEFINIDO.
14. **Escalação do adversário (com a IA da Fase 8):** bloqueada — o usuário só vê a escalação/tática do adversário, não edita. DEFINIDO. (Até a Fase 8 existir, a edição dos dois times pode continuar para testes.)
15. **Destaques no campo (portador, trajetória do passe, pressionador):** botão "Modo análise" que liga/desliga os destaques; começa ligado. DEFINIDO.

### Pendentes resolvidos (30/11, mesmo dia)
A. **Lista de posições (fase de teste):** usar a lista ENXUTA (10): Goleiro; Lateral direito; Lateral esquerdo; Zagueiro; Volante; Meia; Meia ofensivo; Ponta direita; Ponta esquerda; Centroavante. Incluir no PLANO-DE-TRABALHO: verificar se funcionou bem e refazer esta pergunta na próxima versão (opções: média com 13 ou completa com 15 posições).
B. **Atributos da decisão de chutar:** capacidade técnica = Finalização (perto) ou Chute de longa distância (longe); confiança = Compostura; disciplina tática = Disciplina tática; fôlego = energia atual na partida. Média (0–1) × chance de gol (P_oportunidade da 7.5, 0–1); chuta se passar do limite. DEFINIDO.
C. **Frequência de finalizações:** move o limite 10% por ponto a partir de 5 — no 5 o limite é 50%; no 10 é 0% (chuta sempre que puder); no 0 é 100% (quase nunca chuta). DEFINIDO.

## 01/12/2026 (madrugada) — respostas do Ricardo sobre a calibração do chute
- **Calibrar pela média real:** a chance de gol (P da fórmula 7.5) deve ser calibrada como **xG real** — "se em 5.000 finalizações parecidas 1.000 viraram gol, o xG daquela jogada é 0,20 (20%)". Referências: chute de 30 m ≈ 0,03; pênalti ≈ 0,76–0,79. Ajustar os coeficientes PROVISÓRIOS da 7.5 para bater com esses valores (e, em geral, com o xG real do futebol). DEFINIDO.
- **Decisão de chutar (confirmação):** resultado = média simples dos 4 atributos (soma ÷ 4, normalizada 0–1) × chance de gol (xG 0–1). Ex.: média 100% × 0,01 = 1% → não chuta; média 100% × 0,5 = 50% → depende da instrução do treinador (limite 50% ± 10% por ponto de Frequência de finalizações). Sem "máximo de referência" artificial: comparar com o valor máximo 1. DEFINIDO.
- **Ninguém chuta no nível 5 (decisão):** comparar com o **xG típico da distância** — o chute é avaliado pela chance da jogada em relação à chance típica daquela distância (xG da jogada ÷ xG típico da distância, limitado a 1), multiplicado pela média dos 4 atributos; mantém o limite de 50% ± 10% por ponto de Frequência de finalizações. DEFINIDO. (Definição de "xG típico" por distância e calibração para ~25 chutes/~2,7 gols por jogo no padrão: PROVISÓRIAS, no MOTOR.)
- **Passo da Frequência de finalizações:** manter 10% por ponto (efeito forte é intencional). DEFINIDO.
- **Conversão:** ajustar para o real — ~10% dos chutes viram gol, ~2,5–3 gols por jogo no padrão (mantendo ~20–25 finalizações). DEFINIDO (parâmetros PROVISÓRIOS).

## 01/12/2026 (manhã) — respostas do Ricardo às perguntas da sessão (Fase 7 e interface)
1. **Chute para fora:** a proporção depende da Finalização (melhor Finalização/Chute de longa distância e mais perto do gol → menos chutes para fora). DEFINIDO (pesos PROVISÓRIOS; no MOTOR).
2. **Bloqueios:** calibrar para o meio-termo, ~15% dos chutes (hoje ~5%; real ~25%). DEFINIDO (PROVISÓRIO).
3. **Rebote do goleiro:** depende também do chute (força/proximidade), além da Segurança. DEFINIDO (a fórmula exata é PROVISÓRIA, no MOTOR).
4. **Posicionamento do goleiro:** recalibrar o xG e LIGAR o Posicionamento, mantendo ~25 chutes e ~2,5–3 gols por jogo. DEFINIDO.
5. **Intervalo:** a partida pausa sozinha no intervalo; trocas/tática ali não contam como parada. DEFINIDO (VISUAL).
6. **Substituições nos testes:** pode trocar pelo visitante; goleiro pode ser trocado por jogador de linha. DEFINIDO (vale até a IA da Fase 8; a escalação do adversário fica bloqueada depois, resp. 14 de 30/11).
7. **"Aplicar e reiniciar partida"** com jogo em andamento: MANTER sempre. DEFINIDO.
8. **Estatísticas:** mostrar também "Chutes para fora" e "Chutes bloqueados". DEFINIDO (VISUAL).
9. **Trajetória do chute:** só com o Modo análise ligado, por 3 s de jogo. DEFINIDO (VISUAL).
Ainda abertas (STATUS.md): xG livre × marcado, compactação na largura, posições das formações, reserva com energia 100, pressão no nível 0.

## 01/12/2026 — respostas do Ricardo às 5 perguntas antigas em aberto
1. **xG livre × marcado (7.5):** aceitar como está (sem termo de pênalti/bola parada). DEFINIDO.
2. **Compactação sem posse:** linhas 10% por ponto e largura com efeito menor (5% por ponto, metade). DEFINIDO (MOTOR ajusta o "y").
3. **Posições das formações:** a proposta do MOTOR está confirmada (alas do 3-5-2 como Pontas). DEFINIDO.
4. **Reserva entrando:** energia 100. DEFINIDO.
5. **Pressão no nível 0:** nenhum pressionador (1–3 = 1). DEFINIDO.

## 04/12/2026 — resposta do Ricardo sobre a IA (Fase 8)
5. **IA (Fase 8):** SIM, a formação de maior encaixe do elenco serve de ponto de partida. SIM, a IA deve mudar a tática (instruções coletivas) e fazer trocas durante o jogo. **Como:** quando o time estiver perdendo, ou não estiver conseguindo cumprir o que a IA queria (plano não funciona), ela busca fazer alguma mudança (tática/trocas) para o time reagir e jogar melhor. Se necessário, usar duas IAs treinando uma contra a outra (partidas simuladas), para irem se adaptando e aprendendo quais mudanças dão certo em cada situação. DEFINIDO (critérios de "não está cumprindo o plano", gatilhos e o formato do treino IA × IA: PROVISÓRIOS, no MOTOR; manter o motor determinístico e sem dependências externas).

## 04/12/2026 — resposta do Ricardo sobre escanteios (pergunta 3)
3. **Escanteio:** testar com defesa do goleiro que vira escanteio = 20% e corte/bloqueio de defensor que vira escanteio = 30% (estimativa derivada, sem fonte direta; meta ~10 escanteios por jogo no total). DEFINIDO como PROVISÓRIO (calibrar os dois juntos; no MOTOR).

## 05/12/2026 — resposta do Ricardo sobre escanteios de outras origens
Manter como está (probabilidades 0,20 nas novas origens; ~8,7 escanteios/jogo, chutes ~27, gols ~3,5). Não baixar para 0,15 e não implementar cruzamentos/cobrança específica por enquanto. DEFINIDO (PROVISÓRIO).

## 24/12/2026 — respostas do Ricardo (por botões no chat)
- **20. Tomada de decisão:** SIM — decidir rápido só quando pressionado; com espaço, seguir conduzindo em direção ao gol. DEFINIDO (MOTOR; parâmetros PROVISÓRIOS).
- **24. Velocidade máxima:** SIM — reduzir o peso; depois refazer IA x IA com gestor. DEFINIDO (MOTOR).
- **25. Formações:** APROXIMAR da meta (~20–25 chutes por jogo em todas). DEFINIDO (MOTOR).
- **26. Pressão pós-perda / Contra-ataque:** APROVADA a sugestão (ao perder a bola, por alguns segundos mais jogadores próximos pressionam quem a recuperou, conforme o nível). DEFINIDO (MOTOR; PROVISÓRIO).
- **2. Faltas e cartões:** APROVADO (~25 faltas, ~4 amarelos; desarme que falha pode virar falta, mais chance com Intensidade; falta na área = pênalti; 2 amarelos = expulsão). DEFINIDO (MOTOR; depois VISUAL liga FASE9_PRONTA).
- **3. Acréscimos:** APROVADO (1 min no 1º tempo, 3 min no 2º, +30 s por substituição/gol). DEFINIDO (MOTOR).
- **Postura da IA (perdendo/ganhando):** MANTER como está. DEFINIDO.
- **21 / 1. Passe curto e bloco acompanhar a bola:** CORRIGIR OS DOIS. DEFINIDO (MOTOR).

## 24/12/2026 (2ª rodada) — respostas do Ricardo (botões no chat)
- **22. Instruções no máximo:** CUSTO (cansaço e erros); sem limite de quantidade por jogador. DEFINIDO (MOTOR; parâmetros PROVISÓRIOS).
- **23. Instrução 46 (progressão da defesa):** SIM — no nível alto o defensor conduz a bola alguns metros antes de passar. DEFINIDO (MOTOR).
- **Desgaste de energia:** SUAVIZAR o gasto (titulares não chegarem a ~0 aos 90 min). DEFINIDO (MOTOR; valores PROVISÓRIOS).
- **Meta de gols com a escalação da IA:** RECALIBRAR para ~2,5–3 gols e ~25 chutes. DEFINIDO (MOTOR).
- **Cruzamentos e cabeceios:** SIM, implementar agora (dão efeito às instruções 31 e 71/72). DEFINIDO (MOTOR).
- **Desvio parcial (7.4):** APROVADO (10% dos chutes resvalam num defensor; metade mais difícil, metade mais fácil para o goleiro). DEFINIDO (PROVISÓRIO).
- **Pé dominante:** CRIAR o dado com 75% destros, 24% canhotos e 1% ambidestros (chute com o pé ruim é pior). DEFINIDO (MOTOR; dado novo no jogador).
- **Direção da pressão:** "esquerda/direita" é a do MEU time (como está). DEFINIDO.

## 25/12/2026 — resposta do Ricardo (pergunta 1 da sessão)
- **Pênalti:** o melhor cobrador, com as características fundamentais para o êxito (atributo Pênaltis alto), deve chegar a ~90% de gol. DEFINIDO (MOTOR; inclinação 0,0026 por ponto: Pênaltis 100 ≈ 90%, média 50 ≈ 77%).

## 25/12/2026 — resposta do Ricardo (pergunta 2: defensor na área)
- **Cautela do defensor:** SIM, mais cauteloso dentro da área E perto dela (falta próxima da área gera chance de gol). DEFINIDO (MOTOR; faixa de 10 m além da área com chance de falta ×0,4; valores PROVISÓRIOS).

## 25/12/2026 — resposta do Ricardo (pergunta 3: vermelho direto e barreira)
- **Vermelho direto e barreira a 9,15 m:** SIM, agora. Aplicar as regras e recomendações do site de arbitragem da CBF. DEFINIDO (MOTOR; ver docs/REGRAS-ARBITRAGEM-CBF.md; VISUAL deve ligar motivo do cartão e barreira, ver COMUNICACAO.md).

## 26/12/2026 — resposta do Ricardo (pergunta 1 da sessão: pé fraco)
- **Quando chuta com o pé fraco:** depende do ÂNGULO da condução, não de sorteio. Se o jogador conduz a bola cruzando para o lado do pé fraco e não tem muito espaço/tempo para ajustar o corpo, o chute sai com o pé fraco. Destro que conduz da direita para a esquerda → chuta de canhota; canhoto que se desloca do lado esquerdo para o centro, ou do centro para a direita → chuta de destro. Com espaço e tempo, ajusta o corpo e chuta com o pé dominante. DEFINIDO (MOTOR; substitui o sorteio de 25%; limiares de espaço/tempo e de ângulo PROVISÓRIOS).

## 27/12/2026 — resposta do Ricardo (energia suavizada x chutes)
- **Energia:** se os chutes ficarem bem acima da meta (média real de chutes em jogos de futebol, ~20–25 por jogo somando os dois times), prefere que a ENERGIA PESE MAIS (titulares mais cansados no fim) em vez de compensar por fora. DEFINIDO (MOTOR). Situação em 27/12: sem o multiplicador `DECISION_PARAMS.shotCalibration` (0,88) os chutes iam a ~40/jogo; com ele ficam em ~21. Aplicar: reduzir a suavização (`MOVEMENT_PARAMS.drainTaperFloor`) até os chutes ficarem na meta SEM depender do multiplicador, e remover/neutralizar o `shotCalibration`. Remedir IA x IA (≥10 jogos) e formações depois.

## 27/12/2026 — resposta do Ricardo (cruzamentos por jogo)
- **Cruzamentos:** SIM, chegar a ~12–15 por time (hoje ~5 por jogo somando os dois). Para isso, mudar a orientação dos jogadores quando estão na lateral/ala: tentar mais jogadas pela ponta e cruzar mais para a área quando houver espaço para o cruzamento. DEFINIDO (MOTOR; parâmetros PROVISÓRIOS). Depois: contar cruzamentos certos/errados e % de gols de cabeça (~20% dos gols como referência), e checar que os chutes totais não saem da meta de ~20–25.

## 27/12/2026 — resposta do Ricardo (voo do cruzamento e gráfico da bola)
- **Cruzamento:** NÃO aceita resolvido no mesmo passo; quer a bola VOANDO até a área. DEFINIDO (MOTOR: bola com trajetória e altura z durante o cruzamento/lançamento, duelo aéreo na chegada; VISUAL: já desenha pela z).
- **Gráfico:** diferenciar visualmente passe rasteiro de cruzamento/lançamento: a bola no alto aumenta de tamanho, como se estivesse mais perto da câmera. DEFINIDO (VISUAL). Feito em 27/12 em src/ui/pitch.ts (bola até 2x maior conforme z, sobe na tela, contorno azul, sombra no chão menor); só vai aparecer de verdade quando o motor publicar z > 0 durante o voo. Mais melhorias gráficas são bem-vindas nas próximas sessões.

## 27/12/2026 — resposta do Ricardo (custo das instruções)
- **Custo das instruções (22):** MANTER como está (linear, +4% de cansaço e +4% de erro por ponto de carga). Por enquanto, sem mudança. DEFINIDO (MOTOR).

## 27/12/2026 — resposta do Ricardo (tiro livre e apito)
- **Tiro livre:** a bola fica PARADA ~3 s com a barreira visível (não cobrar na hora). DEFINIDO (MOTOR: `freeKick.readyAt`, espera de ~3 s, barreira montada antes de cobrar; testes de arbitragem a ajustar).
- **Apito:** som de apito toda vez que o árbitro participar (marcação de falta, impedimento, gol etc.). DEFINIDO (VISUAL). Feito em 27/12: `src/ui/apito.ts` (WebAudio, sem arquivos) toca em kickoff, falta, amarelo, vermelho, pênalti, gol (apito curto) e intervalo/fim (três apitos longos); botão "Som: ligado/desligado" nos controles. Impedimento ainda não existe no motor (já está previsto no apito: tipo `offside`). Tom/duração do apito provisórios, ajustar ao ouvido.

## 28/12/2026 — pedido do Ricardo (início da melhoria gráfica)
- **Sprites dos jogadores:** o Ricardo enviou uma folha de exemplo de movimentação (8 direções; corrida, caminhada, deslocamento lateral defensivo, andar de costas; bola). Guardada em `docs/arte/referencia-sprites-jogador.png` (com `docs/arte/LEIA-ME.md`). Começa a fase de melhoria gráfica: o VISUAL deve planejar a troca dos círculos por sprites (direção pelo ângulo do movimento, estado pela velocidade). PENDENTE: folha limpa (sem rótulos, fundo transparente, quadros de tamanho fixo) e variação de cor por time.

## 28/12/2026 — nova folha de sprites do Ricardo (amarelo e branco)
- Folha 2 (`docs/arte/referencia-sprites-jogador-2.png`): dois uniformes (amarelo e branco), parado de frente/costas, corrida, caminhada, lateral, de costas, bola. Fundo escuro com brilho (não transparente). Recorte automático PROVISÓRIO gerado por `docs/arte/gerar_atlas.py` -> `atlas-jogador-amarelo.png`, `atlas-jogador-branco.png`, `atlas-jogador.json`, `bola.png`. Página de teste: `docs/arte/teste-sprites.html` (captura: `teste-sprites.png`). Limites: halo marrom no contorno, alguns quadros do amarelo "lateral" juntam dois bonecos, quantidade de quadros por faixa diferente entre os times (amarelo 68, branco 76), e as faixas não trazem as 8 direções rotuladas. PENDENTE para ligar ao jogo: folha limpa com fundo transparente, quadros de tamanho fixo e a ordem/direção de cada quadro.

## 01/01/2027 — resposta do Ricardo (cruzamentos por jogo, pergunta 1 de 30/12)
- **Cruzamentos:** ~10 por jogo em média (somando os dois times) está BOM. Manter os parâmetros atuais de cruzamento; NÃO aplicar a calibração 8/45/6/9. DEFINIDO (MOTOR). (Isso substitui a meta de 12-15 por time de 27/12.)

## 01/01/2027 — pedido do Ricardo (IA mais realista; não abrir tanto o jogo, principalmente ganhando)
- **Ganhando, a IA mantém a posse**, passa com mais cuidado e NÃO arrisca passes, dribles nem chutes a não ser que a chance de acerto seja > 70%. DEFINIDO (MOTOR, feito em 01/01: `protectingLead`, `PROTECT_LEAD_PARAMS`, reação tática `protectingLead`). Interpretação (PROVISÓRIA): passe = estimativa geométrica (tipo, linha, marcação do receptor, técnica); chute = chance de ir no alvo; cruzamento = chance de a bola chegar à área; drible (segurar sob marcação) = desligado.
