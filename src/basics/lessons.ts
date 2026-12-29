/**
 * Lições do básico: do movimento das peças às primeiras táticas.
 * Cada lição alterna explicações (com o tabuleiro de exemplo) e tarefas que o aluno faz no tabuleiro.
 */

/** O que conta como acerto numa tarefa de um lance. */
export type Accept = string[] | 'mate' | 'xeque' | 'promover' | 'qualquer';

export type Step =
  /** Explicação. `show`: casa cujos lances aparecem marcados; `marks`: casas em destaque. */
  | { kind: 'texto'; text: string[]; fen: string; show?: string; marks?: string[]; arrows?: [string, string][] }
  /** Leve a peça até todas as estrelas. As peças do adversário (se houver) ficam paradas. */
  | { kind: 'estrelas'; text: string; fen: string; stars: string[] }
  /** Capture todas as peças do adversário, que ficam paradas. */
  | { kind: 'capturar'; text: string; fen: string }
  /** Encontre o lance. `wrong`: explicação para um lance errado específico (UCI). */
  | { kind: 'lance'; text: string; fen: string; accept: Accept; ok: string; hint: string; wrong?: Record<string, string> }
  /** Sequência: o aluno joga e o adversário responde sozinho, lance a lance. */
  | { kind: 'sequencia'; text: string; fen: string; line: SeqMove[]; ok: string };

/** Um lance do aluno numa sequência, com a explicação e a resposta do adversário. */
export interface SeqMove {
  /** Lance esperado (UCI). */
  you: string;
  /** Outros lances que também valem (a resposta do adversário continua a mesma). */
  also?: string[];
  /** Explicação depois do lance do aluno. */
  say: string;
  /** Dica se o aluno errar. */
  hint: string;
  /** Explicação para um lance errado específico (UCI). */
  wrong?: Record<string, string>;
  /** Resposta do adversário (UCI). */
  reply?: string;
  /** Comentário depois da resposta do adversário. */
  then?: string;
}

export interface BasicLesson {
  id: string;
  chapter: string;
  title: string;
  steps: Step[];
  /** Lado do aluno (o tabuleiro fica virado para ele). Padrão: brancas. */
  side?: 'w' | 'b';
}

const EMPTY = '8/8/8/8/8/8/8/8';
const w = (board: string) => `${board} w - - 0 1`;

export const BASIC_LESSONS: BasicLesson[] = [
  // ── As peças ──
  {
    id: 'torre',
    chapter: 'As peças',
    title: 'A torre',
    steps: [
      {
        kind: 'texto',
        fen: w('8/8/8/8/3R4/8/8/8'),
        show: 'd4',
        text: ['A torre anda em linha reta: para cima, para baixo e para os lados, quantas casas quiser.', 'Ela não pode pular outras peças.'],
      },
      { kind: 'estrelas', fen: w('8/8/8/8/8/8/8/R7'), stars: ['a5'], text: 'Toque na torre e depois na estrela para pegá-la.' },
      { kind: 'estrelas', fen: w('8/8/8/8/8/8/8/R7'), stars: ['a5', 'f5'], text: 'Pegue as duas estrelas.' },
      { kind: 'estrelas', fen: w('8/8/8/8/8/8/8/R7'), stars: ['h1', 'h8', 'c8', 'c3'], text: 'Pegue todas as estrelas com o menor número de lances.' },
    ],
  },
  {
    id: 'bispo',
    chapter: 'As peças',
    title: 'O bispo',
    steps: [
      {
        kind: 'texto',
        fen: w('8/8/8/8/3B4/8/8/8'),
        show: 'd4',
        text: ['O bispo anda na diagonal, quantas casas quiser.', 'Por isso ele fica sempre em casas da mesma cor: este bispo nunca vai pisar numa casa clara.'],
      },
      { kind: 'estrelas', fen: w('8/8/8/8/8/8/8/2B5'), stars: ['h6'], text: 'Leve o bispo até a estrela.' },
      { kind: 'estrelas', fen: w('8/8/8/8/8/8/8/2B5'), stars: ['a3', 'e7', 'h4'], text: 'Pegue as três estrelas.' },
    ],
  },
  {
    id: 'dama',
    chapter: 'As peças',
    title: 'A dama',
    steps: [
      {
        kind: 'texto',
        fen: w('8/8/8/8/3Q4/8/8/8'),
        show: 'd4',
        text: ['A dama junta a torre e o bispo: anda em linha reta e na diagonal, quantas casas quiser.', 'É a peça mais forte do jogo.'],
      },
      { kind: 'estrelas', fen: w('8/8/8/8/8/8/8/3Q4'), stars: ['d7', 'a4', 'e8'], text: 'Pegue as estrelas com a dama.' },
      { kind: 'estrelas', fen: w('8/8/8/8/8/8/8/3Q4'), stars: ['h5', 'b7', 'b2', 'g2'], text: 'Mais uma: use poucos lances.' },
    ],
  },
  {
    id: 'rei',
    chapter: 'As peças',
    title: 'O rei',
    steps: [
      {
        kind: 'texto',
        fen: w('8/8/8/8/4K3/8/8/8'),
        show: 'e4',
        text: ['O rei anda uma casa para qualquer lado.', 'Ele é a peça mais importante: se o rei for capturado sem poder escapar (xeque-mate), a partida acaba.'],
      },
      { kind: 'estrelas', fen: w('8/8/8/8/8/8/8/4K3'), stars: ['e2', 'f3', 'g3', 'h4'], text: 'Passeie com o rei pelas estrelas.' },
    ],
  },
  {
    id: 'cavalo',
    chapter: 'As peças',
    title: 'O cavalo',
    steps: [
      {
        kind: 'texto',
        fen: w('8/8/8/8/3N4/8/8/8'),
        show: 'd4',
        text: ['O cavalo anda em "L": duas casas numa direção e uma para o lado.', 'Ele sempre muda a cor da casa em que está.'],
      },
      {
        kind: 'texto',
        fen: w('8/8/8/2PPP3/2PNP3/2PPP3/8/8'),
        show: 'd4',
        text: ['O cavalo é a única peça que pula as outras: mesmo cercado, ele sai.'],
      },
      { kind: 'estrelas', fen: w('8/8/8/8/8/8/8/1N6'), stars: ['c3', 'd5', 'f6'], text: 'Pegue as estrelas pulando com o cavalo.' },
      { kind: 'estrelas', fen: w('8/8/8/8/8/8/8/6N1'), stars: ['h3', 'g5', 'e6', 'c7'], text: 'Agora este caminho.' },
    ],
  },
  {
    id: 'peao',
    chapter: 'As peças',
    title: 'O peão',
    steps: [
      {
        kind: 'texto',
        fen: w('8/8/8/8/8/8/4P3/8'),
        show: 'e2',
        text: ['O peão anda só para a frente, uma casa.', 'No primeiro lance de cada peão, ele pode andar duas casas.', 'O peão nunca volta.'],
      },
      { kind: 'estrelas', fen: w('8/8/8/8/8/8/4P3/8'), stars: ['e4', 'e6'], text: 'Avance o peão até as estrelas.' },
      {
        kind: 'texto',
        fen: w('8/8/8/3n1n2/4P3/8/8/8'),
        show: 'e4',
        text: ['O peão anda reto, mas captura na diagonal, uma casa para a frente.', 'Se houver uma peça bem na frente dele, ele fica bloqueado.'],
      },
      { kind: 'capturar', fen: w('8/8/8/3n4/4n3/3n4/2P5/8'), text: 'Capture as peças pretas com o peão. Elas não se mexem neste exercício.' },
    ],
  },

  // ── Capturas ──
  {
    id: 'valor',
    chapter: 'Capturas',
    title: 'O valor das peças',
    steps: [
      {
        kind: 'texto',
        fen: w('8/8/8/8/8/8/8/PNBRQK2'),
        text: [
          'Para capturar, basta mover a sua peça para a casa de uma peça adversária.',
          'As peças valem pontos diferentes: peão 1, cavalo 3, bispo 3, torre 5 e dama 9. O rei não tem preço: perdê-lo é perder a partida.',
          'Trocar uma peça sua por outra de mais valor é bom negócio.',
        ],
      },
      { kind: 'capturar', fen: w('8/8/8/p6n/8/8/8/R3b3'), text: 'Capture todas as peças pretas com a torre.' },
      { kind: 'capturar', fen: w('3r4/8/1b6/8/8/8/6n1/3Q4'), text: 'Agora com a dama.' },
      {
        kind: 'lance',
        fen: '7k/8/5r2/2p5/4N3/8/8/6K1 w - - 0 1',
        accept: ['e4f6'],
        text: 'O cavalo pode capturar duas peças. Escolha a que vale mais.',
        ok: 'Isso! A torre vale 5 pontos; o peão, só 1.',
        hint: 'Compare: torre (5) ou peão (1)?',
        wrong: { e4c5: 'Você ganhou 1 ponto, mas a torre vale 5.' },
      },
    ],
  },
  {
    id: 'defendida',
    chapter: 'Capturas',
    title: 'Peça defendida',
    steps: [
      {
        kind: 'texto',
        fen: '6k1/8/4p3/3p4/8/8/8/3Q2K1 w - - 0 1',
        arrows: [['e6', 'd5']],
        text: [
          'Uma peça está defendida quando, se você capturá-la, o adversário pode capturar de volta.',
          'Aqui o peão de d5 está defendido pelo peão de e6. Se a dama capturar em d5, o peão captura a dama: você ganha 1 ponto e perde 9.',
        ],
      },
      {
        kind: 'lance',
        fen: '6k1/8/4p3/3p3n/8/8/8/3Q2K1 w - - 0 1',
        accept: ['d1h5'],
        text: 'Uma das peças pretas está sem defesa. Capture-a com a dama.',
        ok: 'Muito bem! Ninguém defende o cavalo: você ganhou 3 pontos sem perder nada.',
        hint: 'Olhe o cavalo em h5: quem pode capturar a dama lá?',
        wrong: { d1d5: 'O peão de e6 defende d5: ele captura a sua dama. Procure a peça sem defesa.' },
      },
    ],
  },

  // ── Regras especiais ──
  {
    id: 'xeque',
    chapter: 'Regras especiais',
    title: 'Xeque',
    steps: [
      {
        kind: 'texto',
        fen: '4k3/8/8/8/8/8/8/4R1K1 w - - 0 1',
        arrows: [['e1', 'e8']],
        text: ['Quando uma peça ataca o rei, é xeque.', 'Quem leva xeque é obrigado a se livrar dele no lance seguinte.'],
      },
      { kind: 'lance', fen: '4k3/8/8/8/8/8/8/R5K1 w - - 0 1', accept: 'xeque', text: 'Dê xeque no rei preto com a torre.', ok: 'Xeque! A torre ataca o rei.', hint: 'A torre ataca em linha reta: coloque-a na mesma linha ou coluna do rei.' },
      {
        kind: 'texto',
        fen: '4k1r1/8/8/8/8/8/8/6K1 w - - 0 1',
        arrows: [['g8', 'g1']],
        text: ['Há três jeitos de sair do xeque:', '1. Fugir com o rei. 2. Colocar uma peça no caminho. 3. Capturar a peça que dá o xeque.'],
      },
      { kind: 'lance', fen: '4k1r1/8/8/8/8/8/8/6K1 w - - 0 1', accept: 'qualquer', text: 'A torre dá xeque no seu rei. Fuja com o rei.', ok: 'Fugiu! O rei saiu da coluna da torre.', hint: 'Saia da coluna g.' },
      { kind: 'lance', fen: '4k1r1/8/8/8/8/8/8/2B3K1 w - - 0 1', accept: ['c1g5'], text: 'Agora bloqueie o xeque com o bispo.', ok: 'Bloqueado! O bispo fica entre a torre e o rei.', hint: 'O bispo pode chegar à coluna g pela diagonal.' },
      { kind: 'lance', fen: '4k1r1/4N3/8/8/8/8/8/6K1 w - - 0 1', accept: ['e7g8'], text: 'Desta vez, capture a peça que dá o xeque.', ok: 'Capturou! O cavalo eliminou a torre.', hint: 'O cavalo alcança g8.' },
    ],
  },
  {
    id: 'roque',
    chapter: 'Regras especiais',
    title: 'O roque',
    steps: [
      {
        kind: 'texto',
        fen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1',
        arrows: [['e1', 'g1'], ['e1', 'c1']],
        text: [
          'O roque é um lance especial do rei com a torre: o rei anda duas casas para o lado e a torre pula para o outro lado dele.',
          'Ele protege o rei e coloca a torre em jogo. Para fazer o roque, mova o rei duas casas.',
        ],
      },
      { kind: 'lance', fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', accept: ['e1g1'], text: 'Faça o roque pequeno (para o lado da torre mais próxima).', ok: 'Roque pequeno feito!', hint: 'Mova o rei duas casas para a direita, até g1.' },
      { kind: 'lance', fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', accept: ['e1c1'], text: 'Agora o roque grande.', ok: 'Roque grande feito!', hint: 'Mova o rei duas casas para a esquerda, até c1.' },
      {
        kind: 'texto',
        fen: '4k3/8/8/8/2b5/8/8/R3K2R w KQ - 0 1',
        arrows: [['c4', 'f1']],
        text: [
          'O roque só vale se o rei e a torre ainda não se mexeram e não há peças entre eles.',
          'E o rei não pode estar em xeque, passar por uma casa atacada nem terminar em xeque. Aqui o bispo ataca f1: o roque pequeno está proibido.',
        ],
      },
      { kind: 'lance', fen: '4k3/8/8/8/2b5/8/8/R3K2R w KQ - 0 1', accept: ['e1c1'], text: 'Faça o roque que é permitido.', ok: 'Isso! O roque grande não passa por nenhuma casa atacada.', hint: 'O bispo ataca f1, no caminho do roque pequeno.' },
    ],
  },
  {
    id: 'promocao',
    chapter: 'Regras especiais',
    title: 'Promoção e en passant',
    steps: [
      {
        kind: 'texto',
        fen: '7k/4P3/8/8/8/8/8/6K1 w - - 0 1',
        arrows: [['e7', 'e8']],
        text: ['Quando o peão chega à última fileira, ele vira outra peça: quase sempre uma dama. Isso é a promoção.'],
      },
      { kind: 'lance', fen: '7k/4P3/8/8/8/8/8/6K1 w - - 0 1', accept: 'promover', text: 'Promova o peão.', ok: 'Nova dama! O peão virou a peça mais forte.', hint: 'Avance o peão até a última fileira.' },
      {
        kind: 'texto',
        fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
        arrows: [['e5', 'd6']],
        text: [
          'En passant: o peão preto acabou de andar duas casas e parou ao lado do seu peão.',
          'Só neste lance, o seu peão pode capturá-lo como se ele tivesse andado uma casa só, indo para d6.',
        ],
      },
      { kind: 'lance', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', accept: ['e5d6'], text: 'Capture en passant.', ok: 'En passant! O peão preto saiu do tabuleiro.', hint: 'Mova o seu peão na diagonal, para d6.' },
    ],
  },

  // ── Xeque-mate ──
  {
    id: 'mate',
    chapter: 'Xeque-mate',
    title: 'Xeque-mate',
    steps: [
      {
        kind: 'texto',
        fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1',
        arrows: [['a1', 'a8']],
        text: [
          'Xeque-mate é o xeque do qual o rei não consegue sair: não foge, não bloqueia, não captura. Quem dá o mate vence.',
          'Aqui os próprios peões prendem o rei preto. A torre em a8 dá mate: é o "mate do corredor".',
        ],
      },
      { kind: 'lance', fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', accept: 'mate', text: 'Dê o xeque-mate.', ok: 'Xeque-mate! O rei não tem para onde ir.', hint: 'Leve a torre para a última fileira.' },
      { kind: 'lance', fen: '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1', accept: 'mate', text: 'Dê mate com a dama. O seu rei ajuda.', ok: 'Mate! O rei branco cuida de g7 e h7; a dama, da última fileira.', hint: 'A dama pode dar xeque pela última fileira.' },
      { kind: 'lance', fen: 'k7/8/1K6/8/8/8/8/7Q w - - 0 1', accept: 'mate', text: 'Mais um mate com dama e rei.', ok: 'Mate! O rei branco tira as casas a7 e b7.', hint: 'Dê xeque pela oitava fileira.' },
    ],
  },
  {
    id: 'empate',
    chapter: 'Xeque-mate',
    title: 'Afogamento e empates',
    steps: [
      {
        kind: 'texto',
        fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1',
        text: [
          'Cuidado com o afogamento: é a vez das pretas, o rei NÃO está em xeque, mas não tem nenhum lance.',
          'Isso é empate! As brancas tinham uma dama a mais e jogaram fora a vitória.',
        ],
      },
      {
        kind: 'lance',
        fen: '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1',
        accept: 'mate',
        text: 'Dê mate, sem afogar o rei preto.',
        ok: 'Mate! Antes de cada lance, confira se o adversário ainda tem algum lance.',
        hint: 'Dê xeque pela última fileira.',
      },
      {
        kind: 'texto',
        fen: w('8/8/8/3k4/8/3K4/8/8'),
        text: [
          'Outros empates: quando a mesma posição se repete três vezes, quando ninguém tem peças para dar mate (por exemplo, só os dois reis) e quando os jogadores combinam.',
        ],
      },
    ],
  },

  // ── Como começar ──
  {
    id: 'abertura',
    chapter: 'Como começar',
    title: 'Os primeiros lances',
    steps: [
      {
        kind: 'texto',
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        marks: ['d4', 'e4', 'd5', 'e5'],
        text: ['As quatro casas do meio são o centro. Peças no centro alcançam mais casas e atrapalham o adversário.', 'Comece ocupando o centro com um peão.'],
      },
      {
        kind: 'lance',
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        accept: ['e2e4', 'd2d4'],
        text: 'Faça o primeiro lance: ocupe o centro com um peão.',
        ok: 'Ótimo! Além de ocupar o centro, o peão abre caminho para o bispo e a dama.',
        hint: 'Avance o peão do rei ou o da dama duas casas.',
      },
      {
        kind: 'texto',
        fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
        arrows: [['g1', 'f3'], ['f1', 'c4']],
        text: ['Depois, tire os cavalos e os bispos da primeira fileira: isso é desenvolver.', 'Evite sair com a dama logo no começo: ela vira alvo das peças menores.'],
      },
      {
        kind: 'lance',
        fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
        accept: ['g1f3', 'b1c3', 'f1c4', 'f1b5'],
        text: 'Desenvolva um cavalo ou um bispo.',
        ok: 'Boa! Uma peça a mais em jogo.',
        hint: 'O cavalo do rei em f3 é o lance mais comum.',
        wrong: { d1h5: 'A dama sai cedo demais: o cavalo de g8 ou outras peças vão atacá-la e você perde tempo.', d1f3: 'A dama sai cedo demais e ainda tira a melhor casa do cavalo.' },
      },
      {
        kind: 'lance',
        fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 1 5',
        accept: ['e1g1'],
        text: 'As peças do lado do rei já saíram. Proteja o rei.',
        ok: 'Roque! O rei fica seguro e a torre entra em jogo. Resumo: centro, desenvolvimento e roque.',
        hint: 'É hora do roque pequeno.',
      },
    ],
  },

  // ── Táticas básicas ──
  {
    id: 'pendurada',
    chapter: 'Táticas básicas',
    title: 'Peça pendurada',
    steps: [
      {
        kind: 'texto',
        fen: '4k3/8/8/3q4/8/8/6B1/4K3 w - - 0 1',
        arrows: [['g2', 'd5']],
        text: ['Uma peça "pendurada" está atacada e sem defesa: dá para capturá-la de graça.', 'Antes de cada lance, pergunte: o adversário deixou alguma peça pendurada? E eu?'],
      },
      { kind: 'lance', fen: '4k3/8/8/3q4/8/8/6B1/4K3 w - - 0 1', accept: ['g2d5'], text: 'Capture a peça pendurada.', ok: 'Dama de graça! 9 pontos.', hint: 'O bispo de g2 olha a diagonal longa.' },
      {
        kind: 'lance',
        fen: '4k2r/1n6/b7/8/8/8/1Q6/4K3 w - - 0 1',
        accept: ['b2h8'],
        text: 'A dama ataca duas peças. Qual delas está pendurada?',
        ok: 'Isso! Ninguém defendia a torre: 5 pontos e ainda é xeque.',
        hint: 'Quem defende o cavalo? E a torre?',
        wrong: { b2b7: 'O bispo de a6 defende o cavalo: ele captura a sua dama.' },
      },
    ],
  },
  {
    id: 'garfo',
    chapter: 'Táticas básicas',
    title: 'Garfo',
    steps: [
      {
        kind: 'texto',
        fen: '4k3/2N5/8/1q6/8/8/8/4K3 b - - 0 1',
        arrows: [['c7', 'e8'], ['c7', 'b5']],
        text: ['Garfo é atacar duas peças ao mesmo tempo. O adversário só consegue salvar uma.', 'O cavalo é ótimo nisso. Aqui ele dá xeque e ataca a dama: o rei foge e a dama cai.'],
      },
      { kind: 'lance', fen: '4k3/8/8/1q1N4/8/8/8/4K3 w - - 0 1', accept: ['d5c7'], text: 'Dê um garfo com o cavalo: ataque o rei e a dama.', ok: 'Garfo! Depois que o rei sair do xeque, o cavalo captura a dama.', hint: 'Procure a casa de onde o cavalo ataca e8 e b5 ao mesmo tempo.' },
      { kind: 'lance', fen: 'r3k3/8/8/8/8/8/8/4K2Q w - - 0 1', accept: ['h1e4'], text: 'Agora um garfo com a dama: xeque e ataque à torre.', ok: 'Garfo de dama! O rei sai do xeque e a torre de a8 cai.', hint: 'Do centro, a dama pode atacar e8 e a8 pelas linhas.' },
    ],
  },
  {
    id: 'cravada',
    chapter: 'Táticas básicas',
    title: 'Cravada',
    steps: [
      {
        kind: 'texto',
        fen: '4k3/8/2n5/1B6/8/8/8/4K3 b - - 0 1',
        arrows: [['b5', 'e8']],
        text: [
          'Cravada: uma peça não pode sair do lugar porque deixaria uma peça mais valiosa atrás dela exposta.',
          'Aqui o cavalo não pode se mexer: se sair, o bispo ataca o rei. É proibido deixar o próprio rei em xeque.',
        ],
      },
      { kind: 'lance', fen: '4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', accept: ['f1b5'], text: 'Crave o cavalo no rei com o bispo.', ok: 'Cravado! O cavalo está preso na frente do rei.', hint: 'Coloque o bispo na mesma diagonal do cavalo e do rei.' },
      {
        kind: 'texto',
        fen: w(EMPTY),
        text: ['Você terminou o básico! 🎉', 'Agora pratique: jogue contra o computador no nível 1 ou 2 e resolva os puzzles de "Peça pendurada", "Garfo" e "Mate em 1" na aba 🧩 Puzzles.'],
      },
    ],
  },
];

/** Lições na ordem, agrupadas por capítulo. */
export function chapters(list: BasicLesson[] = BASIC_LESSONS): { chapter: string; lessons: BasicLesson[] }[] {
  const out: { chapter: string; lessons: BasicLesson[] }[] = [];
  for (const l of list) {
    const last = out.at(-1);
    if (last?.chapter === l.chapter) last.lessons.push(l);
    else out.push({ chapter: l.chapter, lessons: [l] });
  }
  return out;
}
