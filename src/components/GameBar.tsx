import { useEffect, useState } from 'react';
import { useGame, selectFen } from '../store/gameStore';
import { useUi } from '../store/uiStore';
import { useBotStatus } from '../engine/useBotPlayer';
import { botLevel } from '../engine/bot';
import { gameStatus } from '../lib/game';
import { useClock } from '../store/clockStore';

/** Barra da partida contra o computador: de quem é a vez, voltar lance, desistir, nova partida. */
export default function GameBar() {
  const bot = useGame((s) => s.bot);
  const fen = useGame(selectFen);
  const atEnd = useGame((s) => s.cursor === s.moves.length);
  const moves = useGame((s) => s.moves);
  const resigned = useGame((s) => s.resigned);
  const { takeback, resign, last } = useGame();
  const thinking = useBotStatus((s) => s.thinking);
  const error = useBotStatus((s) => s.error);
  const setDialog = useUi((s) => s.setComputerDialogOpen);
  const setTab = useUi((s) => s.setTab);
  // Confirmação dentro do app: window.confirm() é bloqueado em alguns navegadores embutidos e apps instalados
  const [confirming, setConfirming] = useState(false);
  const gameId = useGame((s) => s.gameId);
  const flagged = useClock((s) => (s.gameId === gameId ? (s.clock?.flagged ?? null) : null));
  useEffect(() => setConfirming(false), [gameId, moves.length]);
  if (!bot) return null;

  const lv = botLevel(bot.level);
  const over = gameStatus(fen) !== null || resigned !== null;
  const player = bot.color === 'w' ? 'b' : 'w';
  let status: string;
  if (flagged && resigned) status = flagged === player ? 'Seu tempo acabou.' : 'O tempo do computador acabou.';
  else if (resigned) status = 'Você desistiu da partida.';
  else if (over) status = 'Partida encerrada.';
  else if (error) status = 'O motor do computador não carregou neste navegador.';
  else if (!atEnd) status = 'Você está olhando um lance anterior.';
  else if (thinking) status = `Computador (nível ${lv.level} · ${lv.name}) pensando…`;
  else status = fen.split(' ')[1] === player ? 'Sua vez.' : 'Vez do computador.';

  const btn = 'rounded-lg bg-stone-200 px-3 py-1.5 text-sm font-medium hover:bg-stone-300 disabled:opacity-40 dark:bg-stone-800 dark:hover:bg-stone-700';
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-sm" aria-live="polite">
        {thinking && <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-500" />}
        {status}
        {!atEnd && !over && (
          <button onClick={last} className="ml-auto text-emerald-700 underline dark:text-emerald-400">
            Voltar ao lance atual
          </button>
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        {over ? (
          <>
            <button onClick={() => setTab('revisao')} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white">
              📊 Ver revisão da partida
            </button>
            <button onClick={() => setDialog(true)} className={btn}>
              Nova partida
            </button>
          </>
        ) : (
          <>
            <button onClick={takeback} disabled={!moves.some((m) => m.color === player) || thinking} className={btn}>
              ↶ Voltar lance
            </button>
            {confirming ? (
              <span className="flex flex-wrap items-center gap-2 rounded-lg bg-red-50 px-2 py-1 text-sm dark:bg-red-950/40" role="alertdialog" aria-label="Confirmar desistência">
                Desistir da partida?
                <button
                  onClick={() => {
                    setConfirming(false);
                    resign();
                  }}
                  className="rounded-lg bg-red-600 px-3 py-1 font-semibold text-white hover:bg-red-700"
                >
                  Sim, desistir
                </button>
                <button onClick={() => setConfirming(false)} className="rounded-lg px-2 py-1 hover:bg-red-100 dark:hover:bg-red-900/40">
                  Cancelar
                </button>
              </span>
            ) : (
              <button onClick={() => setConfirming(true)} className={btn}>
                🏳 Desistir
              </button>
            )}
            <button onClick={() => setDialog(true)} className={btn}>
              Nova partida
            </button>
          </>
        )}
      </div>
    </div>
  );
}
