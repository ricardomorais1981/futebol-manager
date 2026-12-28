# Arte do jogo — referências

## referencia-sprites-jogador.png (enviada pelo Ricardo em 28/12/2026)
Folha de EXEMPLO de movimentação dos jogadores (pixel art, camisa amarela/calção azul), com rótulos em português:
- **Jogador básico — 8 direções** (frente, diagonal frontal esquerda, lado esquerdo, diagonal traseira esquerda, trás, diagonal traseira direita, lado direito, diagonal frontal direita).
- **Corrida — 8 direções, 3–4 quadros por direção.**
- **Caminhada — 8 direções, 4 quadros por direção.**
- **Deslocamento lateral (defensivo) — para a direita e para a esquerda, 5 quadros cada.**
- **Andando de costas (defensivo atento) — 8 quadros.**
- **Ícone da bola** (opcional).

Uso: referência de estilo e de animações necessárias (não é a arte final). Para usar no jogo é preciso uma folha LIMPA (sem rótulos/molduras), com quadros de tamanho fixo e fundo transparente, e uma variação de cor por time. A bola do exemplo também serve de referência.

## Plano gráfico (VISUAL)
1. Hoje o campo desenha jogadores como círculos com número (Canvas 2D). Próximo passo: renderizar sprite do jogador escolhendo a direção (8 direções pelo ângulo do movimento) e o estado (parado, caminhada, corrida, lateral, de costas) pela velocidade e pela relação entre o movimento e a direção do corpo.
2. Bola no alto já cresce com a altura z (27/12).
3. Perguntas pendentes ao Ricardo em docs/RESPOSTAS.md / STATUS.md.
