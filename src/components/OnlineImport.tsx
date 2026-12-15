import { useState } from 'react';
import { fetchGames, type OnlineGame, type Site } from '../lib/onlineGames';
import { openOnlineGame, saveOnlineGames } from '../store/importOnline';

const KEY = 'tutor-usuario';
const SITES: { id: Site; label: string }[] = [
  { id: 'chesscom', label: 'Chess.com' },
  { id: 'lichess', label: 'Lichess' },
];

function remembered(): { site: Site; user: string } {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { site: p.site === 'lichess' ? 'lichess' : 'chesscom', user: typeof p.user === 'string' ? p.user : '' };
  } catch {
    return { site: 'chesscom', user: '' };
  }
}

/** Busca as últimas partidas públicas de um usuário do Chess.com ou do Lichess. */
export default function OnlineImport({ onOpened }: { onOpened: () => void }) {
  const [{ site, user }, setWho] = useState(remembered);
  const [games, setGames] = useState<OnlineGame[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function search() {
    setBusy(true);
    setMsg(null);
    setGames(null);
    try {
      const list = await fetchGames(site, user);
      setGames(list);
      if (!list.length) setMsg({ ok: false, text: 'Esse usuário não tem partidas recentes de xadrez normal.' });
      try {
        localStorage.setItem(KEY, JSON.stringify({ site, user: user.trim() }));
      } catch {
        /* sem storage */
      }
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Não foi possível buscar as partidas.' });
    } finally {
      setBusy(false);
    }
  }

  async function saveAll() {
    if (!games) return;
    setBusy(true);
    try {
      const n = await saveOnlineGames(games);
      setMsg({
        ok: true,
        text: n ? `${n} ${n === 1 ? 'partida nova guardada' : 'partidas novas guardadas'} em 📂 Partidas. Para achar seus erros nelas, abra 🎯 Treinar e toque em "Analisar agora".` : 'Essas partidas já estavam guardadas.',
      });
    } catch {
      setMsg({ ok: false, text: 'Não foi possível guardar as partidas neste navegador.' });
    } finally {
      setBusy(false);
    }
  }

  async function open(g: OnlineGame) {
    if (await openOnlineGame(g).catch(() => false)) onOpened();
    else setMsg({ ok: false, text: 'Não consegui ler essa partida.' });
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {SITES.map((s) => (
          <button
            key={s.id}
            onClick={() => {
              setWho({ site: s.id, user });
              setGames(null);
              setMsg(null);
            }}
            aria-pressed={site === s.id}
            className={`rounded-lg border-2 py-2 font-medium ${site === s.id ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50' : 'border-stone-200 dark:border-stone-700'}`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <input
          value={user}
          onChange={(e) => setWho({ site, user: e.target.value })}
          placeholder="Nome de usuário"
          aria-label="Nome de usuário"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-base dark:border-stone-600 dark:bg-stone-900"
        />
        <button disabled={busy || !user.trim()} className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
          {busy ? 'Aguarde…' : 'Buscar'}
        </button>
      </form>
      <p className="text-xs text-stone-500 dark:text-stone-400">O nome é enviado só ao site escolhido, que já mostra essas partidas publicamente. Não precisa de senha.</p>
      {msg && (
        <p className={msg.ok ? 'rounded-lg bg-emerald-50 p-2 dark:bg-emerald-950/40' : 'text-red-600 dark:text-red-400'} role={msg.ok ? 'status' : 'alert'}>
          {msg.text}
        </p>
      )}
      {games && games.length > 0 && (
        <>
          <button onClick={() => void saveAll()} disabled={busy} className="w-full rounded-lg bg-stone-200 py-2 font-semibold hover:bg-stone-300 disabled:opacity-50 dark:bg-stone-700 dark:hover:bg-stone-600">
            Guardar todas ({games.length})
          </button>
          <ul className="space-y-1.5">
            {games.map((g) => (
              <li key={g.id}>
                <button onClick={() => void open(g)} className="flex w-full items-center justify-between gap-2 rounded-lg border border-stone-200 p-2 text-left hover:bg-stone-50 dark:border-stone-700 dark:hover:bg-stone-700">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {g.white} × {g.black}
                    </span>
                    <span className="block text-xs text-stone-500 dark:text-stone-400">
                      {new Date(g.playedAt).toLocaleDateString('pt-BR')} · {g.speed} · você de {g.side === 'w' ? 'brancas' : 'pretas'}
                    </span>
                  </span>
                  <span className={`shrink-0 text-xs font-semibold ${g.outcome === 'vitória' ? 'text-emerald-700 dark:text-emerald-400' : g.outcome === 'derrota' ? 'text-red-700 dark:text-red-400' : ''}`}>
                    {g.outcome}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
