import { expect, test } from '@playwright/test';
import { abrirPartida, centro, entrar, minhaVez } from './apoio.ts';

test.use({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 780 } });

// Processador seis vezes mais lento, para imitar um Android intermediário neste computador.
// Não substitui medir em aparelho de verdade.
test('a casa tocada aparece marcada em até 50 ms', async ({ page }) => {
  await entrar(page);
  await abrirPartida(page, { lances: [] });
  await minhaVez(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const medidas: number[] = [];
  for (const casa of ['e2', 'd2', 'g1', 'b1', 'c2', 'f2', 'h2', 'a2', 'e2', 'd2', 'g1', 'b1']) {
    const medida = page.evaluate(
      () =>
        new Promise<number>((resolver) => {
          const alvo = document.querySelector('.area-do-tabuleiro cg-board') as HTMLElement;
          let inicio = 0;
          alvo.addEventListener('touchstart', (e) => (inicio = e.timeStamp), {
            once: true,
            capture: true,
          });
          const olho = new MutationObserver(() => {
            if (!inicio || !alvo.querySelector('square.selected')) return;
            olho.disconnect();
            // O quadro seguinte ao desenho: a marca já está na tela.
            requestAnimationFrame(() => resolver(performance.now() - inicio));
          });
          olho.observe(alvo, { childList: true, subtree: true, attributes: true });
        }),
    );
    await page.waitForTimeout(60);
    const { x, y } = await centro(page, casa);
    await page.touchscreen.tap(x, y);
    medidas.push(await medida);
  }
  // No primeiro toque da sessão o navegador ainda compila o código. Fica no registro, sem reprovar.
  const [primeiro = Infinity, ...demais] = medidas;
  const pior = Math.max(...demais);
  const resumo = `primeiro ${primeiro.toFixed(0)} ms, pior dos demais ${pior.toFixed(0)} ms`;
  test.info().annotations.push({ type: 'toque', description: resumo });
  console.log(`Toque: ${resumo}`);
  expect(pior).toBeLessThanOrEqual(50);
});
