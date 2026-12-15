import { useRef, useState } from 'react';
import { exportBackup, importBackup } from '../store/persistence';
import { downloadText } from '../lib/clipboard';
import { useInstall } from '../install/installStore';
import { dayKey } from '../daily/daily';

const LAST_KEY = 'tutor-ultimo-backup';

/** Salvar e restaurar partidas, exercícios e progresso num arquivo. */
export default function BackupSection() {
  const platform = useInstall((s) => s.platform);
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState(() => {
    try {
      return localStorage.getItem(LAST_KEY);
    } catch {
      return null;
    }
  });

  function done(text: string) {
    const now = new Date().toLocaleDateString('pt-BR');
    try {
      localStorage.setItem(LAST_KEY, now);
    } catch {
      /* sem storage */
    }
    setLast(now);
    setMsg({ ok: true, text });
  }

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const data = await exportBackup();
      const text = JSON.stringify(data);
      const name = `tutor-de-xadrez-backup-${dayKey()}.json`;
      const count = `${data.games.length} ${data.games.length === 1 ? 'partida' : 'partidas'} e ${data.exercises.length} ${data.exercises.length === 1 ? 'exercício' : 'exercícios'}`;
      // No celular, a janela de compartilhar deixa guardar nos Arquivos, no Drive ou mandar por mensagem
      const file = new File([text], name, { type: 'application/json' });
      if (platform !== 'computador' && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: 'Backup do Tutor de Xadrez' });
          done(`Backup com ${count} compartilhado. Guarde o arquivo num lugar seguro.`);
          return;
        } catch (e) {
          if (e instanceof DOMException && e.name === 'AbortError') return;
          // Compartilhar não funcionou: baixa o arquivo
        }
      }
      downloadText(name, text, 'application/json');
      done(`Backup com ${count} baixado. Guarde o arquivo num lugar seguro.`);
    } catch {
      setMsg({ ok: false, text: 'Não foi possível ler os dados deste navegador.' });
    } finally {
      setBusy(false);
    }
  }

  async function restore(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await importBackup(await file.text());
      setMsg({
        ok: true,
        text: `Pronto: ${r.games} ${r.games === 1 ? 'partida' : 'partidas'} e ${r.exercises} ${r.exercises === 1 ? 'exercício' : 'exercícios'} restaurados. O que já estava aqui foi mantido.${r.skipped ? ` ${r.skipped} itens danificados foram ignorados.` : ''}`,
      });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Não foi possível restaurar o backup.' });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <section className="space-y-2">
      <h3 className="font-semibold">Backup</h3>
      <p>
        Suas partidas, exercícios e progresso ficam só neste aparelho. Salve um arquivo de vez em quando para não perder nada ou para passar tudo a
        outro aparelho.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => void save()} disabled={busy} className="rounded-lg bg-emerald-600 py-2.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
          Salvar backup
        </button>
        <button onClick={() => input.current?.click()} disabled={busy} className="rounded-lg bg-stone-200 py-2.5 font-semibold hover:bg-stone-300 disabled:opacity-50 dark:bg-stone-700 dark:hover:bg-stone-600">
          Restaurar
        </button>
      </div>
      <input ref={input} type="file" accept=".json,application/json" className="hidden" aria-label="Arquivo de backup" onChange={(e) => void restore(e.target.files?.[0])} />
      {msg && (
        <p className={msg.ok ? 'rounded-lg bg-emerald-50 p-2 dark:bg-emerald-950/40' : 'text-red-600 dark:text-red-400'} role={msg.ok ? 'status' : 'alert'}>
          {msg.text}
        </p>
      )}
      <p className="text-xs text-stone-500 dark:text-stone-400">{last ? `Último backup: ${last}.` : 'Você ainda não salvou nenhum backup.'}</p>
    </section>
  );
}
