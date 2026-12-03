# Futebol Manager — o que já foi feito e o que falta

Atualizado em 03/12/2026. Protótipo jogável = Fases 1 a 10 do Documento Mestre. Estimativa geral: ~50% do projeto.

## Já desenvolvido (e testado)
**Fase 1 — Fundação:** estrutura do projeto, motor em TypeScript independente da interface, build para navegador (esbuild), testes automáticos.
**Fase 2 — Jogadores e clubes:** atributos (técnicos, mentais, físicos e específicos do goleiro), clubes fictícios de demonstração, experiência por posição, lista enxuta de 10 posições.
**Fase 3 — Escalação e formações:** formações aprovadas, adequação à função, escalação dos 11 e reservas, substituições (até 5 trocas em 3 paradas mais o intervalo).
**Fase 4 — Instruções táticas:** instruções coletivas (compactação em linhas 10%/ponto e largura 5%/ponto, pressão, frequência de finalizações etc.); tática só muda com o jogo pausado.
**Fase 5 — Movimentação:** posicionamento com e sem posse, energia e cansaço, recuperação no intervalo, reserva entra com energia 100.
**Fase 6 — Ações com a bola:** passe curto, longo e lançamento, condução, drible, desarme, interceptação, pressão.
**Fase 7 (parcial) — Finalizações e goleiros:** decisão de chutar (média de 4 atributos × xG), xG calibrado pelo real (~25 chutes, ~2,5 gols, ~10% de conversão por jogo), chute para fora (Finalização e distância), bloqueios (~17%), trajetória do chute, defesa e rebote do goleiro, Posicionamento do goleiro ligado.
**Fase 8 (início) — IA adversária:** escolha da formação pelo maior encaixe do elenco e escalação dos 11.
**Fase 9 (parcial) — Partida completa:** 90 min em dois tempos, intervalo, laterais, tiros de meta e escanteios (só por rebote), estatísticas.
**Fase 10 — Interface:** campo em Canvas, placar, controles (velocidades 4x/8x/16x), abas Partida/Escalação/Tática, ficha do jogador, Modo análise (destaques e trajetória), estatísticas (posse, finalizações, para fora, bloqueadas, passes, desarmes, escanteios), resumo de fim de jogo, pausa automática no intervalo, adversário bloqueado (opcional), acessibilidade básica.

**Testes:** motor 110/110; interface: smoke test (Chrome headless) OK sem erros de console, teste unitário e `tsc` limpos.

## O que ainda falta
**Depende de respostas do Ricardo (o Documento Mestre não define):**
1. Faltas, cartões (amarelo/vermelho), pênaltis e falta direta.
2. Cálculo dos acréscimos.
3. Quando defesa do goleiro ou corte vira escanteio (hoje ~0 por jogo).
4. Cobrança de lateral e escanteio (hoje passe curto).
5. IA: como lê o adversário, muda instruções e faz trocas durante a partida.
6. Confirmar bloqueios ~17% (pedido ~15%).
7. Bloquear já a edição do time visitante?
8. Resumo de fim de jogo: mais informações ou esconder?

**Código a fazer depois das respostas:**
- Fase 7: desvio parcial, cabeceio, pênaltis, pesos do goleiro por situação, altura/curva da bola.
- Fase 8: leitura do adversário e adaptações durante o jogo; interface usar a escalação da IA por padrão.
- Fase 9: acréscimos, faltas, cartões, impedimento, pênaltis, prorrogação, sorteio da saída inicial, distância mínima do adversário na cobrança.
- Ajustes: frequência de finalizações individual; experiência por posição que cresce; revisar a lista de posições (13 ou 15) ao fim do protótipo.

**Depois do protótipo (Fases 11 a 14):** testes e equilíbrio, carreira e competições, administração do clube, preparação para lançamento (Electron/Windows, Steam, Android).

## Como abrir
- `Futebol-Manager-jogo.html`: abra no navegador (arquivo único, sem instalar nada).
- `Futebol-Manager-codigo-fonte.txt`: todo o código (motor, interface, scripts) em um arquivo.
- `Futebol-Manager-completo.zip`: projeto completo (código, testes, documentos, jogo pronto em `dist/`).
