# ♞ Tutor de Xadrez

Web app (PWA, mobile-first) para jogadores iniciantes (rating ~400–1200). Analisa a partida em tempo real, explica os erros em
português, dá dicas progressivas e identifica a abertura. Tudo roda no navegador: sem backend, sem chave de API e funciona offline.

## Funcionalidades

- **Três modos:** tabuleiro livre (reproduzir uma partida de outro app), importar PGN (revisão completa) e jogar contra o computador (níveis 1–8).
- **Análise ao vivo:** Stockfish 17.1 (WASM, single-thread) num Web Worker, MultiPV 3, até profundidade 18, com barra de avaliação.
- **Classificação dos lances** por queda de chance de vitória (fórmula do Lichess): livro, melhor, excelente, bom, imprecisão (≥10%), erro (≥20%), capivarada (≥30%).
- **Revisão pós-partida:** gráfico de vantagem, precisão estilo Lichess, momentos decisivos, peças perdidas e PGN anotado (`?!`, `?`, `??`).
- **Detectores do tutor (`src/coach/`):** peça pendurada, garfo, cravada, espeto, ataque descoberto, mate em N, material na linha principal, princípios de abertura, segurança do rei e finais.
- **Dicas progressivas** em 3 níveis (pergunta guia → pista → solução), checklist de pensamento e modo treino.
- **Aberturas:** base `lichess-org/chess-openings` indexada por posição (reconhece transposições), nomes em português e conteúdo didático.
- **Persistência:** partidas, preferências e dicas usadas no IndexedDB, com evolução ao longo das partidas.

## Desenvolvimento

```bash
npm install      # também copia o Stockfish para public/engine e gera a base de aberturas
npm run dev      # servidor de desenvolvimento
npm test         # testes (Vitest)
npm run build    # build de produção em dist/ (com service worker)
npm run preview  # serve o build (para testar PWA/offline)
```

Os ícones do PWA são gerados com `node scripts/build-icons.mjs` (já estão em `public/icons`).

## Estrutura

```
src/
  engine/    Stockfish (Worker + UCI), análise ao vivo, revisão, computador
  coach/     classificação, detectores táticos/posicionais, dicas, checklist, explicações
  openings/  identificação de aberturas, nomes PT-BR, conteúdo didático
  components/ interface (React)
  store/     estado (Zustand) e persistência (IndexedDB)
scripts/     geração de dados em build-time (Stockfish, aberturas, ícones)
data/        base de aberturas do Lichess (TSV, CC0)
```

## Deploy na Vercel

O projeto já está configurado (`vercel.json`). Duas opções:

1. **Pelo GitHub:** envie o repositório para o GitHub e importe-o em vercel.com/new. A Vercel detecta Vite e usa `npm run build`.
2. **Pela CLI:**
   ```bash
   npm i -g vercel
   vercel          # primeiro deploy (preview), faz login e cria o projeto
   vercel --prod   # deploy de produção
   ```

## Licenças

O Tutor de Xadrez é distribuído sob a GNU GPL versão 3 (veja `LICENSE`), a mesma licença do Stockfish que ele inclui.

- Stockfish / Stockfish.js — GPLv3 (o app mostra os links para o código-fonte na tela "Sobre").
- lichess-org/chess-openings — CC0.
- chess.js — BSD-2-Clause · react-chessboard — MIT.
