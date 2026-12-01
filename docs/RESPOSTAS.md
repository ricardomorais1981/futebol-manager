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
