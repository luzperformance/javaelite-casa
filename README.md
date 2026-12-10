# JavaElite Casa

Um cômodo 3D em blocos onde o seu personagem anda até o PC para abrir os estudos do [JavaElite](https://github.com/luzperformance/JavaElite). Também tem cafeteira, estante, planta e cama, que só mexem em medidores de energia e ânimo. Esses medidores são cosméticos.

É um jogo original: usa mecânicas do gênero (blocos, medidores de conforto, objetos que se usam), sem nomes, arte ou visual de jogos comerciais.

## Como roda

Pré-requisitos: Node.js >= 22.13.0.

```bash
npm install
cp .env.example .env   # ajuste VITE_JAVAELITE_URL
npm run dev            # http://localhost:5174/
npm run build          # gera dist/ (site estático)
```

## Integração com o JavaElite

A casa é um site estático separado. Os dois lados conversam só por link, sem save compartilhado:

| De → para | Link | O que acontece |
|---|---|---|
| JavaElite → casa | `?missao=E03&titulo=…` | O PC mostra a missão em aberto. É só texto para exibir. |
| casa → JavaElite | `?abrir=missao` | O JavaElite abre a missão em aberto. |
| casa → JavaElite | `?abrir=trilhas` | O JavaElite abre o mapa de trilhas. |

- Na casa, `VITE_JAVAELITE_URL` diz para onde o PC volta.
- No JavaElite, `JAVAELITE_CASA_URL` faz aparecer o item "Ir para casa".

## Regras

- A casa não grava progresso, não dá XP e não marca nada como feito. O progresso continua no JavaElite e o estado das issues continua no GitHub.
- Nada de JVM: os labs de Java rodam no IntelliJ de quem estuda.

## Estrutura

- `src/casa-scene.ts`: cena three.js (cômodo, personagem com caminhada A*/WASD, clique por raycast, luz pelo relógio local). Carregada sob demanda.
- `src/casa-objects.ts`: objetos e seus efeitos cosméticos.
- `src/vida.ts`: medidores de energia e ânimo, humor e acontecimentos leves da casa (só clima, sem DOM).
- `src/main.ts`: painel, medidores, avisos, rota sem WebGL e diálogo do PC.
- `src/link.ts`: contrato de link com o JavaElite.
- `src/study-issues.ts` e `src/study-issues.json`: issues-mãe de estudo (links e estado lido do retrato).
- `scripts/gerar-tarefas.mjs` (`npm run tarefas`, roda no `build`): lê do GitHub, só leitura, o estado e os labs feitos de cada issue e grava `src/tarefas.json`. Usa `GITHUB_TOKEN` se existir; sem rede, mantém o retrato anterior. Atrás de proxy, rode com `NODE_USE_ENV_PROXY=1`.
- `src/pc-screen.ts`: tela do monitor desenhada em canvas (missão, issues e relógio).

## Deploy

Todo push na `main` roda `.github/workflows/deploy-vps.yml`: build, teste da imagem nginx, envio para `/opt/javaelite-casa` na VPS do JavaElite e verificação em `https://casa.transformandoemsaude.com/`. O container entra na rede do Traefik já existente, sem portas publicadas. A release anterior fica em `/opt/javaelite-casa.previous`.

Secrets do environment `deploy` neste repo: `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY` (os mesmos do JavaElite), `VPS_KNOWN_HOSTS` (saída de `ssh-keyscan` lida no console da VPS) e, opcional, `ISSUES_TOKEN` (leitura das issues do JavaElite para o PC).
