/** Conteúdo didático das aberturas mais comuns entre iniciantes. Chave: nome (ou prefixo) em inglês da base do Lichess. */
export interface Trap {
  name: string;
  /** Lances em SAN inglesa (validados nos testes com chess.js). */
  moves: string;
  /** O que acontece e como evitar. */
  explanation: string;
}

export interface OpeningInfo {
  ideas: string[];
  whitePlans: string[];
  blackPlans: string[];
  traps: Trap[];
}

export const OPENING_INFO: Record<string, OpeningInfo> = {
  "King's Pawn Game": {
    ideas: [
      'Os dois lados ocupam o centro com o peão do rei e liberam o bispo e a dama.',
      'É a base de várias aberturas clássicas: Italiana, Espanhola, Escocesa, Philidor, Petrov.',
    ],
    whitePlans: ['Desenvolver o cavalo para f3 atacando e5.', 'Colocar o bispo em c4 ou b5 e rocar cedo.'],
    blackPlans: ['Defender e5 com Cc6 (o lance mais natural).', 'Desenvolver os cavalos antes dos bispos e rocar.'],
    traps: [
      {
        name: 'Mate do Pastor',
        moves: '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#',
        explanation: 'A dama e o bispo miram f7, defendido só pelo rei. Contra Dh5, jogue 3...g6 ou 3...De7 (nunca 3...Cf6??).',
      },
    ],
  },
  'Italian Game': {
    ideas: [
      'O bispo em c4 mira a casa f7, o ponto fraco das pretas no começo da partida.',
      'Abertura muito "clássica": desenvolvimento rápido, roque e luta pelo centro com c3 e d4.',
    ],
    whitePlans: ['c3 e d4 para montar um centro de peões.', 'Roque pequeno e Te1 apoiando e4.', 'Na Giuoco Pianissimo (d3), manobra lenta com Cbd2–f1–g3.'],
    blackPlans: ['Bc5 espelhando o bispo branco, ou Cf6 (Dois Cavalos) contra-atacando e4.', 'Rocar rápido e preparar ...d5 para liberar o jogo.'],
    traps: [
      {
        name: 'Ataque Fígado Frito',
        moves: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. Nxf7 Kxf7 7. Qf3+',
        explanation: 'Depois de 5...Cxd5?! o cavalo branco sacrifica em f7 e o rei preto é puxado para o centro. Prefira 5...Ca5.',
      },
      {
        name: 'Mate de Légal',
        moves: '1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5#',
        explanation: 'As brancas "entregam" a dama; se as pretas aceitarem (5...Bxd1??), levam mate. O certo era 5...dxe5.',
      },
    ],
  },
  'Ruy Lopez': {
    ideas: [
      'O bispo em b5 pressiona o cavalo de c6, que defende o peão de e5.',
      'Uma das aberturas mais antigas e respeitadas: jogo posicional rico e de longo prazo.',
    ],
    whitePlans: ['Roque, Te1, c3 e d4 para dominar o centro.', 'Manobra típica do cavalo: Cb1–d2–f1–g3.'],
    blackPlans: ['3...a6 (Defesa Morphy) perguntando ao bispo, depois ...b5 e ...d6.', '3...Cf6 (Berlinense): sólido e muito defensivo.'],
    traps: [
      {
        name: 'Arca de Noé',
        moves: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 d6 5. d4 b5 6. Bb3 Nxd4 7. Nxd4 exd4 8. Qxd4 c5 9. Qd5 Be6 10. Qc6+ Bd7 11. Qd5 c4',
        explanation: 'Os peões pretos de a6, b5 e c4 prendem o bispo de b3. As brancas não devem capturar em d4 com a dama (8.Dxd4?); 8.c3 é o correto.',
      },
    ],
  },
  'Scotch Game': {
    ideas: ['As brancas abrem o centro imediatamente com 3.d4.', 'Jogo aberto e direto, com peças ativas.'],
    whitePlans: ['Recapturar em d4 com o cavalo e desenvolver rápido (Cc3, Bc4/Bd3, roque).', 'Aproveitar o espaço no centro.'],
    blackPlans: ['4...Cf6 ou 4...Bc5 atacando o cavalo central.', 'Trocar o cavalo de d4 e jogar ...d5 para igualar.'],
    traps: [],
  },
  'Four Knights Game': {
    ideas: ['Todos os cavalos saem antes dos bispos: um exemplo do princípio "cavalos antes dos bispos".', 'Posição simétrica e sólida.'],
    whitePlans: ['Bb5 (Espanhola dos Quatro Cavalos) ou d4 (Escocesa dos Quatro Cavalos).', 'Rocar e jogar d3/d4.'],
    blackPlans: ['Espelhar com ...Bb4 ou ...Bc5, rocar e jogar ...d6.', 'Cuidado com a simetria: quem joga primeiro ataca primeiro.'],
    traps: [],
  },
  "Bishop's Opening": {
    ideas: ['As brancas desenvolvem o bispo antes do cavalo, mirando f7 e mantendo a opção de jogar f4.', 'Pode transpor para a Italiana, a Vienense ou a Philidor.'],
    whitePlans: ['d3, Cf3 e roque; ou Cc3 e f4 para um ataque mais agressivo.', 'Manter a pressão na diagonal a2–g8.'],
    blackPlans: ['2...Cf6 (Defesa Berlinense) atacando e4.', '...c6 e ...d5 para ganhar o centro e "fechar" o bispo.'],
    traps: [
      {
        name: 'Mate do Pastor',
        moves: '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#',
        explanation: 'O lance 3...Cf6?? ignora a ameaça em f7. Contra Dh5, defenda com 3...g6 ou 3...De7.',
      },
    ],
  },
  'Vienna Game': {
    ideas: ['2.Cc3 protege e4 e prepara f4, como um Gambito do Rei "preparado".', 'Mistura de desenvolvimento e ataque.'],
    whitePlans: ['f4 para abrir a coluna f.', 'Bc4 mirando f7.'],
    blackPlans: ['2...Cf6 e ...d5 para contra-atacar no centro.', '2...Bc5 desenvolvendo e mirando g1.'],
    traps: [],
  },
  "King's Gambit": {
    ideas: ['As brancas oferecem o peão de f para abrir a coluna f e desviar o peão de e5.', 'Abertura romântica, cheia de ataque — e de riscos para os dois lados.'],
    whitePlans: ['Recuperar o peão de f4 e atacar pela coluna f.', 'Desenvolver rápido e rocar.'],
    blackPlans: ['Aceitar (2...exf4) e defender o peão com ...g5, ou devolver com ...d5.', 'Recusar com 2...Bc5, impedindo o roque branco.'],
    traps: [],
  },
  "Petrov's Defense": {
    ideas: ['As pretas contra-atacam e4 em vez de defender e5: espelho simétrico e muito sólido.', 'Conhecida como Defesa Russa.'],
    whitePlans: ['3.Cxe5 d6 4.Cf3 Cxe4 5.d4: pequena vantagem de espaço.', 'Desenvolver e rocar antes de forçar.'],
    blackPlans: ['3...d6 antes de capturar em e4 (nunca 3...Cxe4? direto).', 'Igualar com desenvolvimento simples.'],
    traps: [
      {
        name: 'Armadilha da cópia',
        moves: '1. e4 e5 2. Nf3 Nf6 3. Nxe5 Nxe4 4. Qe2 Nf6 5. Nc6+',
        explanation: 'Copiar com 3...Cxe4? é ruim: depois de 4.De2, se 4...Cf6??, o cavalo branco sai com xeque descoberto e ganha a dama.',
      },
      {
        name: 'Gambito Stafford (mate)',
        moves: '1. e4 e5 2. Nf3 Nf6 3. Nxe5 Nc6 4. Nxc6 dxc6 5. d3 Bc5 6. Bg5 Nxe4 7. Bxd8 Bxf2+ 8. Ke2 Bg4#',
        explanation: 'Se as brancas pegam a dama com 7.Bxd8??, levam mate. Contra o Stafford, jogue 5.d3 e 6.Be2.',
      },
    ],
  },
  'Philidor Defense': {
    ideas: ['As pretas defendem e5 com o peão de d6: sólido, mas um pouco passivo.', 'O bispo de f8 fica atrás dos peões no início.'],
    whitePlans: ['3.d4 atacando e5 e ganhando espaço.', 'Desenvolvimento rápido (Cc3, Bc4, roque) e pressão em f7.'],
    blackPlans: ['Manter o ponto e5 com ...Cd7 e ...Cgf6 (Linha Hanham).', 'Desenvolver ...Be7, rocar e buscar ...c6 e ...b5.'],
    traps: [
      {
        name: 'Mate de Légal',
        moves: '1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5#',
        explanation: 'Cravar o cavalo com ...Bg4 parece forte, mas a cravada não é absoluta: se as pretas pegam a dama, levam mate.',
      },
      {
        name: 'Ataque duplo em b7 e f7',
        moves: '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3',
        explanation: 'A dama ataca b7 e f7 ao mesmo tempo (como na famosa "partida da ópera" de Morphy). Cuidado com ...Bg4 trocando o bispo cedo.',
      },
    ],
  },
  'Sicilian Defense': {
    ideas: ['1...c5 luta pela casa d4 sem espelhar as brancas: posição desequilibrada.', 'A defesa mais popular contra 1.e4 no alto nível.'],
    whitePlans: ['Aberta: Cf3 e d4, trocando o peão c5 pelo de d4 e desenvolvendo rápido.', 'Ataque no lado do rei (f4, g4 ou roque grande + avanço de peões).'],
    blackPlans: ['Usar a coluna c semiaberta e a maioria de peões centrais.', 'Contra-ataque na ala da dama (...a6, ...b5).'],
    traps: [
      {
        name: 'Armadilha Siberiana (Smith-Morra)',
        moves: '1. e4 c5 2. d4 cxd4 3. c3 dxc3 4. Nxc3 Nc6 5. Nf3 e6 6. Bc4 Qc7 7. O-O Nf6 8. Qe2 Ng4 9. h3 Nd4',
        explanation: 'Depois de 9.h3??, o cavalo em d4 ataca a dama e as pretas ameaçam ...Dh2# — as brancas perdem a dama ou levam mate.',
      },
    ],
  },
  'French Defense': {
    ideas: ['1...e6 e 2...d5: as pretas desafiam e4 com uma corrente de peões sólida.', 'O bispo de c8 fica preso atrás dos peões ("bispo ruim").'],
    whitePlans: ['Ganhar espaço com e5 (Avanço) e atacar no lado do rei.', 'Desenvolvimento normal com Cc3 ou Cd2.'],
    blackPlans: ['Atacar a base da corrente branca com ...c5 e ...f6.', 'Encontrar um bom lugar para o bispo de c8 (...b6 e ...Ba6, ou trocá-lo).'],
    traps: [
      {
        name: 'Armadilha do Avanço (Bb5+)',
        moves: '1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Nc6 5. Nf3 Qb6 6. Bd3 cxd4 7. cxd4 Nxd4 8. Nxd4 Qxd4 9. Bb5+',
        explanation: 'Pegar o peão de d4 com o cavalo e a dama parece de graça, mas o xeque de bispo descobre a dama branca de d1 sobre a dama preta.',
      },
    ],
  },
  'Caro-Kann Defense': {
    ideas: ['1...c6 prepara ...d5 sem fechar o bispo de c8: muito sólido.', 'Estrutura de peões saudável para o final.'],
    whitePlans: ['Variante do Avanço (e5) ganhando espaço.', 'Variante Clássica: Cc3, capturar em e4 e desenvolver com tempo.'],
    blackPlans: ['Desenvolver o bispo para f5 ou g4 ANTES de ...e6.', 'Rocar e lutar com ...c5 ou ...e5 mais tarde.'],
    traps: [
      {
        name: 'Mate afogado em d6',
        moves: '1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nd7 5. Qe2 Ngf6 6. Nd6#',
        explanation: 'Com a dama branca em e2 cravando o peão de e7, o cavalo em d6 dá mate. Contra 5.De2, jogue 5...e6 ou 5...Cdf6.',
      },
    ],
  },
  'Scandinavian Defense': {
    ideas: ['1...d5 ataca e4 imediatamente; normalmente a dama preta recaptura em d5.', 'Posição simples e fácil de aprender.'],
    whitePlans: ['3.Cc3 ganhando tempo contra a dama.', 'Desenvolver rápido e aproveitar a vantagem de tempos.'],
    blackPlans: ['Colocar a dama em a5 ou d6 (fora do caminho) e desenvolver ...Cf6, ...Bf5/...Bg4, ...c6.', 'Estrutura sólida com ...c6 e ...e6.'],
    traps: [],
  },
  'Alekhine Defense': {
    ideas: ['1...Cf6 provoca os peões brancos a avançarem, para depois atacá-los.', 'Abertura "hipermoderna": controla o centro à distância.'],
    whitePlans: ['Ganhar espaço com e5, d4, c4 (e às vezes f4).', 'Manter o centro bem defendido.'],
    blackPlans: ['Atacar o centro avançado com ...d6, ...c5 ou ...f6.', 'Desenvolver os bispos para posições ativas.'],
    traps: [],
  },
  'Pirc Defense': {
    ideas: ['As pretas deixam as brancas montarem o centro e fianquetam o bispo em g7.', 'Contra-ataque posterior com ...e5 ou ...c5.'],
    whitePlans: ['Ataque com Be3, Dd2, Bh6 trocando o bispo de g7.', 'f4 e e5 (Ataque Austríaco).'],
    blackPlans: ['Rocar cedo e quebrar o centro com ...e5 ou ...c5.', 'Não ficar passivo: o contra-ataque central é essencial.'],
    traps: [],
  },
  "Queen's Pawn Game": {
    ideas: ['1.d4 abre caminho para o bispo de c1 e controla e5 e c5.', 'Leva a jogos mais fechados e posicionais que 1.e4.'],
    whitePlans: ['c4 (Gambito da Dama) ou sistemas como Londres e Colle.', 'Desenvolver com calma e rocar.'],
    blackPlans: ['1...d5 ou 1...Cf6 disputando o centro.', 'Desenvolvimento sólido: ...e6, ...Be7, roque.'],
    traps: [
      {
        name: 'Armadilha do Gambito Englund',
        moves: '1. d4 e5 2. dxe5 Nc6 3. Nf3 Qe7 4. Bf4 Qb4+ 5. Bd2 Qxb2 6. Bc3 Bb4 7. Qd2 Bxc3 8. Qxc3 Qc1#',
        explanation: 'O xeque em b4 ataca f4 e b2 ao mesmo tempo. Defender com 6.Bc3?? perde: depois das trocas, a dama preta dá mate em c1.',
      },
    ],
  },
  "Queen's Gambit": {
    ideas: ['2.c4 oferece um peão (que não é de graça) para desviar o peão de d5 do centro.', 'Uma das aberturas mais clássicas de 1.d4.'],
    whitePlans: ['Cc3, Bg5 e Cf3 pressionando d5.', 'Ataque de minoria na ala da dama (b4–b5).'],
    blackPlans: ['Recusar com 2...e6 (sólido) ou 2...c6 (Eslava).', 'Aceitar com 2...dxc4 e devolver o peão desenvolvendo rápido.'],
    traps: [],
  },
  "Queen's Gambit Declined": {
    ideas: ['2...e6 mantém o peão em d5 com firmeza; o bispo de c8 fica temporariamente preso.', 'Muito sólida, usada por campeões mundiais.'],
    whitePlans: ['Bg5 cravando o cavalo de f6, Cf3, e3, roque.', 'Variante das Trocas (cxd5) seguida de ataque de minoria.'],
    blackPlans: ['...Be7, ...O-O, ...Cbd7 e libertar o jogo com ...c5 ou ...e5.', 'Resolver o problema do bispo de c8 (...b6 e ...Bb7).'],
    traps: [
      {
        name: 'Armadilha do Elefante',
        moves: '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Nbd7 5. cxd5 exd5 6. Nxd5 Nxd5 7. Bxd8 Bb4+ 8. Qd2 Bxd2+ 9. Kxd2 Kxd8',
        explanation: 'O cavalo de f6 parece cravado, mas não está: 6.Cxd5?? perde uma peça porque 7.Bxd8 é respondido com Bb4+.',
      },
    ],
  },
  "Queen's Gambit Accepted": {
    ideas: ['2...dxc4 aceita o peão, mas as pretas normalmente não conseguem mantê-lo.', 'As brancas ganham o centro com e3/e4.'],
    whitePlans: ['e3 e Bxc4 recuperando o peão.', 'Usar o centro forte (e4, d4).'],
    blackPlans: ['Devolver o peão e desenvolver rápido (...Cf6, ...e6, ...c5).', 'Não tentar manter o peão com ...b5 cedo demais.'],
    traps: [
      {
        name: 'Segurar o peão com ...b5',
        moves: '1. d4 d5 2. c4 dxc4 3. e3 b5 4. a4 c6 5. axb5 cxb5 6. Qf3',
        explanation: 'Tentar segurar o peão com ...b5 abre a diagonal até a torre de a8: a dama em f3 ataca a8 e ganha material.',
      },
    ],
  },
  'Slav Defense': {
    ideas: ['2...c6 defende d5 sem trancar o bispo de c8.', 'Sólida e flexível.'],
    whitePlans: ['Cf3, Cc3 e e3; às vezes a4 para impedir ...b5.', 'Pressão no centro.'],
    blackPlans: ['...Bf5 ou ...Bg4 antes de ...e6.', 'Pegar em c4 no momento certo e jogar ...b5.'],
    traps: [],
  },
  "King's Indian Defense": {
    ideas: ['As pretas deixam as brancas ocuparem o centro, fianquetam o bispo (g7) e contra-atacam depois.', 'Posições complexas: as brancas atacam na ala da dama, as pretas no lado do rei.'],
    whitePlans: ['Grande centro com c4, d4, e4.', 'Expansão na ala da dama (c5, b4).'],
    blackPlans: ['Roque rápido e quebra central com ...e5 (ou ...c5).', 'Ataque com ...f5–f4 no lado do rei.'],
    traps: [],
  },
  'Nimzo-Indian Defense': {
    ideas: ['3...Bb4 crava o cavalo de c3, que controla e4.', 'As pretas aceitam trocar o bispo pelo cavalo para dobrar os peões brancos.'],
    whitePlans: ['e3 e desenvolvimento normal, ou Dc2 para evitar peões dobrados.', 'Usar o par de bispos.'],
    blackPlans: ['Controlar e4 com ...b6, ...Bb7 e ...Ce4.', 'Atacar os peões dobrados em c3/c4.'],
    traps: [],
  },
  'London System': {
    ideas: ['Esquema fácil de aprender: d4, Bf4, e3, c3, Cf3, Bd3, Cbd2.', 'Sólido e funciona contra quase tudo das pretas.'],
    whitePlans: ['Manter a "pirâmide" de peões e rocar.', 'Ataque no lado do rei com Ce5 e às vezes h4.'],
    blackPlans: ['...c5 e ...Db6 pressionando b2 e d4.', 'Trocar o bispo de f4 com ...Bd6.'],
    traps: [
      {
        name: 'Peão de b2 envenenado',
        moves: '1. d4 d5 2. Bf4 c5 3. e3 Qb6 4. Nf3 Qxb2',
        explanation: 'Com o bispo em f4, a casa b2 fica sem defesa. Contra ...Db6 jogue 4.Cc3 ou 4.Dc1 antes de 4.Cf3?.',
      },
    ],
  },
  'Dutch Defense': {
    ideas: ['1...f5 controla e4 e prepara ataque no lado do rei.', 'Enfraquece a diagonal do rei preto (e8–h5).'],
    whitePlans: ['Fianqueto (g3, Bg2) e controle de e4.', 'Explorar a fraqueza em e6 e na diagonal h5–e8.'],
    blackPlans: ['...Cf6, ...e6 e roque; ataque com ...De8–h5.', 'Variante Stonewall: peões em c6, d5, e6, f5.'],
    traps: [
      {
        name: 'Mate rápido em h5',
        moves: '1. d4 f5 2. Bg5 h6 3. Bh4 g5 4. e4 gxh4 5. Qh5#',
        explanation: 'Avançar os peões do roque (...h6, ...g5) e capturar o bispo abre a diagonal do rei: Dh5 é mate.',
      },
    ],
  },
  'English Opening': {
    ideas: ['1.c4 controla d5 pela lateral: "uma Siciliana com as cores invertidas".', 'Jogo flexível e posicional.'],
    whitePlans: ['Fianqueto com g3 e Bg2, Cc3 e pressão na diagonal longa.', 'Expansão na ala da dama.'],
    blackPlans: ['1...e5 ocupando o centro (Siciliana invertida).', '1...Cf6 e ...e6/...g6, transpondo para estruturas de 1.d4.'],
    traps: [],
  },
};

/** Info mais específica para um nome da base (procura do nome completo até a família). */
export function openingInfoFor(en: string): { key: string; info: OpeningInfo } | null {
  const parts = en.split(/:\s*|,\s*/);
  for (let n = parts.length; n >= 1; n--) {
    const key = n === 1 ? parts[0] : `${parts[0]}: ${parts.slice(1, n).join(', ')}`;
    if (OPENING_INFO[key]) return { key, info: OPENING_INFO[key] };
  }
  return null;
}
