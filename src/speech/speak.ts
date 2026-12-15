/**
 * Fala usando a voz do próprio aparelho (Web Speech API), em português do Brasil.
 * Não precisa de servidor. A qualidade depende das vozes instaladas no sistema.
 */

export function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

/** Vozes em português, as do Brasil primeiro. */
export function portugueseVoices(): SpeechSynthesisVoice[] {
  if (!speechAvailable()) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith('pt'))
    .sort((a, b) => Number(b.lang.toLowerCase() === 'pt-br') - Number(a.lang.toLowerCase() === 'pt-br') || Number(b.localService) - Number(a.localService));
}

/** As vozes carregam de forma assíncrona em alguns navegadores. */
export function onVoicesChanged(cb: () => void): () => void {
  if (!speechAvailable()) return () => {};
  window.speechSynthesis.addEventListener('voiceschanged', cb);
  return () => window.speechSynthesis.removeEventListener('voiceschanged', cb);
}

/** Duração estimada (ms) para o caso de o navegador não avisar o fim da fala. */
export function estimateMs(text: string, rate: number): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1200, (words / (2.6 * rate)) * 1000 + 600);
}

let current: { cancel: () => void } | null = null;

/**
 * Fala o texto e resolve quando termina (ou quando é cancelada).
 * Tem uma rede de segurança por tempo: alguns navegadores não disparam `onend`.
 */
export function speak(text: string, opts: { rate?: number; voiceURI?: string } = {}): Promise<void> {
  stopSpeaking();
  const rate = opts.rate ?? 1;
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      current = null;
      resolve();
    };
    const timer = setTimeout(finish, estimateMs(text, rate) * 1.6 + 1500);
    current = { cancel: finish };
    if (!speechAvailable() || !text.trim()) {
      // Sem voz: espera o tempo estimado de leitura (o texto continua na tela)
      clearTimeout(timer);
      setTimeout(finish, Math.min(estimateMs(text, rate), 6000));
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'pt-BR';
    u.rate = rate;
    const voice = portugueseVoices().find((v) => v.voiceURI === opts.voiceURI) ?? portugueseVoices()[0];
    if (voice) u.voice = voice;
    u.onend = finish;
    u.onerror = finish;
    window.speechSynthesis.speak(u);
  });
}

export function stopSpeaking() {
  if (speechAvailable()) window.speechSynthesis.cancel();
  current?.cancel();
  current = null;
}
