import { describe, expect, it } from 'vitest';
import { detectPlatform, useInstall } from './installStore';

describe('instalação do app', () => {
  it('reconhece iPhone, iPad (que se apresenta como Mac), Android e computador', () => {
    expect(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe('ios');
    expect(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe('ios');
    expect(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe('computador');
    expect(detectPlatform('Mozilla/5.0 (Linux; Android 15; Pixel 9)', 5)).toBe('android');
    expect(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10)).toBe('computador');
  });

  it('sem oferta do navegador mostra o passo a passo; com oferta, abre a janela dele uma vez só', async () => {
    await useInstall.getState().install();
    expect(useInstall.getState().stepsOpen).toBe(true);
    useInstall.getState().closeSteps();

    let prompts = 0;
    const event = { prompt: async () => void prompts++, userChoice: Promise.resolve({ outcome: 'accepted' }) };
    useInstall.setState({ event: event as never });
    await useInstall.getState().install();
    expect(prompts).toBe(1);
    expect(useInstall.getState()).toMatchObject({ event: null, stepsOpen: false });
  });
});
