import { Chess } from 'chess.js';
import { fileOf, kingSquare, parseBoard, rankOf, type Board, type Color } from '../coach/attacks';

export type Goal = 'mate' | 'promover' | 'parar-peao';

export interface EndgameLesson {
  id: string;
  title: string;
  /** Posição inicial (o jogador sempre tem as brancas). */
  fen: string;
  goal: Goal;
  /** Limite de lances do jogador. */
  maxMoves: number;
  /** Explicação da técnica (antes de começar). */
  technique: string[];
  /** Tipo de comentário do tutor durante o treino. */
  coach: 'caixa' | 'oposicao' | 'quadrado' | 'nenhum';
}

export const LESSONS: EndgameLesson[] = [
  {
    id: 'escada',
    title: 'Mate com duas torres (a escada)',
    fen: '8/8/3k4/8/8/8/8/R3K2R w - - 0 1',
    goal: 'mate',
    maxMoves: 10,
    coach: 'nenhum',
    technique: [
      'As torres trabalham juntas como uma escada: uma corta uma fileira, a outra dá xeque na fileira seguinte.',
      'A cada xeque o rei adversário recua uma fileira, até a borda do tabuleiro.',
      'Se o rei se aproximar de uma torre, leve essa torre para o outro lado (longe do rei) e continue.',
    ],
  },
  {
    id: 'dama',
    title: 'Mate com dama',
    fen: '8/8/8/3k4/8/8/8/3QK3 w - - 0 1',
    goal: 'mate',
    maxMoves: 15,
    coach: 'caixa',
    technique: [
      'Use a dama para "encaixotar" o rei adversário, a um salto de cavalo de distância dele: assim a caixa diminui sem dar xeque.',
      'Quando o rei estiver na borda, traga o SEU rei para perto: a dama sozinha não dá mate.',
      'Cuidado com o afogamento: se o rei adversário ficar sem lances e não estiver em xeque, é empate!',
    ],
  },
  {
    id: 'torre',
    title: 'Mate com torre (a caixa)',
    fen: '8/8/8/3k4/8/8/8/R3K3 w - - 0 1',
    goal: 'mate',
    maxMoves: 25,
    coach: 'caixa',
    technique: [
      'A torre cria uma "caixa": o rei adversário não pode cruzar a coluna nem a fileira da torre.',
      'Diminua a caixa sempre que puder, sem deixar a torre ser atacada.',
      'Use o seu rei para empurrar: coloque-o em oposição ao rei adversário (frente a frente, com uma casa entre eles) e então dê xeque com a torre.',
    ],
  },
  {
    id: 'oposicao',
    title: 'Rei e peão: a oposição',
    fen: '8/8/8/4k3/8/4K3/4P3/8 b - - 0 1',
    goal: 'promover',
    maxMoves: 20,
    coach: 'oposicao',
    technique: [
      'Oposição: os reis frente a frente com uma casa entre eles. Quem NÃO precisa jogar tem a oposição — o outro rei tem que ceder passagem.',
      'O rei vai na frente do peão, abrindo caminho. Não empurre o peão cedo demais.',
      'Se o rei adversário chegar na frente do peão com a oposição, é empate.',
    ],
  },
  {
    id: 'quadrado',
    title: 'A regra do quadrado',
    fen: '7k/8/8/8/1p6/8/4K3/8 w - - 0 1',
    goal: 'parar-peao',
    maxMoves: 8,
    coach: 'quadrado',
    technique: [
      'Imagine um quadrado com o lado igual à distância do peão até a casa de promoção.',
      'Se o seu rei consegue entrar nesse quadrado (na sua vez), ele alcança o peão. Se não, o peão promove.',
      'Aqui o peão preto de b4 corre para b1: vá direto para dentro do quadrado e capture-o.',
    ],
  },
  {
    id: 'rei-a-frente',
    title: 'Rei e peão: rei na frente',
    fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
    goal: 'promover',
    maxMoves: 15,
    coach: 'oposicao',
    technique: [
      'Com o rei na 6ª fileira, na frente do próprio peão, a vitória é garantida — sempre.',
      'Use a oposição e o rei para controlar as casas na frente do peão (as "casas-chave").',
      'Cuidado com o afogamento: não deixe o rei adversário sem lances sem dar xeque.',
    ],
  },
];

/**
 * "Caixa": quantas casas o rei adversário tem no retângulo limitado pela coluna e pela fileira da
 * torre (ou dama). Menor caixa = rei mais encurralado. null se não dá para medir (peça alinhada com o rei).
 */
export function boxSize(b: Board, attacker: Color): number | null {
  const defender: Color = attacker === 'w' ? 'b' : 'w';
  const k = kingSquare(b, defender);
  const piece = [...b].find(([, p]) => p.c === attacker && (p.t === 'r' || p.t === 'q'));
  if (!k || !piece) return null;
  const [s] = piece;
  const kf = fileOf(k), kr = rankOf(k), pf = fileOf(s), pr = rankOf(s);
  if (kf === pf || kr === pr) return null;
  const cols = kf > pf ? 7 - pf : pf;
  const rows = kr > pr ? 8 - pr : pr - 1;
  return cols * rows;
}

/** Os reis estão em oposição (mesma coluna ou fileira, uma casa entre eles)? Quem tem: o lado que NÃO joga. */
export function opposition(fen: string): { has: Color } | null {
  const b = parseBoard(fen);
  const w = kingSquare(b, 'w');
  const k = kingSquare(b, 'b');
  if (!w || !k) return null;
  const df = Math.abs(fileOf(w) - fileOf(k));
  const dr = Math.abs(rankOf(w) - rankOf(k));
  if (!((df === 0 && dr === 2) || (dr === 0 && df === 2))) return null;
  const toMove = fen.split(' ')[1] as Color;
  return { has: toMove === 'w' ? 'b' : 'w' };
}

/**
 * Regra do quadrado: o rei `king` alcança o peão em `pawn` antes da promoção?
 * `kingToMove`: se é a vez do dono do rei. O peão na casa inicial anda duas casas, então conta uma a menos.
 */
export function inSquare(pawn: string, pawnColor: Color, king: string, kingToMove: boolean): boolean {
  const promoRank = pawnColor === 'w' ? 8 : 1;
  const start = pawnColor === 'w' ? 2 : 7;
  let pawnMoves = Math.abs(promoRank - rankOf(pawn));
  if (rankOf(pawn) === start) pawnMoves -= 1;
  const kingDist = Math.max(Math.abs(fileOf(king) - fileOf(pawn)), Math.abs(rankOf(king) - promoRank));
  return kingToMove ? kingDist <= pawnMoves : kingDist <= pawnMoves - 1;
}

export interface LessonStatus {
  state: 'jogando' | 'sucesso' | 'falhou';
  reason?: string;
}

/** Verifica o objetivo da lição depois de cada lance. */
export function lessonStatus(lesson: EndgameLesson, fen: string, playerMoves: number, pawnPromoted: boolean): LessonStatus {
  const c = new Chess(fen);
  const b = parseBoard(fen);
  if (lesson.goal === 'mate') {
    if (c.isCheckmate()) return c.turn() === 'b' ? { state: 'sucesso', reason: 'Xeque-mate!' } : { state: 'falhou', reason: 'Você levou mate.' };
    if (c.isStalemate()) return { state: 'falhou', reason: 'Afogamento: o rei adversário ficou sem lances e não estava em xeque. É empate.' };
    const heavy = [...b.values()].some((p) => p.c === 'w' && (p.t === 'q' || p.t === 'r'));
    if (!heavy) return { state: 'falhou', reason: 'Você perdeu a peça que dava o mate.' };
  }
  if (lesson.goal === 'promover') {
    if (pawnPromoted) return { state: 'sucesso', reason: 'Peão promovido!' };
    if (c.isStalemate()) return { state: 'falhou', reason: 'Afogamento: empate.' };
    if (![...b.values()].some((p) => p.c === 'w' && p.t === 'p')) return { state: 'falhou', reason: 'O peão foi capturado.' };
  }
  if (lesson.goal === 'parar-peao') {
    // Primeiro a promoção: depois de promover, o peão também "some" do tabuleiro
    if ([...b.values()].some((p) => p.c === 'b' && p.t !== 'p' && p.t !== 'k')) return { state: 'falhou', reason: 'O peão promoveu.' };
    if (![...b.values()].some((p) => p.c === 'b' && p.t === 'p')) return { state: 'sucesso', reason: 'Você parou o peão!' };
  }
  if (playerMoves >= lesson.maxMoves) return { state: 'falhou', reason: `Passou do limite de ${lesson.maxMoves} lances.` };
  return { state: 'jogando' };
}

/** Comentário do tutor sobre a técnica, depois do lance do jogador. */
export function coachComment(lesson: EndgameLesson, fenBefore: string, fenAfter: string): string | null {
  const after = new Chess(fenAfter);
  if (after.isGameOver()) return null;
  // Aviso de quase-afogamento (rei adversário com 1 lance só, sem xeque)
  if (!after.inCheck() && after.moves().length <= 1 && lesson.goal !== 'parar-peao')
    return '⚠️ Atenção: o rei adversário tem pouquíssimas casas. Confira se o seu próximo lance não deixa ele sem lances (afogamento = empate).';
  if (lesson.coach === 'caixa') {
    const b0 = boxSize(parseBoard(fenBefore), 'w');
    const b1 = boxSize(parseBoard(fenAfter), 'w');
    if (b1 === null) return null;
    if (b0 === null || b1 < b0) return `📦 A caixa do rei adversário agora tem ${b1} casas${b0 !== null ? ` (antes ${b0})` : ''}. Continue diminuindo!`;
    if (b1 > b0) return `📦 A caixa aumentou de ${b0} para ${b1} casas. Tente manter a peça cortando o caminho do rei.`;
    return `📦 A caixa continua com ${b1} casas. Use o seu rei para ajudar a empurrar.`;
  }
  if (lesson.coach === 'oposicao') {
    const op = opposition(fenAfter);
    if (op?.has === 'w') return '♔ Você tem a oposição: o rei adversário vai ter que ceder passagem.';
    if (op?.has === 'b') return '♚ O adversário tem a oposição agora. Procure retomá-la (às vezes recuando ou indo para o lado).';
    return null;
  }
  if (lesson.coach === 'quadrado') {
    const b = parseBoard(fenAfter);
    const pawn = [...b].find(([, p]) => p.c === 'b' && p.t === 'p');
    const k = kingSquare(b, 'w');
    if (!pawn || !k) return null;
    return inSquare(pawn[0], 'b', k, false)
      ? '🟩 Seu rei está dentro do quadrado do peão: ele alcança o peão.'
      : '🟥 Seu rei ficou fora do quadrado: o peão pode correr.';
  }
  return null;
}
