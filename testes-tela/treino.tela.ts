import { expect, type Page, test } from '@playwright/test';
import { abrirPartida, auditar, entrar } from './apoio.ts';

/** Pede as três dicas e a resposta até o exercício acabar. */
async function verResposta(page: Page) {
  const fim = page.getByRole('button', { name: /^(Próximo|Ver o resultado)$/ });
  const ajuda = page.getByRole('button', { name: /^(Dica \d de 3|Mostrar o lance)$/ });
  while (!(await fim.isVisible())) {
    if (await ajuda.isEnabled().catch(() => false)) await ajuda.click().catch(() => undefined);
    await page.waitForTimeout(60);
  }
  return fim;
}

for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`tática: dicas, resposta, resultado e volta na revisão em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    await page.goto('/#/treinar/misto');
    await expect(page.getByText(/Ache o melhor lance das/)).toBeVisible();
    await page.getByRole('button', { name: 'Dica 1 de 3' }).click();
    const topo = (await page.locator('.area-do-tabuleiro').boundingBox())?.y;
    await page.screenshot({ path: `capturas/tatica-${largura}.png` });
    await auditar(page, `tática em ${largura}`);
    for (let i = 0; i < 10; i++) {
      const fim = await verResposta(page);
      expect((await page.locator('.area-do-tabuleiro').boundingBox())?.y).toBe(topo);
      if (i === 0) await page.screenshot({ path: `capturas/tatica-fim-${largura}.png` });
      await fim.click();
    }
    await expect(page.getByText('0 de 10')).toBeVisible();
    await page.screenshot({ path: `capturas/tatica-resultado-${largura}.png` });
    await page.goto('/#/treinar');
    await expect(page.getByText('0 de 10 já decorados.')).toBeVisible();
  });
}

test('tema só traz o tema, e a revisão abre sem internet', async ({ page, context }) => {
  await entrar(page);
  await page.goto('/#/treinar/garfo');
  await expect(page.getByText(/Ache o melhor lance das/)).toBeVisible();
  await (await verResposta(page)).click();
  // Adianta o vencimento, como se o tempo tivesse passado.
  await page.evaluate(
    () =>
      new Promise<void>((pronto) => {
        indexedDB.open('xadrez').onsuccess = (e) => {
          const banco = (e.target as IDBOpenDBRequest).result;
          const t = banco.transaction('cartoes', 'readwrite');
          const loja = t.objectStore('cartoes');
          loja.getAll().onsuccess = (r) => {
            for (const c of (r.target as IDBRequest).result) {
              if (!c.exercicio.temas.includes('garfo')) throw new Error('Tema errado');
              c.memoria.vence = Date.now() - 1000;
              loja.put(c);
            }
          };
          t.oncomplete = () => {
            banco.close();
            pronto();
          };
        };
      }),
  );
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.goto('/#/treinar/revisao');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Dica 1 de 3' })).toBeVisible();
  await (await verResposta(page)).click();
  await expect(page.getByText('0 de 1')).toBeVisible();
});

test('erro de partida analisada vira exercício', async ({ page }) => {
  await entrar(page);
  await abrirPartida(page, {
    lances: 'e2e4 e7e5 g1f3 b8c6 f3e5 c6e5 d2d4 e5c6'.split(' '),
    fim: { resultado: '0-1', motivo: 'desistência' },
  });
  await page.getByRole('link', { name: 'Revisar a partida' }).click();
  await expect(page.getByRole('button', { name: /^Tentar de novo/ })).toBeVisible({
    timeout: 45_000,
  });
  await page.goto('/#/treinar/erros');
  await expect(page.getByText(/Na partida contra Nair 800, você jogou Cxe5/)).toBeVisible();
});
