import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { listGames } from '../store/persistence';
import { useUi } from '../store/uiStore';

const KEY = 'tutor-boas-vindas';

export const useWelcome = create<{ open: boolean }>(() => ({ open: false }));

const PAGES = [
  { icon: '♞', title: 'Bem-vindo ao Tutor de Xadrez', text: 'Aqui você joga e entende o porquê de cada lance. O tutor analisa tudo no seu aparelho e explica em português.' },
  { icon: '💡', title: 'Travou? Peça uma dica', text: 'A primeira dica só faz uma pergunta. A segunda dá uma pista. A terceira mostra o lance e o motivo. Assim, você aprende a pensar antes de ver a resposta.' },
  { icon: '🎯', title: 'Seus erros viram treino', text: 'Depois da partida, a Revisão mostra onde você errou, e esses momentos viram exercícios em Treinar. Cinco minutos por dia já fazem diferença.' },
];

/** Apresentação de três telas, só para quem abre o app pela primeira vez. */
export default function Welcome() {
  const open = useWelcome((s) => s.open);
  const [page, setPage] = useState(0);

  useEffect(() => {
    try {
      if (localStorage.getItem(KEY)) return;
    } catch {
      return;
    }
    // Quem já tem partidas conhece o app
    listGames()
      .then((g) => g.length === 0 && useWelcome.setState({ open: true }))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (open) setPage(0);
  }, [open]);

  if (!open) return null;
  const close = () => {
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* sem storage */
    }
    useWelcome.setState({ open: false });
  };
  const p = PAGES[page];
  const lastPage = page === PAGES.length - 1;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 sm:items-center">
      <div role="dialog" aria-modal="true" aria-labelledby="bv-titulo" className="w-full max-w-md rounded-t-2xl bg-white p-6 text-center shadow-xl sm:rounded-2xl dark:bg-stone-800">
        <p className="mb-2 text-5xl" aria-hidden="true">
          {p.icon}
        </p>
        <h2 id="bv-titulo" className="mb-2 text-xl font-bold">
          {p.title}
        </h2>
        <p className="min-h-24 text-stone-600 dark:text-stone-300">{p.text}</p>
        <div className="my-4 flex justify-center gap-2" aria-label={`Tela ${page + 1} de ${PAGES.length}`}>
          {PAGES.map((_, i) => (
            <span key={i} className={`h-2 rounded-full transition-all ${i === page ? 'w-6 bg-emerald-600' : 'w-2 bg-stone-300 dark:bg-stone-600'}`} />
          ))}
        </div>
        <button
          onClick={() => {
            if (!lastPage) return setPage(page + 1);
            close();
            useUi.getState().setComputerDialogOpen(true);
          }}
          className="w-full rounded-lg bg-emerald-600 py-3 font-semibold text-white hover:bg-emerald-700"
        >
          {lastPage ? 'Jogar minha primeira partida' : 'Continuar'}
        </button>
        <button onClick={close} className="mt-2 w-full rounded-lg py-2 text-sm text-stone-500 hover:underline dark:text-stone-400">
          {lastPage ? 'Só explorar' : 'Pular'}
        </button>
      </div>
    </div>
  );
}
