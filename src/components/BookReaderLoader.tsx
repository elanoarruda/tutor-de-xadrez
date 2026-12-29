import { lazy, Suspense } from 'react';
import { useUi } from '../store/uiStore';

// "Ler livro" só é carregado quando é aberto (reconhecimento de imagem e leitor de texto)
const BookReader = lazy(() => import('./BookReader'));

export default function BookReaderLoader() {
  const open = useUi((s) => s.bookOpen);
  if (!open) return null;
  return (
    <Suspense fallback={<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 text-white">Carregando…</div>}>
      <BookReader />
    </Suspense>
  );
}
