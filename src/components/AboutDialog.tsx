import { useUi } from '../store/uiStore';
import { useInstall } from '../install/installStore';

const LINKS: { name: string; what: string; license: string; url: string }[] = [
  {
    name: 'Stockfish 17.1 (Stockfish.js)',
    what: 'Motor de xadrez que analisa as posições, rodando no seu navegador (WebAssembly).',
    license: 'GPLv3 — código-fonte disponível',
    url: 'https://github.com/nmrugg/stockfish.js',
  },
  {
    name: 'Stockfish (projeto original)',
    what: 'O motor de xadrez livre mais forte do mundo.',
    license: 'GPLv3',
    url: 'https://github.com/official-stockfish/Stockfish',
  },
  {
    name: 'lichess-org/chess-openings',
    what: 'Base de aberturas (códigos ECO, nomes e linhas).',
    license: 'CC0 (domínio público)',
    url: 'https://github.com/lichess-org/chess-openings',
  },
  {
    name: 'Base de puzzles do Lichess',
    what: 'Seleção de ~3 mil puzzles (rating 400–1400) usados nos treinos por tema.',
    license: 'CC0 (domínio público)',
    url: 'https://database.lichess.org/#puzzles',
  },
  { name: 'chess.js', what: 'Regras do xadrez, PGN e FEN.', license: 'BSD-2-Clause', url: 'https://github.com/jhlywa/chess.js' },
  { name: 'react-chessboard', what: 'Tabuleiro interativo.', license: 'MIT', url: 'https://github.com/Clariity/react-chessboard' },
];

export default function AboutDialog() {
  const open = useUi((s) => s.aboutOpen);
  const setOpen = useUi((s) => s.setAboutOpen);
  const installed = useInstall((s) => s.installed);
  const install = useInstall((s) => s.install);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={() => setOpen(false)}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sobre-titulo"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-4 text-sm shadow-xl sm:rounded-2xl dark:bg-stone-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 id="sobre-titulo" className="text-lg font-bold">
            Sobre o Tutor de Xadrez
          </h2>
          <button onClick={() => setOpen(false)} className="rounded-lg px-3 py-1 hover:bg-stone-100 dark:hover:bg-stone-700" aria-label="Fechar">
            ✕
          </button>
        </div>
        <p className="mb-2">
          Um tutor para quem está aprendendo xadrez (rating ~400–1200): analisa suas partidas, explica os erros em português e dá dicas
          progressivas para você aprender a pensar sozinho.
        </p>
        <p className="mb-3">
          🔒 Tudo roda no seu aparelho: o motor de análise funciona dentro do navegador, sem servidor, e suas partidas ficam salvas só neste
          navegador. Depois da primeira visita, o app funciona offline. A única exceção é a busca de partidas do Chess.com ou do Lichess, que envia
          ao site o nome de usuário que você digitar.
        </p>
        {!installed && (
          <button onClick={() => void install()} className="mb-3 w-full rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white hover:bg-emerald-700">
            📲 Instalar app
          </button>
        )}
        <h3 className="mb-1 font-semibold">Créditos e licenças</h3>
        <ul className="space-y-2">
          {LINKS.map((l) => (
            <li key={l.name}>
              <a href={l.url} target="_blank" rel="noreferrer" className="font-medium text-emerald-700 underline dark:text-emerald-400">
                {l.name}
              </a>{' '}
              <span className="text-xs text-stone-500 dark:text-stone-400">({l.license})</span>
              <br />
              {l.what}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-stone-500 dark:text-stone-400">
          O Stockfish é software livre sob a licença GPLv3: você pode obter, estudar e redistribuir o código-fonte nos links acima.{' '}
          <a href="/licenca.txt" target="_blank" rel="noreferrer" className="underline">
            Texto da GPLv3
          </a>{' '}
          ·{' '}
          <a href="/licencas-terceiros.txt" target="_blank" rel="noreferrer" className="underline">
            Licenças de terceiros
          </a>
        </p>
      </div>
    </div>
  );
}
