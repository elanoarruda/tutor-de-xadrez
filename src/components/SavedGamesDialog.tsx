import { useEffect, useState } from 'react';
import { deleteGame, evolution, listGames, type SavedGame } from '../store/persistence';
import { useGame } from '../store/gameStore';
import { useUi } from '../store/uiStore';
import { botLevel } from '../engine/bot';
import { findPatterns } from '../coach/patterns';
import { THEME_LESSONS } from '../coach/themes';
import PgnActions from './PgnActions';
import { pgnFromSans } from '../lib/game';
import { pgnFilename } from '../lib/clipboard';
import { savedPlayerColor } from '../coach/gameSummary';

const MODE: Record<SavedGame['mode'], string> = {
  livre: 'Tabuleiro livre',
  pgn: 'PGN importado',
  computador: 'Contra o computador',
  exercicio: 'Exercício',
  puzzle: 'Puzzle',
};

function trend(recent: number | null, before: number | null, betterWhenLower: boolean, fmt: (n: number) => string) {
  if (recent === null) return '—';
  if (before === null) return fmt(recent);
  const better = betterWhenLower ? recent < before : recent > before;
  const same = Math.abs(recent - before) < 0.05;
  return `${fmt(recent)} ${same ? '→' : better ? '▲ melhorou' : '▼ piorou'} (antes: ${fmt(before)})`;
}

export default function SavedGamesDialog() {
  const open = useUi((s) => s.savedGamesOpen);
  const setOpen = useUi((s) => s.setSavedGamesOpen);
  const loadSaved = useGame((s) => s.loadSaved);
  const currentId = useGame((s) => s.gameId);
  const [games, setGames] = useState<SavedGame[] | null>(null);
  const [error, setError] = useState(false);
  /** Partida aguardando confirmação para ser apagada (confirmação dentro do app). */
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  /** Partida com o painel de PGN aberto. */
  const [pgnOpen, setPgnOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    listGames()
      .then(setGames)
      .catch(() => setError(true));
  }, [open]);

  if (!open) return null;
  const ev = games ? evolution(games) : null;
  const pat = games ? findPatterns(games) : null;

  async function remove(id: string) {
    setConfirmDelete(null);
    await deleteGame(id);
    setGames((gs) => gs?.filter((g) => g.id !== id) ?? null);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={() => setOpen(false)}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mp-titulo"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl dark:bg-stone-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 id="mp-titulo" className="text-lg font-bold">
            Minhas partidas
          </h2>
          <button onClick={() => setOpen(false)} className="rounded-lg px-3 py-1 hover:bg-stone-100 dark:hover:bg-stone-700" aria-label="Fechar">
            ✕
          </button>
        </div>
        {error && <p className="text-sm text-red-600">Não foi possível ler as partidas salvas neste navegador.</p>}
        {!games && !error && <p className="text-sm text-stone-500">Carregando…</p>}
        {ev && ev.games > 0 && (
          <section className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm dark:bg-emerald-950/40">
            <h3 className="mb-1 font-semibold">📈 Sua evolução (últimas 5 partidas)</h3>
            <p>Dicas por partida: {trend(ev.hintsRecent, ev.hintsBefore, true, (n) => n.toFixed(1).replace('.', ','))}</p>
            <p>
              Sua precisão:{' '}
              {trend(ev.accuracyRecent, ev.accuracyBefore, false, (n) => `${n.toFixed(0)}%`)}
            </p>
            {pat?.top && (
              <p>
                Erro mais comum: <strong>{THEME_LESSONS[pat.top.theme].label.toLowerCase()}</strong> ({pat.top.count}× em {pat.top.games} de{' '}
                {pat.gamesAnalyzed} partidas) — veja a lição em 🎯 Meus erros.
              </p>
            )}
          </section>
        )}
        {games && games.length === 0 && <p className="text-sm text-stone-500">Nenhuma partida salva ainda. As partidas são salvas automaticamente.</p>}
        <ul className="space-y-2">
          {games?.map((g) => {
            const player = savedPlayerColor(g);
            const acc = g.accuracy?.[player];
            return (
              <li key={g.id} className={`rounded-lg border p-3 text-sm ${g.id === currentId ? 'border-emerald-500' : 'border-stone-200 dark:border-stone-700'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {g.bot
                        ? `Você (${player === 'w' ? 'brancas' : 'pretas'}) × Computador nível ${g.bot.level} · ${botLevel(g.bot.level).name}`
                        : g.headers.White || g.headers.Black
                          ? `${g.headers.White ?? '?'} × ${g.headers.Black ?? '?'}`
                          : MODE[g.mode]}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {new Date(g.updatedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · {MODE[g.mode]} ·{' '}
                      {Math.ceil(g.sans.length / 2)} lances · resultado {g.result === '*' ? 'em andamento' : g.result}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {!g.bot && `você de ${player === 'w' ? 'brancas' : 'pretas'} · `}💡 {g.hintsUsed} dica{g.hintsUsed === 1 ? '' : 's'}
                      {acc ? ` · precisão ${acc.toFixed(0)}%` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      onClick={() => {
                        loadSaved(g);
                        setOpen(false);
                      }}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white"
                    >
                      Abrir
                    </button>
                    <button
                      onClick={() => setPgnOpen(pgnOpen === g.id ? null : g.id)}
                      className="rounded-lg px-2 py-1.5 hover:bg-stone-100 dark:hover:bg-stone-700"
                      aria-expanded={pgnOpen === g.id}
                      title="Copiar ou baixar o PGN"
                    >
                      📋 PGN
                    </button>
                    <button onClick={() => setConfirmDelete(g.id)} className="rounded-lg px-2 py-1.5 hover:bg-stone-100 dark:hover:bg-stone-700" aria-label="Apagar partida">
                      🗑
                    </button>
                  </div>
                </div>
                {pgnOpen === g.id && (
                  <div className="mt-2">
                    <PgnActions
                      compact
                      getPgn={() => pgnFromSans(g.startFen, g.sans, g.headers, g.result)}
                      filename={pgnFilename(g.headers, new Date(g.createdAt))}
                    />
                  </div>
                )}
                {confirmDelete === g.id && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-red-50 p-2 dark:bg-red-950/40" role="alertdialog" aria-label="Confirmar exclusão">
                    <span>Apagar esta partida e os exercícios dela? Isso não pode ser desfeito.</span>
                    <button onClick={() => remove(g.id)} className="rounded-lg bg-red-600 px-3 py-1 font-semibold text-white hover:bg-red-700">
                      Apagar
                    </button>
                    <button onClick={() => setConfirmDelete(null)} className="rounded-lg px-2 py-1 hover:bg-red-100 dark:hover:bg-red-900/40">
                      Cancelar
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
