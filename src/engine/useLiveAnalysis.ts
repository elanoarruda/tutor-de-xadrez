import { useEffect } from 'react';
import { getEngine, stopSharedEngine } from './engine';
import { positionKey } from './pv';
import { LIVE_DEPTH, LIVE_MULTIPV, THREAT_DEPTH, useAnalysis } from '../store/analysisStore';
import { nullMoveFen } from '../coach/threats';
import { positionFacts } from '../coach/positionFacts';
import type { PositionAnalysis } from './types';
import { useVisible } from '../lib/visibility';

/**
 * Analisa automaticamente a posição exibida. Cancela a busca anterior a cada mudança.
 * Antes, faz uma busca rápida da "ameaça" (lance nulo: o que o adversário faria se fosse a vez dele).
 */
export function useLiveAnalysis(fen: string) {
  const visible = useVisible();
  useEffect(() => {
    // Fora da tela, para de calcular para poupar a bateria
    if (!visible) return stopSharedEngine();
    const { results, put, setStatus } = useAnalysis.getState();
    const cached = results[positionKey(fen)];
    const over = positionFacts(fen).gameOver;
    const nf = over ? null : nullMoveFen(fen);
    const needThreat = !!nf && (results[positionKey(nf)]?.depth ?? 0) < THREAT_DEPTH;
    const needMain = !over && !(cached?.done && cached.depth >= LIVE_DEPTH);
    if (!needThreat && !needMain) {
      stopSharedEngine();
      return;
    }

    let engine;
    try {
      engine = getEngine();
      engine.onError = () => setStatus('erro');
    } catch {
      setStatus('erro');
      return;
    }

    // Limita as atualizações da UI a ~8 por segundo
    let last = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let latest: PositionAnalysis | null = null;
    const flush = () => {
      timer = null;
      last = performance.now();
      if (latest) put(latest);
    };
    let alive = true;
    const eng = engine;
    (async () => {
      if (needThreat && nf) {
        const t = await eng.analyze(nf, { depth: THREAT_DEPTH, multiPv: 1 });
        if (!alive) return;
        if (t) put(t);
      }
      if (!needMain) return;
      await eng.analyze(fen, { depth: LIVE_DEPTH, multiPv: LIVE_MULTIPV }, (a) => {
        if (!alive) return;
        if (useAnalysis.getState().status !== 'pronto') setStatus('pronto');
        latest = a;
        if (a.done) {
          if (timer) clearTimeout(timer);
          flush();
        } else if (!timer) {
          timer = setTimeout(flush, Math.max(0, 120 - (performance.now() - last)));
        }
      });
    })().catch(() => setStatus('erro'));

    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      // Guarda o que já foi calculado; a próxima chamada a analyze() envia `stop`.
      if (latest) put(latest);
    };
  }, [fen, visible]);
}
