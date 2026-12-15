/**
 * Copia texto para a área de transferência.
 * Tenta a API moderna; se o navegador bloquear (ex.: navegadores embutidos), usa o método antigo.
 * Retorna false se nada funcionou — aí a interface mostra o texto para o usuário copiar à mão.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* tenta o método antigo */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/** Baixa um texto como arquivo. */
export function downloadText(filename: string, text: string, type = 'application/x-chess-pgn') {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Nome de arquivo seguro: "Voce-x-Computador-nivel-3-2026-12-14.pgn" */
export function pgnFilename(headers: Record<string, string>, date = new Date()): string {
  const who = [headers.White, headers.Black].filter(Boolean).join(' x ') || 'partida';
  const safe = who
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return `${safe}-${date.toISOString().slice(0, 10)}.pgn`;
}
