import { useEffect, useMemo } from 'react';
import Board from './components/Board';
import NavControls from './components/NavControls';
import AnalysisPanel from './components/AnalysisPanel';
import PgnImportDialog from './components/PgnImportDialog';
import { selectFen, useGame } from './store/gameStore';
import { useUi } from './store/uiStore';
import { gameStatus } from './lib/game';
import EvalBar from './components/EvalBar';
import { useLiveAnalysis } from './engine/useLiveAnalysis';
import { useGameReview } from './engine/useGameReview';
import { useReview } from './coach/useReview';
import { selectAnalysisFor, selectHintLevel, useAnalysis } from './store/analysisStore';
import PlayerBar from './components/PlayerBar';
import HintButton from './components/HintButton';
import OpeningHeader from './components/OpeningHeader';
import ConfirmBar from './components/ConfirmBar';
import ComputerDialog from './components/ComputerDialog';
import GameBar from './components/GameBar';
import TutorComment from './components/TutorComment';
import { useBotPlayer } from './engine/useBotPlayer';
import { usePersistence, useSaveReviewSummary } from './store/usePersistence';
import { useCollectExercises } from './coach/useCollectExercises';
import { useExerciseGrading } from './coach/useExerciseGrading';
import { useExercise } from './store/exerciseStore';
import TrainingHub from './components/TrainingHub';
import BasicLessonView from './components/BasicLessonView';
import PositionEditor from './components/PositionEditor';
import BookReaderLoader from './components/BookReaderLoader';
import FreeBoardBar from './components/FreeBoardBar';
import PuzzlePanel from './components/PuzzlePanel';
import EndgamePanel from './components/EndgamePanel';
import { usePuzzleFlow } from './puzzles/usePuzzleFlow';
import { useEndgameCoach } from './endgames/useEndgameCoach';
import { usePuzzles } from './store/puzzleStore';
import { useTraining } from './store/trainingHub';
import { useAutoSpeak } from './speech/useAutoSpeak';
import { useSpeech } from './speech/speechStore';
import { useSuggestionsAllowed } from './store/suggestions';
import { isMistake } from './coach/classify';
import ExercisePanel from './components/ExercisePanel';
import SavedGamesDialog from './components/SavedGamesDialog';
import AboutDialog from './components/AboutDialog';
import { InstallBanner, InstallSteps } from './components/InstallApp';
import UpdateBanner from './components/UpdateBanner';
import SettingsDialog from './components/SettingsDialog';
import BottomNav from './components/BottomNav';
import Welcome from './components/Welcome';
import { useMoveFeedback } from './store/useMoveFeedback';
import { useClockTick } from './store/useClockTick';
import { useClock } from './store/clockStore';
import { useAnalysisHidden } from './store/training';
import { useHint } from './coach/useHint';
import type { Square } from 'chess.js';

/** Mantém o mesmo objeto enquanto o conteúdo for igual. */
function useStable<T>(value: T): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => value, [JSON.stringify(value)]);
}

export default function App() {
  const theme = useUi((s) => s.theme);
  const setTheme = useUi((s) => s.setTheme);
  const setPgnOpen = useUi((s) => s.setPgnDialogOpen);
  const setComputerOpen = useUi((s) => s.setComputerDialogOpen);
  const resigned = useGame((s) => s.resigned);
  const bot = useGame((s) => s.bot);
  useBotPlayer();
  usePersistence();
  const setSavedOpen = useUi((s) => s.setSavedGamesOpen);
  const setSettingsOpen = useUi((s) => s.setSettingsOpen);
  const gameId = useGame((s) => s.gameId);
  const flagged = useClock((s) => (s.gameId === gameId ? (s.clock?.flagged ?? null) : null));
  const { mode, headers, newGame, moves } = useGame();
  const fen = useGame(selectFen);
  const status =
    resigned !== null
      ? flagged
        ? `${flagged === bot?.color ? 'O tempo do computador' : 'Seu tempo'} acabou — vitória das ${flagged === 'w' ? 'pretas' : 'brancas'}`
        : bot
        ? `${resigned === (bot.color === 'w' ? 'b' : 'w') ? 'Você desistiu' : 'O computador desistiu'} — vitória das ${resigned === 'w' ? 'pretas' : 'brancas'}`
        : `As ${resigned === 'w' ? 'brancas' : 'pretas'} desistiram — vitória das ${resigned === 'w' ? 'pretas' : 'brancas'}`
      : gameStatus(fen);
  const orientation = useGame((s) => s.orientation);
  const analysis = useAnalysis(selectAnalysisFor(fen));
  const showBest = useAnalysis((s) => s.showBest);
  const hintLevel = useAnalysis(selectHintLevel(fen));
  useLiveAnalysis(fen);
  const startFen = useGame((s) => s.startFen);
  const cursor = useGame((s) => s.cursor);
  useGameReview(startFen, moves, mode !== 'exercicio' && mode !== 'puzzle');
  const { reviews, complete, accuracy } = useReview();
  useSaveReviewSummary(complete, accuracy, reviews);
  useCollectExercises(reviews, complete);
  useExerciseGrading();
  usePuzzleFlow();
  useEndgameCoach();
  useAutoSpeak();
  useMoveFeedback();
  useClockTick();
  const gameIdForSpeech = useGame((s) => s.gameId);
  useEffect(() => {
    void useSpeech.getState().loadPrefs();
  }, []);
  // Trocar de partida encerra a narração
  useEffect(() => () => useSpeech.getState().stop(), [gameIdForSpeech]);
  const exercising = mode === 'exercicio';
  const puzzling = mode === 'puzzle';
  const lesson = useGame((s) => s.lesson);
  const pzStatus = usePuzzles((s) => s.status);
  const ex = useExercise((s) => s.queue[s.index]);
  const exStatus = useExercise((s) => s.status);
  const exSolution = useExercise((s) => s.showSolution);
  /** Sai do treino ao trocar de modo pelo menu. */
  const leaveExercise = () => {
    useExercise.setState({ active: false, finished: false });
    usePuzzles.setState({ active: false, finished: false });
  };
  const lastReview = cursor > 0 ? reviews[cursor - 1] : null;
  const threatUci =
    lastReview && isMistake(lastReview.cls)
      ? lastReview.after?.lines[0]?.pv[0]
      : undefined;

  const hidden = useAnalysisHidden();
  const allowSuggestions = useSuggestionsAllowed();
  const { hint } = useHint();
  const best = analysis?.lines[0];
  const hintUci = hint?.solution.uci;
  const arrow = (u: string, color: string): [Square, Square, string] => [u.slice(0, 2) as Square, u.slice(2, 4) as Square, color];
  const exerciseArrows: [Square, Square, string][] =
    exSolution && ex && cursor === 0
      ? [arrow(ex.lines[0]?.pv[0] ?? ex.accepted[0], 'rgba(22,163,74,0.85)')]
      : exStatus === 'errado' && cursor === 1 && best
        ? [arrow(best.pv[0], 'rgba(220,38,38,0.8)')]
        : hintLevel >= 3 && hintUci && cursor === 0
          ? [arrow(hintUci, 'rgba(22,163,74,0.85)')]
          : [];
  const arrows: [Square, Square, string][] = exercising
    ? exerciseArrows
    : puzzling
      ? hintLevel >= 3 && hintUci && pzStatus === 'pensando'
        ? [arrow(hintUci, 'rgba(22,163,74,0.85)')]
        : []
    : hintLevel >= 3 && hintUci && !status
      ? [[hintUci.slice(0, 2) as Square, hintUci.slice(2, 4) as Square, 'rgba(22,163,74,0.85)']]
      : showBest && !status && !hidden
        ? // Só com análise confiável: nas primeiras profundidades o motor ainda sugere lances que perdem peças
          hintUci
          ? [arrow(hintUci, 'rgba(22,163,74,0.85)')]
          : []
        : threatUci && !status && !hidden && allowSuggestions
          ? [[threatUci.slice(0, 2) as Square, threatUci.slice(2, 4) as Square, 'rgba(220,38,38,0.8)']]
          : [];
  const highlights: Record<string, React.CSSProperties> = {};
  if (hintLevel === 2 && hint && !status)
    hint.clueSquares.forEach((sq, i) => {
      highlights[sq] =
        i === 0
          ? { boxShadow: 'inset 0 0 0 4px rgba(245,158,11,0.95)', background: 'rgba(251,191,36,0.35)' }
          : { boxShadow: 'inset 0 0 0 3px rgba(239,68,68,0.8)' };
    });
  // O tabuleiro só é redesenhado quando as setas ou os destaques mudam de verdade
  const stableArrows = useStable(arrows);
  const stableHighlights = useStable(highlights);
  const turn = fen.split(' ')[1] as 'w' | 'b';
  const top: 'w' | 'b' = orientation === 'white' ? 'b' : 'w';
  const bottom: 'w' | 'b' = top === 'w' ? 'b' : 'w';
  const nameOf = (c: 'w' | 'b') => (c === 'w' ? headers.White : headers.Black);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'escuro');
  }, [theme]);

  return (
    <div className="mx-auto flex min-h-full max-w-6xl flex-col">
      <header className="flex items-center justify-between gap-2 px-4 py-3">
        <h1 className="text-xl font-bold tracking-tight">♞ Tutor de Xadrez</h1>
        <div className="flex items-center gap-1 text-sm">
          <button onClick={() => setSavedOpen(true)} className="hidden rounded-lg md:block px-2.5 py-1.5 hover:bg-stone-200 dark:hover:bg-stone-800" title="Minhas partidas">
            📂<span className="hidden sm:inline"> Partidas</span>
          </button>
          <button onClick={() => setSettingsOpen(true)} className="rounded-lg px-2.5 py-1.5 hover:bg-stone-200 dark:hover:bg-stone-800" title="Ajustes e backup">
            ⚙️<span className="hidden sm:inline"> Ajustes</span>
          </button>
          <button
            onClick={() => setTheme(theme === 'escuro' ? 'claro' : 'escuro')}
            className="rounded-lg px-2.5 py-1.5 hover:bg-stone-200 dark:hover:bg-stone-800"
            aria-label={theme === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro'}
            title={theme === 'escuro' ? 'Tema claro' : 'Tema escuro'}
          >
            {theme === 'escuro' ? '☀️' : '🌙'}
            <span className="hidden sm:inline"> {theme === 'escuro' ? 'Claro' : 'Escuro'}</span>
          </button>
        </div>
      </header>

      <nav className="hidden gap-2 overflow-x-auto md:flex px-4 pb-3 text-sm" aria-label="Modo">
        <button
          onClick={() => {
            leaveExercise();
            newGame('livre');
          }}
          className={`whitespace-nowrap rounded-full px-3 py-1.5 ${mode === 'livre' ? 'bg-emerald-600 text-white' : 'bg-stone-200 dark:bg-stone-800'}`}
        >
          Tabuleiro livre
        </button>
        <button
          onClick={() => {
            leaveExercise();
            setPgnOpen(true);
          }}
          className={`whitespace-nowrap rounded-full px-3 py-1.5 ${mode === 'pgn' ? 'bg-emerald-600 text-white' : 'bg-stone-200 dark:bg-stone-800'}`}
        >
          Importar partida
        </button>
        <button
          onClick={() => {
            leaveExercise();
            setComputerOpen(true);
          }}
          className={`whitespace-nowrap rounded-full px-3 py-1.5 ${mode === 'computador' ? 'bg-emerald-600 text-white' : 'bg-stone-200 dark:bg-stone-800'}`}
        >
          Jogar contra o computador
        </button>
        <button
          onClick={() => useUi.getState().setEditorOpen(true)}
          className="whitespace-nowrap rounded-full bg-stone-200 px-3 py-1.5 dark:bg-stone-800"
          title="Montar uma posição e começar a partir dela"
        >
          ✏️ Montar posição
        </button>
        <button
          onClick={() => {
            leaveExercise();
            useUi.getState().setBookOpen(true);
          }}
          className="whitespace-nowrap rounded-full bg-stone-200 px-3 py-1.5 dark:bg-stone-800"
          title="Fotografar um diagrama e os lances de um livro"
        >
          📖 Ler livro
        </button>
        <button
          onClick={() => useTraining.getState().open()}
          className={`whitespace-nowrap rounded-full px-3 py-1.5 ${exercising || puzzling || lesson ? 'bg-emerald-600 text-white' : 'bg-stone-200 dark:bg-stone-800'}`}
        >
          🎯 Treinar
        </button>
      </nav>

      <UpdateBanner />
      <InstallBanner />

      <main className="grid flex-1 grid-cols-[minmax(0,1fr)] content-start gap-4 px-0 pb-24 md:pb-6 md:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] md:px-4">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="mx-auto w-full px-3 md:max-w-[min(100%,calc(100vh-12rem))] md:px-0">
            {!exercising && !puzzling && !lesson && <OpeningHeader />}
          </div>
          <div className="mx-auto w-full px-3 md:max-w-[min(100%,calc(100vh-12rem))] md:px-0">
            <PlayerBar side={top} name={nameOf(top)} fen={fen} toMove={turn === top && !status} />
          </div>
          <div className="mx-auto -my-1.5 flex w-full gap-1.5 px-1 md:max-w-[min(100%,calc(100vh-12rem))] md:px-0">
            <EvalBar score={status ? null : (best?.score ?? null)} orientation={orientation} hidden={hidden} />
            <div className="min-w-0 flex-1">
              <Board arrows={stableArrows} highlights={stableHighlights} />
            </div>
          </div>
          <div className="mx-auto w-full px-3 md:max-w-[min(100%,calc(100vh-12rem))] md:px-0">
            <PlayerBar side={bottom} name={nameOf(bottom)} fen={fen} toMove={turn === bottom && !status} />
          </div>
          {status && (
            <p className="mx-4 rounded-lg bg-amber-100 px-3 py-2 text-center font-semibold text-amber-900 md:mx-0 dark:bg-amber-900/40 dark:text-amber-200">
              {status}
            </p>
          )}
          <div className="flex flex-col gap-2 px-4 md:px-0">
            {exercising ? (
              exStatus === 'pensando' && cursor === 0 && !exSolution && <HintButton allowArrow={false} />
            ) : puzzling ? (
              pzStatus === 'pensando' && moves.length % 2 === 1 && <HintButton allowArrow={false} />
            ) : lesson ? (
              <>
                <HintButton />
                <NavControls />
              </>
            ) : (
              <>
                <GameBar />
                <ConfirmBar />
                <TutorComment />
                <HintButton />
                <NavControls />
              </>
            )}
          </div>
          <FreeBoardBar />
        </div>
        <div className="px-4 md:px-0">
          {exercising ? <ExercisePanel /> : puzzling ? <PuzzlePanel /> : lesson ? <EndgamePanel /> : <AnalysisPanel />}
        </div>
      </main>

      <PgnImportDialog />
      <ComputerDialog />
      <SavedGamesDialog />
      <AboutDialog />
      <InstallSteps />
      <SettingsDialog />
      <BottomNav leaveTraining={leaveExercise} />
      <Welcome />
      <TrainingHub />
      <BasicLessonView />
      <PositionEditor />
      <BookReaderLoader />
    </div>
  );
}
