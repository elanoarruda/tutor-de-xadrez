import { useUi, type PanelTab } from '../store/uiStore';
import MoveList from './MoveList';
import AnalysisTab from './AnalysisTab';
import ReviewTab from './ReviewTab';
import OpeningTab from './OpeningTab';
import HintsTab from './HintsTab';
import { useRef } from 'react';
import { useGame } from '../store/gameStore';

const TABS: { id: PanelTab; label: string }[] = [
  { id: 'analise', label: 'Análise' },
  { id: 'dicas', label: 'Dicas' },
  { id: 'abertura', label: 'Abertura' },
  { id: 'lances', label: 'Lances' },
  { id: 'revisao', label: 'Revisão' },
];

export default function AnalysisPanel() {
  const tab = useUi((s) => s.tab);
  const setTab = useUi((s) => s.setTab);
  // Swipe horizontal no painel: navega lance a lance (esquerda = próximo)
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const t = touch.current;
    touch.current = null;
    if (!t) return;
    const dx = e.changedTouches[0].clientX - t.x;
    const dy = e.changedTouches[0].clientY - t.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < 2 * Math.abs(dy)) return;
    const g = useGame.getState();
    if (dx < 0) g.next();
    else g.prev();
  };

  return (
    <section className="overflow-hidden rounded-xl bg-white shadow dark:bg-stone-800">
      <div role="tablist" className="grid grid-cols-5 border-b border-stone-200 dark:border-stone-700">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`py-2.5 text-[13px] font-medium sm:text-sm transition-colors ${
              tab === t.id
                ? 'border-b-2 border-emerald-600 text-emerald-700 dark:text-emerald-400'
                : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {tab === 'analise' && <AnalysisTab />}
        {tab === 'dicas' && <HintsTab />}
        {tab === 'abertura' && <OpeningTab />}
        {tab === 'lances' && <MoveList />}
        {tab === 'revisao' && <ReviewTab />}
      </div>
    </section>
  );
}
