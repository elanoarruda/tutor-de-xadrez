/**
 * Nomes das famílias de aberturas (como aparecem na base do Lichess) em português do Brasil.
 * `side`: quem "escolhe" a abertura — 'w' = Abertura (iniciativa das brancas), 'b' = Defesa (resposta das pretas).
 */
export const OPENING_FAMILIES_PT: Record<string, { pt: string; side: 'w' | 'b' }> = {
  // 1.e4 e5
  "King's Pawn Game": { pt: 'Jogo do Peão do Rei', side: 'w' },
  "King's Pawn Opening": { pt: 'Abertura do Peão do Rei', side: 'w' },
  "King's Knight Opening": { pt: 'Abertura do Cavalo do Rei', side: 'w' },
  'Italian Game': { pt: 'Abertura Italiana', side: 'w' },
  'Ruy Lopez': { pt: 'Abertura Espanhola (Ruy López)', side: 'w' },
  'Scotch Game': { pt: 'Abertura Escocesa', side: 'w' },
  'Four Knights Game': { pt: 'Abertura dos Quatro Cavalos', side: 'w' },
  'Three Knights Opening': { pt: 'Abertura dos Três Cavalos', side: 'w' },
  "Bishop's Opening": { pt: 'Abertura do Bispo', side: 'w' },
  'Vienna Game': { pt: 'Abertura Vienense', side: 'w' },
  'Vienna Gambit, with Max Lange Defense': { pt: 'Gambito Vienense com Defesa Max Lange', side: 'w' },
  "King's Gambit": { pt: 'Gambito do Rei', side: 'w' },
  "King's Gambit Accepted": { pt: 'Gambito do Rei Aceito', side: 'b' },
  "King's Gambit Declined": { pt: 'Gambito do Rei Recusado', side: 'b' },
  'Center Game': { pt: 'Abertura do Centro', side: 'w' },
  'Center Game Accepted': { pt: 'Abertura do Centro Aceita', side: 'b' },
  'Danish Gambit': { pt: 'Gambito Dinamarquês', side: 'w' },
  'Danish Gambit Accepted': { pt: 'Gambito Dinamarquês Aceito', side: 'b' },
  'Danish Gambit Declined': { pt: 'Gambito Dinamarquês Recusado', side: 'b' },
  'Ponziani Opening': { pt: 'Abertura Ponziani', side: 'w' },
  "Petrov's Defense": { pt: 'Defesa Petrov (Russa)', side: 'b' },
  'Philidor Defense': { pt: 'Defesa Philidor', side: 'b' },
  'Latvian Gambit': { pt: 'Gambito Letão', side: 'b' },
  'Latvian Gambit Accepted': { pt: 'Gambito Letão Aceito', side: 'w' },
  'Elephant Gambit': { pt: 'Gambito Elefante', side: 'b' },
  // 1.e4 outras
  'Sicilian Defense': { pt: 'Defesa Siciliana', side: 'b' },
  'French Defense': { pt: 'Defesa Francesa', side: 'b' },
  'Caro-Kann Defense': { pt: 'Defesa Caro-Kann', side: 'b' },
  'Scandinavian Defense': { pt: 'Defesa Escandinava', side: 'b' },
  'Alekhine Defense': { pt: 'Defesa Alekhine', side: 'b' },
  'Pirc Defense': { pt: 'Defesa Pirc', side: 'b' },
  'Modern Defense': { pt: 'Defesa Moderna', side: 'b' },
  'Robatsch Defense': { pt: 'Defesa Robatsch', side: 'b' },
  'Nimzowitsch Defense': { pt: 'Defesa Nimzowitsch', side: 'b' },
  'Owen Defense': { pt: 'Defesa Owen', side: 'b' },
  'Pterodactyl Defense': { pt: 'Defesa Pterodáctilo', side: 'b' },
  'Rat Defense': { pt: 'Defesa do Rato', side: 'b' },
  'St. George Defense': { pt: 'Defesa São Jorge', side: 'b' },
  'Borg Defense': { pt: 'Defesa Borg', side: 'b' },
  'Lion Defense': { pt: 'Defesa do Leão', side: 'b' },
  'Hippopotamus Defense': { pt: 'Defesa Hipopótamo', side: 'b' },
  'Czech Defense': { pt: 'Defesa Tcheca', side: 'b' },
  'Blackmar-Diemer Gambit': { pt: 'Gambito Blackmar-Diemer', side: 'w' },
  'Blackmar-Diemer Gambit Accepted': { pt: 'Gambito Blackmar-Diemer Aceito', side: 'b' },
  'Blackmar-Diemer Gambit Declined': { pt: 'Gambito Blackmar-Diemer Recusado', side: 'b' },
  // 1.d4
  "Queen's Pawn Game": { pt: 'Jogo do Peão da Dama', side: 'w' },
  "Queen's Gambit": { pt: 'Gambito da Dama', side: 'w' },
  "Queen's Gambit Declined": { pt: 'Gambito da Dama Recusado', side: 'b' },
  "Queen's Gambit Accepted": { pt: 'Gambito da Dama Aceito', side: 'b' },
  'Slav Defense': { pt: 'Defesa Eslava', side: 'b' },
  'Semi-Slav Defense': { pt: 'Defesa Semi-Eslava', side: 'b' },
  'Semi-Slav Defense Accepted': { pt: 'Defesa Semi-Eslava Aceita', side: 'b' },
  'Tarrasch Defense': { pt: 'Defesa Tarrasch', side: 'b' },
  "King's Indian Defense": { pt: 'Defesa Índia do Rei', side: 'b' },
  "Queen's Indian Defense": { pt: 'Defesa Índia da Dama', side: 'b' },
  "Queen's Indian Defense, with e3": { pt: 'Defesa Índia da Dama, com e3', side: 'b' },
  'Nimzo-Indian Defense': { pt: 'Defesa Nimzo-Índia', side: 'b' },
  'Bogo-Indian Defense': { pt: 'Defesa Bogo-Índia', side: 'b' },
  'Old Indian Defense': { pt: 'Defesa Índia Antiga', side: 'b' },
  'Indian Defense': { pt: 'Defesa Índia', side: 'b' },
  'East Indian Defense': { pt: 'Defesa Índia Oriental', side: 'b' },
  'Grünfeld Defense': { pt: 'Defesa Grünfeld', side: 'b' },
  'Neo-Grünfeld Defense': { pt: 'Defesa Neo-Grünfeld', side: 'b' },
  'Benoni Defense': { pt: 'Defesa Benoni', side: 'b' },
  'Benko Gambit': { pt: 'Gambito Benko', side: 'b' },
  'Benko Gambit Accepted': { pt: 'Gambito Benko Aceito', side: 'w' },
  'Benko Gambit Declined': { pt: 'Gambito Benko Recusado', side: 'w' },
  'Dutch Defense': { pt: 'Defesa Holandesa', side: 'b' },
  'English Defense': { pt: 'Defesa Inglesa', side: 'b' },
  'Englund Gambit': { pt: 'Gambito Englund', side: 'b' },
  'Englund Gambit Declined': { pt: 'Gambito Englund Recusado', side: 'w' },
  'Blumenfeld Countergambit': { pt: 'Contragambito Blumenfeld', side: 'b' },
  'Kangaroo Defense': { pt: 'Defesa Canguru', side: 'b' },
  'London System': { pt: 'Sistema Londres', side: 'w' },
  'London System, with Be2': { pt: 'Sistema Londres, com Be2', side: 'w' },
  'London System, with Bd3': { pt: 'Sistema Londres, com Bd3', side: 'w' },
  'Colle System': { pt: 'Sistema Colle', side: 'w' },
  'Torre Attack': { pt: 'Ataque Torre', side: 'w' },
  'Trompowsky Attack': { pt: 'Ataque Trompowsky', side: 'w' },
  'Richter-Veresov Attack': { pt: 'Ataque Richter-Veresov', side: 'w' },
  'Rapport-Jobava System': { pt: 'Sistema Rapport-Jobava', side: 'w' },
  'Catalan Opening': { pt: 'Abertura Catalã', side: 'w' },
  // Flanco
  'English Opening': { pt: 'Abertura Inglesa', side: 'w' },
  'Réti Opening': { pt: 'Abertura Réti', side: 'w' },
  'Zukertort Opening': { pt: 'Abertura Zukertort', side: 'w' },
  "King's Indian Attack": { pt: 'Ataque Índio do Rei', side: 'w' },
  'Bird Opening': { pt: 'Abertura Bird', side: 'w' },
  'Polish Opening': { pt: 'Abertura Polonesa', side: 'w' },
  'Nimzo-Larsen Attack': { pt: 'Ataque Nimzo-Larsen', side: 'w' },
  'Hungarian Opening': { pt: 'Abertura Húngara', side: 'w' },
  'Grob Opening': { pt: 'Abertura Grob', side: 'w' },
  'Van Geet Opening': { pt: 'Abertura Van Geet', side: 'w' },
  'Kádas Opening': { pt: 'Abertura Kádas', side: 'w' },
  'Ware Opening': { pt: 'Abertura Ware', side: 'w' },
  'Barnes Opening': { pt: 'Abertura Barnes', side: 'w' },
  'Mieses Opening': { pt: 'Abertura Mieses', side: 'w' },
  'Saragossa Opening': { pt: 'Abertura Saragoça', side: 'w' },
  'Amar Opening': { pt: 'Abertura Amar', side: 'w' },
  'Anderssen\'s Opening': { pt: 'Abertura Anderssen', side: 'w' },
  'Bongcloud Attack': { pt: 'Ataque Bongcloud', side: 'w' },
};

/** Traduções de termos comuns nas variantes (aplicadas como substituição de frases). */
const VARIATION_TERMS: [RegExp, string][] = [
  [/\bMain Line\b/g, 'Linha Principal'],
  [/\bNormal Variation\b/g, 'Variante Normal'],
  [/\bExchange Variation\b/g, 'Variante das Trocas'],
  [/\bAdvance Variation\b/g, 'Variante do Avanço'],
  [/\bClassical Variation\b/g, 'Variante Clássica'],
  [/\bClassical Defense\b/g, 'Defesa Clássica'],
  [/\bClosed Variation\b/g, 'Variante Fechada'],
  [/\bOpen Variation\b/g, 'Variante Aberta'],
  [/\bModern Variation\b/g, 'Variante Moderna'],
  [/\bTwo Knights Defense\b/g, 'Defesa dos Dois Cavalos'],
  [/\bTwo Knights Variation\b/g, 'Variante dos Dois Cavalos'],
  [/\bFried Liver Attack\b/g, 'Ataque Fígado Frito'],
  [/\bGiuoco Piano\b/g, 'Giuoco Piano'],
  [/\bGiuoco Pianissimo\b/g, 'Giuoco Pianissimo'],
  [/\bEvans Gambit\b/g, 'Gambito Evans'],
  [/\bBerlin Defense\b/g, 'Defesa Berlinense'],
  [/\bMorphy Defense\b/g, 'Defesa Morphy'],
  [/\bNajdorf Variation\b/g, 'Variante Najdorf'],
  [/\bDragon Variation\b/g, 'Variante do Dragão'],
  [/\bAlapin Variation\b/g, 'Variante Alapin'],
  [/\bSmith-Morra Gambit\b/g, 'Gambito Smith-Morra'],
  [/\bOld Sicilian\b/g, 'Siciliana Antiga'],
  [/\bAccelerated Dragon\b/g, 'Dragão Acelerado'],
  [/\bWayward Queen Attack\b/g, 'Ataque da Dama Errante'],
  [/\bWayward Queen\b/g, 'Dama Errante'],
  [/\bWinawer Variation\b/g, 'Variante Winawer'],
  [/\bTarrasch Variation\b/g, 'Variante Tarrasch'],
  [/\bPanov Attack\b/g, 'Ataque Panov'],
  [/^Closed$/, 'Fechada'],
  [/^Open$/, 'Aberta'],
  [/^Exchange$/, 'Trocas'],
  [/^Advance$/, 'Avanço'],
  [/^Classical$/, 'Clássica'],
  [/^Modern$/, 'Moderna'],
  [/\bAccepted\b/g, 'Aceito'],
  [/\bDeclined\b/g, 'Recusado'],
  [/\bCountergambit\b/g, 'Contragambito'],
  [/\bCounterattack\b/g, 'Contra-ataque'],
  [/\bGambit\b/g, 'Gambito'],
  [/\bDefense\b/g, 'Defesa'],
  [/\bAttack\b/g, 'Ataque'],
  [/\bVariation\b/g, 'Variante'],
  [/\bSystem\b/g, 'Sistema'],
  [/\bLine\b/g, 'Linha'],
  [/\bOpening\b/g, 'Abertura'],
  [/\bTrap\b/g, 'Armadilha'],
];

function translateVariation(v: string): string {
  let out = v;
  for (const [re, pt] of VARIATION_TERMS) out = out.replace(re, pt);
  return out;
}

export interface OpeningName {
  /** Nome em português (família + variantes com termos traduzidos). */
  pt: string;
  /** Só a família em português. */
  familyPt: string;
  /** Nome original em inglês (subtítulo). */
  en: string;
  family: string;
  /** 'w' = Abertura (brancas), 'b' = Defesa (pretas). */
  side: 'w' | 'b';
  /** A família tem tradução no dicionário. */
  translated: boolean;
}

/** Decide quem escolhe a linha: uma variante "Defense/Countergambit" é das pretas mesmo numa família das brancas. */
function sideOf(family: string, variations: string[]): 'w' | 'b' {
  for (let i = variations.length - 1; i >= 0; i--) {
    if (/Defen[cs]e|Countergambit|Counterattack/.test(variations[i])) return 'b';
  }
  const known = OPENING_FAMILIES_PT[family];
  if (known) return known.side;
  return /Defen[cs]e|Declined|Accepted|Countergambit|Counterattack/.test(family) ? 'b' : 'w';
}

export function translateOpening(en: string): OpeningName {
  const [family, rest] = en.split(/:\s*/, 2);
  const variations = rest ? rest.split(/,\s*/) : [];
  const known = OPENING_FAMILIES_PT[family];
  const familyPt = known?.pt ?? translateVariation(family);
  const pt = rest ? `${familyPt}: ${variations.map(translateVariation).join(', ')}` : familyPt;
  return { pt, familyPt, en, family, side: sideOf(family, variations), translated: !!known };
}
