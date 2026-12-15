/** Tipos de erro usados para encontrar padrões entre as partidas. */
export type MistakeTheme =
  | 'ameaca-ignorada'
  | 'pendurada'
  | 'garfo'
  | 'cravada'
  | 'espeto'
  | 'descoberto'
  | 'desvio'
  | 'mate-sofrido'
  | 'mate-corredor'
  | 'peca-presa'
  | 'sobrecarga'
  | 'chance-perdida'
  | 'material'
  | 'abertura'
  | 'rei'
  | 'final'
  | 'posicional';

export interface ThemeLesson {
  /** Nome curto (gráfico). */
  label: string;
  /** Frase do diagnóstico: "Você costuma …". */
  habit: string;
  /** Mini-lição. */
  lesson: string;
  /** Exercício prático para as próximas partidas. */
  practice: string;
  /** Pergunta do checklist de pensamento ligada ao tema (1–5). */
  checklist: 1 | 2 | 3 | 4 | 5;
}

export const THEME_LESSONS: Record<MistakeTheme, ThemeLesson> = {
  'ameaca-ignorada': {
    label: 'Ameaça ignorada',
    habit: 'não perceber o que o adversário está ameaçando',
    lesson:
      'Muitos erros acontecem porque jogamos o nosso plano sem olhar o lance do adversário. Antes de pensar no seu lance, pergunte: "se fosse a vez dele de novo, o que ele faria?" Capturas, xeques e garfos costumam ser a resposta.',
    practice: 'Comece todo lance pela pergunta 1 do checklist: o que o último lance do adversário ameaça?',
    checklist: 1,
  },
  pendurada: {
    label: 'Peça sem defesa',
    habit: 'deixar peças sem defesa (ou em casas atacadas por peças menores)',
    lesson:
      'Antes de soltar a peça, olhe a casa de destino: quem a ataca e quem a defende? Se ela é atacada por uma peça de valor menor (um peão, por exemplo), você perde material mesmo estando defendida.',
    practice: 'Em cada lance das próximas partidas, conte atacantes e defensores da casa para onde vai a sua peça.',
    checklist: 3,
  },
  garfo: {
    label: 'Garfo sofrido',
    habit: 'cair em garfos (uma peça adversária atacando duas suas)',
    lesson:
      'Garfos acontecem quando duas peças suas (ou o rei e uma peça) estão a "um salto" da mesma casa. Os cavalos são os campeões: olhe as casas que o cavalo adversário alcança em um lance.',
    practice: 'Antes de cada lance, procure casas de onde uma peça adversária ataca duas peças suas ao mesmo tempo.',
    checklist: 1,
  },
  cravada: {
    label: 'Cravada sofrida',
    habit: 'deixar peças cravadas (presas na frente do rei ou da dama)',
    lesson: 'Uma peça na mesma linha do seu rei ou da sua dama pode ser cravada por bispo, torre ou dama. Peça cravada não defende de verdade.',
    practice: 'Evite colocar rei e dama na mesma coluna ou diagonal de uma torre ou bispo adversário.',
    checklist: 1,
  },
  espeto: {
    label: 'Espeto sofrido',
    habit: 'deixar peças valiosas alinhadas (espetos)',
    lesson: 'Espeto é a cravada ao contrário: a peça mais valiosa está na frente e, quando sai, a de trás é capturada.',
    practice: 'Confira se rei, dama e torres não estão alinhados com bispos, torres ou dama adversários.',
    checklist: 1,
  },
  descoberto: {
    label: 'Ataque descoberto',
    habit: 'esquecer ataques descobertos do adversário',
    lesson: 'Quando uma peça adversária está entre uma torre/bispo/dama dele e uma peça sua, ela pode sair com ameaça e "descobrir" o ataque de trás.',
    practice: 'Procure peças adversárias que estão bloqueando uma linha até o seu rei ou dama.',
    checklist: 1,
  },
  desvio: {
    label: 'Defensor desviado',
    habit: 'depender de um único defensor que o adversário consegue desviar (por exemplo, com um xeque)',
    lesson: 'Se uma peça sua só está defendida por outra (muitas vezes o rei), um xeque ou uma ameaça pode tirar esse defensor e deixá-la sem proteção.',
    practice: 'Ao mover o rei ou uma peça defensora, pergunte: "quem ela está protegendo?"',
    checklist: 3,
  },
  'mate-sofrido': {
    label: 'Mate permitido',
    habit: 'permitir mates (rei sem proteção suficiente)',
    lesson: 'O rei precisa de casas de fuga e de defensores. Atenção ao mate do corredor (rei preso pelos próprios peões) e a xeques que você não consegue bloquear.',
    practice: 'Antes de cada lance, liste os xeques que o adversário tem depois dele.',
    checklist: 1,
  },
  'mate-corredor': {
    label: 'Mate do corredor',
    habit: 'deixar o rei sem casa de fuga na fileira de trás (mate do corredor)',
    lesson:
      'Com o rei rocado atrás de três peões, uma torre ou dama adversária na sua fileira de trás pode dar mate. Um lance como h3 (ou h6) dá ao rei uma casa de fuga — a famosa "luft".',
    practice: 'Quando as torres começarem a se enfrentar, abra uma casa de fuga para o rei antes que seja tarde.',
    checklist: 1,
  },
  'peca-presa': {
    label: 'Peça presa',
    habit: 'levar peças para casas de onde não conseguem voltar (peças presas)',
    lesson: 'Uma peça que entra no campo adversário (como o bispo que come o peão de h7 ou a7) pode ficar sem casas de fuga e ser capturada.',
    practice: 'Antes de capturar um peão "de graça" na borda, confira por onde a peça vai sair depois.',
    checklist: 3,
  },
  sobrecarga: {
    label: 'Peça sobrecarregada',
    habit: 'deixar uma peça defendendo duas coisas ao mesmo tempo (sobrecarregada)',
    lesson: 'Se uma única peça defende duas peças atacadas, basta o adversário capturar uma delas: quando você recaptura, a outra fica sem defesa.',
    practice: 'Na pergunta 3 do checklist, confira se alguma peça sua é a única defensora de duas outras.',
    checklist: 3,
  },
  'chance-perdida': {
    label: 'Chance perdida',
    habit: 'deixar passar chances (peças de graça ou mates que o adversário deixou)',
    lesson: 'Erros do adversário só valem se você os aproveita. Antes de escolher o seu plano, procure capturas e xeques: às vezes há material de graça.',
    practice: 'Comece cada lance pelo CCT: xeques, capturas e ameaças disponíveis para você.',
    checklist: 2,
  },
  material: {
    label: 'Sequência forçada',
    habit: 'perder material em sequências forçadas de xeques e capturas',
    lesson: 'Calcule as respostas forçadas do adversário (xeques e capturas) até o fim antes de jogar: a perda costuma aparecer dois ou três lances depois.',
    practice: 'Quando houver trocas no ar, conte o material no fim da sequência antes de entrar nela.',
    checklist: 2,
  },
  abertura: {
    label: 'Princípios de abertura',
    habit: 'quebrar princípios de abertura (dama cedo, mesma peça duas vezes, lances de borda)',
    lesson: 'Nos primeiros 10 lances: desenvolva cavalos e bispos, controle o centro e faça o roque. Cada lance perdido é tempo que o adversário usa para atacar.',
    practice: 'Até o lance 10, pergunte: "este lance desenvolve uma peça ou ajuda o centro?"',
    checklist: 5,
  },
  rei: {
    label: 'Segurança do rei',
    habit: 'deixar o rei inseguro (no centro ou sem o escudo de peões)',
    lesson: 'Rei no centro com o jogo aberto é alvo. Faça o roque cedo e evite mexer nos peões na frente do rei rocado.',
    practice: 'Planeje o roque até o lance 10 e só avance os peões do roque com um motivo concreto.',
    checklist: 5,
  },
  final: {
    label: 'Técnica de final',
    habit: 'errar na técnica de final (rei passivo, peões passados)',
    lesson: 'No final, o rei vira peça de ataque: centralize-o. Peões passados devem ser empurrados, com as torres atrás deles.',
    practice: 'Quando as damas saírem, traga o rei para o centro antes de qualquer outra coisa.',
    checklist: 5,
  },
  posicional: {
    label: 'Plano / posição',
    habit: 'escolher planos que pioram a posição sem perder material',
    lesson: 'Sem tática na posição, melhore a sua pior peça, ocupe colunas abertas e procure fraquezas do adversário.',
    practice: 'Use a pergunta 4 do checklist: qual é a minha pior peça e como melhorá-la?',
    checklist: 4,
  },
};
