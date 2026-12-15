import { useEffect } from 'react';
import { useGame } from '../store/gameStore';

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="mx-auto h-5 w-5" fill="currentColor" aria-hidden="true"><path d={d} /></svg>
);
const I = {
  first: 'M6 5h2v14H6zM19 5v14L9 12z',
  prev: 'M17 5v14L6 12z',
  next: 'M7 5v14l11-7z',
  last: 'M16 5h2v14h-2zM5 5v14l10-7z',
  flip: 'M7 3 3 7h3v10h2V7h3zM17 21l4-4h-3V7h-2v10h-3z',
};

const btn =
  'flex-1 rounded-lg bg-stone-200 py-2.5 text-stone-700 dark:text-stone-200 hover:bg-stone-300 active:scale-95 disabled:opacity-40 dark:bg-stone-800 dark:hover:bg-stone-700';

export default function NavControls() {
  const { cursor, moves, first, prev, next, last, flip } = useGame();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) return;
      const s = useGame.getState();
      if (e.key === 'ArrowLeft') s.prev();
      else if (e.key === 'ArrowRight') s.next();
      else if (e.key === 'ArrowUp' || e.key === 'Home') s.first();
      else if (e.key === 'ArrowDown' || e.key === 'End') s.last();
      else if (e.key === 'f') s.flip();
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex gap-2" role="toolbar" aria-label="Navegação entre lances">
      <button className={btn} onClick={first} disabled={cursor === 0} aria-label="Início" title="Início"><Icon d={I.first} /></button>
      <button className={btn} onClick={prev} disabled={cursor === 0} aria-label="Lance anterior" title="Anterior (←)"><Icon d={I.prev} /></button>
      <button className={btn} onClick={next} disabled={cursor === moves.length} aria-label="Próximo lance" title="Próximo (→)"><Icon d={I.next} /></button>
      <button className={btn} onClick={last} disabled={cursor === moves.length} aria-label="Fim" title="Fim"><Icon d={I.last} /></button>
      <button className={btn} onClick={flip} aria-label="Girar tabuleiro" title="Girar tabuleiro (F)"><Icon d={I.flip} /></button>
    </div>
  );
}
