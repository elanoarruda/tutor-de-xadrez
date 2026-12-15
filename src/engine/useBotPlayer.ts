import { useEffect } from 'react';
import { create } from 'zustand';
import { Chess } from 'chess.js';
import { StockfishEngine } from './engine';
import { botLevel, chooseBotMove } from './bot';
import { selectFen, useGame } from '../store/gameStore';

/** Estado visível do computador ("pensando…"). */
export const useBotStatus = create<{ thinking: boolean; error: boolean }>(() => ({ thinking: false, error: false }));

let botEngine: StockfishEngine | null = null;
let configuredSkill = -1;
function getBotEngine() {
  if (!botEngine) {
    botEngine = new StockfishEngine();
    botEngine.onError = () => useBotStatus.setState({ error: true, thinking: false });
  }
  return botEngine;
}

/**
 * Faz o computador jogar quando é a vez dele: última posição da partida, sem lance pendente
 * (modo treino) e partida não terminada. Navegar para trás pausa o computador.
 */
export function useBotPlayer() {
  const bot = useGame((s) => s.bot);
  const fen = useGame(selectFen);
  const atEnd = useGame((s) => s.cursor === s.moves.length);
  const pending = useGame((s) => s.pendingPly !== null);
  const resigned = useGame((s) => s.resigned);
  const lessonOver = useGame((s) => s.lessonResult !== null);

  useEffect(() => {
    if (!bot || !atEnd || pending || resigned || lessonOver) return;
    if (fen.split(' ')[1] !== bot.color) return;
    if (new Chess(fen).isGameOver()) return;

    const lv = botLevel(bot.level);
    let cancelled = false;
    const started = performance.now();
    useBotStatus.setState({ thinking: true });

    (async () => {
      let engine: StockfishEngine;
      try {
        engine = getBotEngine();
      } catch {
        useBotStatus.setState({ error: true, thinking: false });
        return;
      }
      if (configuredSkill !== lv.skill) {
        engine.setOption('Skill Level', lv.skill);
        configuredSkill = lv.skill;
      }
      const analysis = await engine.analyze(fen, { depth: lv.depth, multiPv: 1 });
      if (cancelled) return;
      const uci = chooseBotMove(fen, analysis, lv);
      const wait = Math.max(0, lv.minDelay - (performance.now() - started));
      setTimeout(() => {
        if (cancelled) return;
        const g = useGame.getState();
        // Só joga se a posição ainda é a mesma
        if (uci && selectFen(g) === fen && g.cursor === g.moves.length) g.playMove(uci);
        useBotStatus.setState({ thinking: false });
      }, wait);
    })();

    return () => {
      cancelled = true;
      useBotStatus.setState({ thinking: false });
    };
  }, [bot, fen, atEnd, pending, resigned, lessonOver]);
}
