import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

// Depuração (apenas em desenvolvimento): acesso aos stores pelo console.
if (import.meta.env.DEV) {
  void Promise.all([import('./store/gameStore'), import('./store/analysisStore'), import('./store/puzzleStore')]).then(([g, a, p]) => {
    (window as unknown as Record<string, unknown>).__stores = { game: g.useGame, analysis: a.useAnalysis, puzzles: p.usePuzzles };
  });
}
