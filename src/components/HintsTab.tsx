import { useGame } from '../store/gameStore';
import { useUi } from '../store/uiStore';
import HintButton from './HintButton';
import Checklist from './Checklist';

export default function HintsTab() {
  const training = useUi((s) => s.training);
  const setTraining = useUi((s) => s.setTraining);
  const hintsUsed = useGame((s) => s.hintsUsed);
  const byLevel = useGame((s) => s.hintsByLevel);
  const orientation = useGame((s) => s.orientation);

  return (
    <div className="space-y-3 p-4">
      <label className="flex cursor-pointer items-start gap-3 rounded-lg bg-stone-100 p-3 dark:bg-stone-900">
        <input type="checkbox" className="mt-1 h-5 w-5 accent-emerald-600" checked={training} onChange={(e) => setTraining(e.target.checked)} />
        <span className="text-sm">
          <span className="block font-semibold">🎯 Modo treino</span>
          Esconde a avaliação enquanto é a sua vez. Você joga, confirma o lance e só então vê a análise. Você joga com as{' '}
          {orientation === 'white' ? 'brancas' : 'pretas'} (o lado de baixo — gire o tabuleiro para trocar).
        </span>
      </label>

      <HintButton detailed />

      <Checklist defaultOpen={training} />

      <p className="text-xs text-stone-500 dark:text-stone-400">
        Dicas usadas nesta partida: <strong>{hintsUsed}</strong>
        {hintsUsed > 0 && ` (perguntas: ${byLevel[0]} · pistas: ${byLevel[1]} · soluções: ${byLevel[2]})`}. Quanto menos soluções você
        precisar, mais você está aprendendo a enxergar sozinho.
      </p>
    </div>
  );
}
