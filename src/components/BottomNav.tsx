import { useState } from 'react';
import { useGame } from '../store/gameStore';
import { useUi } from '../store/uiStore';
import { useTraining } from '../store/trainingHub';
import Modal from './Modal';

/** Barra fixa do celular, com tudo a um toque. No computador, o menu fica no topo. */
export default function BottomNav({ leaveTraining }: { leaveTraining: () => void }) {
  const mode = useGame((s) => s.mode);
  const lesson = useGame((s) => s.lesson);
  const newGame = useGame((s) => s.newGame);
  const ui = useUi();
  const [analyze, setAnalyze] = useState(false);
  const training = mode === 'exercicio' || mode === 'puzzle' || !!lesson;

  const items = [
    { icon: '♟︎', label: 'Jogar', active: mode === 'computador' && !lesson, go: () => ui.setComputerDialogOpen(true) },
    { icon: '🔍', label: 'Analisar', active: mode === 'livre' || mode === 'pgn', go: () => setAnalyze(true) },
    { icon: '🎯', label: 'Treinar', active: training, go: () => useTraining.getState().open() },
    { icon: '📂', label: 'Partidas', active: false, go: () => ui.setSavedGamesOpen(true) },
  ];
  const options = [
    { icon: '♙', label: 'Tabuleiro livre', text: 'Mova as peças dos dois lados.', go: () => (leaveTraining(), newGame('livre')) },
    { icon: '📥', label: 'Importar partida', text: 'Do Chess.com, do Lichess ou de um PGN.', go: () => (leaveTraining(), ui.setPgnDialogOpen(true)) },
    { icon: '✏️', label: 'Montar posição', text: 'Coloque as peças onde quiser.', go: () => ui.setEditorOpen(true) },
    { icon: '📖', label: 'Ler livro', text: 'Fotografe um diagrama e os lances de um livro.', go: () => (leaveTraining(), ui.setBookOpen(true)) },
  ];
  return (
    <>
      <nav
        aria-label="Menu principal"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden dark:border-stone-700 dark:bg-stone-800"
      >
        {items.map((i) => (
          <button
            key={i.label}
            onClick={i.go}
            aria-current={i.active ? 'page' : undefined}
            className={`flex flex-col items-center gap-0.5 py-2 text-xs font-medium ${i.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-600 dark:text-stone-300'}`}
          >
            <span className="text-xl leading-none" aria-hidden="true">
              {i.icon}
            </span>
            {i.label}
          </button>
        ))}
      </nav>
      {analyze && (
        <Modal title="Analisar" onClose={() => setAnalyze(false)}>
          <div className="space-y-2">
            {options.map((o) => (
              <button
                key={o.label}
                onClick={() => {
                  setAnalyze(false);
                  o.go();
                }}
                className="flex w-full items-center gap-3 rounded-lg border border-stone-200 p-3 text-left hover:bg-stone-50 dark:border-stone-700 dark:hover:bg-stone-700"
              >
                <span className="text-2xl" aria-hidden="true">
                  {o.icon}
                </span>
                <span>
                  <span className="block font-semibold">{o.label}</span>
                  <span className="text-stone-600 dark:text-stone-300">{o.text}</span>
                </span>
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
