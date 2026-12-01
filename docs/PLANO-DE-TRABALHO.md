# Futebol Manager — plano de trabalho dos agentes

Fonte de verdade das regras do jogo: `docs/documento-mestre.txt` (Documento Mestre v1.0).
Arquitetura e fases: `docs/projeto-do-jogo.txt`.

## Equipe
- **Agente MOTOR** — dono de `src/game-engine/` e `tests/engine/`. TypeScript puro, sem React, sem DOM, sem Electron.
- **Agente VISUAL** — dono de `src/ui/`, `index.html`, `scripts/build.mjs` e `tests/ui/`. React 19 + Canvas 2D.
- Nenhum agente edita os arquivos do outro. Pedidos vão para `docs/COMUNICACAO.md`.

## Regras do projeto (do Documento Mestre)
- Motor independente da interface (precisa rodar em Node e no navegador; futuro Electron/Android).
- Clubes, jogadores e nomes fictícios.
- Não confundir especificação aprovada com funcionalidade implementada.
- Não introduzir sistemas que não estão no Documento Mestre.
- Escolhas técnicas: a alternativa mais simples e leve.
- Não avançar de etapa sem testar a anterior.

## Ambiente (sem internet: não instalar pacotes)
- `node` 22, `npx tsx` (rodar TS), `npx tsc` (checar tipos), `esbuild` (bundle), `react`/`react-dom` 19, `playwright` + Chrome (`/usr/bin/google-chrome`).
- `node_modules` é um link para os pacotes já instalados. Não existe Vite nem Electron aqui: o Electron entra depois, no Windows do usuário. Por isso o protótipo atual roda no navegador (bundle esbuild → `dist/`).

## Decisão sobre o ZIP antigo (Touchline v0.1)
Era outro conceito (carreira de treinador). Aproveita-se só a ideia de textos em arquivo de traduções; o conceito de carreira fica fora. O Documento Mestre manda.

## Ordem das fases (protótipo jogável = fases 1 a 10)
1 Fundação · 2 Jogadores e clubes · 3 Escalação e formações · 4 Instruções táticas · 5 Movimentação · 6 Ações com a bola · 7 Finalizações e goleiros · 8 IA adversária · 9 Partida completa · 10 Interface de acompanhamento.

## Ao fim de cada sessão diária
Cada agente atualiza sua seção em `docs/STATUS.md` (o que foi feito, o que foi testado e como, o que falta, próximo passo).

## Revisões planejadas para a próxima versão (decisões do Ricardo)
- **Lista de posições detalhadas (30/11):** na fase de teste usa-se a lista ENXUTA de 10 posições (Goleiro, Lateral D, Lateral E, Zagueiro, Volante, Meia, Meia ofensivo, Ponta D, Ponta E, Centroavante). Ao fim do protótipo, verificar se funcionou bem e refazer a pergunta ao Ricardo (alternativas: média com 13 ou completa com 15 posições, com zagueiro/meia por lado).
