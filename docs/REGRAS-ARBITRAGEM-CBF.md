# Regras de arbitragem aplicadas ao motor (25/12/2026)

## Fonte (e limitações de acesso)
- **CBF (cbf.com.br):** a página de arbitragem (https://www.cbf.com.br/a-cbf/arbitragem) só tem menus; o PDF "Regras de Futebol 2018/19" da CBF (https://conteudo.cbf.com.br/cdn/201812/20181205182028_192.pdf) **não pôde ser lido** (robots.txt inacessível). Consegui ler a página "Falta tática" (aplicação de regra padrão da arbitragem, 11/05/2017): https://www.cbf.com.br/a-cbf/noticias/aplicacao-regra-padrao-arbitragem/a/falta-tatica
- **IFAB (autor das regras que a CBF adota), Lei 12 e Lei 13, versão vigente (site em inglês):** https://www.theifab.com/laws/latest/fouls-and-misconduct/ e https://www.theifab.com/laws/latest/free-kicks/ ; mudanças 2026/27 em português do Brasil: https://downloads.theifab.com/downloads/changes-to-the-laws-of-the-game-202627-brazilian-portuguese (os PDFs completos em português do IFAB/afl.pt/FGF estavam bloqueados pela rede do ambiente). O texto das leis foi lido por resumo automático da página, não literalmente; **confirmar com o PDF em português**.
- Não consegui "recomendações de interpretação" próprias da CBF além da página de falta tática. Números (distâncias, velocidades, frequências) que a fonte não dá estão marcados PROVISÓRIO.

## O que a fonte diz (resumo)
**Regra 12 (Faltas e incorreções)**
- Falta direta: carga, salto, chute, empurrão, agressão, carrinho/rasteira, segurar, mão deliberada, etc., cometida de forma **descuidada** (sem cartão), **imprudente** (amarelo) ou com **força excessiva** (vermelho).
- **Jogo brusco grave** (carrinho/disputa que põe em risco o adversário ou usa força excessiva/brutalidade) = **expulsão**. **Conduta violenta** (força excessiva/brutalidade fora de disputa de bola) = expulsão.
- **Impedir ataque promissor (SPA)** com falta = **amarelo** (fora da área; na área, tentando jogar a bola, sem punição disciplinar — CBF 2017 e IFAB).
- **Anulação de chance clara de gol (DOGSO)**: avaliar (1) distância até o gol, (2) direção geral da jogada, (3) probabilidade de manter/ganhar o controle da bola, (4) posição e número de defensores. **Fora da área = vermelho.** **Na área (pênalti):** tentando jogar a bola = amarelo; agarrar/puxar/empurrar/sem possibilidade de jogar a bola = vermelho. Mão deliberada que nega gol = vermelho.
- 2 amarelos = expulsão. Vantagem: o cartão sai na próxima bola parada; sem vantagem em jogo brusco grave/conduta violenta/2º amarelo.

**Regra 13 (Tiros livres)**
- Bola **parada** até a cobrança; está em jogo quando chutada e se move claramente.
- Adversários a **≥ 9,15 m** da bola até ela estar em jogo (exceto o goleiro na linha de gol). Livre dentro da área adversária: adversários fora da área.
- Com **3 ou mais** defensores na barreira, atacantes a **≥ 1 m** dela (senão indireto para a defesa).

## O que foi aplicado (src/game-engine/fouls.ts, match.ts, types.ts)
- `disciplineFor(ctx, ...)` decide o cartão de cada falta (`resolveFoul`):
  1. **Jogo brusco grave**: sorteio `seriousFoulShare` (0,4% das faltas, ~0,09 por jogo — frequência CALIBRADA, não vem da fonte) → vermelho direto, `reason: 'seriousFoulPlay'`.
  2. **DOGSO** (`isDogso`, 4 critérios): falta a ≤ 32 m do gol, vítima com a bola, correndo ao gol (≥ 2 m/s), e **nenhum** outro defensor de linha à frente dela a ≤ 25 m e ≤ 14 m de largura. Fora da área → vermelho (`dogso`). Na área → 20% agarrando (vermelho `dogsoHolding`) e 80% tentando a bola (amarelo `dogsoAttempt`) — a divisão 20/80 é PROVISÓRIA (a fonte só dá o critério).
  3. **Ataque promissor** (`isPromisingAttack`, fora da área, a ≤ 40 m do gol, vítima com a bola a ≥ 4 m/s rumo ao gol, sem ser DOGSO) → amarelo `promisingAttack`. Os limiares são PROVISÓRIOS.
  4. Demais faltas: amarelo imprudente `reckless` com 14% (era 16%, o resto dos amarelos vem de 2 e 3).
  5. 2º amarelo → vermelho `secondYellow` (já existia).
- **Barreira (Regra 13)**: falta fora da área a ≤ 33 m do gol → `ball.freeKick.wall` = ids de 3 a 5 defensores (5 até 20 m, 4 até 27 m, 3 acima — tamanho PROVISÓRIO; a regra só fala em "3 ou mais") postos sobre a linha bola→centro do gol a 9,15 m (+0,1 m). Todo tiro livre: adversários de linha empurrados para ≥ 9,15 m a cada passo (`enforceFreeKickDistances`, chamada no `step`); atacantes a ≥ 1 m da barreira; a bola fica parada (já era: só o time que cobra a domina) até o cobrador pegá-la, quando o `freeKick` some e a barreira se desfaz.
- Eventos: mantidos (`foul`, `yellowCard`, `redCard`, `penalty`). **Novo campo opcional** `reason` em `yellowCard`/`redCard` (`CardReason`: `reckless`, `promisingAttack`, `dogsoAttempt`, `secondYellow`, `seriousFoulPlay`, `dogso`, `dogsoHolding`) e `ball.freeKick.wall?: string[]`. O texto do evento agora traz o motivo.
- Calibração medida (IA x IA com clubes demo, ~30 jogos de 90 min): ~23 faltas, ~3,5 amarelos (contando 2º amarelo), vermelhos diretos ~0,1–0,2 por jogo, pênaltis ~0,15 por jogo.

## TODO (não aplicado)
- **Conduta violenta** (agressão fora de disputa de bola): o motor não modela jogo sem bola violento; só entra via "jogo brusco grave".
- **Vantagem** (cartão na próxima bola parada; DOGSO com vantagem vira amarelo): o motor para o jogo em toda falta.
- Outras advertências (simulação, reclamação, retardar reinício, mão deliberada) e **mão na bola**.
- Tiro livre **indireto**, cobrança rápida, repetição da cobrança por invasão, goleiro expulso (hoje sem substituição) e pênalti com goleiro expulso.
- Falta tática deliberada via instrução `tacticalFouls`/`drawFouls` (item de instruções individuais) — ligar a `foulChance`.
- O cobrador do tiro livre direto ainda é "o jogador mais perto"; usar o atributo `freeKicks` e a barreira como obstáculo no chute (hoje o chute só é bloqueado se a trajetória cruzar um defensor).
- 2º amarelos (~0,5–0,9 por jogo) ainda altos: as faltas se concentram nos mesmos pressionadores (herdado da Fase 9).
