import { Component, type ReactNode } from 'react';

/** Evita tela em branco: mostra uma mensagem e permite recarregar. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto max-w-md p-6 text-center">
        <p className="mb-2 text-lg font-bold">Ops, algo deu errado.</p>
        <p className="mb-4 text-sm text-stone-600 dark:text-stone-300">Sua partida foi salva automaticamente. Recarregue o app para continuar.</p>
        <button onClick={() => location.reload()} className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white">
          Recarregar
        </button>
      </div>
    );
  }
}
