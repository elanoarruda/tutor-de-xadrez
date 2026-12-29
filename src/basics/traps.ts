/**
 * Armadilhas de abertura: golpes rápidos que dão mate ou ganham peças logo no começo,
 * e como não cair neles. O aluno joga a sequência; o adversário responde sozinho.
 */
import { Chess } from 'chess.js';
import type { BasicLesson } from './lessons';

/** Posição depois dos lances (SAN, em inglês) a partir do início. */
function after(sans: string): string {
  const c = new Chess();
  for (const s of sans.split(' ').filter(Boolean)) c.move(s);
  return c.fen();
}

const START = new Chess().fen();

export const TRAP_LESSONS: BasicLesson[] = [
  // ── Mates rápidos ──
  {
    id: 'arm-louco',
    chapter: 'Mates rápidos',
    title: 'Mate do Louco (2 lances)',
    side: 'b',
    steps: [
      {
        kind: 'texto',
        fen: START,
        marks: ['f2', 'g2'],
        arrows: [['e1', 'h4']],
        text: [
          'O mate mais rápido do xadrez acontece em só 2 lances.',
          'Ele aparece quando as brancas mexem os peões f e g logo no começo: a diagonal que leva ao rei (de h4 até e1) fica aberta.',
        ],
      },
      {
        kind: 'sequencia',
        fen: after('f3'),
        text: 'As brancas jogaram f3. Você está com as pretas: libere a sua dama.',
        line: [
          {
            you: 'e7e5',
            also: ['e7e6'],
            say: 'Isso! Agora a dama já enxerga h4.',
            hint: 'Avance o peão que está na frente do rei: ele libera a diagonal da dama.',
            reply: 'g2g4',
            then: 'As brancas jogaram g4 e abriram de vez a diagonal do rei.',
          },
          {
            you: 'd8h4',
            say: 'Xeque-mate! Nenhuma peça branca pode capturar a dama ou ficar no caminho, e o rei não tem para onde ir.',
            hint: 'Dê xeque com a dama na diagonal que vai até o rei.',
          },
        ],
        ok: 'Regra para a vida: no começo do jogo, deixe os peões f e g do seu rei em paz.',
      },
    ],
  },
  {
    id: 'arm-pastor',
    chapter: 'Mates rápidos',
    title: 'Mate do Pastor',
    steps: [
      {
        kind: 'texto',
        fen: START,
        marks: ['f7'],
        arrows: [
          ['d1', 'h5'],
          ['f1', 'c4'],
        ],
        text: [
          'O Mate do Pastor é a armadilha mais famosa entre iniciantes.',
          'A dama e o bispo atacam juntos a casa f7. No começo do jogo, só o rei defende essa casa.',
        ],
      },
      {
        kind: 'sequencia',
        fen: START,
        text: 'Você está com as brancas. Monte o ataque contra f7.',
        line: [
          {
            you: 'e2e4',
            say: 'O peão abre caminho para a dama e para o bispo.',
            hint: 'Avance o peão do rei duas casas.',
            reply: 'e7e5',
          },
          {
            you: 'f1c4',
            say: 'O bispo já mira f7.',
            hint: 'Coloque o bispo na diagonal que aponta para f7.',
            reply: 'b8c6',
          },
          {
            you: 'd1h5',
            say: 'Agora a dama e o bispo atacam f7 juntos. A ameaça é Dxf7, xeque-mate.',
            hint: 'Leve a dama para h5: de lá ela também ataca f7.',
            reply: 'g8f6',
            then: 'As pretas atacaram a sua dama, mas esqueceram de defender f7!',
          },
          {
            you: 'h5f7',
            say: 'Xeque-mate! O bispo protege a dama, então o rei não pode capturá-la.',
            hint: 'Capture o peão de f7 com a dama.',
          },
        ],
        ok: 'Funciona contra quem não presta atenção. Contra quem sabe se defender, a dama que sai cedo vira alvo: veja na próxima lição.',
      },
    ],
  },
  {
    id: 'arm-defesa-pastor',
    chapter: 'Mates rápidos',
    title: 'Defenda-se do Mate do Pastor',
    side: 'b',
    steps: [
      {
        kind: 'texto',
        fen: after('e4 e5 Bc4 Nc6 Qh5'),
        marks: ['f7'],
        arrows: [
          ['h5', 'f7'],
          ['c4', 'f7'],
        ],
        text: [
          'Agora é você que está com as pretas, e as brancas tentam o Mate do Pastor.',
          'A dama em h5 e o bispo em c4 ameaçam Dxf7, xeque-mate. Você precisa defender f7 ou fechar o caminho da dama.',
        ],
      },
      {
        kind: 'lance',
        fen: after('e4 e5 Bc4 Nc6 Qh5'),
        text: 'Impeça o mate.',
        accept: ['g7g6', 'd8e7', 'd8f6', 'g8h6'],
        ok: 'Isso! O mate não funciona mais. Os melhores lances aqui são g6 (fecha o caminho da dama) e De7 (defende f7).',
        hint: 'Defenda f7 com uma peça, ou ponha um peão no caminho entre a dama e f7.',
        wrong: {
          g8f6: 'Cf6 ataca a dama, mas deixa f7 sem defesa: Dxf7 é xeque-mate!',
          d7d6: 'd6 libera o seu bispo, mas não defende f7: Dxf7 é xeque-mate.',
        },
      },
      {
        kind: 'sequencia',
        fen: after('e4 e5 Bc4 Nc6 Qh5 g6 Qf3'),
        text: 'Depois de 3...g6, a dama costuma ir para f3, e a ameaça em f7 volta! Defenda de novo, de preferência desenvolvendo uma peça.',
        line: [
          {
            you: 'g8f6',
            also: ['d8f6', 'd8e7'],
            say: 'Perfeito: f7 está defendido de novo.',
            hint: 'O cavalo de g8 pode ficar no caminho da dama.',
          },
        ],
        ok: 'O melhor aqui é Cf6: defende f7 e ainda desenvolve uma peça. A dama branca saiu cedo, perdeu tempo e ainda vai ser atacada pelas suas peças.',
      },
    ],
  },
  {
    id: 'arm-legal',
    chapter: 'Mates rápidos',
    title: 'Mate de Légal',
    steps: [
      {
        kind: 'texto',
        fen: after('e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6'),
        marks: ['f3'],
        arrows: [['g4', 'd1']],
        text: [
          'Uma armadilha com mais de 250 anos. Depois de 1.e4 e5 2.Cf3 d6 3.Bc4 Bg4 4.Cc3 g6, o bispo preto de g4 crava o cavalo de f3 contra a dama.',
          'Parece que o cavalo não pode sair… mas pode! Se as pretas capturarem a dama, levam xeque-mate.',
        ],
      },
      {
        kind: 'sequencia',
        fen: after('e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6'),
        text: 'Você está com as brancas. Arme o golpe.',
        line: [
          {
            you: 'f3e5',
            say: 'Você deixou a sua dama para ser capturada! Se as pretas aceitarem, vem o mate.',
            hint: 'Capture o peão de e5 com o cavalo de f3, mesmo cravado.',
            reply: 'g4d1',
            then: 'As pretas pegaram a dama… e caíram na armadilha.',
          },
          {
            you: 'c4f7',
            say: 'Xeque! O rei só tem uma casa para ir: e7.',
            hint: 'Dê xeque com o bispo em f7.',
            reply: 'e8e7',
          },
          {
            you: 'c3d5',
            say: 'Xeque-mate só com peças menores! A dama foi um presente que ganhou o jogo.',
            hint: 'O outro cavalo dá o último xeque.',
          },
        ],
        ok: 'Com as pretas, a defesa é não pegar a dama: depois de 5.Cxe5, jogue 5...dxe5 e perca só um peão.',
      },
    ],
  },
  {
    id: 'arm-englund',
    chapter: 'Mates rápidos',
    title: 'Armadilha do Gambito Englund',
    side: 'b',
    steps: [
      {
        kind: 'texto',
        fen: after('d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4'),
        marks: ['b2', 'c1'],
        text: [
          'Depois de 1.d4 e5 2.dxe5 Cc6 3.Cf3 De7 4.Bf4, as brancas defenderam o peão de e5.',
          'Mas o bispo saiu de c1 e deixou o peão b2 e a primeira fileira mais fracos. Veja como isso pode terminar em mate.',
        ],
      },
      {
        kind: 'sequencia',
        fen: after('d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4'),
        text: 'Você está com as pretas. Ataque com a dama.',
        line: [
          {
            you: 'e7b4',
            say: 'Xeque! E a dama ainda ataca o peão b2.',
            hint: 'Dê xeque com a dama na diagonal que vai até o rei.',
            reply: 'f4d2',
          },
          {
            you: 'b4b2',
            say: 'Você pegou o peão b2, e agora a dama ataca a torre de a1.',
            hint: 'Capture o peão de b2.',
            reply: 'd2c3',
            then: 'O bispo atacou a sua dama… mas isso é um erro das brancas.',
          },
          {
            you: 'f8b4',
            say: 'O bispo crava o bispo de c3: ele não pode sair, senão o rei fica em xeque.',
            hint: 'O bispo de f8 pode atacar o bispo de c3.',
            reply: 'd1d2',
          },
          {
            you: 'b4c3',
            say: 'Você troca em c3, e a dama branca é obrigada a recapturar.',
            hint: 'Capture o bispo de c3.',
            reply: 'd2c3',
          },
          {
            you: 'b2c1',
            say: 'Xeque-mate na primeira fileira!',
            hint: 'Procure um xeque com a dama na primeira fileira.',
          },
        ],
        ok: 'Lição para as brancas: quando a dama adversária entra no seu campo, conte quem defende a primeira fileira.',
      },
    ],
  },
  {
    id: 'arm-blackburne',
    chapter: 'Mates rápidos',
    title: 'Armadilha de Blackburne',
    side: 'b',
    steps: [
      {
        kind: 'texto',
        fen: after('e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5'),
        marks: ['e5', 'g2'],
        text: [
          'Depois de 1.e4 e5 2.Cf3 Cc6 3.Bc4 Cd4, as pretas deixaram o peão de e5 sem defesa. Parece um erro.',
          'As brancas pegaram o peão com o cavalo: 4.Cxe5. Agora você vai mostrar por que isso foi ganância.',
        ],
      },
      {
        kind: 'sequencia',
        fen: after('e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5'),
        text: 'Você está com as pretas. Ataque duas coisas de uma vez com a dama.',
        line: [
          {
            you: 'd8g5',
            say: 'A dama ataca o cavalo de e5 e o peão de g2 ao mesmo tempo.',
            hint: 'Procure uma casa de onde a dama ataque e5 e g2.',
            reply: 'e5f7',
            then: 'O cavalo foi atacar a sua dama e a torre… mas o rei branco ficou desprotegido.',
          },
          {
            you: 'g5g2',
            say: 'Você pegou o peão g2, e agora a dama ataca a torre de h1.',
            hint: 'Capture o peão de g2.',
            reply: 'h1f1',
          },
          {
            you: 'g2e4',
            say: 'Xeque! Só o bispo pode ficar no caminho, em e2.',
            hint: 'Capture o peão de e4 dando xeque.',
            reply: 'c4e2',
          },
          {
            you: 'd4f3',
            say: 'Xeque-mate! O rei está cercado pelas próprias peças, e o bispo de e2 não pode capturar o cavalo porque está cravado pela dama.',
            hint: 'O cavalo de d4 dá o golpe final.',
          },
        ],
        ok: 'Antes de pegar um peão de graça, pergunte: por que o adversário deixou?',
      },
    ],
  },

  // ── Ganhar peças ──
  {
    id: 'arm-russa',
    chapter: 'Ganhar peças',
    title: 'Ataque descoberto na Defesa Russa',
    steps: [
      {
        kind: 'texto',
        fen: after('e4 e5 Nf3 Nf6 Nxe5 Nxe4'),
        marks: ['e8'],
        text: [
          'Depois de 1.e4 e5 2.Cf3 Cf6 3.Cxe5 Cxe4, as pretas copiaram as brancas e pegaram o peão de e4.',
          'Parece justo, mas há uma armadilha: o rei preto está na coluna e, e a coluna vai se abrir.',
        ],
      },
      {
        kind: 'sequencia',
        fen: after('e4 e5 Nf3 Nf6 Nxe5 Nxe4'),
        text: 'Você está com as brancas. Coloque a dama na coluna do rei.',
        line: [
          {
            you: 'd1e2',
            say: 'A dama ataca o cavalo de e4 e fica de frente para o rei preto.',
            hint: 'Leve a dama para a coluna e, atacando o cavalo de e4.',
            reply: 'e4f6',
            then: 'O cavalo fugiu… e deixou a coluna e aberta até o rei!',
          },
          {
            you: 'e5c6',
            say: 'Xeque descoberto! O cavalo saiu e a dama dá xeque. E o cavalo ainda ataca a dama preta.',
            hint: 'Mova o cavalo de e5 para uma casa onde ele ataque a dama preta. A sua dama dará o xeque.',
            wrong: { e5f7: 'Cxf7+ também ganha a dama! Para seguir a lição, jogue o golpe clássico: Cc6+.' },
            reply: 'f8e7',
            then: 'As pretas tiveram de cuidar do xeque.',
          },
          {
            you: 'c6d8',
            say: 'Você ganhou a dama preta!',
            hint: 'Capture a dama.',
          },
        ],
        ok: 'Com as pretas, a defesa é jogar 3...d6 primeiro, expulsando o cavalo, e só depois pegar o peão de e4.',
      },
    ],
  },
  {
    id: 'arm-elefante',
    chapter: 'Ganhar peças',
    title: 'Armadilha do Elefante',
    side: 'b',
    steps: [
      {
        kind: 'texto',
        fen: after('d4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5'),
        marks: ['d5'],
        arrows: [['g5', 'd8']],
        text: [
          'No Gambito da Dama, as brancas pegaram o peão de d5 com o cavalo. Elas acham que o seu cavalo de f6 está cravado pelo bispo de g5.',
          'Mas atrás do cavalo está a dama, não o rei: ele pode sair. E você tem um contragolpe.',
        ],
      },
      {
        kind: 'sequencia',
        fen: after('d4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5'),
        text: 'Você está com as pretas. Capture o cavalo mesmo assim.',
        line: [
          {
            you: 'f6d5',
            say: 'Você deixou a sua dama para ser capturada… de propósito.',
            hint: 'Capture o cavalo de d5 com o cavalo de f6.',
            reply: 'g5d8',
            then: 'As brancas pegaram a dama. Agora vem o contragolpe.',
          },
          {
            you: 'f8b4',
            say: 'Xeque! A única defesa das brancas é colocar a dama em d2.',
            hint: 'O bispo de f8 pode dar xeque no rei branco.',
            reply: 'd1d2',
          },
          {
            you: 'b4d2',
            say: 'Você captura a dama branca, com xeque.',
            hint: 'Capture a dama que bloqueou o xeque.',
            reply: 'e1d2',
          },
          {
            you: 'e8d8',
            say: 'E agora o bispo de d8 cai! No fim, você ganhou uma peça.',
            hint: 'O seu rei pode capturar o bispo de d8.',
          },
        ],
        ok: 'Cravada contra a dama não é cravada de verdade: a peça pode sair, se houver um golpe melhor.',
      },
    ],
  },
  {
    id: 'arm-noe',
    chapter: 'Ganhar peças',
    title: 'Arca de Noé: prenda o bispo',
    side: 'b',
    steps: [
      {
        kind: 'texto',
        fen: after('e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4 Qxd4'),
        marks: ['b3', 'a6', 'b5'],
        text: [
          'A dama branca pegou o peão de d4. Mas repare no bispo de b3: os seus peões de a6 e b5 já tiram as casas dele.',
          'Com a ajuda do peão c, você pode prendê-lo. Essa armadilha se chama Arca de Noé.',
        ],
      },
      {
        kind: 'sequencia',
        fen: after('e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4 Qxd4'),
        text: 'Você está com as pretas. Ataque a dama e cerque o bispo.',
        line: [
          {
            you: 'c7c5',
            say: 'O peão ataca a dama e se aproxima do bispo.',
            hint: 'Ataque a dama com um peão.',
            reply: 'd4d5',
            then: 'A dama fugiu para d5, de olho na torre de a8.',
          },
          {
            you: 'c8e6',
            say: 'O bispo ataca a dama de novo.',
            hint: 'Ataque a dama com o bispo de c8.',
            reply: 'd5c6',
            then: 'Xeque!',
          },
          {
            you: 'e6d7',
            say: 'Você bloqueia o xeque e ataca a dama mais uma vez.',
            hint: 'Volte o bispo para bloquear o xeque.',
            reply: 'c6d5',
          },
          {
            you: 'c5c4',
            say: 'O bispo de b3 está preso: não tem nenhuma casa segura, e você vai ganhá-lo.',
            hint: 'Avance o peão c para fechar a última saída do bispo.',
          },
        ],
        ok: 'Peças sem casas para fugir podem ser presas. Fique de olho em bispos encurralados atrás dos peões do adversário.',
      },
    ],
  },
  {
    id: 'arm-garfo',
    chapter: 'Ganhar peças',
    title: 'O truque do garfo',
    side: 'b',
    steps: [
      {
        kind: 'texto',
        fen: after('e4 e5 Nc3 Nf6 Bc4'),
        marks: ['e4'],
        text: [
          'O peão de e4 parece defendido pelo cavalo de c3.',
          'Mas você pode capturá-lo mesmo assim: logo depois, um peão faz um garfo e recupera a peça.',
        ],
      },
      {
        kind: 'sequencia',
        fen: after('e4 e5 Nc3 Nf6 Bc4'),
        text: 'Você está com as pretas. Capture o peão central.',
        line: [
          {
            you: 'f6e4',
            say: 'Você deu o cavalo pelo peão… por enquanto.',
            hint: 'Capture o peão de e4 com o cavalo.',
            reply: 'c3e4',
          },
          {
            you: 'd7d5',
            say: 'Garfo de peão! O peão ataca o bispo e o cavalo ao mesmo tempo, e um dos dois vai cair.',
            hint: 'Um peão pode atacar duas peças brancas de uma vez.',
            reply: 'c4d3',
          },
          {
            you: 'd5e4',
            say: 'Você recuperou a peça.',
            hint: 'Capture o cavalo de e4.',
            reply: 'd3e4',
          },
        ],
        ok: 'O material ficou igual, e os seus peões e peças estão bem colocados no centro. O garfo de peão é uma arma poderosa!',
      },
    ],
  },

  // ── Como não cair ──
  {
    id: 'arm-regras',
    chapter: 'Como não cair',
    title: 'Regras de ouro contra armadilhas',
    steps: [
      {
        kind: 'texto',
        fen: after('e4 e5 Nf3 Nc6 Bc4 Nd4'),
        marks: ['e5'],
        text: [
          '1. Presente grátis? Desconfie. Antes de pegar uma peça ou um peão, pergunte: "por que ele deixou isso?"',
          'Foi assim na Armadilha de Blackburne: o peão de e5 era uma isca.',
        ],
      },
      {
        kind: 'texto',
        fen: after('e4 e5 Bc4 Nc6 Qh5'),
        marks: ['f7'],
        text: [
          '2. Cuide de f7 (com as pretas) e de f2 (com as brancas). No começo, só o rei defende essas casas.',
          'A cada lance do adversário, pergunte: "o que ele ameaça agora?". Isso evita o Mate do Pastor.',
        ],
      },
      {
        kind: 'texto',
        fen: after('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6'),
        marks: ['g1', 'f1', 'f3', 'c4', 'c6', 'c5', 'f6'],
        text: [
          '3. Desenvolva as peças e faça o roque cedo. Um rei protegido e peças ativas deixam pouco espaço para golpes.',
          '4. Não mexa os peões f e g do rei no começo, nem tire a dama cedo demais.',
        ],
      },
    ],
  },
];
